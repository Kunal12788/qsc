// api/stages/delivery.js
// Stage 6: DELIVERY
// GET: Fetch eligible workflows (PENDING_DELIVERY) enriched with bill details.
// POST: Save delivery verification in Supabase 03 (delivery_verifications + private bucket delivery-images)
//       and transition Main ssr_workflows PENDING_DELIVERY -> DELIVERY_VERIFIED.

const crypto = require('crypto');
const {
  setCorsHeaders,
  authenticateAndAuthorize,
  requireFields,
  sanitizeString,
  isValidUuid
} = require('../../_lib/auth');
const {
  generateIdempotencyKey,
  checkIdempotency,
  transitionWorkflow,
  checkBatchLock,
  deviceKeyOf,
  saveStageRecord,
  assignDocumentNumber
} = require('../../_lib/workflow-engine');
const { releaseTraySpaces } = require('../../_lib/trays');
const { ensureOperationalClient, uploadStageImages } = require('../../_lib/stage-utils');
const { stageEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');

const BUCKET = 'delivery-images';

const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'delivery');
  if (!auth.ok) return;

  // Typing an employee ID shows that employee's name (ID sent in the body only)
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, auth.mainClient, req.body.employeeId);
  }

  if (req.method === 'GET') {
    const { data: workflows, error } = await auth.mainClient
      .from('ssr_workflows')
      .select('*')
      .eq('workflow_status', 'PENDING_DELIVERY')
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch Delivery queue.' });
    }

    const items = workflows || [];
    const billIds = items.map((w) => w.bill_id).filter(Boolean);
    let billMap = {};
    if (billIds.length > 0) {
      const { data: bills } = await auth.mainClient
        .from('bills')
        .select('*')
        .in('id', billIds);
      if (Array.isArray(bills)) {
        for (const b of bills) billMap[b.id] = b;
      }
    }

    const queue = items.map((wf) => ({
      workflow: wf,
      bill: billMap[wf.bill_id] || null
    }));

    return res.status(200).json({ queue });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const op03 = ensureOperationalClient(res, 'delivery');
  if (!op03.ok) return;

  const body = req.body || {};

  // Delivery photos go up one at a time first (one request with every photo would be too big)
  if (String(body.action || '').toUpperCase() === 'UPLOAD_IMAGES') {
    if (!body.workflowId || !isValidUuid(body.workflowId)) return res.status(400).json({ error: 'Valid workflowId UUID is required.' });
    const imgs = body.dataUrl ? [{ dataUrl: body.dataUrl, fileName: body.fileName || 'delivery.jpg' }] : [];
    if (!imgs.length) return res.status(400).json({ error: 'No image data provided.' });
    const up = await uploadStageImages(op03.client, BUCKET, body.workflowId, sanitizeString(body.customerId, 100) || 'cust', imgs);
    if (!up.paths.length) return res.status(502).json({ error: 'Failed to upload the delivery photo.', details: up.failed });
    return res.status(200).json({ ok: true, path: up.paths[0] });
  }

  const missing = requireFields(body, ['workflowId']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!isValidUuid(body.workflowId)) {
    return res.status(400).json({ error: 'Invalid workflowId UUID.' });
  }

  const idempotencyKey = sanitizeString(
    body.idempotencyKey || body.idempotency_key || req.headers['x-idempotency-key'],
    128
  ) || generateIdempotencyKey('delivery');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: body.workflowId,
      message: 'Delivery verification already processed.'
    });
  }

  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) return res.status(502).json({ error: wfErr.message });
  if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
  if (wf.workflow_status !== 'PENDING_DELIVERY') {
    return res.status(409).json({
      error: `Cannot verify delivery: workflow is "${wf.workflow_status}", expected "PENDING_DELIVERY".`
    });
  }
  if (!wf.bill_id) {
    return res.status(409).json({ error: 'Submitted bill is required before delivery verification.' });
  }

  // The employee who typed their Employee ID before saving
  const who = await stageEmployee(auth.mainClient, body, auth);
  if (who.error) return res.status(who.status).json({ error: who.error, code: who.code });
  const byName = (who.employee && who.employee.name) || null;
  const byId = (who.employee && who.employee.id) || null;

  // The final confirm needs the code emailed to the employee on it (checked before anything is saved)
  if (!requireActionCode(req, res, auth, { action: 'DELIVERY', employeeId: byId, ref: body.workflowId })) return;

  // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'delivery', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }

  // The gate pass number comes from the cloud: GP-00001, GP-00002 … never the same twice.
  const gate = await assignDocumentNumber(auth.mainClient, 'gate_pass', wf.id, auth.profile.email || auth.user.id);
  if (!gate.ok) return res.status(503).json({ error: gate.error, code: gate.code });

  // Upload delivery images (if captured) to Supabase 03 private bucket
  let imagePaths = Array.isArray(body.deliveryImagePaths || body.imagePaths) ? (body.deliveryImagePaths || body.imagePaths).map((p) => sanitizeString(p, 500)).filter(Boolean) : [];
  if (Array.isArray(body.images) && body.images.length > 0) {
    const uploadRes = await uploadStageImages(op03.client, BUCKET, wf.id, wf.customer_id, body.images);
    if (uploadRes.failed.length > 0 && uploadRes.paths.length === 0) {
      return res.status(502).json({
        error: 'Failed to upload delivery images to Supabase 03 storage.',
        details: uploadRes.failed
      });
    }
    imagePaths = imagePaths.concat(uploadRes.paths);
  }

  const now = new Date().toISOString();
  const deliveryVerifId = crypto.randomUUID();
  const verifRow = {
    id: deliveryVerifId,
    workflow_id: wf.id,
    idempotency_key: idempotencyKey,
    customer_id: wf.customer_id,
    customer_name: wf.customer_name,
    bill_id: wf.bill_id,
    bill_no: sanitizeString(body.billNo || body.bill_no, 100) || null,
    job_docket: sanitizeString(body.jobDocket || wf.receive_batch_id, 2000) || null,
    article_references: Array.isArray(body.articleReferences) ? body.articleReferences : [],
    delivery_details: {
      collectorId: sanitizeString(body.collectorId, 100) || null,
      releasedBy: (who.typed && byName) || sanitizeString(body.releasedBy, 150) || null,
      sealNo: sanitizeString(body.sealNo, 100) || null
    },
    recipient_name: sanitizeString(body.recipientName || body.collectorName, 150) || null,
    recipient_phone: sanitizeString(body.recipientPhone, 50) || null,
    gatepass_number: gate.number,
    delivery_image_paths: imagePaths,
    verification_status: 'DELIVERY_VERIFIED',
    verified_by: auth.profile.email || auth.user.id,
    delivery_date: sanitizeString(body.deliveryDate, 30) || now.slice(0, 10),
    delivery_time: sanitizeString(body.deliveryTime, 30) || now.slice(11, 19),
    submitted_at: now
  };

  const saved = await saveStageRecord(op03.client, 'delivery_verifications', verifRow);
  if (saved.busy) return res.status(409).json({ error: 'Another device is saving this batch right now. Wait a moment and look again.', code: 'BUSY' });
  const savedVerif = saved.row;
  const saveErr = saved.ok ? null : saved.error;

  if (saveErr) {
    return res.status(502).json({
      error: saveErr.message || 'Failed to save Delivery verification in Supabase 03.',
      code: 'OPERATIONAL_SAVE_FAILED'
    });
  }

  const transRes = await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'DELIVERY_VERIFIED',
    sourceProject: 'delivery',
    sourceRecordId: savedVerif.id,
    eventType: 'DELIVERY_VERIFIED',
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      delivery_record_id: savedVerif.id,
      metadata: Object.assign({}, wf.metadata || {}, { delivery: {
        gatePassNo: gate.number,
        collector: verifRow.recipient_name,
        collectorId: verifRow.delivery_details.collectorId,
        releasedBy: verifRow.delivery_details.releasedBy,
        sealNo: verifRow.delivery_details.sealNo,
        photoCount: imagePaths.length,
        dispatchedAt: now,
        employeeName: byName,
        employeeId: byId
      } })
    },
    metadata: {
      billId: wf.bill_id,
      gatepassNumber: verifRow.gatepass_number,
      imageCount: imagePaths.length
    }
  });

  if (!transRes.ok) {
    const status = transRes.syncStatus === 'rejected' ? (transRes.statusCode || 409) : 202;
    return res.status(status).json({
      ok: transRes.syncStatus !== 'rejected',
      syncStatus: transRes.syncStatus === 'rejected' ? 'rejected' : 'saved_sync_pending',
      workflowId: wf.id,
      gatePassNo: gate.number,
      verification: savedVerif,
      error: transRes.error
    });
  }

  // The articles have left the vault: their tray spaces are free for the next batch
  await releaseTraySpaces(auth.mainClient, wf.id);

  return res.status(200).json({
    ok: true,
    syncStatus: 'synced',
    workflowId: wf.id,
    gatePassNo: gate.number,
    verification: savedVerif,
    workflow: transRes.workflow
  });
};
