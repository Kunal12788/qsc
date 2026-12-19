// api/stages/sheet-entry.js: Sheet Entry (fire assay sheets). Gold for now.
// Every staff member may use it.
// GET                     -> { jobs: [ job numbers that already have a sheet, with their results ] }
// POST LOOKUP_EMPLOYEE    -> the name for an Employee ID
// POST SAVE { metal: 'GOLD', purity, employeeId, testedBy, checks: [3], jobs: [1..11] }
//   -> the server checks the jobs (received, that purity, job number of that batch, no sheet yet),
//      works every figure out again, gives the lot number (1, 2, 3 ... from 1 each day) and saves.
//      A saved sheet is never changed.

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString, isValidUuid } = require('../../_lib/auth');
const { stageEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');
const fire = require('../../_lib/fire-sheet');

const NOT_SET_UP = 'Sheet Entry is not set up yet. Ask the super admin to run migration 13 in Supabase.';
const MAX_JOBS = 11;
const tablesMissing = (e) => Boolean(e) && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|could not find the table/i.test(String(e.message || '')));
const splitJobs = (text) => String(text || '').split(',').map((n) => n.trim().replace(/\s+/g, ' ').toUpperCase()).filter(Boolean);
const samePurity = (a, b) => String(a || '').replace(/\s+/g, '').toUpperCase() === String(b || '').replace(/\s+/g, '').toUpperCase();
// Today's date at the centre (India)
function todayIst() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
function cleanWeight(v, max) {
  const n = fire.num(v);
  if (n === null) return null;
  if (n < 0 || n > max) return undefined;
  return fire.round3(n);
}

