// api/auth/otp-verify.js
// Step 2 of employee sign-in. Checks the emailed code, records who signed in
// (public.staff_access_log) and returns the signed employee pass that every later
// /api request must carry.

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString, ROLES } = require('../../_lib/auth');
const {
  CODE_MAX_ATTEMPTS,
  getSecret, normalizeEmployeeId, isValidEmployeeId, hashCode, safeEqual, signStaffSession
} = require('../../_lib/staff-session');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!getSecret()) {
    return res.status(503).json({ error: 'Sign-in codes are not set up on the server yet.', code: 'OTP_NOT_CONFIGURED' });
  }

  const t0 = Date.now();
  const auth = await authenticateAndAuthorize(req, res, 'staff-otp', { maxRequests: 30, allowWithoutStaffSession: true, employeeId: normalizeEmployeeId((req.body || {}).employeeId) });
  if (!auth.ok) return;
  const tAuth = Date.now() - t0;

  const body = req.body || {};
  const employeeId = normalizeEmployeeId(body.employeeId);
  const code = String(body.code == null ? '' : body.code).replace(/\D/g, '');
  if (!isValidEmployeeId(employeeId) || code.length !== 6) {
    return res.status(400).json({ error: 'Enter the 6-digit code from the email.', code: 'INVALID_INPUT' });
  }

  const db = auth.mainClient;
  const nowIso = new Date().toISOString();
  // The latest unused code and the employee are looked up together.
  const [codeRes, empRes] = await Promise.all([
    db.from('staff_login_codes')
      .select('id, code_hash, attempts, expires_at, sent_to')
      .eq('user_id', auth.user.id)
      .eq('employee_id', employeeId)
      .is('used_at', null)
      .order('created_at', { ascending: false })
      .limit(1),
    // is_super_admin comes with migration 18, is_admin with 19
    db.from('staff_employees')
      .select('employee_id, full_name, active, is_super_admin, is_admin')
      .eq('employee_id', employeeId)
      .maybeSingle()
      .then(r => (r.error && /is_admin|is_super_admin/i.test(r.error.message || ''))
        ? db.from('staff_employees').select('employee_id, full_name, active, is_super_admin').eq('employee_id', employeeId).maybeSingle()
        : r)
      .then(r => (r.error && /is_super_admin/i.test(r.error.message || ''))
        ? db.from('staff_employees').select('employee_id, full_name, active').eq('employee_id', employeeId).maybeSingle()
        : r)
  ]);
  if (codeRes.error) {
    console.error('otp-verify lookup failed:', codeRes.error.message);
    return res.status(500).json({ error: 'Could not check the code. Try again.', code: 'LOOKUP_FAILED' });
  }
  const entry = codeRes.data && codeRes.data[0];
  if (entry && entry.sent_to === 'MAIL_FAILED') {
    return res.status(502).json({ error: 'Your code could not be sent. Ask for a new code.', code: 'MAIL_FAILED' });
  }
  if (!entry || Date.parse(entry.expires_at) <= Date.now()) {
    return res.status(400).json({ error: 'This code has expired. Ask for a new one.', code: 'CODE_EXPIRED' });
  }
  const employee = empRes.data;
  if (!employee || !employee.active) {
    return res.status(403).json({ error: 'This employee ID has been suspended or removed. Ask the super admin.', code: 'EMPLOYEE_INACTIVE' });
  }
  if (entry.attempts >= CODE_MAX_ATTEMPTS) {
    return res.status(429).json({ error: 'Too many wrong tries. Ask for a new code.', code: 'TOO_MANY_ATTEMPTS' });
  }

  if (!safeEqual(entry.code_hash, hashCode(code, auth.user.id, employeeId))) {
    const attempts = entry.attempts + 1;
    await db.from('staff_login_codes').update({ attempts }).eq('id', entry.id);
    const left = Math.max(0, CODE_MAX_ATTEMPTS - attempts);
    return res.status(400).json({
      error: left > 0 ? `That code is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask for a new code.',
      code: left > 0 ? 'CODE_WRONG' : 'TOO_MANY_ATTEMPTS',
      attemptsLeft: left
    });
  }

  // Use the code once: only succeeds if nobody used it in the meantime.
  const { data: claimed, error: useErr } = await db
    .from('staff_login_codes')
    .update({ used_at: nowIso })
    .eq('id', entry.id)
    .is('used_at', null)
    .select('id');
  if (useErr || !claimed || !claimed.length) {
    return res.status(400).json({ error: 'This code was already used. Ask for a new one.', code: 'CODE_USED' });
  }

  const fwd = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']);
  const ip = typeof fwd === 'string' && fwd.trim() ? fwd.split(',')[0].trim() : ((req.socket && req.socket.remoteAddress) || '');
  const { error: logErr } = await db.from('staff_access_log').insert({
    user_id: auth.user.id,
    account_email: auth.user.email || '',
    role: auth.role,
    employee_id: employeeId,
    employee_name: employee.full_name,
    code_sent_to: entry.sent_to,
    ip_address: sanitizeString(ip, 64),
    user_agent: sanitizeString((req.headers && req.headers['user-agent']) || '', 400),
    signed_in_at: nowIso,
    // The database only answers this exact sign-in session (see current_user_role()).
    session_id: auth.sessionId || null
  });
  if (logErr) {
    // No record, no access: the whole point is knowing who signed in.
    console.error('otp-verify access log failed:', logErr.message);
    return res.status(500).json({ error: 'Could not record this sign-in. Try again.', code: 'RECORD_FAILED' });
  }

  const pass = signStaffSession({
    sessionId: auth.sessionId || null,
    userId: auth.user.id,
    employeeId,
    employeeName: employee.full_name,
    role: auth.role
  });
  // Browser-side timings sent with the code (all numbers, in ms).
  const c = body.clientTimings && typeof body.clientTimings === 'object' ? body.clientTimings : {};
  const n = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : '?');
  console.log(`[sign-in timing] check-code: answered in ${Date.now() - t0} ms (checks ${tAuth} ms); browser: password check ${n(c.password)} ms, send-code request ${n(c.sendCode)} ms, code box shown ${n(c.codeBox)} ms after clicking Send code, code typed ${n(c.waitForCode)} ms after that`);
  res.setHeader('Server-Timing', `auth;dur=${tAuth}, total;dur=${Date.now() - t0}`);
  return res.status(200).json({
    ok: true,
    staffSession: pass.token,
    expiresAt: new Date(pass.payload.exp).toISOString(),
    // Super admin / admin by employee ID (MASTER counts as super admin until someone is marked)
    employee: {
      id: employeeId,
      name: employee.full_name,
      superAdmin: employee.is_super_admin === true || auth.employeeSuperAdmin === true || (employee.is_super_admin === undefined && auth.role === ROLES.MASTER),
      admin: employee.is_super_admin === true || employee.is_admin === true || auth.employeeSuperAdmin === true || (employee.is_super_admin === undefined && auth.role === ROLES.MASTER)
    },
    role: auth.role
  });
};
