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
  transitionWorkflow
} = require('../../_lib/workflow-engine');
const { ensureOperationalClient, uploadStageImages } = require('../../_lib/stage-utils');

const BUCKET = 'delivery-images';

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'delivery');
  if (!auth.ok) return;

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

  // Upload delivery images (if captured) to Supabase 03 private bucket
  let imagePaths = Array.isArray(body.deliveryImagePaths) ? body.deliveryImagePaths.map((p) => sanitizeString(p, 500)).filter(Boolean) : [];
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
    delivery_details: body.deliveryDetails && typeof body.deliveryDetails === 'object' ? body.deliveryDetails : {},
    recipient_name: sanitizeString(body.recipientName, 150) || null,
    recipient_phone: sanitizeString(body.recipientPhone, 50) || null,
    gatepass_number: sanitizeString(body.gatepassNumber, 100) || null,
    delivery_image_paths: imagePaths,
    verification_status: 'DELIVERY_VERIFIED',
    verified_by: auth.profile.email || auth.user.id,
    delivery_date: sanitizeString(body.deliveryDate, 30) || now.slice(0, 10),
    delivery_time: sanitizeString(body.deliveryTime, 30) || now.slice(11, 19),
    submitted_at: now
  };

  const { data: savedVerif, error: saveErr } = await op03.client
    .from('delivery_verifications')
    .upsert(verifRow, { onConflict: 'workflow_id' })
    .select()
    .single();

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
      delivery_record_id: savedVerif.id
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
      verification: savedVerif,
      error: transRes.error
    });
  }

  return res.status(200).json({
    ok: true,
    syncStatus: 'synced',
    workflowId: wf.id,
    verification: savedVerif,
    workflow: transRes.workflow
  });
};
