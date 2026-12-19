// api/stages/delivery-assay.js
// Stage 7: DELIVERY (ASSAY CENTER)
// GET: Fetch eligible workflows (DELIVERY_VERIFIED) enriched with bill & Supabase 03 delivery details.
// POST: Save final verification in Supabase 04 (delivery_assay_verifications + private bucket delivery-assay-images)
//       and transition Main ssr_workflows DELIVERY_VERIFIED -> COMPLETED with completed_at.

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
const { ensureOperationalClient, uploadStageImages } = require('../../_lib/stage-utils');
const { stageEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');

const BUCKET = 'delivery-assay-images';

const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'delivery-assay');
  if (!auth.ok) return;

  // Typing an employee ID shows that employee's name (ID sent in the body only)
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, auth.mainClient, req.body.employeeId);
  }

  if (req.method === 'GET') {
    const { data: workflows, error } = await auth.mainClient
      .from('ssr_workflows')
      .select('*')
      .eq('workflow_status', 'DELIVERY_VERIFIED')
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch Delivery (Assay Center) queue.' });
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

    const op03 = ensureOperationalClient({ status: () => ({ json: () => {} }) }, 'delivery');
    let delivMap = {};
    if (op03.ok && items.length > 0) {
      const wfIds = items.map((w) => w.id);
      const { data: delivRows } = await op03.client
        .from('delivery_verifications')
        .select('*')
        .in('workflow_id', wfIds);
      if (Array.isArray(delivRows)) {
        for (const d of delivRows) delivMap[d.workflow_id] = d;
      }
    }

    const queue = items.map((wf) => ({
      workflow: wf,
      bill: billMap[wf.bill_id] || null,
      deliveryVerification: delivMap[wf.id] || null
    }));

    return res.status(200).json({ queue });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const op04 = ensureOperationalClient(res, 'deliveryAssay');
  if (!op04.ok) return;

  const body = req.body || {};

  // Piece photos go up one at a time first (one request with every photo would be too big)
  if (String(body.action || '').toUpperCase() === 'UPLOAD_IMAGES') {
    if (!body.workflowId || !isValidUuid(body.workflowId)) return res.status(400).json({ error: 'Valid workflowId UUID is required.' });
    const imgs = body.dataUrl ? [{ dataUrl: body.dataUrl, fileName: body.fileName || 'piece.jpg' }] : [];
    if (!imgs.length) return res.status(400).json({ error: 'No image data provided.' });
    const up = await uploadStageImages(op04.client, BUCKET, body.workflowId, sanitizeString(body.customerId, 100) || 'cust', imgs);
    if (!up.paths.length) return res.status(502).json({ error: 'Failed to upload the piece photo.', details: up.failed });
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
  ) || generateIdempotencyKey('delivery-assay');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: body.workflowId,
      message: 'Final Delivery (Assay Center) verification already processed.'
    });
  }

  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) return res.status(502).json({ error: wfErr.message });
  if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
  if (wf.workflow_status !== 'DELIVERY_VERIFIED') {
    return res.status(409).json({
      error: `Cannot complete workflow: status is "${wf.workflow_status}", expected "DELIVERY_VERIFIED".`
    });
  }
  if (!wf.delivery_record_id || !wf.bill_id) {
    return res.status(409).json({
      error: 'Cannot mark COMPLETED: missing Stage 6 delivery_record_id or Stage 5 bill_id.'
    });
  }

  // The employee who typed their Employee ID before saving
  const who = await stageEmployee(auth.mainClient, body, auth);
  if (who.error) return res.status(who.status).json({ error: who.error, code: who.code });
  const byName = (who.employee && who.employee.name) || null;
  const byId = (who.employee && who.employee.id) || null;

  // The final confirm needs the code emailed to the employee on it (checked before anything is saved)
  if (!requireActionCode(req, res, auth, { action: 'DELIVERY_ASSAY', employeeId: byId, ref: body.workflowId })) return;

  // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'delivery-assay', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }

  let imagePaths = Array.isArray(body.deliveryAssayImagePaths || body.imagePaths) ? (body.deliveryAssayImagePaths || body.imagePaths).map((p) => sanitizeString(p, 500)).filter(Boolean) : [];
  if (Array.isArray(body.images) && body.images.length > 0) {
    const uploadRes = await uploadStageImages(op04.client, BUCKET, wf.id, wf.customer_id, body.images);
    if (uploadRes.failed.length > 0 && uploadRes.paths.length === 0) {
      return res.status(502).json({
        error: 'Failed to upload final verification images to Supabase 04 storage.',
        details: uploadRes.failed
      });
    }
    imagePaths = imagePaths.concat(uploadRes.paths);
  }

  const now = new Date().toISOString();
  const finalVerifId = crypto.randomUUID();
  const verifRow = {
    id: finalVerifId,
    workflow_id: wf.id,
    idempotency_key: idempotencyKey,
    customer_id: wf.customer_id,
    customer_name: wf.customer_name,
    bill_id: wf.bill_id,
    bill_no: sanitizeString(body.billNo || body.bill_no, 100) || null,
    delivery_verification_id: wf.delivery_record_id,
    final_verification_details: body.finalVerificationDetails && typeof body.finalVerificationDetails === 'object'
      ? body.finalVerificationDetails
      : {},
    image_refs: Array.isArray(body.imageRefs) ? body.imageRefs : [],
    delivery_assay_image_paths: imagePaths,
    verification_status: 'COMPLETED',
    verified_by: auth.profile.email || auth.user.id,
    submitted_at: now,
    completed_at: now
  };

  const saved = await saveStageRecord(op04.client, 'delivery_assay_verifications', verifRow);
  if (saved.busy) return res.status(409).json({ error: 'Another device is saving this batch right now. Wait a moment and look again.', code: 'BUSY' });
  const savedFinal = saved.row;
  const saveErr = saved.ok ? null : saved.error;

  if (saveErr) {
    return res.status(502).json({
      error: saveErr.message || 'Failed to save final verification in Supabase 04.',
      code: 'OPERATIONAL_SAVE_FAILED'
    });
  }

  const transRes = await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'COMPLETED',
    sourceProject: 'delivery_assay',
    sourceRecordId: savedFinal.id,
    eventType: 'WORKFLOW_COMPLETED',
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      delivery_assay_record_id: savedFinal.id,
      metadata: Object.assign({}, wf.metadata || {}, { final: {
        verifiedPieces: Array.isArray(body.verifiedPieces) ? body.verifiedPieces.length : (Number(body.verifiedPieces) || null),
        totalPieces: Number(body.totalPieces) || null,
        photoCount: imagePaths.length,
        completedAt: now,
        employeeName: byName,
        employeeId: byId
      } })
    },
    metadata: {
      billId: wf.bill_id,
      deliveryVerificationId: wf.delivery_record_id,
      imageCount: imagePaths.length
    },
    markCompleted: true
  });

  if (!transRes.ok) {
    const status = transRes.syncStatus === 'rejected' ? (transRes.statusCode || 409) : 202;
    return res.status(status).json({
      ok: transRes.syncStatus !== 'rejected',
      syncStatus: transRes.syncStatus === 'rejected' ? 'rejected' : 'saved_sync_pending',
      workflowId: wf.id,
      verification: savedFinal,
      error: transRes.error
    });
  }

  return res.status(200).json({
    ok: true,
    syncStatus: 'synced',
    workflowId: wf.id,
    verification: savedFinal,
    workflow: transRes.workflow
  });
};
