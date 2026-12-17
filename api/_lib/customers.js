// api/_lib/customers.js
// Customer (jeweller) records and who may change them, decided by the EMPLOYEE ID:
//   super admin  adds, edits and removes at once
//   admin        adds at once; edits and removals wait for a super admin's approval
//   normal       can only pick an existing customer
// Removing is soft (removed_at): the customer leaves the lists, their history stays.

const { sanitizeString } = require('./auth');

// Fields a person may set, as stored in the database
const TEXT_FIELDS = {
  name: 200, code: 40, address: 500, area: 120, region: 120, mobile: 40,
  bis: 60, gst: 20, state_code: 4, owner: 120, pan: 20, email: 160, notes: 500, since: 40
};
const UPPER = new Set(['name', 'code', 'bis', 'gst', 'pan']);
const EXTRA = ['owner', 'pan', 'email', 'notes']; // migration 16

// Browser names (stateCode) -> database names (state_code); only the fields that were sent
function cleanCustomerFields(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  const src = Object.assign({}, input);
  if (src.stateCode !== undefined && src.state_code === undefined) src.state_code = src.stateCode;
  for (const [k, max] of Object.entries(TEXT_FIELDS)) {
    if (src[k] === undefined || src[k] === null) continue;
    let v = sanitizeString(src[k], max);
    if (UPPER.has(k)) v = v.toUpperCase();
    if (k === 'gst' || k === 'pan') v = v.replace(/\s+/g, '');
    out[k] = v;
  }
  if (out.gst && !out.state_code && /^\d{2}/.test(out.gst)) out.state_code = out.gst.slice(0, 2);
  return out;
}

function isSafeId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,100}$/.test(id);
}

// -> { customer } (null when not found or removed) | { error }
async function findCustomer(db, { id, name }) {
  try {
    if (id && isSafeId(id)) {
      const r = await db.from('customers').select('*').eq('id', id).maybeSingle();
      if (r.error) return { error: r.error };
      if (r.data && !r.data.removed_at) return { customer: r.data };
    }
    const n = sanitizeString(name, 200);
    if (n) {
      const escaped = n.replace(/[\\%_]/g, (c) => '\\' + c);
      const r = await db.from('customers').select('*').ilike('name', escaped).limit(5);
      if (r.error) return { error: r.error };
      const hit = (r.data || []).find((c) => !c.removed_at && String(c.name || '').toUpperCase() === n.toUpperCase());
      if (hit) return { customer: hit };
    }
    return { customer: null };
  } catch (error) {
    return { error };
  }
}

function missingColumn(error) {
  return Boolean(error && /column|schema cache|PGRST204/i.test(`${error.message || ''} ${error.code || ''}`));
}

// Saves a row; before migration 16 the owner / PAN / email / note are left out
async function writeCustomer(db, mode, row, id) {
  const run = (r) => (mode === 'insert'
    ? db.from('customers').insert(r).select('*').single()
    : db.from('customers').update(r).eq('id', id).select('*').single());
  let res = await run(row);
  if (res.error && missingColumn(res.error) && EXTRA.some((k) => k in row)) {
    const slim = Object.assign({}, row);
    EXTRA.forEach((k) => { delete slim[k]; });
    res = await run(slim);
  }
  return res;
}

async function insertCustomer(db, fields, { id } = {}) {
  const now = new Date().toISOString();
  const row = Object.assign({}, fields, {
    id: isSafeId(id) ? id : `CUST-${require('crypto').randomUUID().slice(0, 8).toUpperCase()}`,
    created_at: now,
    updated_at: now
  });
  return writeCustomer(db, 'insert', row);
}

async function updateCustomer(db, id, fields) {
  return writeCustomer(db, 'update', Object.assign({}, fields, { updated_at: new Date().toISOString() }), id);
}

async function removeCustomer(db, id, by) {
  const now = new Date().toISOString();
  return db.from('customers').update({ removed_at: now, removed_by: by || null, updated_at: now }).eq('id', id).select('*').single();
}

module.exports = { TEXT_FIELDS, cleanCustomerFields, isSafeId, findCustomer, insertCustomer, updateCustomer, removeCustomer, missingColumn };