const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  const auth = await authenticateAndAuthorize(req, res, 'bootstrap');
  if (!auth.ok) return;
  const db = auth.mainClient;
  const body = req.body || {};

  if (req.method === 'POST' && String(body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, db, body.employeeId);
  }

  if (req.method === 'GET') {
    const { data, error } = await db.from('ssr_fire_sheet_jobs').select('*').order('created_at', { ascending: false }).limit(5000);
    if (tablesMissing(error)) return res.status(200).json({ ok: true, notSetUp: true, jobs: [] });
    if (error) return res.status(502).json({ error: error.message || 'Could not read the sheets.' });
    const ids = [...new Set((data || []).map((j) => j.sheet_id))];
    let sheets = [];
    if (ids.length) {
      const s = await db.from('ssr_fire_sheets').select('*').in('id', ids);
      if (s.error) return res.status(502).json({ error: s.error.message || 'Could not read the sheets.' });
      sheets = s.data || [];
    }
    const byId = new Map(sheets.map((s) => [s.id, s]));
    const jobs = (data || []).map((j) => {
      const s = byId.get(j.sheet_id) || {};
      return { id: j.id, metal: j.metal, workflowId: j.workflow_id, jobNo: j.job_no, sampleWt: j.sample_wt, purityValue: Number(j.purity_value),
        tests: j.tests || [], mean: Number(j.mean), passed: Boolean(j.passed), lotNo: s.lot_no, sheetDate: s.sheet_date, position: j.position != null ? Number(j.position) : null, purity: s.purity,
        testedBy: s.tested_by || '', employeeName: s.employee_name || '', meanDelta: s.mean_delta != null ? Number(s.mean_delta) : null, savedAt: j.created_at,
        sheetId: j.sheet_id, checks: Array.isArray(s.checks) ? s.checks : [], sheetSavedAt: s.created_at || null };
    });
    return res.status(200).json({ ok: true, jobs });
  }

  if (req.method !== 'POST' || String(body.action || '').toUpperCase() !== 'SAVE') return res.status(400).json({ error: 'Unknown action.' });
  const metal = String(body.metal || 'GOLD').toUpperCase();
  if (metal !== 'GOLD') return res.status(400).json({ error: 'Only gold sheets can be saved for now.' });

  // Who saves it (Employee ID) and who tested it (can be someone else)
  const typedId = String(body.employeeId || '').trim();
  if (!typedId) return res.status(400).json({ error: 'Type your Employee ID.', code: 'EMPLOYEE_REQUIRED' });
  const who = await stageEmployee(db, body, auth);
  if (who.error) return res.status(who.status).json({ error: who.error, code: who.code });
  // The final confirm needs the code emailed to the employee on it; the code is for these jobs only
  const sheetRef = 'SHEET:' + (Array.isArray(body.jobs) ? body.jobs.map((j) => String((j && j.jobNo) || '').trim().toUpperCase()).filter(Boolean).sort().join(',') : '');
  if (!requireActionCode(req, res, auth, { action: 'SHEET_ENTRY', employeeId: (who.employee && who.employee.id) || typedId, ref: sheetRef })) return;
  const testedBy = sanitizeString(body.testedBy, 60);
  if (!testedBy) return res.status(400).json({ error: 'Type who tested it (Tested By).' });

  const purity = sanitizeString(body.purity, 30);
  const pv = fire.purityValue(purity);
  if (!purity || pv === null) return res.status(400).json({ error: 'Choose the purity of the sheet.' });

  // Check samples: up to 3; at least one ticked with both weights
  const rawChecks = Array.isArray(body.checks) ? body.checks.slice(0, 3) : [];
  const checks = [];
  for (const c of rawChecks) {
    const before = cleanWeight(c && c.before, 100000), after = cleanWeight(c && c.after, 100000);
    const silver = cleanWeight(c && c.silver, 100000), copper = cleanWeight(c && c.copper, 100000), lead = cleanWeight(c && c.lead, 100000);
    if ([before, after, silver, copper, lead].includes(undefined)) return res.status(400).json({ error: 'A check sample weight is not right.' });
    checks.push({ before, after, silver, copper, lead, selected: Boolean(c && c.selected) && before !== null && after !== null });
  }
  checks.forEach((c) => { c.delta = fire.checkDelta(c); });
  const md = fire.meanDelta(checks);
  if (md === null) return res.status(400).json({ error: 'Fill at least one check sample (before and after melting) and tick Select.', code: 'NO_CHECK_SAMPLE' });

  // The jobs: 1 to 11 job numbers, each with two tests
  const rawJobs = Array.isArray(body.jobs) ? body.jobs : [];
  if (!rawJobs.length) return res.status(400).json({ error: 'Choose at least one job.' });
  if (rawJobs.length > MAX_JOBS) return res.status(400).json({ error: `At most ${MAX_JOBS} jobs on one sheet.`, code: 'TOO_MANY_JOBS' });
  const jobs = [];
  for (const j of rawJobs) {
    const jobNo = splitJobs(j && j.jobNo)[0] || '';
    const workflowId = String((j && j.workflowId) || '');
    if (!jobNo || !isValidUuid(workflowId)) return res.status(400).json({ error: 'A job on the sheet is not right.' });
    // Numbers the app made up for older batches (JOB-2026-2372) are not real job numbers
    if (/^JOB-\d{4}-\d+$/i.test(jobNo) || /^WF-/i.test(jobNo)) return res.status(400).json({ error: `${jobNo} is not a real job number. Type the job number in Receive batch.`, code: 'NOT_A_JOB_NO' });
    if (jobs.some((x) => x.jobNo === jobNo)) return res.status(400).json({ error: `Job ${jobNo} is on the sheet twice.` });
    const sampleWt = cleanWeight(j.sampleWt, 10000);
    if (sampleWt === undefined) return res.status(400).json({ error: `Sample Wt of job ${jobNo} is not right.` });
    const tests = (Array.isArray(j.tests) ? j.tests : []).slice(0, 2).map((t) => ({
      testWt: cleanWeight(t && t.testWt, 100000), cornetWt: cleanWeight(t && t.cornetWt, 100000),
      silver: cleanWeight(t && t.silver, 100000), copper: cleanWeight(t && t.copper, 100000), lead: cleanWeight(t && t.lead, 100000)
    }));
    if (tests.length !== 2 || tests.some((t) => Object.values(t).includes(undefined) || !t.testWt || !t.cornetWt)) {
      return res.status(400).json({ error: `Fill both tests of job ${jobNo} (test sample wt before melting and cornet wt).`, code: 'TESTS_MISSING' });
    }
    const result = fire.jobResult({ tests }, md, pv);
    if (!result) return res.status(400).json({ error: `The tests of job ${jobNo} are not right.` });
    tests.forEach((t, i) => { t.fineness = result.finenesses[i]; });
    jobs.push({ jobNo, workflowId, sampleWt, tests, mean: result.mean, passed: result.passed });
  }

  // Each job: a received batch of this purity, and this job number is the batch's own
  const wfIds = [...new Set(jobs.map((j) => j.workflowId))];
  const { data: wfs, error: wfErr } = await db.from('ssr_workflows').select('id, receive_batch_id, metadata').in('id', wfIds);
  if (wfErr) return res.status(502).json({ error: wfErr.message || 'Could not read the batches.' });
  for (const j of jobs) {
    const wf = (wfs || []).find((w) => w.id === j.workflowId);
    if (!wf) return res.status(404).json({ error: `The batch of job ${j.jobNo} was not found.` });
    const m = wf.metadata || {};
    const b = m.batch || {};
    if (!wf.receive_batch_id) return res.status(409).json({ error: `Job ${j.jobNo} has not been through Receive batch yet.`, code: 'NOT_RECEIVED' });
    if (wf.workflow_status && wf.workflow_status !== 'BATCH_CREATED') return res.status(409).json({ error: `Job ${j.jobNo} is already past Sheet entry.`, code: 'NOT_WAITING' });
    if (!splitJobs(b.jobDocket || wf.receive_batch_id).includes(j.jobNo)) return res.status(400).json({ error: `${j.jobNo} is not a job number of that batch.`, code: 'NOT_ITS_JOB' });
    const metalOf = String(m.metal || b.metal || '');
    if (metalOf && !/gold/i.test(metalOf)) return res.status(400).json({ error: `Job ${j.jobNo} is not gold.`, code: 'NOT_GOLD' });
    if (!samePurity(m.purity || b.purity, purity)) return res.status(400).json({ error: `Job ${j.jobNo} is not ${purity}. One sheet holds one purity.`, code: 'OTHER_PURITY' });
  }

  // Not on a sheet already
  const done = await db.from('ssr_fire_sheet_jobs').select('job_no').eq('metal', metal).in('job_no', jobs.map((j) => j.jobNo));
  if (tablesMissing(done.error)) return res.status(503).json({ error: NOT_SET_UP, code: 'NOT_SET_UP' });
  if (done.error) return res.status(502).json({ error: done.error.message || 'Could not check the jobs.' });
  if ((done.data || []).length) return res.status(409).json({ error: `Already on a sheet: ${(done.data || []).map((d) => d.job_no).join(', ')}.`, code: 'ALREADY_SHEETED' });

  // The lot number: 1, 2, 3 ... from 1 each day (the database refuses the same number twice)
  const sheetDate = todayIst();
  let sheet = null;
  for (let attempt = 0; attempt < 5 && !sheet; attempt++) {
    const last = await db.from('ssr_fire_sheets').select('lot_no').eq('metal', metal).eq('sheet_date', sheetDate).order('lot_no', { ascending: false }).limit(1);
    if (tablesMissing(last.error)) return res.status(503).json({ error: NOT_SET_UP, code: 'NOT_SET_UP' });
    if (last.error) return res.status(502).json({ error: last.error.message || 'Could not give a lot number.' });
    const lotNo = (((last.data || [])[0] || {}).lot_no || 0) + 1;
    const ins = await db.from('ssr_fire_sheets').insert({
      metal, sheet_date: sheetDate, lot_no: lotNo, purity, purity_value: pv,
      employee_id: (who.employee && who.employee.id) || null, employee_name: (who.employee && who.employee.name) || null,
      tested_by: testedBy, checks, mean_delta: md, created_by: (auth.profile && auth.profile.email) || auth.user.id
    }).select().single();
    if (ins.error && (ins.error.code === '23505' || /duplicate/i.test(String(ins.error.message || '')))) continue;
    if (ins.error) return res.status(502).json({ error: ins.error.message || 'Could not save the sheet.' });
    sheet = ins.data;
  }
  if (!sheet) return res.status(409).json({ error: 'Another sheet was saved at the same moment. Press Save again.', code: 'BUSY' });

  const rows = jobs.map((j, i) => ({ sheet_id: sheet.id, metal, workflow_id: j.workflowId, job_no: j.jobNo, sample_wt: j.sampleWt,
    purity_value: pv, tests: j.tests, mean: j.mean, passed: j.passed, position: i + 1 }));
  const jr = await db.from('ssr_fire_sheet_jobs').insert(rows).select();
  if (jr.error) {
    await db.from('ssr_fire_sheets').delete().eq('id', sheet.id);
    const dup = jr.error.code === '23505' || /duplicate/i.test(String(jr.error.message || ''));
    return res.status(dup ? 409 : 502).json({ error: dup ? 'One of these jobs was put on another sheet just now. Look at the list again.' : (jr.error.message || 'Could not save the jobs.'), code: dup ? 'ALREADY_SHEETED' : undefined });
  }
  return res.status(200).json({ ok: true, sheet: { id: sheet.id, lotNo: sheet.lot_no, sheetDate: sheet.sheet_date, meanDelta: md, purity },
    jobs: jobs.map((j) => ({ jobNo: j.jobNo, workflowId: j.workflowId, mean: j.mean, passed: j.passed, finenesses: j.tests.map((t) => t.fineness) })) });
};
