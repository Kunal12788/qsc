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
const { normalizeEmployeeId, findActiveEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');

const BUCKET = 'center-image-captures';

const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'center-image');
  if (!auth.ok) return;

  // Centre image card: typing an employee ID shows that employee's name (ID sent in the body only).
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, auth.mainClient, req.body.employeeId);
  }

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

    const queue = await Promise.all(
      items.map(async (wf) => {
        const rec = receiveByWorkflow[wf.id] || null;
        let signedImageUrls = [];
        if (op01.ok && rec && Array.isArray(rec.image_paths) && rec.image_paths.length > 0) {
          const bucketApi = op01.client.storage.from('assay-receive-images');
          if (typeof bucketApi.createSignedUrls === 'function') {
            try {
              const { data: batchData, error: batchErr } = await bucketApi.createSignedUrls(rec.image_paths, 3600);
              if (!batchErr && Array.isArray(batchData)) {
                signedImageUrls = batchData.map((r, idx) => ({
                  path: (r && r.path) || rec.image_paths[idx],
                  signedUrl: r && r.signedUrl ? r.signedUrl : null
                }));
              }
            } catch (_) {}
          }
          if (!signedImageUrls.length) {
            signedImageUrls = await Promise.all(
              rec.image_paths.map(async (p) => {
                if (!p) return null;
                try {
                  const { data: sData, error: sErr } = await bucketApi.createSignedUrl(p, 3600);
                  return { path: p, signedUrl: !sErr && sData ? sData.signedUrl : null };
                } catch (_) {
                  return { path: p, signedUrl: null };
                }
              })
            );
            signedImageUrls = signedImageUrls.filter(Boolean);
          }
        }
        return {
          workflow: wf,
          assayReceiveRecord: rec,
          signedImageUrls
        };
      })
    );

    return res.status(200).json({ queue });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const op02 = ensureOperationalClient(res, 'centerImage');
  if (!op02.ok) return;

  const body = req.body || {};

  // Allow uploading Stage 2 workstation capture photos directly into Supabase 02 private bucket
  if (sanitizeString(body.action, 30).toUpperCase() === 'UPLOAD_CAPTURE') {
    if (!body.workflowId || !isValidUuid(body.workflowId)) {
      return res.status(400).json({ error: 'Valid workflowId UUID is required.' });
    }
    const imgs = Array.isArray(body.images) ? body.images : (body.dataUrl ? [{ dataUrl: body.dataUrl, fileName: body.fileName || 'stage_b.jpg' }] : []);
    if (!imgs.length) {
      return res.status(400).json({ error: 'No image data provided.' });
    }
    const customerId = sanitizeString(body.customerId, 100) || 'cust';
    const uploadRes = await uploadStageImages(op02.client, BUCKET, body.workflowId, customerId, imgs);
    if (uploadRes.failed.length > 0 && uploadRes.paths.length === 0) {
      return res.status(502).json({ error: 'Failed to upload Center Image capture to Supabase 02 storage.', details: uploadRes.failed });
    }
    let signedUrl = null;
    // The app already shows the photo it took, so it skips this extra step (faster uploads).
    if (uploadRes.paths[0] && !body.skipSignedUrl) {
      const { data: signedData } = await op02.client.storage.from(BUCKET).createSignedUrl(uploadRes.paths[0], 300);
      signedUrl = signedData && signedData.signedUrl ? signedData.signedUrl : null;
    }
    return res.status(200).json({
      ok: true,
      bucket: BUCKET,
      path: uploadRes.paths[0] || null,
      paths: uploadRes.paths,
      signedUrl
    });
  }

  // Photos that were still uploading when the batch was submitted join it afterwards
  if (sanitizeString(body.action, 30).toUpperCase() === 'ADD_CAPTURES') {
    if (!body.workflowId || !isValidUuid(body.workflowId)) return res.status(400).json({ error: 'Valid workflowId UUID is required.' });
    const extra = (Array.isArray(body.capturedImagePaths) ? body.capturedImagePaths : []).map((p) => sanitizeString(p, 500)).filter(Boolean);
    const { data: verif, error: readErr } = await op02.client.from('center_image_verifications').select('id, captured_image_paths').eq('workflow_id', body.workflowId).maybeSingle();
    if (readErr) return res.status(502).json({ error: readErr.message || 'Could not read the centre images.' });
    if (!verif) return res.status(409).json({ error: 'The centre images of this batch are not submitted yet.' });
    const paths = [...new Set([...(Array.isArray(verif.captured_image_paths) ? verif.captured_image_paths : []), ...extra])];
    const { error: updErr } = await op02.client.from('center_image_verifications').update({ captured_image_paths: paths }).eq('workflow_id', body.workflowId);
    if (updErr) return res.status(502).json({ error: updErr.message || 'Could not add the photos.' });
    // The batch row changes too, so every device fetches the new photos
    const { data: wfNow } = await auth.mainClient.from('ssr_workflows').select('metadata').eq('id', body.workflowId).maybeSingle();
    const meta = Object.assign({}, (wfNow && wfNow.metadata) || {});
    meta.centre = Object.assign({}, meta.centre || {}, { photoCount: paths.length });
    await auth.mainClient.from('ssr_workflows').update({ metadata: meta, updated_at: new Date().toISOString() }).eq('id', body.workflowId);
    require('../../_lib/live').announceChange(body.workflowId, 'IMAGE_VERIFIED');
    return res.status(200).json({ ok: true, photoCount: paths.length });
  }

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

  // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'center-image', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }

  // The employee typed on the centre image card must be on the employee list.
  const typedEmployeeId = sanitizeString(body.employeeId || body.employee_id, 32);
  let centreEmployee = null;
  if (typedEmployeeId) {
    const found = await findActiveEmployee(auth.mainClient, typedEmployeeId);
    if (found.notFound) {
      return res.status(400).json({ error: 'The employee ID on this submission is not on the employee list.', code: 'EMPLOYEE_NOT_FOUND' });
    }
    centreEmployee = found.ok ? found.employee : { id: normalizeEmployeeId(typedEmployeeId), name: '' };
  }

  // The final confirm needs the code emailed to the employee on it (checked before anything is saved)
  if (!requireActionCode(req, res, auth, { action: 'CENTER_IMAGE', employeeId: (centreEmployee && centreEmployee.id) || typedEmployeeId, ref: body.workflowId })) return;

  let capturedImagePaths = Array.isArray(body.capturedImagePaths)
    ? body.capturedImagePaths.map((p) => sanitizeString(p, 500)).filter(Boolean)
    : [];
  if (Array.isArray(body.images) && body.images.length > 0) {
    const uploadRes = await uploadStageImages(op02.client, BUCKET, wf.id, wf.customer_id, body.images);
    capturedImagePaths = capturedImagePaths.concat(uploadRes.paths);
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
    captured_image_paths: capturedImagePaths,
    verification_notes: sanitizeString(
      [body.verificationNotes, centreEmployee ? `Employee: ${centreEmployee.name || '-'} (${centreEmployee.id})` : ''].filter(Boolean).join(' | '),
      1000
    ),
    verification_status: 'VERIFIED',
    verified_by: auth.profile.email || auth.user.id,
    verified_at: now,
    submitted_at: now
  };

  const saved = await saveStageRecord(op02.client, 'center_image_verifications', verifRow);
  if (saved.busy) return res.status(409).json({ error: 'Another device is saving this batch right now. Wait a moment and look again.', code: 'BUSY' });
  const savedVerif = saved.row;
  const saveErr = saved.ok ? null : saved.error;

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
      center_image_record_id: savedVerif.id,
      metadata: Object.assign({}, wf.metadata || {}, { centre: {
        employeeId: (centreEmployee && centreEmployee.id) || (auth.employee && auth.employee.id) || null,
        employeeName: (centreEmployee && centreEmployee.name) || (auth.employee && auth.employee.name) || null,
        photoCount: capturedImagePaths.length,
        submittedAt: now
      } })
    },
    metadata: {
      selectedImageRef: verifRow.selected_image_ref,
      originalImageCount: verifRow.original_image_refs.length,
      centreImageCount: capturedImagePaths.length,
      employeeId: (centreEmployee && centreEmployee.id) || (auth.employee && auth.employee.id) || undefined,
      employeeName: (centreEmployee && centreEmployee.name) || undefined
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
