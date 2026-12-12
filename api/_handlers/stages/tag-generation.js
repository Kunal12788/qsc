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

// Print stations: the list, sending tags to one, and how a sent job is doing.
async function handlePrintStationAction(req, res, auth, action) {
  const db = auth.mainClient;
  const body = req.body || {};
  if (action === 'LIST_PRINT_STATIONS') {
    const { data, error } = await db.from('ssr_print_stations').select('*').not('key_hash', 'is', null).order('name', { ascending: true });
    if (ps.tablesMissing(error)) return res.status(200).json({ ok: true, stations: [], notSetUp: true });
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print stations.' });
    const now = Date.now();
    return res.status(200).json({ ok: true, stations: (data || []).map((r) => {
      const p = ps.publicStation(r, now);
      return { id: p.id, name: p.name, profileId: p.profileId, printerName: p.printerName, online: p.online, lastSeenAt: p.lastSeenAt };
    }) });
  }
  if (action === 'SEND_TO_PRINT_STATION') {
    const stationId = String(body.stationId || '').trim();
    if (!isValidUuid(stationId)) return res.status(400).json({ error: 'Choose a print station.' });
    const commands = typeof body.commands === 'string' ? body.commands : '';
    if (!commands.trim() || commands.length > 2000000) return res.status(400).json({ error: 'Nothing to print.' });
    const copies = Math.min(10, Math.max(1, Math.floor(Number(body.copies) || 1)));
    const { data: st, error: stErr } = await db.from('ssr_print_stations').select('id, name, key_hash, last_seen_at').eq('id', stationId).maybeSingle();
    if (ps.tablesMissing(stErr)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (stErr) return res.status(502).json({ error: stErr.message || 'Could not read the print station.' });
    if (!st || !st.key_hash) return res.status(404).json({ error: 'This print station is not set up. Ask the super admin.' });
    const workflowId = isValidUuid(String(body.workflowId || '')) ? String(body.workflowId) : null;
    const { data: job, error } = await db.from('ssr_print_jobs').insert({
      station_id: stationId,
      workflow_id: workflowId,
      label: sanitizeString(body.label, 120) || 'Tags',
      commands,
      copies,
      sent_by: (auth.employee && auth.employee.name) || auth.profile.full_name || auth.profile.email || auth.user.id
    }).select('id, status, created_at').single();
    if (error) return res.status(502).json({ error: error.message || 'Could not send to the print station.' });
    return res.status(200).json({ ok: true, job, station: { id: st.id, name: st.name, online: ps.isOnline(st) } });
  }
  if (action === 'PRINT_JOB_STATUS') {
    const jobId = String(body.jobId || '').trim();
    if (!isValidUuid(jobId)) return res.status(400).json({ error: 'Unknown print job.' });
    const { data: job, error } = await db.from('ssr_print_jobs').select('id, status, error, created_at, claimed_at, done_at, station_id').eq('id', jobId).maybeSingle();
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print job.' });
    if (!job) return res.status(404).json({ error: 'This print job is no longer there.' });
    return res.status(200).json({ ok: true, job });
  }
  return null;
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'tag-generation');
  if (!auth.ok) return;

  if (req.method === 'POST' && req.body && /^(LIST_PRINT_STATIONS|SEND_TO_PRINT_STATION|PRINT_JOB_STATUS)$/.test(String(req.body.action || '').toUpperCase())) {
    return handlePrintStationAction(req, res, auth, String(req.body.action).toUpperCase());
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
  if (!Array.isArray(body.tagCodes) || body.tagCodes.length === 0) {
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

   // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'tag-generation', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }

  const tagId = crypto.randomUUID();
  const tagRow = {
    id: tagId,
    workflow_id: wf.id,
    job_docket: sanitizeString(body.jobDocket || wf.receive_batch_id, 2000),
    tag_codes: body.tagCodes,
    tag_count: Math.floor(parseNonNegativeNumber(body.tagCount, body.tagCodes.length)) || body.tagCodes.length,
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
      metadata: Object.assign({}, wf.metadata || {}, { tags: { count: savedTags.tag_count, savedAt: savedTags.generated_at, employeeName: (auth.employee && auth.employee.name) || null } })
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
