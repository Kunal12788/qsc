// api/_lib/workflow-engine.js
// Central workflow state machine, transition validation, idempotency,
// immutable ssr_workflow_events audit logging, and ssr_sync_outbox eventual consistency.

const crypto = require('crypto');

const WORKFLOW_STATUSES = [
  'PENDING_CENTER_IMAGE',
  'IMAGE_VERIFIED',
  'BATCH_CREATED',
  'TAG_GENERATED',
  'BILL_GENERATED',
  'PENDING_DELIVERY',
  'DELIVERY_VERIFIED',
  'COMPLETED'
];

const VALID_TRANSITIONS = {
  PENDING_CENTER_IMAGE: 'IMAGE_VERIFIED',
  IMAGE_VERIFIED: 'BATCH_CREATED',
  BATCH_CREATED: 'TAG_GENERATED',
  TAG_GENERATED: 'BILL_GENERATED',
  BILL_GENERATED: 'PENDING_DELIVERY',
  PENDING_DELIVERY: 'DELIVERY_VERIFIED',
  DELIVERY_VERIFIED: 'COMPLETED'
};

const REQUIRED_PREREQUISITE_FIELD = {
  IMAGE_VERIFIED: 'assay_receive_record_id',
  BATCH_CREATED: 'center_image_record_id',
  TAG_GENERATED: 'receive_batch_id',
  BILL_GENERATED: 'tag_record_id',
  PENDING_DELIVERY: 'bill_id',
  DELIVERY_VERIFIED: 'bill_id',
  COMPLETED: 'delivery_record_id'
};

const STATUS_TO_STAGE = {
  PENDING_CENTER_IMAGE: 'CENTER_IMAGE',
  IMAGE_VERIFIED: 'RECEIVE_BATCH',
  BATCH_CREATED: 'TAG_GENERATION',
  TAG_GENERATED: 'BILL_GENERATION',
  BILL_GENERATED: 'BILL_GENERATION',
  PENDING_DELIVERY: 'DELIVERY',
  DELIVERY_VERIFIED: 'DELIVERY_ASSAY',
  COMPLETED: 'COMPLETED'
};

function generateIdempotencyKey(prefix = 'ssr') {
  return `${prefix}-${crypto.randomUUID()}`;
}

function validateTransition(workflow, targetStatus) {
  if (!workflow) {
    return { valid: false, reason: 'Workflow record not found.' };
  }
  const current = workflow.workflow_status;
  const expectedNext = VALID_TRANSITIONS[current];

  if (!expectedNext) {
    return {
      valid: false,
      reason: `Workflow is in terminal or unknown state "${current}".`
    };
  }
  if (expectedNext !== targetStatus) {
    return {
      valid: false,
      reason: `Invalid transition from "${current}" to "${targetStatus}". Expected "${expectedNext}".`
    };
  }

  const reqField = REQUIRED_PREREQUISITE_FIELD[targetStatus];
  if (reqField && !workflow[reqField]) {
    return {
      valid: false,
      reason: `Cannot transition to "${targetStatus}": missing prerequisite "${reqField}".`
    };
  }

  return { valid: true, previousStatus: current, nextStatus: targetStatus };
}

async function checkIdempotency(mainClient, idempotencyKey) {
  if (!idempotencyKey) return { exists: false, duplicate: false, record: null };
  const { data, error } = await mainClient
    .from('ssr_sync_outbox')
    .select('*')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  if (error || !data) {
    return { exists: false, duplicate: false, record: null };
  }
  return {
    exists: true,
    duplicate: data.status === 'SYNCED',
    record: data
  };
}

async function appendWorkflowEvent(mainClient, {
  workflowId,
  eventType,
  sourceProject,
  sourceRecordId,
  previousStatus,
  newStatus,
  performedBy,
  metadata = {}
}) {
  const row = {
    id: crypto.randomUUID(),
    workflow_id: workflowId,
    event_type: eventType,
    source_project: sourceProject,
    source_record_id: sourceRecordId ? String(sourceRecordId) : null,
    previous_status: previousStatus || null,
    new_status: newStatus,
    performed_by: performedBy || 'system',
    event_timestamp: new Date().toISOString(),
    metadata
  };
  const { data, error } = await mainClient
    .from('ssr_workflow_events')
    .insert(row)
    .select()
    .single();
  return { data, error };
}

