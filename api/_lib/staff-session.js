// api/_lib/staff-session.js
// Employee verification for shared role accounts.
//  - One-time codes are stored only as a keyed hash.
//  - After a correct code the server issues a signed "staff session" pass that names the
//    employee. Every /api request must carry it (header X-Staff-Session) next to the
//    Supabase token, so the shared password alone is not enough to use the API.
// Needs STAFF_SESSION_SECRET (at least 32 random characters) in the server environment.

const crypto = require('crypto');

// Chosen by the super admin: 1 to 32 letters, numbers, - _ . / with at least one letter or number.
// Capital and small letters count as the same (stored in capitals).
const EMPLOYEE_ID_PATTERN = /^[A-Z0-9_./-]{1,32}$/;
const HAS_LETTER_OR_NUMBER = /[A-Z0-9]/;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE_TTL_MS = 10 * 60 * 1000;          // a code works for 10 minutes
const CODE_RESEND_MS = 60 * 1000;            // one new code per minute
const CODE_MAX_ATTEMPTS = 5;                 // wrong guesses before the code is void
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;  // the pass lasts one working day at most

function getSecret() {
  const s = process.env.STAFF_SESSION_SECRET || '';
  return s.length >= 32 ? s : null;
}

function normalizeEmployeeId(value) {
  return String(value == null ? '' : value).trim().toUpperCase().replace(/\s+/g, '');
}

function isValidEmployeeId(value) {
  const id = normalizeEmployeeId(value);
  return EMPLOYEE_ID_PATTERN.test(id) && HAS_LETTER_OR_NUMBER.test(id);
}

function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || '').trim());
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '';
  const keep = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${keep}•••@${domain}`;
}

function generateCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

function hashCode(code, userId, employeeId) {
  const secret = getSecret();
  if (!secret) throw new Error('STAFF_SESSION_SECRET is not set');
  return crypto.createHmac('sha256', secret)
    .update(`code:${userId}:${normalizeEmployeeId(employeeId)}:${String(code)}`)
    .digest('hex');
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromB64url(str) {
  return Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

// sessionId: the Supabase sign-in session (JWT "session_id") the code was confirmed in.
// The pass only works with that same session, so it can't be reused with another sign-in
// on the same shared account.
function signStaffSession({ userId, employeeId, employeeName, role, sessionId }, now = Date.now()) {
  const secret = getSecret();
  if (!secret) throw new Error('STAFF_SESSION_SECRET is not set');
  const payload = {
    uid: userId,
    sid: sessionId || null,
    emp: normalizeEmployeeId(employeeId),
    name: employeeName || '',
    role: role || '',
    iat: now,
    exp: now + SESSION_TTL_MS
  };
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(crypto.createHmac('sha256', secret).update(`v1.${body}`).digest());
  return { token: `v1.${body}.${sig}`, payload };
}

// Returns the payload when the pass is genuine, unexpired and belongs to this Supabase user.
function verifyStaffSession(token, userId, now = Date.now(), sessionId) {
  const secret = getSecret();
  if (!secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const expected = b64url(crypto.createHmac('sha256', secret).update(`v1.${parts[1]}`).digest());
  if (!safeEqual(expected, parts[2])) return null;
  let payload;
  try { payload = JSON.parse(fromB64url(parts[1]).toString('utf8')); } catch (e) { return null; }
  if (!payload || payload.uid !== userId || !isValidEmployeeId(payload.emp)) return null;
  if (typeof payload.exp !== 'number' || now >= payload.exp) return null;
  // Bound to a sign-in session: must be used with that same session.
  if (sessionId !== undefined && (payload.sid || null) !== (sessionId || null)) return null;
  return payload;
}

// The name of an active employee, from the employee list the super admin keeps.
// { ok: true, employee: { id, name } } | { ok: false, notFound: true } | { ok: false, error }
async function findActiveEmployee(mainClient, employeeId) {
  const id = normalizeEmployeeId(employeeId);
  if (!isValidEmployeeId(id)) return { ok: false, notFound: true };
  try {
    const { data, error } = await mainClient
      .from('staff_employees')
      .select('employee_id, full_name, active')
      .eq('employee_id', id)
      .maybeSingle();
    if (error) return { ok: false, error: error.message || 'lookup failed' };
    if (!data || data.active === false) return { ok: false, notFound: true };
    return { ok: true, employee: { id: data.employee_id, name: data.full_name || '' } };
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'lookup failed' };
  }
}

// POST { action: 'LOOKUP_EMPLOYEE', employeeId } on a stage endpoint -> the employee's name only.
// The employee who typed their Employee ID on a stage page before saving (Tag generation,
// Bill generation, Delivery, Delivery at the assay centre). Older saves sent without an ID
// keep the signed-in employee. -> { employee, typed } or { error, code, status }
async function stageEmployee(mainClient, body, auth) {
  const typed = String((body && (body.employeeId || body.employee_id)) || '').trim();
  if (!typed) return { employee: auth && auth.employee ? { id: auth.employee.id, name: auth.employee.name || '' } : null, typed: false };
  const found = await findActiveEmployee(mainClient, typed);
  if (found.notFound) return { error: 'The employee ID on this save is not on the employee list.', code: 'EMPLOYEE_NOT_FOUND', status: 400 };
  return { employee: found.ok ? found.employee : { id: normalizeEmployeeId(typed), name: '' }, typed: true };
}

async function respondEmployeeLookup(res, mainClient, employeeId) {
  const found = await findActiveEmployee(mainClient, employeeId);
  if (found.ok) return res.status(200).json({ ok: true, employee: found.employee });
  if (found.notFound) return res.status(404).json({ error: 'No active employee has this ID.', code: 'EMPLOYEE_NOT_FOUND' });
  return res.status(502).json({ error: 'Could not check the employee ID. Try again.', code: 'EMPLOYEE_LOOKUP_FAILED' });
}

module.exports = {
  findActiveEmployee,
  respondEmployeeLookup,
  stageEmployee,
  CODE_TTL_MS,
  CODE_RESEND_MS,
  CODE_MAX_ATTEMPTS,
  SESSION_TTL_MS,
  getSecret,
  normalizeEmployeeId,
  isValidEmployeeId,
  isValidEmail,
  maskEmail,
  generateCode,
  hashCode,
  safeEqual,
  signStaffSession,
  verifyStaffSession
};
