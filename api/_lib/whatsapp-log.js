// api/_lib/whatsapp-log.js
// The record of the lab number's WhatsApp messages (migration 22, ssr_whatsapp_messages):
// sign-in codes sent (never the code itself), their delivery as Meta reports it, messages
// people send to the number, and replies written in MASTER HALLMARK CENTER.
// Everything here is best effort: a missing table (migration not run) never stops a sign-in.

const crypto = require('crypto');

const TABLE = 'ssr_whatsapp_messages';
// Sign-in code records are kept 7 days, then deleted (keeps the database small).
// Inbox conversations (messages and replies) are kept.
const CODE_KEEP_DAYS = 7;
const CLEAN_EVERY_MS = 60 * 60 * 1000; // at most once an hour per server
// A status only moves forward (sent → delivered → read); failed always wins
const RANK = { sending: 0, sent: 1, delivered: 2, read: 3, failed: 9 };

function notSetUp(error) {
  return Boolean(error && /ssr_whatsapp_messages|PGRST205|does not exist|could not find/i.test(`${error.message || ''} ${error.code || ''}`));
}

function cut(v, n) { return v == null ? null : String(v).slice(0, n); }

// A sign-in code was sent (or refused at once by Meta)
async function recordCode(db, { waId, phone, employeeId, employeeName, role, ok, error }) {
  try {
    const row = {
      wa_id: waId || null,
      direction: 'OUT',
      kind: 'CODE',
      phone: cut(phone, 20),
      employee_id: cut(employeeId, 32),
      employee_name: cut(employeeName, 120),
      role: cut(role, 40),
      status: ok ? 'sent' : 'failed',
      error: ok ? null : cut(error, 300),
      created_at: new Date().toISOString(),
      status_at: new Date().toISOString()
    };
    const r = await db.from(TABLE).insert(row);
    if (r && r.error && !notSetUp(r.error)) console.warn('[whatsapp-log] code not recorded:', r.error.message);
  } catch (e) { /* never stops a sign-in */ }
}

// Deletes sign-in code records older than 7 days. Cheap, and runs at most once an hour.
let lastClean = 0;
async function cleanOldCodes(db, force) {
  if (!force && Date.now() - lastClean < CLEAN_EVERY_MS) return { skipped: true };
  lastClean = Date.now();
  try {
    const before = new Date(Date.now() - CODE_KEEP_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const r = await db.from(TABLE).delete().eq('kind', 'CODE').lt('created_at', before).select('id');
    if (r && r.error) { if (!notSetUp(r.error)) console.warn('[whatsapp-log] clean-up failed:', r.error.message); return { error: r.error }; }
    const n = (r && r.data && r.data.length) || 0;
    if (n) console.log(`[whatsapp-log] removed ${n} sign-in code record(s) older than ${CODE_KEEP_DAYS} days`);
    return { removed: n };
  } catch (e) { return { error: e }; }
}

// The person who owns a number (an employee), if any
async function employeeForPhone(db, phone) {
  try {
    const r = await db.from('staff_employees').select('employee_id, full_name').eq('whatsapp_number', phone).limit(1);
    return (r.data && r.data[0]) || null;
  } catch (e) { return null; }
}

// Meta's webhook body -> { statuses, messages } saved
async function applyWebhook(db, payload) {
  const out = { statuses: 0, messages: 0 };
  const entries = (payload && Array.isArray(payload.entry)) ? payload.entry : [];
  for (const entry of entries) {
    for (const change of (entry.changes || [])) {
      const v = change && change.value;
      if (!v) continue;
      // Delivery reports for messages we sent
      for (const st of (v.statuses || [])) {
        const status = String(st.status || '').toLowerCase();
        if (!(status in RANK) || !st.id) continue;
        const at = st.timestamp ? new Date(Number(st.timestamp) * 1000).toISOString() : new Date().toISOString();
        const cur = await db.from(TABLE).select('id, status').eq('wa_id', st.id).maybeSingle();
        if (!cur || cur.error || !cur.data) continue;
        if (status !== 'failed' && (RANK[cur.data.status] || 0) >= RANK[status]) continue;
        const err = status === 'failed' && Array.isArray(st.errors) && st.errors[0]
          ? cut(`${st.errors[0].code || ''} ${st.errors[0].title || ''} ${(st.errors[0].error_data && st.errors[0].error_data.details) || ''}`.trim(), 300)
          : null;
        await db.from(TABLE).update({ status, status_at: at, error: err }).eq('id', cur.data.id);
        out.statuses++;
      }
      // Messages people sent to the number
      const names = {};
      (v.contacts || []).forEach((c) => { if (c && c.wa_id) names[c.wa_id] = c.profile && c.profile.name; });
      for (const m of (v.messages || [])) {
        if (!m || !m.id || !m.from) continue;
        const phone = String(m.from).replace(/\D/g, '');
        let body = null, kind = 'TEXT';
        if (m.type === 'text' && m.text) body = m.text.body;
        else if (m.type === 'button' && m.button) body = m.button.text;
        else if (m.type === 'interactive' && m.interactive) body = (m.interactive.button_reply || m.interactive.list_reply || {}).title || '[reply]';
        else { kind = 'OTHER'; body = `[${m.type || 'message'}${(m[m.type] && m[m.type].caption) ? ': ' + m[m.type].caption : ''}]`; }
        const emp = await employeeForPhone(db, phone);
        const r = await db.from(TABLE).insert({
          wa_id: m.id,
          direction: 'IN',
          kind,
          phone: cut(phone, 20),
          contact_name: cut(names[m.from], 120),
          employee_id: emp ? emp.employee_id : null,
          employee_name: emp ? emp.full_name : null,
          body: cut(body, 4096),
          status: 'received',
          created_at: m.timestamp ? new Date(Number(m.timestamp) * 1000).toISOString() : new Date().toISOString()
        });
        if (!r || !r.error || r.error.code === '23505') out.messages++;
      }
    }
  }
  return out;
}

// X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(app secret, raw body)
function signatureOk(rawBody, header, secret) {
  if (!secret) return true; // not set up: accepted (the setup guide asks for it)
  const sent = String(header || '');
  if (!sent.startsWith('sha256=') || !rawBody || !rawBody.length) return false;
  const want = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(sent), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { TABLE, CODE_KEEP_DAYS, notSetUp, recordCode, cleanOldCodes, applyWebhook, signatureOk };
