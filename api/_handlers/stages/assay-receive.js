// api/stages/assay-receive.js
// Stage 1: ASSAY CENTER RECEIVE
// Operational DB: Supabase 01 (assay_receive_records + private bucket assay-receive-images)
// Central Sync: Main Supabase (ssr_workflows created as PENDING_CENTER_IMAGE + customers upsert)

const crypto = require('crypto');
const {
  setCorsHeaders,
  authenticateAndAuthorize,
  requireFields,
  sanitizeString,
  parseNonNegativeNumber,
  isValidUuid
} = require('../../_lib/auth');
const {
  generateIdempotencyKey,
  checkIdempotency,
  createWorkflowInMain,
  upsertOutboxEvent
} = require('../../_lib/workflow-engine');
const { ensureOperationalClient, uploadStageImages, getQueryParam } = require('../../_lib/stage-utils');
const { normalizeEmployeeId, isValidEmployeeId } = require('../../_lib/staff-session');

const BUCKET = 'assay-receive-images';

// The name of an active employee, from the employee list the super admin keeps.
// { ok: true, employee } | { ok: false, notFound: true } | { ok: false, error }
async function findActiveEmployee(mainClient, employeeId) {
  const id = normalizeEmployeeId(employeeId);
  if (!isValidEmployeeId(id)) return { ok: false, notFound: true };
  try {
    const { data, error } = await mainClient
      .from('staff_employees')
      .select('employee_id, full_name, active')
      .eq('employee_id', id)
      .maybeSingle();
    if (error) return { ok: false, error: error.message || 'lookup failed' };
    if (!data || data.active === false) return { ok: false, notFound: true };
    return { ok: true, employee: { id: data.employee_id, name: data.full_name || '' } };
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'lookup failed' };
  }
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'assay-receive');
  if (!auth.ok) return;

  // Intake form: typing an employee ID shows that employee's name. Only the name goes back,
  // and the ID travels in the request body (never in the address).
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    const found = await findActiveEmployee(auth.mainClient, req.body.employeeId);
    if (found.ok) return res.status(200).json({ ok: true, employee: found.employee });
    if (found.notFound) {
      return res.status(404).json({ error: 'No active employee has this ID.', code: 'EMPLOYEE_NOT_FOUND' });
    }
    return res.status(502).json({ error: 'Could not check the employee ID. Try again.', code: 'EMPLOYEE_LOOKUP_FAILED' });
  }

  const op = ensureOperationalClient(res, 'assayReceive');
  if (!op.ok) return;

  // Intake photos are sent one (or a few) at a time before the intake itself: one request
  // carrying every photo would go over the hosting size limit once there are many photos.
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'UPLOAD_IMAGES') {
    const upBody = req.body;
    if (!upBody.workflowId || !isValidUuid(upBody.workflowId)) {
      return res.status(400).json({ error: 'Valid workflowId UUID is required.' });
    }
    const imgs = Array.isArray(upBody.images)
      ? upBody.images.slice(0, 5)
      : (upBody.dataUrl ? [{ dataUrl: upBody.dataUrl, fileName: upBody.fileName || 'intake.jpg' }] : []);
    if (!imgs.length) return res.status(400).json({ error: 'No image data provided.' });
    const uploadCustomerId = sanitizeString(upBody.customerId, 100) || 'cust';
    const uploaded = await uploadStageImages(op.client, BUCKET, upBody.workflowId, uploadCustomerId, imgs);
    if (uploaded.failed.length > 0 && uploaded.paths.length === 0) {
      return res.status(502).json({ error: 'Failed to upload the intake photo.', details: uploaded.failed });
    }
    return res.status(200).json({ ok: true, path: uploaded.paths[0] || null, paths: uploaded.paths, failed: uploaded.failed.length });
  }

  if (req.method === 'GET') {
    const workflowId = getQueryParam(req, 'workflowId');
    let query = op.client
      .from('assay_receive_records')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (workflowId) {
      if (!isValidUuid(workflowId)) {
        return res.status(400).json({ error: 'Invalid workflowId UUID.' });
      }
      query = query.eq('workflow_id', workflowId);
    }

    const { data, error } = await query;
    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch assay receive records.' });
    }
    return res.status(200).json({ records: data || [] });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body || {};
  const missing = requireFields(body, ['customerName']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  const idempotencyKey = sanitizeString(
    body.idempotencyKey || body.idempotency_key || req.headers['x-idempotency-key'],
    128
  ) || generateIdempotencyKey('assay-receive');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: dup.record.workflow_id,
      message: 'Assay Center Receive submission already processed.'
    });
  }

  const workflowId = (body.workflowId && isValidUuid(body.workflowId))
    ? body.workflowId
    : crypto.randomUUID();
  const customerId = sanitizeString(body.customerId || body.customer_id, 100) || `CUST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const customerName = sanitizeString(body.customerName || body.customer_name, 200);
  const action = sanitizeString(body.action, 20).toUpperCase() === 'SAVE' ? 'DRAFT' : 'SUBMITTED';
  const now = new Date().toISOString();

  // The employee typed on the intake form must be on the employee list; their name comes from there.
  const typedEmployeeId = sanitizeString(body.employeeId || body.employee_id, 32);
  let intakeEmployee = null;
  if (typedEmployeeId) {
    const found = await findActiveEmployee(auth.mainClient, typedEmployeeId);
    if (found.notFound) {
      return res.status(400).json({ error: 'The employee ID on this intake is not on the employee list.', code: 'EMPLOYEE_NOT_FOUND' });
    }
    intakeEmployee = found.ok
      ? found.employee
      : { id: normalizeEmployeeId(typedEmployeeId), name: '' }; // list unreachable: keep the typed ID
  }

  // 1. Upload images to Supabase 01 private storage bucket
  let imagePaths = Array.isArray(body.imagePaths) ? body.imagePaths.map((p) => sanitizeString(p, 500)).filter(Boolean) : [];
  if (Array.isArray(body.images) && body.images.length > 0) {
    const uploadRes = await uploadStageImages(op.client, BUCKET, workflowId, customerId, body.images);
    if (uploadRes.failed.length > 0 && uploadRes.paths.length === 0) {
      return res.status(502).json({
        error: 'Failed to upload captured images to Supabase 01 storage.',
        details: uploadRes.failed
      });
    }
    imagePaths = imagePaths.concat(uploadRes.paths);
  }

  // 2. Save operational record in Supabase 01
  const recordId = (body.recordId && isValidUuid(body.recordId)) ? body.recordId : crypto.randomUUID();
  const operationalRow = {
    id: recordId,
    workflow_id: workflowId,
    idempotency_key: idempotencyKey,
    customer_id: customerId,
    customer_name: customerName,
    customer_phone: sanitizeString(body.customerPhone || body.customer_phone, 50),
    customer_bis: sanitizeString(body.customerBis || body.customer_bis, 100),
    customer_gst: sanitizeString(body.customerGst || body.customer_gst, 50),
    customer_address: sanitizeString(body.customerAddress || body.customer_address, 400),
    receive_date: sanitizeString(body.receiveDate || body.date, 30) || now.slice(0, 10),
    receive_time: sanitizeString(body.receiveTime || body.time, 30) || now.slice(11, 19),
    article_details: Array.isArray(body.articleDetails) ? body.articleDetails : (body.articleDetails ? [body.articleDetails] : []),
    metal: sanitizeString(body.metal, 30) || 'Gold',
    total_pcs: Math.floor(parseNonNegativeNumber(body.totalPcs || body.pcs, 0)),
    gross_wt: parseNonNegativeNumber(body.grossWt || body.gross_wt, 0),
    net_wt: parseNonNegativeNumber(body.netWt || body.net_wt, 0),
    image_paths: imagePaths,
    status: action,
    submitted_by: auth.user.id,
    submitted_at: action === 'SUBMITTED' ? now : null,
    created_by: auth.user.id
  };

  const { data: opRecord, error: opErr } = await op.client
    .from('assay_receive_records')
    .upsert(operationalRow, { onConflict: 'workflow_id' })
    .select()
    .single();

  if (opErr) {
    return res.status(502).json({
      error: opErr.message || 'Failed to save Assay Center Receive record in Supabase 01.',
      code: 'OPERATIONAL_SAVE_FAILED'
    });
  }

  // Draft save does not create/advance central workflow to PENDING_CENTER_IMAGE
  if (action === 'DRAFT') {
    return res.status(200).json({
      ok: true,
      syncStatus: 'draft_saved',
      workflowId,
      record: opRecord
    });
  }

  // 3. Ensure customer reference exists in Main Supabase (non-destructive upsert)
  try {
    await auth.mainClient.from('customers').upsert({
      id: customerId,
      name: customerName,
      mobile: operationalRow.customer_phone || null,
      bis: operationalRow.customer_bis || null,
      gst: operationalRow.customer_gst || null,
      address: operationalRow.customer_address || null,
      workflow_id: workflowId,
      idempotency_key: idempotencyKey
    }, { onConflict: 'id' });
  } catch (_) {
    // Non-fatal if customer already exists
  }

  // 4. Create central workflow in Main Supabase with status PENDING_CENTER_IMAGE
  const syncRes = await createWorkflowInMain(auth.mainClient, {
    workflowId,
    customerId,
    customerName,
    assayReceiveRecordId: opRecord.id,
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    metadata: {
      jobDocket: sanitizeString(body.jobDocket || body.job_docket, 64) || undefined,
      reqNo: sanitizeString(body.reqNo || body.req_no, 64) || undefined,
      receiveNo: sanitizeString(body.receiveNo || body.receive_no, 32) || undefined,
      purity: sanitizeString(body.purity, 40) || undefined,
      // Who registered the intake (typed on the form, checked above) and who was signed in.
      employeeId: (intakeEmployee && intakeEmployee.id) || (auth.employee && auth.employee.id) || undefined,
      employeeName: (intakeEmployee && intakeEmployee.name) || (!intakeEmployee && auth.employee && auth.employee.name) || undefined,
      signedInEmployeeId: (auth.employee && auth.employee.id) || undefined,
      totalPcs: operationalRow.total_pcs,
      grossWt: operationalRow.gross_wt,
      netWt: operationalRow.net_wt,
      imageCount: imagePaths.length
    }
  });

  if (!syncRes.ok) {
    // Operational record is saved in Supabase 01; keep outbox event for retry
    await upsertOutboxEvent(auth.mainClient, {
      idempotencyKey,
      workflowId,
      sourceProject: 'assay_receive',
      targetProject: 'main',
      eventType: 'WORKFLOW_CREATED',
      payload: {
        workflowId,
        customerId,
        customerName,
        assayReceiveRecordId: opRecord.id,
        performedBy: auth.profile.email || auth.user.id
      },
      status: 'FAILED',
      lastError: syncRes.error
    });

    return res.status(202).json({
      ok: true,
      syncStatus: 'saved_sync_pending',
      workflowId,
      record: opRecord,
      warning: 'Assay Center Receive saved in Supabase 01, but Main Supabase sync failed and is queued for retry.',
      syncError: syncRes.error
    });
  }

  // Mark operational record SYNCED
  await op.client
    .from('assay_receive_records')
    .update({ status: 'SYNCED' })
    .eq('id', opRecord.id);

  return res.status(201).json({
    ok: true,
    syncStatus: 'synced',
    workflowId,
    record: { ...opRecord, status: 'SYNCED' },
    workflow: syncRes.workflow
  });
};