async function upsertOutboxEvent(mainClient, {
  idempotencyKey,
  workflowId,
  sourceProject,
  targetProject = 'main',
  eventType,
  payload = {},
  status = 'PENDING',
  lastError = null,
  retryCount = 0
}) {
  const now = new Date().toISOString();
  const row = {
    idempotency_key: idempotencyKey,
    workflow_id: workflowId || null,
    source_project: sourceProject,
    target_project: targetProject,
    event_type: eventType,
    payload,
    status,
    retry_count: retryCount,
    last_error: lastError ? String(lastError).slice(0, 1000) : null,
    synced_at: status === 'SYNCED' ? now : null
  };

  const { data, error } = await mainClient
    .from('ssr_sync_outbox')
    .upsert(row, { onConflict: 'idempotency_key' })
    .select()
    .maybeSingle();

  return { data, error };
}

// ---------------------------------------------------------------------------
// Many devices at once
// ---------------------------------------------------------------------------

// The lock names used by the app for each stage endpoint.
const LOCK_STAGE = {
  'center-image': 'center_image',
  'receive-batch': 'receive_batch',
  'tag-generation': 'tag',
  'bill-generation': 'bill',
  delivery: 'delivery',
  'delivery-assay': 'delivery_assay'
};

function deviceKeyOf(req) {
  const v = req && req.headers && (req.headers['x-device-key'] || req.headers['X-Device-Key']);
  return typeof v === 'string' ? v.trim().slice(0, 80) : '';
}

// Someone else is working on this batch at this stage (their lock has not run out).
// -> { ok: true } or { ok: false, employeeName }. Without the lock table (migration 07 not
// run yet) nothing is blocked.
async function checkBatchLock(mainClient, workflowId, endpoint, deviceKey) {
  const stage = LOCK_STAGE[endpoint];
  if (!stage || !workflowId) return { ok: true };
  try {
    const { data, error } = await mainClient
      .from('ssr_batch_locks')
      .select('holder_hash, employee_name, expires_at')
      .eq('workflow_id', workflowId)
      .eq('stage', stage)
      .maybeSingle();
    if (error || !data) return { ok: true };
    const stillHeld = new Date(data.expires_at).getTime() > Date.now();
    const mine = Boolean(deviceKey) && data.holder_hash === crypto.createHash('md5').update(deviceKey).digest('hex');
    if (stillHeld && !mine) return { ok: false, employeeName: data.employee_name || 'Another employee' };
  } catch (_) {}
  return { ok: true };
}

// Bill number (BILL-0001) or gate pass number (GP-00001). The same batch always gets the same one.
async function assignDocumentNumber(mainClient, kind, workflowId, assignedBy) {
  let data = null;
  let error = null;
  try {
    ({ data, error } = await mainClient.rpc('assign_document_number', {
      p_kind: kind,
      p_workflow_id: workflowId,
      p_assigned_by: assignedBy || null
    }));
  } catch (err) {
    error = err;
  }
  if (!error && typeof data === 'string' && data) return { ok: true, number: data };
  const notSetUp = Boolean(error && (error.code === 'PGRST202' || error.code === '42883'));
  if (error) console.error('assign_document_number failed:', error.code || '', error.message || error);
  return {
    ok: false,
    code: notSetUp ? 'NUMBERS_NOT_SET_UP' : 'NUMBERS_UNAVAILABLE',
    error: notSetUp
      ? 'Bill and gate pass numbers are not set up in the database yet. Ask the administrator to run migration 07.'
      : 'Could not get a number from the cloud. Please try again.'
  };
}

