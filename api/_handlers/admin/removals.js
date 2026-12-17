// api/admin/removals (handler)
// Removing an entry that is still at Centre image or Receive batch (needs migration 19).
//
// Who: by EMPLOYEE ID (the employee signed in), not by the role email.
//   - Admins (staff_employees.is_admin) and super admins ask, with a reason.
//   - Only a super admin approves or rejects. On approval the entry is deleted for good:
//     its workflow and history (main), its Assay centre receive and Centre image records,
//     and all its photos. The request stays as the removal record (date, customer, pieces,
//     purity, reason, who asked, who approved).
//
// GET                                   -> { canRequest, canApprove, pending, log }
// POST { action: 'REQUEST', workflowId, reason } -> asks (super admins get an email)
// POST { action: 'APPROVE', id }        -> super admin: deletes the entry
// POST { action: 'REJECT', id, note? }  -> super admin: keeps the entry

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString, isValidUuid, ROLES } = require('../../_lib/auth');
const { getProjectConfig } = require('../../_lib/supabase-clients');
const { runInBackground } = require('../../_lib/background');
const mailer = require('../../_lib/mailer');
const { headers, base, call, listFiles, BUCKETS } = require('./erase-all').helpers;

const NOT_SET_UP = 'Removing entries is not set up yet: run migration 19 (19_admins_and_entry_removal_main_supabase.sql) in the main Supabase SQL Editor.';
const REMOVABLE = { PENDING_CENTER_IMAGE: 'CENTRE IMAGE', IMAGE_VERIFIED: 'RECEIVE BATCH' };
const STAGE_RECORDS = [
  { project: 'assayReceive', table: 'assay_receive_records' },
  { project: 'centerImage', table: 'center_image_verifications' }
];
const LOG_FIELDS = 'id, workflow_id, stage, customer_name, receive_no, pcs, purity, metal, gross_wt, net_wt, details, reason, requested_by, requested_by_name, requested_at, status, decided_by, decided_by_name, decided_at, decision_note';

function notSetUp(error) {
  return Boolean(error && /is_admin|ssr_removal_requests|ssr_remove_workflow|PGRST202|PGRST205|does not exist|could not find/i.test(`${error.message || ''} ${error.code || ''}`));
}

// The signed-in employee and what they may do
async function whoAmI(auth) {
  const empId = auth.employee && auth.employee.id;
  if (!empId) return { id: '', name: '', admin: false, superAdmin: false };
  const r = await auth.mainClient.from('staff_employees').select('employee_id, full_name, active, is_super_admin, is_admin').eq('employee_id', empId).maybeSingle();
  if (r.error) return { error: r.error };
  const e = r.data || {};
  const active = e.active !== false && Boolean(r.data);
  // Approving happens only in the MASTER HALLMARK CENTER account (super admin employee IDs)
  const boss = active && (e.is_super_admin === true || auth.employeeSuperAdmin === true);
  return { id: empId, name: e.full_name || auth.employee.name || '', superAdmin: boss && auth.role === ROLES.MASTER, admin: active && (e.is_admin === true || boss) };
}

function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }

// Deletes every photo in the entry's folder (`<workflowId>/…`) of one photo store
async function removePhotoFolder(cfg, bucket, workflowId) {
  const files = [];
  const listed = await listFiles(cfg, bucket, `${workflowId}/`, files, 5000, Date.now() + 20000);
  if (listed.missing) return { ok: true, removed: 0 };
  if (listed.error) return { ok: false, error: listed.error };
  if (!files.length) return { ok: true, removed: 0 };
  const r = await call(`${base(cfg)}/storage/v1/object/${encodeURIComponent(bucket)}`, {
    method: 'DELETE', headers: headers(cfg, { 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes: files })
  });
  if (!r.ok) return { ok: false, error: (r.body && (r.body.message || r.body.error)) || `HTTP ${r.status}` };
  return { ok: true, removed: Array.isArray(r.body) ? r.body.length : files.length };
}

// The entry's record in a stage project (Assay centre receive / Centre image)
async function removeStageRecord(cfg, table, workflowId) {
  const r = await call(`${base(cfg)}/rest/v1/${encodeURIComponent(table)}?workflow_id=eq.${encodeURIComponent(workflowId)}`, {
    method: 'DELETE', headers: headers(cfg, { Prefer: 'return=minimal' })
  });
  if (r.ok) return { ok: true };
  if (r.status === 404 || (r.body && /does not exist|could not find/i.test(JSON.stringify(r.body)))) return { ok: true };
  return { ok: false, error: (r.body && (r.body.message || r.body.error)) || `HTTP ${r.status}` };
}

