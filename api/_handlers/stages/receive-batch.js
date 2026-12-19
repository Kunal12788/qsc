// api/stages/receive-batch.js
// Stage 3: RECEIVE BATCH
// Database: Main Supabase (intake_batches + ssr_workflows transition IMAGE_VERIFIED -> BATCH_CREATED)

const {
  setCorsHeaders,
  authenticateAndAuthorize,
  requireFields,
  sanitizeString,
  parsePositiveNumber,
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
const { checkTraySpaces, reserveTraySpaces, releaseTraySpaces, describeSpaces } = require('../../_lib/trays');
const { findActiveEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');
const ps = require('../../_lib/print-stations');

// Job numbers typed by staff: one, or several separated by commas ("123, 124").
function splitJobNumbers(text) {
  return String(text || '').split(',').map((n) => n.trim().replace(/\s+/g, ' ').toUpperCase()).filter(Boolean);
}

// Each job from the form: [{ jobNo, articleType, pcs, netWt, scrapWt, grossWt, tray, traySpaces }].
// Only jobs whose number is in the batch's job numbers are kept.
function cleanJobWeights(list, jobDocket) {
  if (!Array.isArray(list)) return [];
  const wanted = new Set(splitJobNumbers(jobDocket));
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 1000) / 1000 : 0; };
  const seen = new Set();
  return list.slice(0, 500).map((j) => ({
    jobNo: splitJobNumbers(sanitizeString(j && j.jobNo, 100))[0] || '',
    articleType: (sanitizeString(j && j.articleType, 120) || '').toUpperCase(),
    pcs: Math.max(0, Math.floor(Number(j && j.pcs) || 0)),
    netWt: num(j && j.netWt),
    scrapWt: num(j && j.scrapWt),
    grossWt: num(j && j.grossWt),
    // The job's vault tray spaces (the batch's spaces are reserved as before)
    tray: (sanitizeString(j && j.tray, 300) || '').toUpperCase(),
    traySpaces: (Array.isArray(j && j.traySpaces) ? j.traySpaces : []).slice(0, 20).map((t) => ({
      trayId: (sanitizeString(t && t.trayId, 40) || '').toUpperCase(),
      slots: (Array.isArray(t && t.slots) ? t.slots : []).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 100000).slice(0, 1000)
    })).filter((t) => t.trayId && t.slots.length)
  })).filter((j) => j.jobNo && wanted.has(j.jobNo) && !seen.has(j.jobNo) && seen.add(j.jobNo));
}

// Another batch that already has one of these job numbers -> { jobNumber, customer }, else null.
// Numbers like 7658-1, 7658-2 (from older batches) are looked up once per main number,
// so many of them are still one question to the database.
async function findUsedJobNumber(mainClient, jobDocket, workflowId) {
  const wanted = splitJobNumbers(jobDocket);
  const groups = new Map();
  wanted.forEach((no) => {
    const base = no.replace(/-\d+$/, '') || no;
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push(no);
  });
  for (const [base, nos] of groups) {
    const pattern = `%${base.replace(/[\\%_]/g, '\\$&')}%`;
    const { data, error } = await mainClient
      .from('intake_batches')
      .select('job_docket, workflow_id, customer')
      .ilike('job_docket', pattern)
      .limit(1000);
    if (error) return { error };
    const others = (data || []).filter((b) => !workflowId || b.workflow_id !== workflowId);
    for (const jobNumber of nos) {
      const owner = others.find((b) => splitJobNumbers(b.job_docket).includes(jobNumber));
      if (owner) return { jobNumber, customer: owner.customer || '' };
    }
  }
  return null;
}

// Names of active employees (upper case, no IDs), or null if the list could not be read.
async function activeEmployeeNames(mainClient) {
  try {
    const { data, error } = await mainClient.from('staff_employees').select('full_name, active');
    if (error) return null;
    return [...new Set((data || []).filter((r) => r.active !== false).map((r) => String(r.full_name || '').trim().toUpperCase()).filter(Boolean))].sort();
  } catch (e) {
    return null;
  }
}