// Saves the one record a batch has at a stage, without ever overwriting someone else's:
//  - nothing saved yet: insert it
//  - saved earlier by this same submission (same idempotency key): update it (a retry)
//  - saved by a submission that never finished (older than staleMs): take it over
//  - saved by another submission moments ago: refuse (two people at once)
// -> { ok: true, row } or { ok: false, busy: true } or { ok: false, error }
async function saveStageRecord(client, table, row, { staleMs = 120000 } = {}) {
  const readExisting = () => client.from(table).select('*').eq('workflow_id', row.workflow_id).maybeSingle();
  let { data: existing, error: readErr } = await readExisting();
  if (readErr) return { ok: false, error: readErr };
  if (!existing) {
    const ins = await client.from(table).insert(row).select().single();
    if (!ins.error) return { ok: true, row: ins.data };
    if (ins.error.code !== '23505') return { ok: false, error: ins.error };
    ({ data: existing } = await readExisting()); // someone else saved it a moment ago
    if (!existing) return { ok: false, error: ins.error };
  }
  const sameSubmission = Boolean(row.idempotency_key) && existing.idempotency_key === row.idempotency_key;
  const savedAt = new Date(existing.updated_at || existing.created_at || 0).getTime();
  if (!sameSubmission && Date.now() - savedAt < staleMs) return { ok: false, busy: true };
  const patch = Object.assign({}, row);
  delete patch.id; // the record keeps its own id
  const upd = await client.from(table).update(patch).eq('workflow_id', row.workflow_id).select().single();
  if (upd.error) return { ok: false, error: upd.error };
  return { ok: true, row: upd.data, resumed: true };
}

/**
 * Receive number (ASSAY-nn) and job number for one intake, given by the database one intake at
 * a time so two people can never get the same one. The same workflowId always gets the same pair.
 */
async function assignIntakeNumbers(mainClient, workflowId, assignedBy) {
  let data = null;
  let error = null;
  try {
    ({ data, error } = await mainClient.rpc('assign_intake_numbers', {
      p_workflow_id: workflowId,
      p_assigned_by: assignedBy || null
    }));
  } catch (err) {
    error = err;
  }
  if (!error && data && data.receiveNo && data.jobDocket) {
    return { ok: true, receiveNo: data.receiveNo, jobDocket: data.jobDocket };
  }
  // PGRST202 / 42883: the function is not in the database yet.
  const notSetUp = Boolean(error && (error.code === 'PGRST202' || error.code === '42883'));
  if (error) console.error('assign_intake_numbers failed:', error.code || '', error.message || error);
  return {
    ok: false,
    code: notSetUp ? 'NUMBERS_NOT_SET_UP' : 'NUMBERS_UNAVAILABLE',
    error: notSetUp
      ? 'Receive numbers are not set up in the database yet. Ask the administrator to run migration 06.'
      : 'Could not get a receive number. Please try again.'
  };
}

/**
 * Create initial central workflow in Main Supabase after Stage 1 (Assay Center Receive)
 * operational record + images are saved in Supabase 01.
 */