async function emailSuperAdmins(mainClient, request) {
  if (!mailer.isMailConfigured() || typeof mailer.sendNotice !== 'function') return;
  const { data } = await mainClient.from('staff_employees').select('personal_email, full_name').eq('is_super_admin', true).eq('active', true);
  const to = [...new Set((data || []).map((e) => String(e.personal_email || '').trim()).filter(Boolean))];
  if (!to.length) return;
  const lines = [
    `${request.requested_by_name || request.requested_by} (${request.requested_by}) asks to remove an entry.`,
    '',
    `Customer: ${request.customer_name || '-'}`,
    `Receive no.: ${request.receive_no || '-'}`,
    `Pieces: ${request.pcs == null ? '-' : request.pcs}`,
    `Purity: ${[request.metal, request.purity].filter(Boolean).join(' ') || '-'}`,
    `At: ${request.stage}`,
    `Reason: ${request.reason}`,
    '',
    'Nothing is deleted until a super admin approves it. Open the website: Settings → Removal requests.'
  ];
  await Promise.all(to.map((addr) => mailer.sendNotice({ to: addr, subject: `Removal request: ${request.customer_name || 'entry'} (${request.pcs == null ? '?' : request.pcs} pcs)`, text: lines.join('\n') }).catch(() => null)));
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'entry-removals', { maxRequests: 60 });
  if (!auth.ok) return;
  const me = await whoAmI(auth);
  if (me.error) {
    if (notSetUp(me.error)) return res.status(409).json({ error: NOT_SET_UP, code: 'NOT_SET_UP', canRequest: false, canApprove: false });
    return res.status(502).json({ error: 'Could not check your employee ID. Try again.' });
  }

  if (req.method === 'GET') {
    if (!me.admin) return res.status(200).json({ ok: true, canRequest: false, canApprove: false, pending: [], log: [] });
    const [pending, log] = await Promise.all([
      auth.mainClient.from('ssr_removal_requests').select(LOG_FIELDS).eq('status', 'PENDING').order('requested_at', { ascending: false }).limit(200),
      auth.mainClient.from('ssr_removal_requests').select(LOG_FIELDS).neq('status', 'PENDING').order('decided_at', { ascending: false }).limit(300)
    ]);
    const err = pending.error || log.error;
    if (err) return res.status(notSetUp(err) ? 409 : 502).json({ error: notSetUp(err) ? NOT_SET_UP : (err.message || 'Could not load removal requests.'), code: notSetUp(err) ? 'NOT_SET_UP' : 'LOAD_FAILED', canRequest: me.admin, canApprove: me.superAdmin });
    return res.status(200).json({ ok: true, canRequest: me.admin, canApprove: me.superAdmin, pending: pending.data || [], log: log.data || [] });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body || {};
  const action = String(body.action || '').toUpperCase();

  if (action === 'REQUEST') {
    if (!me.admin) return res.status(403).json({ error: 'Only admins and super admins can ask to remove an entry.', code: 'NOT_ADMIN' });
    if (!isValidUuid(body.workflowId)) return res.status(400).json({ error: 'Choose the entry to remove.' });
    const reason = sanitizeString(body.reason, 500).replace(/\s+/g, ' ').trim();
    if (reason.length < 5) return res.status(400).json({ error: 'Write the reason (at least 5 letters).', code: 'REASON_REQUIRED' });
    const { data: wf, error: wfErr } = await auth.mainClient.from('ssr_workflows').select('id, customer_name, workflow_status, metadata').eq('id', body.workflowId).maybeSingle();
    if (wfErr) return res.status(502).json({ error: wfErr.message || 'Could not read the entry.' });
    if (!wf) return res.status(404).json({ error: 'This entry is not in the database (it may be removed already).', code: 'NOT_FOUND' });
    const stage = REMOVABLE[wf.workflow_status];
    if (!stage) return res.status(409).json({ error: 'Only entries at Centre image or Receive batch can be removed.', code: 'TOO_FAR' });
    const m = wf.metadata || {};
    const row = {
      workflow_id: wf.id,
      stage,
      customer_name: wf.customer_name || null,
      receive_no: m.receiveNo || null,
      pcs: num(m.totalPcs),
      purity: m.purity || null,
      metal: m.metal || null,
      gross_wt: num(m.grossWt),
      net_wt: num(m.netWt),
      details: { articles: m.articleDetails || [], receiveDate: m.receiveDate || null, receiveTime: m.receiveTime || null, reqNo: m.reqNo || null, intakeBy: m.employeeName || null },
      reason,
      requested_by: me.id,
      requested_by_name: me.name || null,
      requested_at: new Date().toISOString(),
      status: 'PENDING'
    };
    const ins = await auth.mainClient.from('ssr_removal_requests').insert(row).select(LOG_FIELDS).maybeSingle();
    if (ins.error) {
      if (notSetUp(ins.error)) return res.status(409).json({ error: NOT_SET_UP, code: 'NOT_SET_UP' });
      if (ins.error.code === '23505' || /duplicate|unique/i.test(ins.error.message || '')) {
        return res.status(409).json({ error: 'A removal request for this entry is already waiting for the super admin.', code: 'ALREADY_ASKED' });
      }
      return res.status(502).json({ error: ins.error.message || 'Could not save the request.' });
    }
    runInBackground(emailSuperAdmins(auth.mainClient, ins.data || row));
    return res.status(201).json({ ok: true, request: ins.data });
  }

  if (action === 'APPROVE' || action === 'REJECT') {
    if (!me.superAdmin) return res.status(403).json({ error: 'Only a super admin can approve or reject a removal.', code: 'NOT_SUPER_ADMIN' });
    if (!isValidUuid(body.id)) return res.status(400).json({ error: 'Choose the request.' });
    const { data: rq, error: rqErr } = await auth.mainClient.from('ssr_removal_requests').select(LOG_FIELDS).eq('id', body.id).maybeSingle();
    if (rqErr) return res.status(notSetUp(rqErr) ? 409 : 502).json({ error: notSetUp(rqErr) ? NOT_SET_UP : rqErr.message });
    if (!rq) return res.status(404).json({ error: 'Request not found.' });
    if (rq.status !== 'PENDING') return res.status(409).json({ error: `This request was already ${rq.status.toLowerCase()}.`, code: 'DECIDED' });
    const decided = { decided_by: me.id, decided_by_name: me.name || null, decided_at: new Date().toISOString() };

    if (action === 'REJECT') {
      const note = sanitizeString(body.note, 300).trim() || null;
      const up = await auth.mainClient.from('ssr_removal_requests').update({ status: 'REJECTED', decision_note: note, ...decided }).eq('id', rq.id).eq('status', 'PENDING').select(LOG_FIELDS).maybeSingle();
      if (up.error) return res.status(502).json({ error: up.error.message || 'Could not save.' });
      return res.status(200).json({ ok: true, request: up.data });
    }

    // APPROVE: main project first (it refuses entries past Receive batch); then the stage
    // records and the photos
    const main = await auth.mainClient.rpc('ssr_remove_workflow', { p_workflow_id: rq.workflow_id });
    if (main.error) {
      if (notSetUp(main.error)) return res.status(409).json({ error: NOT_SET_UP, code: 'NOT_SET_UP' });
      const tooFar = /only entries at/i.test(main.error.message || '');
      return res.status(tooFar ? 409 : 502).json({ error: tooFar ? 'This entry has moved past Receive batch, so it can no longer be removed. Reject the request.' : (main.error.message || 'Could not remove the entry. Nothing was removed.'), code: tooFar ? 'TOO_FAR' : 'MAIN_FAILED' });
    }
    const report = { main: (main.data && main.data.removed) || {}, records: {}, photos: {} };
    const problems = [];
    for (const { project, table } of STAGE_RECORDS) {
      const cfg = getProjectConfig(project);
      if (!cfg.configured) { report.records[table] = 'not connected'; continue; }
      const r = await removeStageRecord(cfg, table, rq.workflow_id);
      report.records[table] = r.ok ? 'removed' : 'failed';
      if (!r.ok) problems.push(`${table}: ${r.error}`);
    }
    for (const { project, bucket } of BUCKETS) {
      const cfg = getProjectConfig(project);
      if (!cfg.configured) continue;
      const r = await removePhotoFolder(cfg, bucket, rq.workflow_id);
      report.photos[bucket] = r.ok ? r.removed : 'failed';
      if (!r.ok) problems.push(`${bucket}: ${r.error}`);
    }
    const up = await auth.mainClient.from('ssr_removal_requests')
      .update({ status: 'APPROVED', removal_report: { ...report, problems }, decision_note: sanitizeString(body.note, 300).trim() || null, ...decided })
      .eq('id', rq.id).eq('status', 'PENDING').select(LOG_FIELDS).maybeSingle();
    console.warn(`[removals] entry ${rq.workflow_id} (${rq.customer_name}, ${rq.pcs} pcs) removed by ${me.id}, asked by ${rq.requested_by}`);
    return res.status(problems.length ? 207 : 200).json({ ok: !problems.length, request: up.data || rq, report, problems });
  }

  return res.status(400).json({ error: 'Unknown action.' });
};