const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'receive-batch');
  if (!auth.ok) return;

  // Print stations: list, send the receipt, follow the job
  if (req.method === 'POST' && ps.isStationAction(req.body)) return ps.handleStageAction(req, res, auth, 'RECEIPT');

  // Section C: typing an employee ID shows that employee's name (ID sent in the body only).
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, auth.mainClient, req.body.employeeId);
  }

  // Name of depositor: the names of active employees only (never their IDs).
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LIST_EMPLOYEE_NAMES') {
    const names = await activeEmployeeNames(auth.mainClient);
    if (!names) return res.status(502).json({ error: 'Could not load the employee list. Try again.' });
    return res.status(200).json({ ok: true, names });
  }

  if (req.method === 'GET') {
    const { data: workflows, error } = await auth.mainClient
      .from('ssr_workflows')
      .select('*')
      .eq('workflow_status', 'IMAGE_VERIFIED')
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch eligible Receive Batch customers.' });
    }
    return res.status(200).json({ queue: workflows || [] });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body || {};

  // The form asks this before the batch is confirmed.
  if (String(body.action || '').toUpperCase() === 'CHECK_JOB_NUMBER') {
    const asked = sanitizeString(body.jobDocket, 20000);
    if (!asked) return res.status(400).json({ error: 'Job number is required.' });
    const found = await findUsedJobNumber(auth.mainClient, asked, body.workflowId);
    if (found && found.error) return res.status(502).json({ error: found.error.message || 'Could not check the job number.' });
    // The tray spaces chosen for this batch: still free?
    let spacesTaken = [];
    try { spacesTaken = (await checkTraySpaces(auth.mainClient, body.traySpaces, body.workflowId)).taken; } catch (_) {}
    const spaces = spacesTaken.length ? { spacesTaken, spacesMessage: `These tray spaces were just given to another batch: ${describeSpaces(spacesTaken)}. Choose other spaces.` } : {};
    return res.status(200).json(found ? { ok: true, used: true, ...found, ...spaces } : { ok: true, used: false, ...spaces });
  }

  const missing = requireFields(body, ['workflowId', 'jobDocket']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!isValidUuid(body.workflowId)) {
    return res.status(400).json({ error: 'Invalid workflowId UUID.' });
  }

  const idempotencyKey = sanitizeString(
    body.idempotencyKey || body.idempotency_key || req.headers['x-idempotency-key'],
    128
  ) || generateIdempotencyKey('receive-batch');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: body.workflowId,
      message: 'Receive Batch creation already processed.'
    });
  }

  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) return res.status(502).json({ error: wfErr.message });
  if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
  if (wf.workflow_status !== 'IMAGE_VERIFIED') {
    return res.status(409).json({
      error: `Cannot create receive batch: workflow is "${wf.workflow_status}", expected "IMAGE_VERIFIED".`
    });
  }
  if (!wf.center_image_record_id) {
    return res.status(409).json({ error: 'Center Image verification record is required before Receive Batch.' });
  }
  if (wf.receive_batch_id) {
    return res.status(409).json({ error: `Duplicate batch prevented: workflow already linked to batch "${wf.receive_batch_id}".` });
  }

  // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'receive-batch', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }

  const jobDocket = splitJobNumbers(sanitizeString(body.jobDocket || body.job_docket, 20000)).join(', ');
  if (!jobDocket) return res.status(400).json({ error: 'Job number is required.' });
  const used = await findUsedJobNumber(auth.mainClient, jobDocket, wf.id);
  if (used && used.error) return res.status(502).json({ error: used.error.message || 'Could not check the job number.' });
  if (used) {
    return res.status(409).json({
      error: `Job number ${used.jobNumber} is already used${used.customer ? ' by ' + used.customer : ''}.`,
      code: 'JOB_NUMBER_USED'
    });
  }

  // Name of depositor and Received by: employees from the employee list, by employee ID
  const people = {};
  // Depositor: the batch's customer, or a name on the employee list (no ID)
  const depositorKind = String(body.depositorKind || '').toUpperCase();
  if (depositorKind === 'CUSTOMER') {
    people.depositor = { name: String(wf.customer_name || '').trim().toUpperCase() || 'CUSTOMER' };
  } else if (depositorKind === 'EMPLOYEE') {
    const wanted = String(body.depositor || '').trim().toUpperCase();
    const names = await activeEmployeeNames(auth.mainClient);
    if (!names) return res.status(502).json({ error: 'Name of depositor: could not check the employee list. Try again.' });
    if (!wanted || !names.includes(wanted)) return res.status(400).json({ error: 'Name of depositor: this name is not on the employee list.', code: 'EMPLOYEE_NOT_FOUND' });
    people.depositor = { name: wanted };
  }
  for (const [key, label] of [['receiver', 'Received by']]) {
    const typed = body[`${key}EmployeeId`];
    if (!typed) continue; // saved before employee IDs were asked for
    const found = await findActiveEmployee(auth.mainClient, typed);
    if (found.notFound) return res.status(400).json({ error: `${label}: no active employee has this employee ID.`, code: 'EMPLOYEE_NOT_FOUND' });
    if (!found.ok) return res.status(502).json({ error: `${label}: could not check the employee ID. Try again.` });
    people[key] = found.employee;
  }

  // The final confirm needs the code emailed to the employee on it (checked before anything is saved)
  if (!requireActionCode(req, res, auth, { action: 'RECEIVE_BATCH', employeeId: (people.receiver && people.receiver.id) || body.receiverEmployeeId, ref: body.workflowId })) return;

  // The tray spaces: one batch per space, checked and taken in the cloud
  const trays = await reserveTraySpaces(auth.mainClient, wf.id, body.traySpaces);
  if (!trays.ok) {
    return res.status(trays.code ? 409 : 502).json({ error: trays.error, code: trays.code || 'SPACES_FAILED', taken: trays.taken || [] });
  }

  const jobWeights = cleanJobWeights(body.jobs, jobDocket);
  const sum = (k) => Math.round(jobWeights.reduce((a, j) => a + j[k], 0) * 1000) / 1000;
  const scrapWt = jobWeights.length ? sum('scrapWt') : parseNonNegativeNumber(body.scrapWt, 0);

  const now = new Date().toISOString();
  const batchRow = {
    job_docket: jobDocket,
    receipt_no: sanitizeString(body.receiptNo || body.receipt_no, 100) || null,
    customer: wf.customer_name,
    customer_address: sanitizeString(body.customerAddress, 400) || null,
    bis: sanitizeString(body.bis || body.customerBis, 100) || null,
    customer_gst: sanitizeString(body.customerGst, 50) || null,
    customer_state_code: sanitizeString(body.customerStateCode, 20) || null,
    req_no: sanitizeString(body.reqNo, 100) || null,
    metal: sanitizeString(body.metal, 30) || 'Gold',
    article_type: sanitizeString(body.articleType, 4000) || null,
    product_breakdown: sanitizeString(body.productBreakdown, 8000) || null,
    pcs: Math.floor(parsePositiveNumber(body.pcs, 1)),
    purity: sanitizeString(body.purity, 30) || '22K 916',
    rate: parseNonNegativeNumber(body.rate, 75),
    stream: sanitizeString(body.stream, 50) || null,
    tray: sanitizeString(body.tray, 50) || null,
    net_wt: jobWeights.length ? sum('netWt') : parseNonNegativeNumber(body.netWt, 0),
    gross_wt: jobWeights.length ? sum('grossWt') : parseNonNegativeNumber(body.grossWt, 0),
    depositor: (people.depositor && people.depositor.name) || sanitizeString(body.depositor, 150) || null,
    receiver: (people.receiver && people.receiver.name) || auth.profile.full_name || auth.profile.email || auth.user.id,
    date: sanitizeString(body.date, 30) || now.slice(0, 10),
    time: sanitizeString(body.time, 30) || now.slice(11, 19),
    status: 'RECEIVED',
    workflow_id: wf.id,
    idempotency_key: idempotencyKey
  };

  const saved = await saveStageRecord(auth.mainClient, 'intake_batches', batchRow);
  if (saved.busy) return res.status(409).json({ error: 'Another device is saving this batch right now. Wait a moment and look again.', code: 'BUSY' });
  const savedBatch = saved.row;
  const insertErr = saved.ok ? null : saved.error;

  if (insertErr && insertErr.code === '23505' && /job_docket|intake_batches_pkey/.test(`${insertErr.message} ${insertErr.details}`)) {
    // Two computers saved the same job number at the same moment: the second one is refused.
    return res.status(409).json({ error: `Job number ${jobDocket} is already used.`, code: 'JOB_NUMBER_USED' });
  }
  if (insertErr) {
    await releaseTraySpaces(auth.mainClient, wf.id);
    return res.status(502).json({ error: insertErr.message || 'Failed to save intake batch.' });
  }

  const transRes = await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'BATCH_CREATED',
    sourceProject: 'main',
    sourceRecordId: savedBatch.job_docket,
    eventType: 'RECEIVE_BATCH_CREATED',
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      receive_batch_id: savedBatch.job_docket,
      metadata: Object.assign({}, wf.metadata || {}, { batch: {
        jobDocket: savedBatch.job_docket,
        reqNo: savedBatch.req_no,
        receiptNo: savedBatch.receipt_no,
        tray: savedBatch.tray,
        stream: savedBatch.stream,
        depositor: savedBatch.depositor,
        receiver: savedBatch.receiver,
        pcs: savedBatch.pcs,
        grossWt: savedBatch.gross_wt,
        netWt: savedBatch.net_wt,
        scrapWt,
        jobs: jobWeights,
        date: savedBatch.date,
        time: savedBatch.time,
        employeeName: (auth.employee && auth.employee.name) || null
      } })
    },
    metadata: {
      jobDocket: savedBatch.job_docket,
      pcs: savedBatch.pcs,
      metal: savedBatch.metal
    }
  });

  if (!transRes.ok) {
    return res.status(transRes.statusCode || 409).json({
      ok: false,
      syncStatus: transRes.syncStatus,
      batch: savedBatch,
      error: transRes.error
    });
  }

  return res.status(201).json({
    ok: true,
    syncStatus: 'synced',
    workflowId: wf.id,
    batch: savedBatch,
    workflow: transRes.workflow
  });
};