async function createWorkflowInMain(mainClient, {
  workflowId,
  customerId,
  customerName,
  assayReceiveRecordId,
  idempotencyKey,
  performedBy,
  metadata = {}
}) {
  const now = new Date().toISOString();

  // Record outbox PENDING first if possible
  await upsertOutboxEvent(mainClient, {
    idempotencyKey,
    workflowId,
    sourceProject: 'assay_receive',
    targetProject: 'main',
    eventType: 'WORKFLOW_CREATED',
    payload: {
      workflowId,
      customerId,
      customerName,
      assayReceiveRecordId,
      performedBy,
      metadata
    },
    status: 'PENDING'
  });

  const { data: existing } = await mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', workflowId)
    .maybeSingle();

  if (existing) {
    await upsertOutboxEvent(mainClient, {
      idempotencyKey,
      workflowId,
      sourceProject: 'assay_receive',
      targetProject: 'main',
      eventType: 'WORKFLOW_CREATED',
      payload: { workflowId, customerId, customerName, assayReceiveRecordId },
      status: 'SYNCED'
    });
    return { ok: true, workflow: existing, duplicate: true, syncStatus: 'synced' };
  }

  // Who was signed in stays in the history log only; the screens do not need it.
  const { signedInEmployeeId, ...shownMetadata } = metadata || {};
  const workflowRow = {
    id: workflowId,
    customer_id: customerId,
    customer_name: customerName,
    assay_receive_record_id: assayReceiveRecordId,
    current_stage: STATUS_TO_STAGE.PENDING_CENTER_IMAGE,
    workflow_status: 'PENDING_CENTER_IMAGE',
    // Receive number, job number, employee, purity: the screens read these back from here.
    metadata: shownMetadata,
    created_at: now,
    updated_at: now
  };

  const { data: created, error: createErr } = await mainClient
    .from('ssr_workflows')
    .insert(workflowRow)
    .select()
    .single();

  if (createErr) {
    await upsertOutboxEvent(mainClient, {
      idempotencyKey,
      workflowId,
      sourceProject: 'assay_receive',
      targetProject: 'main',
      eventType: 'WORKFLOW_CREATED',
      payload: {
        workflowId,
        customerId,
        customerName,
        assayReceiveRecordId,
        performedBy,
        metadata
      },
      status: 'FAILED',
      lastError: createErr.message
    });
    return {
      ok: false,
      syncStatus: 'sync_failed',
      error: createErr.message
    };
  }

  await appendWorkflowEvent(mainClient, {
    workflowId,
    eventType: 'ASSAY_RECEIVE_SUBMITTED',
    sourceProject: 'assay_receive',
    sourceRecordId: assayReceiveRecordId,
    previousStatus: null,
    newStatus: 'PENDING_CENTER_IMAGE',
    performedBy,
    metadata
  });

  await upsertOutboxEvent(mainClient, {
    idempotencyKey,
    workflowId,
    sourceProject: 'assay_receive',
    targetProject: 'main',
    eventType: 'WORKFLOW_CREATED',
    payload: { workflowId, customerId, customerName, assayReceiveRecordId },
    status: 'SYNCED'
  });

  require('./live').announceChange(workflowId, 'PENDING_CENTER_IMAGE'); // every open device fetches it now
  return { ok: true, workflow: created, syncStatus: 'synced' };
}

/**
 * Transition an existing workflow to targetStatus, recording immutable audit log
 * and updating ssr_sync_outbox.
 */
async function transitionWorkflow(mainClient, {
  workflowId,
  targetStatus,
  sourceProject,
  sourceRecordId,
  eventType,
  idempotencyKey,
  performedBy,
  workflowUpdates = {},
  metadata = {},
  markCompleted = false
}) {
  const { data: workflow, error: fetchErr } = await mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', workflowId)
    .maybeSingle();

  if (fetchErr) {
    await upsertOutboxEvent(mainClient, {
      idempotencyKey,
      workflowId,
      sourceProject,
      targetProject: 'main',
      eventType,
      payload: {
        workflowId,
        targetStatus,
        sourceProject,
        sourceRecordId,
        eventType,
        performedBy,
        workflowUpdates,
        metadata,
        markCompleted
      },
      status: 'FAILED',
      lastError: fetchErr.message
    });
    return {
      ok: false,
      statusCode: 502,
      syncStatus: 'sync_failed',
      error: fetchErr.message
    };
  }

  const check = validateTransition(workflow, targetStatus);
  if (!check.valid) {
    return {
      ok: false,
      statusCode: workflow ? 409 : 404,
      syncStatus: 'rejected',
      error: check.reason,
      currentStatus: workflow ? workflow.workflow_status : null
    };
  }

  const now = new Date().toISOString();
  const patch = {
    ...workflowUpdates,
    workflow_status: targetStatus,
    current_stage: STATUS_TO_STAGE[targetStatus] || workflow.current_stage,
    updated_at: now
  };
  if (markCompleted || targetStatus === 'COMPLETED') {
    patch.completed_at = now;
  }

  const { data: updated, error: updateErr } = await mainClient
    .from('ssr_workflows')
    .update(patch)
    .eq('id', workflowId)
    .eq('workflow_status', check.previousStatus)
    .select()
    .single();

  if (updateErr || !updated) {
    const errMsg = (updateErr && updateErr.message) || 'Concurrent workflow update conflict';
    await upsertOutboxEvent(mainClient, {
      idempotencyKey,
      workflowId,
      sourceProject,
      targetProject: 'main',
      eventType,
      payload: {
        workflowId,
        targetStatus,
        sourceProject,
        sourceRecordId,
        eventType,
        performedBy,
        workflowUpdates,
        metadata,
        markCompleted
      },
      status: 'FAILED',
      lastError: errMsg
    });
    return {
      ok: false,
      statusCode: 409,
      syncStatus: 'sync_failed',
      error: errMsg
    };
  }

  await appendWorkflowEvent(mainClient, {
    workflowId,
    eventType,
    sourceProject,
    sourceRecordId,
    previousStatus: check.previousStatus,
    newStatus: targetStatus,
    performedBy,
    metadata
  });

  await upsertOutboxEvent(mainClient, {
    idempotencyKey,
    workflowId,
    sourceProject,
    targetProject: 'main',
    eventType,
    payload: { workflowId, targetStatus, sourceRecordId },
    status: 'SYNCED'
  });

  require('./live').announceChange(workflowId, targetStatus); // every open device fetches it now
  return {
    ok: true,
    workflow: updated,
    previousStatus: check.previousStatus,
    newStatus: targetStatus,
    syncStatus: 'synced'
  };
}

