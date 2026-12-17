// api/admin/customers (handler)
// Customers (jewellers): adding, editing and removing, decided by the EMPLOYEE ID.
//   super admin  adds, edits and removes at once (kept in the record)
//   admin        adds at once; edits and removals are sent to a super admin for approval
//   normal       can't change customers
// Approvals are decided only in the MASTER HALLMARK CENTER account (super admin employee IDs).
//
// GET                                             -> { canAdd, canEdit, canRemove, canApprove, pending, log }
// POST { action: 'ADD', customer }                -> { customer }
// POST { action: 'EDIT', id, changes, reason? }   -> { customer } | { request }
// POST { action: 'REMOVE', id, reason }           -> { customer } | { request }
// POST { action: 'APPROVE' | 'REJECT', ids, note? } -> { done: [...], failed: [...] }

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString, isValidUuid, ROLES } = require('../../_lib/auth');
const { cleanCustomerFields, isSafeId, findCustomer, insertCustomer, updateCustomer, removeCustomer } = require('../../_lib/customers');

const NOT_SET_UP = 'Customer approvals are not set up yet. Run migrations/21_three_roles_and_approvals_main_supabase.sql in the main Supabase.';
const notSetUp = (e) => Boolean(e && /ssr_customer_requests|removed_at|PGRST205|does not exist|could not find/i.test(`${e.message || ''} ${e.code || ''}`));
const REQ_FIELDS = 'id, kind, customer_id, customer_name, changes, before, reason, requested_by, requested_by_name, requested_role, requested_at, status, decided_by, decided_by_name, decided_at, decision_note';

function powers(auth) {
  const superAdmin = auth.employeeSuperAdmin === true;
  const admin = superAdmin || auth.employeeAdmin === true;
  return {
    id: (auth.employee && auth.employee.id) || '',
    name: (auth.employee && auth.employee.name) || '',
    superAdmin,
    admin,
    canApprove: superAdmin && auth.role === ROLES.MASTER
  };
}

// The fields that really change, and their values before
function diff(customer, fields) {
  const changes = {}, before = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k === 'name' && !v) continue;
    if (String(customer[k] == null ? '' : customer[k]) !== String(v)) { changes[k] = v; before[k] = customer[k] == null ? '' : customer[k]; }
  }
  return { changes, before };
}

