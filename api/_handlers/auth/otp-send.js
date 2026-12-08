// api/auth/otp-send.js
// Step 1 of employee sign-in. The caller has already signed in to the shared role account
// (Supabase token). This looks up the typed employee ID, creates a 6-digit code and emails it
// through Gmail SMTP to that employee's personal email, set by the super admin.

const { setCorsHeaders, authenticateAndAuthorize, checkRateLimit } = require('../../_lib/auth');
const {
  CODE_TTL_MS, CODE_RESEND_MS,
  getSecret, normalizeEmployeeId, isValidEmployeeId, maskEmail, generateCode, hashCode
} = require('../../_lib/staff-session');
const { isMailConfigured, sendLoginCode } = require('../../_lib/mailer');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!getSecret() || !isMailConfigured()) {
    return res.status(503).json({
      error: 'Sign-in codes are not set up on the server yet. Ask the super admin.',
      code: 'OTP_NOT_CONFIGURED'
    });
  }

  const auth = await authenticateAndAuthorize(req, res, 'staff-otp', { maxRequests: 20, allowWithoutStaffSession: true });
  if (!auth.ok) return;

  const employeeId = normalizeEmployeeId((req.body || {}).employeeId);
  if (!isValidEmployeeId(employeeId)) {
    return res.status(400).json({ error: 'Enter a valid employee ID.', code: 'INVALID_EMPLOYEE_ID' });
  }

  // At most 5 codes per employee in 15 minutes, whatever account is used.
  const perEmployee = checkRateLimit(`otp-send:${employeeId}`, { windowMs: 15 * 60 * 1000, maxRequests: 5 });
  if (!perEmployee.allowed) {
    return res.status(429).json({ error: 'Too many codes requested. Wait 15 minutes and try again.', code: 'RATE_LIMITED' });
  }

  const db = auth.mainClient;
  const { data: employee, error: empErr } = await db
    .from('staff_employees')
    .select('employee_id, full_name, personal_email, active')
    .eq('employee_id', employeeId)
    .maybeSingle();
  if (empErr) {
    console.error('otp-send lookup failed:', empErr.message);
    return res.status(500).json({ error: 'Could not check the employee ID. Try again.', code: 'LOOKUP_FAILED' });
  }
  if (!employee || !employee.active) {
    return res.status(404).json({
      error: 'This employee ID is not registered or is switched off. Ask the super admin.',
      code: 'EMPLOYEE_NOT_FOUND'
    });
  }

  const { data: recent } = await db
    .from('staff_login_codes')
    .select('created_at')
    .eq('user_id', auth.user.id)
    .eq('employee_id', employeeId)
    .order('created_at', { ascending: false })
    .limit(1);
  if (recent && recent[0] && Date.now() - Date.parse(recent[0].created_at) < CODE_RESEND_MS) {
    return res.status(429).json({ error: 'A code was just sent. Wait a minute before asking for another.', code: 'RESEND_TOO_SOON' });
  }

  const code = generateCode();
  const { data: row, error: insErr } = await db
    .from('staff_login_codes')
    .insert({
      user_id: auth.user.id,
      employee_id: employeeId,
      code_hash: hashCode(code, auth.user.id, employeeId),
      sent_to: employee.personal_email,
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString()
    })
    .select('id')
    .single();
  if (insErr) {
    console.error('otp-send insert failed:', insErr.message);
    return res.status(500).json({ error: 'Could not create a code. Try again.', code: 'CODE_CREATE_FAILED' });
  }

  try {
    await sendLoginCode({
      to: employee.personal_email,
      employeeName: employee.full_name,
      employeeId,
      code,
      role: auth.role,
      minutes: Math.round(CODE_TTL_MS / 60000)
    });
  } catch (mailErr) {
    console.error('otp-send mail failed:', mailErr && mailErr.message);
    await db.from('staff_login_codes').delete().eq('id', row.id);
    return res.status(502).json({ error: 'The email could not be sent. Try again in a minute.', code: 'MAIL_FAILED' });
  }

  return res.status(200).json({
    sent: true,
    sentTo: maskEmail(employee.personal_email),
    expiresInSeconds: Math.round(CODE_TTL_MS / 1000)
  });
};
