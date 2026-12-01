// api/stages/center-image.js
// Stage 2: CENTER IMAGE
// GET: Fetch eligible workflows (PENDING_CENTER_IMAGE) enriched with Supabase 01 record & image paths.
// POST: Save verification record in Supabase 02 (center_image_verifications) & transition to IMAGE_VERIFIED.

const crypto = require('crypto');
const {
  setCorsHeaders,
  authenticateAndAuthorize,
  requireFields,
  sanitizeString,
  isValidUuid
} = require('../_lib/auth');
const {
  generateIdempotencyKey,
  checkIdempotency,
  transitionWorkflow
} = require('../_lib/workflow-engine');
const { ensureOperationalClient } = require('../_lib/stage-utils');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'center-image');
  if (!auth.ok) return;

  if (req.method === 'GET') {
    const { data: workflows, error } = await auth.mainClient
      .from('ssr_workflows')
      .select('*')
      .eq('workflow_status', 'PENDING_CENTER_IMAGE')
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch Center Image queue.' });
    }

    const items = workflows || [];
    // Enrich with Supabase 01 records (image_paths, customer details) if configured
    const op01 = ensureOperationalClient({ status: () => ({ json: () => {} }) }, 'assayReceive');
    let receiveByWorkflow = {};
    if (op01.ok && items.length > 0) {
      const wfIds = items.map((w) => w.id);
      const { data: recRows } = await op01.client
        .from('assay_receive_records')
        .select('*')
        .in('workflow_id', wfIds);
      if (Array.isArray(recRows)) {
        for (const r of recRows) {
          receiveByWorkflow[r.workflow_id] = r;
        }
      }
    }

    const queue = items.map((wf) => ({
      workflow: wf,
      assayReceiveRecord: receiveByWorkflow[wf.id] || null
    }));

    return res.status(200).json({ queue });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const op02 = ensureOperationalClient(res, 'centerImage');
  if (!op02.ok) return;

  const body = req.body || {};
  const missing = requireFields(body, ['workflowId', 'selectedImageRef']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!isValidUuid(body.workflowId)) {
    return res.status(400).json({ error: 'Invalid workflowId UUID.' });
  }

  const idempotencyKey = sanitizeString(
    body.idempotencyKey || body.idempotency_key || req.headers['x-idempotency-key'],
    128
  ) || generateIdempotencyKey('center-image');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: body.workflowId,
      message: 'Center Image verification already processed.'
    });
  }

  // Verify workflow is in PENDING_CENTER_IMAGE before saving verification
  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) {
    return res.status(502).json({ error: wfErr.message || 'Failed to read workflow.' });
  }
  if (!wf) {
    return res.status(404).json({ error: 'Workflow not found.' });
  }
  if (wf.workflow_status !== 'PENDING_CENTER_IMAGE') {
    return res.status(409).json({
      error: `Workflow is in "${wf.workflow_status}" state, expected "PENDING_CENTER_IMAGE".`
    });
  }
  if (!wf.assay_receive_record_id) {
    return res.status(409).json({ error: 'Missing Stage 1 assay_receive_record_id prerequisite.' });
  }

  const now = new Date().toISOString();
  const verificationId = crypto.randomUUID();
  const verifRow = {
    id: verificationId,
    workflow_id: wf.id,
    idempotency_key: idempotencyKey,
    assay_receive_record_id: wf.assay_receive_record_id,
    customer_id: wf.customer_id,
    customer_name: wf.customer_name,
    customer_details: body.customerDetails && typeof body.customerDetails === 'object' ? body.customerDetails : {},
    original_image_refs: Array.isArray(body.originalImageRefs) ? body.originalImageRefs : [],
    selected_image_ref: sanitizeString(body.selectedImageRef, 500),
    verification_notes: sanitizeString(body.verificationNotes, 1000),
    verification_status: 'VERIFIED',
    verified_by: auth.profile.email || auth.user.id,
    verified_at: now,
    submitted_at: now
  };

  const { data: savedVerif, error: saveErr } = await op02.client
    .from('center_image_verifications')
    .upsert(verifRow, { onConflict: 'workflow_id' })
    .select()
    .single();

  if (saveErr) {
    return res.status(502).json({
      error: saveErr.message || 'Failed to save Center Image verification in Supabase 02.',
      code: 'OPERATIONAL_SAVE_FAILED'
    });
  }

  const transRes = await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'IMAGE_VERIFIED',
    sourceProject: 'center_image',
    sourceRecordId: savedVerif.id,
    eventType: 'CENTER_IMAGE_VERIFIED',
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      center_image_record_id: savedVerif.id
    },
    metadata: {
      selectedImageRef: verifRow.selected_image_ref,
      originalImageCount: verifRow.original_image_refs.length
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