async function applyRequest(db, rq, me) {
  const found = await findCustomer(db, { id: rq.customer_id });
  if (found.error) return { error: found.error.message || 'Could not read the customer.' };
  if (!found.customer) return { error: 'This customer no longer exists.', code: 'CUSTOMER_GONE' };
  if (rq.kind === 'REMOVE') {
    const r = await removeCustomer(db, rq.customer_id, me.id);
    return r.error ? { error: r.error.message } : { customer: r.data };
  }
  const fields = cleanCustomerFields(rq.changes);
  if (fields.name) {
    const clash = await findCustomer(db, { name: fields.name });
    if (clash.customer && clash.customer.id !== rq.customer_id) return { error: `Another customer is already called ${fields.name}.`, code: 'NAME_TAKEN' };
  }
  const r = await updateCustomer(db, rq.customer_id, fields);
  return r.error ? { error: r.error.message } : { customer: r.data };
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'customers', { maxRequests: 120 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const me = powers(auth);
  const body = req.body || {};

  if (req.method === 'GET') {
    const base = { ok: true, canAdd: me.admin, canEdit: me.superAdmin ? 'DIRECT' : (me.admin ? 'REQUEST' : false), canRemove: me.superAdmin ? 'DIRECT' : (me.admin ? 'REQUEST' : false), canApprove: me.canApprove };
    // Admins see their own open requests; the MASTER account sees everything waiting + the record
    const [pending, log] = await Promise.all([
      me.canApprove
        ? db.from('ssr_customer_requests').select(REQ_FIELDS).eq('status', 'PENDING').order('requested_at', { ascending: true }).limit(500)
        : (me.admin ? db.from('ssr_customer_requests').select(REQ_FIELDS).eq('status', 'PENDING').eq('requested_by', me.id).limit(200) : Promise.resolve({ data: [] })),
      me.canApprove
        ? db.from('ssr_customer_requests').select(REQ_FIELDS).neq('status', 'PENDING').order('decided_at', { ascending: false }).limit(300)
        : Promise.resolve({ data: [] })
    ]);
    const err = pending.error || log.error;
    if (err) return res.status(notSetUp(err) ? 409 : 502).json(Object.assign(base, { ok: false, error: notSetUp(err) ? NOT_SET_UP : 'Could not read customer requests.', code: notSetUp(err) ? 'NOT_SET_UP' : 'LOAD_FAILED' }));
    return res.status(200).json(Object.assign(base, { pending: pending.data || [], log: log.data || [] }));
  }

  const action = String(body.action || '').toUpperCase();

  // ---- Add ----
  if (action === 'ADD') {
    if (!me.admin) return res.status(403).json({ error: 'Only an admin or super admin can add a new customer.', code: 'ADMIN_ONLY' });
    const fields = cleanCustomerFields(body.customer);
    if (!fields.name) return res.status(400).json({ error: 'Type the customer name.', code: 'NAME_REQUIRED' });
    const clash = await findCustomer(db, { name: fields.name });
    if (clash.error) return res.status(502).json({ error: 'Could not check the customer list. Try again.', code: 'LOOKUP_FAILED' });
    if (clash.customer) return res.status(409).json({ error: `${fields.name} is already a customer.`, code: 'ALREADY_EXISTS', customer: clash.customer });
    const id = body.customer && isSafeId(body.customer.id) ? body.customer.id : undefined;
    const r = await insertCustomer(db, fields, { id });
    if (r.error) return res.status(502).json({ error: r.error.message || 'Could not save the customer.', code: 'SAVE_FAILED' });
    console.log(`[customers] added ${r.data.id} by ${me.id}`);
    return res.status(201).json({ ok: true, customer: r.data });
  }

  // ---- Edit / remove ----
  if (action === 'EDIT' || action === 'REMOVE') {
    if (!me.admin) return res.status(403).json({ error: 'Only an admin or super admin can change customers.', code: 'ADMIN_ONLY' });
    const id = String(body.id || '');
    if (!isSafeId(id)) return res.status(400).json({ error: 'Unknown customer.', code: 'INVALID_ID' });
    const found = await findCustomer(db, { id });
    if (found.error) return res.status(502).json({ error: 'Could not read the customer. Try again.', code: 'LOOKUP_FAILED' });
    if (!found.customer) return res.status(404).json({ error: 'This customer does not exist or was removed.', code: 'NOT_FOUND' });
    const customer = found.customer;
    const reason = sanitizeString(body.reason, 500);

    let changes = {}, before = {};
    if (action === 'EDIT') {
      ({ changes, before } = diff(customer, cleanCustomerFields(body.changes)));
      if (!Object.keys(changes).length) return res.status(200).json({ ok: true, unchanged: true, customer });
      if (changes.name) {
        const clash = await findCustomer(db, { name: changes.name });
        if (clash.customer && clash.customer.id !== id) return res.status(409).json({ error: `Another customer is already called ${changes.name}.`, code: 'NAME_TAKEN' });
      }
    } else if (reason.length < 5) {
      return res.status(400).json({ error: 'Write the reason for removing this customer (at least 5 letters).', code: 'REASON_REQUIRED' });
    }

    // Super admin: done at once, and kept in the record as decided by themself
    if (me.superAdmin) {
      const r = action === 'EDIT' ? await updateCustomer(db, id, changes) : await removeCustomer(db, id, me.id);
      if (r.error) return res.status(notSetUp(r.error) ? 409 : 502).json({ error: notSetUp(r.error) ? NOT_SET_UP : (r.error.message || 'Could not save.'), code: 'SAVE_FAILED' });
      const now = new Date().toISOString();
      const rec = await db.from('ssr_customer_requests').insert({
        kind: action, customer_id: id, customer_name: customer.name, changes, before, reason: reason || null,
        requested_by: me.id, requested_by_name: me.name || null, requested_role: auth.role, requested_at: now,
        status: 'APPROVED', decided_by: me.id, decided_by_name: me.name || null, decided_at: now, decision_note: 'Done by a super admin'
      });
      if (rec.error) console.warn('[customers] record not kept:', rec.error.message);
      console.log(`[customers] ${action} ${id} by super admin ${me.id}`);
      return res.status(200).json({ ok: true, customer: r.data });
    }

    // Admin: waits for a super admin
    const ins = await db.from('ssr_customer_requests').insert({
      kind: action, customer_id: id, customer_name: customer.name, changes, before, reason: reason || null,
      requested_by: me.id, requested_by_name: me.name || null, requested_role: auth.role,
      requested_at: new Date().toISOString(), status: 'PENDING'
    }).select(REQ_FIELDS).single();
    if (ins.error) {
      if (ins.error.code === '23505') return res.status(409).json({ error: `A ${action === 'EDIT' ? 'change' : 'removal'} of ${customer.name} is already waiting for approval.`, code: 'ALREADY_ASKED' });
      return res.status(notSetUp(ins.error) ? 409 : 502).json({ error: notSetUp(ins.error) ? NOT_SET_UP : (ins.error.message || 'Could not send the request.'), code: notSetUp(ins.error) ? 'NOT_SET_UP' : 'SAVE_FAILED' });
    }
    console.log(`[customers] ${action} request for ${id} by admin ${me.id}`);
    return res.status(202).json({ ok: true, request: ins.data, waiting: true });
  }

  // ---- Approve / reject (MASTER HALLMARK CENTER, super admin) ----
  if (action === 'APPROVE' || action === 'REJECT') {
    if (!me.canApprove) return res.status(403).json({ error: 'Approvals are decided in the MASTER HALLMARK CENTER account by a super admin.', code: 'NOT_SUPER_ADMIN' });
    const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(String).filter((x) => isValidUuid(x)).slice(0, 200);
    if (!ids.length) return res.status(400).json({ error: 'Choose at least one request.', code: 'INVALID_INPUT' });
    const note = sanitizeString(body.note, 300) || null;
    const { data: rows, error } = await db.from('ssr_customer_requests').select(REQ_FIELDS).in('id', ids);
    if (error) return res.status(notSetUp(error) ? 409 : 502).json({ error: notSetUp(error) ? NOT_SET_UP : 'Could not read the requests.', code: 'LOAD_FAILED' });
    const done = [], failed = [];
    for (const rq of rows || []) {
      if (rq.status !== 'PENDING') { failed.push({ id: rq.id, error: 'Already decided.', code: 'DECIDED' }); continue; }
      if (action === 'APPROVE') {
        const applied = await applyRequest(db, rq, me);
        if (applied.error) { failed.push({ id: rq.id, error: applied.error, code: applied.code }); continue; }
      }
      const upd = await db.from('ssr_customer_requests').update({
        status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        decided_by: me.id, decided_by_name: me.name || null, decided_at: new Date().toISOString(), decision_note: note
      }).eq('id', rq.id).eq('status', 'PENDING');
      if (upd.error) { failed.push({ id: rq.id, error: upd.error.message }); continue; }
      done.push(rq.id);
    }
    for (const id of ids) if (!(rows || []).some((r) => r.id === id)) failed.push({ id, error: 'Request not found.', code: 'NOT_FOUND' });
    console.log(`[customers] ${action} ${done.length} request(s) by ${me.id}${failed.length ? `, ${failed.length} failed` : ''}`);
    return res.status(200).json({ ok: true, done, failed });
  }

  return res.status(400).json({ error: 'Unknown action.', code: 'INVALID_ACTION' });
};
