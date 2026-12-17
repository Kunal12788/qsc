// api/admin/whatsapp (handler)
// MASTER HALLMARK CENTER, super admin employee IDs only (checked in auth):
// GET ?view=codes                -> { codes }          sign-in codes sent and their delivery
// GET ?view=inbox                -> { chats, unread }  one line per number, newest first
// GET ?phone=919830012345        -> { messages, canReply, replyUntil }  (marks incoming as seen)
// GET ?view=count                -> { unread }         for the menu badge
// POST { action: 'REPLY', phone, text } -> { message }  only within 24 h of their last message

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString } = require('../../_lib/auth');
const { TABLE, CODE_KEEP_DAYS, notSetUp, cleanOldCodes } = require('../../_lib/whatsapp-log');
const { isWhatsAppConfigured, normalizeWhatsAppNumber, sendWhatsAppText } = require('../../_lib/whatsapp');

const NOT_SET_UP = 'WhatsApp messages are not set up yet. Run migrations/22_whatsapp_messages_main_supabase.sql in the main Supabase.';
const WINDOW_MS = 24 * 60 * 60 * 1000;
const FIELDS = 'id, wa_id, direction, kind, phone, contact_name, employee_id, employee_name, role, body, status, error, sent_by, seen, created_at, status_at';

function fail(res, error, fallback) {
  const missing = notSetUp(error);
  return res.status(missing ? 409 : 502).json({ error: missing ? NOT_SET_UP : (fallback || 'Could not read WhatsApp messages.'), code: missing ? 'NOT_SET_UP' : 'LOAD_FAILED' });
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'whatsapp', { maxRequests: 120 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const q = req.query || {};

  if (req.method === 'GET') {
    const view = String(q.view || '').toLowerCase();
    if (view === 'count') {
      const r = await db.from(TABLE).select('id').eq('direction', 'IN').eq('seen', false).limit(1000);
      if (r.error) return notSetUp(r.error) ? res.status(200).json({ unread: 0, setUp: false }) : fail(res, r.error);
      return res.status(200).json({ unread: (r.data || []).length });
    }
    if (view === 'codes') {
      await cleanOldCodes(db);
      const r = await db.from(TABLE).select(FIELDS).eq('kind', 'CODE').order('created_at', { ascending: false }).limit(500);
      if (r.error) return fail(res, r.error);
      return res.status(200).json({ codes: r.data || [], keepDays: CODE_KEEP_DAYS, whatsappReady: isWhatsAppConfigured(), webhookReady: Boolean(String(process.env.WHATSAPP_VERIFY_TOKEN || '').trim()) });
    }
    if (q.phone) {
      const phone = normalizeWhatsAppNumber(q.phone);
      if (!phone) return res.status(400).json({ error: 'Unknown number.', code: 'INVALID_PHONE' });
      const r = await db.from(TABLE).select(FIELDS).eq('phone', phone).order('created_at', { ascending: false }).limit(300);
      if (r.error) return fail(res, r.error);
      const messages = (r.data || []).reverse();
      // Opened: their messages count as seen
      if (messages.some((m) => m.direction === 'IN' && !m.seen)) {
        await db.from(TABLE).update({ seen: true }).eq('phone', phone).eq('direction', 'IN').eq('seen', false);
      }
      const lastIn = messages.filter((m) => m.direction === 'IN').pop();
      const until = lastIn ? Date.parse(lastIn.created_at) + WINDOW_MS : 0;
      return res.status(200).json({ phone, messages, canReply: until > Date.now(), replyUntil: until ? new Date(until).toISOString() : null });
    }
    // Inbox: the newest messages, one line per number
    const r = await db.from(TABLE).select(FIELDS).order('created_at', { ascending: false }).limit(2000);
    if (r.error) return fail(res, r.error);
    const chats = new Map();
    for (const m of r.data || []) {
      let c = chats.get(m.phone);
      if (!c) {
        c = { phone: m.phone, name: null, employeeId: null, last: m, unread: 0, lastIn: null, codes: 0, messages: 0 };
        chats.set(m.phone, c);
      }
      if (!c.name && (m.employee_name || m.contact_name)) c.name = m.employee_name || m.contact_name;
      if (!c.employeeId && m.employee_id) c.employeeId = m.employee_id;
      if (m.kind === 'CODE') c.codes++; else c.messages++;
      if (m.direction === 'IN') {
        if (!m.seen) c.unread++;
        if (!c.lastIn) c.lastIn = m.created_at;
      }
    }
    const list = Array.from(chats.values())
      // The inbox is for conversations: numbers that only ever got sign-in codes are on the Codes tab
      .filter((c) => c.messages > 0)
      .map((c) => ({
        phone: c.phone, name: c.name, employeeId: c.employeeId, unread: c.unread,
        lastAt: c.last.created_at, lastText: c.last.kind === 'CODE' ? 'Sign-in code sent' : (c.last.body || ''),
        lastDirection: c.last.direction, canReply: Boolean(c.lastIn && Date.parse(c.lastIn) + WINDOW_MS > Date.now())
      }));
    return res.status(200).json({ chats: list, unread: list.reduce((n, c) => n + c.unread, 0) });
  }

  // POST: reply
  const body = req.body || {};
  if (String(body.action || '').toUpperCase() !== 'REPLY') return res.status(400).json({ error: 'Unknown action.', code: 'INVALID_ACTION' });
  if (!isWhatsAppConfigured()) return res.status(503).json({ error: 'WhatsApp is not set up on the server.', code: 'WHATSAPP_NOT_CONFIGURED' });
  const phone = normalizeWhatsAppNumber(body.phone);
  const text = sanitizeString(body.text, 4000);
  if (!phone) return res.status(400).json({ error: 'Unknown number.', code: 'INVALID_PHONE' });
  if (!text) return res.status(400).json({ error: 'Type a message.', code: 'EMPTY' });
  const lastIn = await db.from(TABLE).select('created_at').eq('phone', phone).eq('direction', 'IN').order('created_at', { ascending: false }).limit(1);
  if (lastIn.error) return fail(res, lastIn.error);
  const at = lastIn.data && lastIn.data[0] ? Date.parse(lastIn.data[0].created_at) : 0;
  if (!at || at + WINDOW_MS < Date.now()) {
    return res.status(409).json({ error: 'WhatsApp allows a reply only within 24 hours of their last message. Ask them to message the number again.', code: 'WINDOW_CLOSED' });
  }
  let sent;
  try {
    sent = await sendWhatsAppText({ to: phone, text });
  } catch (e) {
    return res.status(502).json({ error: (e && e.message) || 'WhatsApp did not take the message.', code: 'WHATSAPP_FAILED' });
  }
  const me = auth.employee || {};
  const row = {
    wa_id: sent.id || null, direction: 'OUT', kind: 'TEXT', phone, body: text, status: 'sent',
    sent_by: me.id || null, employee_name: null, created_at: new Date().toISOString(), status_at: new Date().toISOString()
  };
  const ins = await db.from(TABLE).insert(row).select(FIELDS).single();
  if (ins.error) console.warn('[whatsapp] reply sent but not recorded:', ins.error.message);
  console.log(`[whatsapp] reply to …${phone.slice(-4)} by ${me.id || 'super admin'}`);
  return res.status(200).json({ ok: true, message: ins.data || row });
};
