// api/stages/tag-generation.js
// Stage 4: TAG GENERATION
// Database: Main Supabase (ssr_tags + ssr_workflows transition BATCH_CREATED -> TAG_GENERATED)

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
  transitionWorkflow,
  checkBatchLock,
  deviceKeyOf,
  saveStageRecord,
  assignDocumentNumber
} = require('../../_lib/workflow-engine');
const ps = require('../../_lib/print-stations');
const { stageEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');


const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'tag-generation');
  if (!auth.ok) return;

  // Print stations: list, send the tags, follow the job
  if (req.method === 'POST' && ps.isStationAction(req.body)) return ps.handleStageAction(req, res, auth, 'TAGS');
  // Typing an employee ID shows that employee's name (ID sent in the body only)
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, auth.mainClient, req.body.employeeId);
  }

  if (req.method === 'GET') {
    const { data: workflows, error } = await auth.mainClient
      .from('ssr_workflows')
      .select('*')
      .eq('workflow_status', 'BATCH_CREATED')
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch Tag Generation queue.' });
    }

    const items = workflows || [];
    const dockets = items.map((w) => w.receive_batch_id).filter(Boolean);
    let batchMap = {};
    if (dockets.length > 0) {
      const { data: batches } = await auth.mainClient
        .from('intake_batches')
        .select('*')
        .in('job_docket', dockets);
      if (Array.isArray(batches)) {
        for (const b of batches) batchMap[b.job_docket] = b;
      }
    }

    const queue = items.map((wf) => ({
      workflow: wf,
      batch: batchMap[wf.receive_batch_id] || null
    }));

    return res.status(200).json({ queue });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body || {};
  const missing = requireFields(body, ['workflowId', 'tagCodes']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!isValidUuid(body.workflowId)) {
    return res.status(400).json({ error: 'Invalid workflowId UUID.' });
  }
  // No tags only when every job of the batch failed at Sheet entry (checked below)
  const allRejected = body.allRejected === true;
  if (!Array.isArray(body.tagCodes) || (body.tagCodes.length === 0 && !allRejected)) {
    return res.status(400).json({ error: 'tagCodes must be a non-empty array.' });
  }

  const idempotencyKey = sanitizeString(
    body.idempotencyKey || body.idempotency_key || req.headers['x-idempotency-key'],
    128
  ) || generateIdempotencyKey('tag-gen');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: body.workflowId,
      message: 'Tag generation already processed.'
    });
  }

  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) return res.status(502).json({ error: wfErr.message });
  if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
  if (wf.workflow_status !== 'BATCH_CREATED') {
    return res.status(409).json({
      error: `Cannot generate tags: workflow is "${wf.workflow_status}", expected "BATCH_CREATED".`
    });
  }
  if (!wf.receive_batch_id) {
    return res.status(409).json({ error: 'Receive batch is required before tag generation.' });
  }
  if (wf.tag_record_id) {
    return res.status(409).json({ error: 'Duplicate tag record prevented: tags already generated for this workflow.' });
  }

  // The employee who typed their Employee ID before saving
  const who = await stageEmployee(auth.mainClient, body, auth);
  if (who.error) return res.status(who.status).json({ error: who.error, code: who.code });
  const byName = (who.employee && who.employee.name) || null;
  const byId = (who.employee && who.employee.id) || null;

  // The final confirm needs the code emailed to the employee on it (checked before anything is saved)
  if (!requireActionCode(req, res, auth, { action: 'TAGS', employeeId: byId, ref: body.workflowId })) return;

  // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'tag-generation', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }
  // Sheet entry comes first: every job number of the batch needs its fire sheet
  {
    const m = wf.metadata || {};
    const jobNos = String((m.batch && m.batch.jobDocket) || wf.receive_batch_id || '').split(',').map((n) => n.trim().replace(/\s+/g, ' ').toUpperCase()).filter(Boolean);
    const metal = /silver/i.test(String(m.metal || '')) ? 'SILVER' : 'GOLD';
    const sh = await auth.mainClient.from('ssr_fire_sheet_jobs').select('job_no, passed').eq('metal', metal).in('job_no', jobNos);
    if (sh.error) return res.status(503).json({ error: 'Could not check the sheets (Sheet entry). Try again.', code: 'SHEET_CHECK_FAILED' });
    const have = new Set((sh.data || []).map((r) => String(r.job_no).toUpperCase()));
    const missing = jobNos.filter((n) => !have.has(n));
    if (missing.length) return res.status(409).json({ error: `Sheet entry first: job ${missing.join(', ')} has no saved ${metal === 'SILVER' ? 'silver' : 'gold'} sheet.`, code: 'SHEET_MISSING' });
    if (allRejected && body.tagCodes.length === 0) {
      const failed = new Set((sh.data || []).filter((r) => r.passed === false).map((r) => String(r.job_no).toUpperCase()));
      if (!jobNos.length || !jobNos.every((n) => failed.has(n))) {
        return res.status(409).json({ error: 'Tags are needed: not every job of this batch failed at Sheet entry.', code: 'TAGS_NEEDED' });
      }
    }
  }

  const tagId = crypto.randomUUID();
  const tagRow = {
    id: tagId,
    workflow_id: wf.id,
    job_docket: sanitizeString(body.jobDocket || wf.receive_batch_id, 2000),
    tag_codes: body.tagCodes,
    tag_count: body.tagCodes.length ? (Math.floor(parseNonNegativeNumber(body.tagCount, body.tagCodes.length)) || body.tagCodes.length) : 0,
    printer_config: body.printerConfig && typeof body.printerConfig === 'object' ? body.printerConfig : {},
    generated_by: auth.profile.email || auth.user.id,
    generated_at: new Date().toISOString(),
    idempotency_key: idempotencyKey
  };

  const saved = await saveStageRecord(auth.mainClient, 'ssr_tags', tagRow);
  if (saved.busy) return res.status(409).json({ error: 'Another device is saving this batch right now. Wait a moment and look again.', code: 'BUSY' });
  const savedTags = saved.row;
  const insertErr = saved.ok ? null : saved.error;

  if (insertErr) {
    return res.status(502).json({ error: insertErr.message || 'Failed to save generated tags.' });
  }

  const transRes = await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'TAG_GENERATED',
    sourceProject: 'main',
    sourceRecordId: savedTags.id,
    eventType: 'TAGS_GENERATED',
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      tag_record_id: savedTags.id,
      metadata: Object.assign({}, wf.metadata || {}, { tags: { count: savedTags.tag_count, savedAt: savedTags.generated_at, employeeName: byName, employeeId: byId } })
    },
    metadata: {
      jobDocket: savedTags.job_docket,
      tagCount: savedTags.tag_count
    }
  });

  if (!transRes.ok) {
    return res.status(transRes.statusCode || 409).json({
      ok: false,
      syncStatus: transRes.syncStatus,
      tags: savedTags,
      error: transRes.error
    });
  }

  return res.status(201).json({
    ok: true,
    syncStatus: 'synced',
    workflowId: wf.id,
    tags: savedTags,
    workflow: transRes.workflow
  });
};
