// api/_lib/action-code.js
// Confirming work with an employee code: the final confirm of every step (Assay centre receive
// to Delivery (assay centre)) needs the 6-digit code emailed to the employee whose ID is on it.
//
// How it works, with no table in the database:
//  1. The step's confirm comes without a code -> refused before anything is saved
//     (428 ACTION_CODE_REQUIRED, with the action, the employee and the "ref" it is for).
//  2. The website asks /api/auth/action-code: a code is emailed to that employee, and the
//     website gets a signed "challenge" (never the code) that is good for 10 minutes and only
//     for that employee, that step and that batch (ref).
//  3. The confirm is sent again with the typed code + the challenge; the server checks the
//     signature, the time, the employee / step / batch and the code, then saves.
// A code is for one batch at one step, and a step can be confirmed only once per batch, so a
// code can't be used twice. Five wrong tries and the code stops working.

const crypto = require('crypto');
const { getSecret, normalizeEmployeeId } = require('./staff-session');

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_TRIES = 5;

// The steps that need a code, and their names for people
const ACTIONS = {
  ASSAY_RECEIVE: 'Assay centre receive',
  CENTER_IMAGE: 'Centre image',
  RECEIVE_BATCH: 'Receive batch',
  SHEET_ENTRY: 'Sheet entry',
  TAGS: 'Tag generation',
  BILL: 'Bill generation',
  DELIVERY: 'Delivery',
  DELIVERY_ASSAY: 'Delivery (assay centre)'
};

let testBypass = false;          // tests of other things switch the check off (never in the app)
const triesByNonce = new Map();  // wrong tries per code (best effort, per server)

function b64u(buf) { return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function fromB64u(s) { return Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }
function mac(text) { return b64u(crypto.createHmac('sha256', getSecret() || 'no-secret').update(text).digest()); }
function codeHash(code, nonce) { return mac('action-code:' + nonce + ':' + String(code)); }
function sameText(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function cleanRef(ref) { return String(ref == null ? '' : ref).slice(0, 300); }

// -> { challenge, expiresAt }
function makeChallenge({ employeeId, action, ref, code }) {
  const nonce = b64u(crypto.randomBytes(12));
  const exp = Date.now() + CODE_TTL_MS;
  const payload = { e: normalizeEmployeeId(employeeId), a: action, r: cleanRef(ref), n: nonce, x: exp, h: codeHash(code, nonce) };
  const body = b64u(JSON.stringify(payload));
  return { challenge: body + '.' + mac('challenge:' + body), expiresAt: exp };
}

// -> { ok: true } | { ok: false, code, error }
function verifyActionCode({ challenge, code, employeeId, action, ref }) {
  const parts = String(challenge || '').split('.');
  if (parts.length !== 2 || !sameText(parts[1], mac('challenge:' + parts[0]))) {
    return { ok: false, code: 'ACTION_CODE_INVALID', error: 'Ask for a new code and try again.' };
  }
  let p;
  try { p = JSON.parse(fromB64u(parts[0]).toString('utf8')); } catch (e) { return { ok: false, code: 'ACTION_CODE_INVALID', error: 'Ask for a new code and try again.' }; }
  if (!p || Date.now() > Number(p.x)) return { ok: false, code: 'ACTION_CODE_EXPIRED', error: 'The code has expired. Ask for a new one.' };
  if (p.a !== action || p.e !== normalizeEmployeeId(employeeId) || p.r !== cleanRef(ref)) {
    return { ok: false, code: 'ACTION_CODE_INVALID', error: 'This code was for something else. Ask for a new code.' };
  }
  const tries = triesByNonce.get(p.n) || 0;
  if (tries >= MAX_TRIES) return { ok: false, code: 'ACTION_CODE_EXPIRED', error: 'Too many wrong tries. Ask for a new code.' };
  const typed = String(code == null ? '' : code).replace(/\D/g, '');
  if (typed.length !== 6 || !sameText(codeHash(typed, p.n), p.h)) {
    triesByNonce.set(p.n, tries + 1);
    if (triesByNonce.size > 5000) triesByNonce.clear();
    return { ok: false, code: 'ACTION_CODE_WRONG', error: 'That code is not right. Check the email and try again.', triesLeft: Math.max(0, MAX_TRIES - tries - 1) };
  }
  triesByNonce.delete(p.n);
  return { ok: true };
}

// In a step's handler, before anything is saved. Answers the request itself and returns false
// when the code is missing or not right; returns true when the work may be confirmed.
function requireActionCode(req, res, auth, { action, employeeId, ref }) {
  if (testBypass) return true;
  const body = req.body || {};
  const emp = normalizeEmployeeId(employeeId || (auth && auth.employee && auth.employee.id) || '');
  const info = { action, label: ACTIONS[action] || action, ref: cleanRef(ref), employeeId: emp };
  if (!emp) {
    res.status(400).json(Object.assign({ error: 'Type your Employee ID to confirm this.', code: 'EMPLOYEE_REQUIRED' }, info));
    return false;
  }
  if (!body.actionCode || !body.actionChallenge) {
    res.status(428).json(Object.assign({ error: 'Confirm with the code emailed to the employee.', code: 'ACTION_CODE_REQUIRED' }, info));
    return false;
  }
  const v = verifyActionCode({ challenge: body.actionChallenge, code: body.actionCode, employeeId: emp, action, ref });
  if (!v.ok) {
    res.status(428).json(Object.assign({ error: v.error, code: v.code, triesLeft: v.triesLeft }, info));
    return false;
  }
  return true;
}

module.exports = {
  ACTIONS, CODE_TTL_MS, makeChallenge, verifyActionCode, requireActionCode,
  _setTestBypass(v) { testBypass = Boolean(v); }
};