/**
 * Retry a PENDING or FAILED ssr_sync_outbox item from the Admin Monitor.
 */
async function retryOutboxItem(mainClient, outboxId, performedBy) {
  const { data: item, error: findErr } = await mainClient
    .from('ssr_sync_outbox')
    .select('*')
    .eq('id', outboxId)
    .maybeSingle();

  if (findErr || !item) {
    return { ok: false, statusCode: 404, error: 'Outbox item not found.' };
  }

  if (item.status === 'SYNCED') {
    return { ok: true, alreadySynced: true, item };
  }

  const nextRetryCount = (Number(item.retry_count) || 0) + 1;
  const payload = item.payload || {};

  let result;
  if (item.event_type === 'WORKFLOW_CREATED') {
    result = await createWorkflowInMain(mainClient, {
      workflowId: payload.workflowId || item.workflow_id,
      customerId: payload.customerId,
      customerName: payload.customerName,
      assayReceiveRecordId: payload.assayReceiveRecordId,
      idempotencyKey: item.idempotency_key,
      performedBy: payload.performedBy || performedBy,
      metadata: { ...(payload.metadata || {}), retriedBy: performedBy }
    });
  } else if (payload.targetStatus) {
    result = await transitionWorkflow(mainClient, {
      workflowId: payload.workflowId || item.workflow_id,
      targetStatus: payload.targetStatus,
      sourceProject: payload.sourceProject || item.source_project,
      sourceRecordId: payload.sourceRecordId,
      eventType: payload.eventType || item.event_type,
      idempotencyKey: item.idempotency_key,
      performedBy: payload.performedBy || performedBy,
      workflowUpdates: payload.workflowUpdates || {},
      metadata: { ...(payload.metadata || {}), retriedBy: performedBy },
      markCompleted: Boolean(payload.markCompleted)
    });
  } else {
    return { ok: false, statusCode: 400, error: 'Outbox payload cannot be automatically retried.' };
  }

  if (!result.ok) {
    await mainClient
      .from('ssr_sync_outbox')
      .update({
        status: 'FAILED',
        retry_count: nextRetryCount,
        last_error: result.error || 'Retry failed'
      })
      .eq('id', outboxId);
    return { ok: false, statusCode: result.statusCode || 502, error: result.error, retryCount: nextRetryCount };
  }

  await mainClient
    .from('ssr_sync_outbox')
    .update({
      status: 'SYNCED',
      retry_count: nextRetryCount,
      last_error: null,
      synced_at: new Date().toISOString()
    })
    .eq('id', outboxId);

  return { ok: true, workflow: result.workflow, retryCount: nextRetryCount };
}

module.exports = {
  WORKFLOW_STATUSES,
  VALID_TRANSITIONS,
  REQUIRED_PREREQUISITE_FIELD,
  STATUS_TO_STAGE,
  generateIdempotencyKey,
  validateTransition,
  checkIdempotency,
  appendWorkflowEvent,
  upsertOutboxEvent,
  assignIntakeNumbers,
  assignDocumentNumber,
  checkBatchLock,
  deviceKeyOf,
  saveStageRecord,
  LOCK_STAGE,
  createWorkflowInMain,
  transitionWorkflow,
  retryOutboxItem
};
