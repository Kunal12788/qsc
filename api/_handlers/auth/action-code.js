// api/auth/action-code (handler)
// POST { employeeId, action, ref, check: true, code, challenge } -> { ok } when the typed code is right
// POST { employeeId, action, ref } -> emails a 6-digit code to that employee and answers
// { sent, challenge, sentTo, expiresInSeconds, label }. The code itself is never sent back or kept.
// The signed-in device must have an employee pass (any role account). See api/_lib/action-code.js.

const { setCorsHeaders, authenticateAndAuthorize, checkRateLimit, sanitizeString } = require('../../_lib/auth');
const { normalizeEmployeeId, isValidEmployeeId, maskEmail, generateCode } = require('../../_lib/staff-session');
const { isMailConfigured, sendNotice } = require('../../_lib/mailer');
const { ACTIONS, CODE_TTL_MS, makeChallenge, verifyActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'action-code', { maxRequests: 60 });
  if (!auth.ok) return;

  const body = req.body || {};
  const action = String(body.action || '').toUpperCase();
  if (!ACTIONS[action]) return res.status(400).json({ error: 'Unknown step.', code: 'INVALID_ACTION' });
  const employeeId = normalizeEmployeeId(body.employeeId || (auth.employee && auth.employee.id) || '');
  if (!isValidEmployeeId(employeeId)) return res.status(400).json({ error: 'Type a valid Employee ID.', code: 'INVALID_EMPLOYEE_ID' });
  const ref = sanitizeString(body.ref, 300);

  // CHECK: is the typed code right? (asked before the work is saved; the save checks again)
  if (body.check === true) {
    const v = verifyActionCode({ challenge: body.challenge, code: body.code, employeeId, action, ref });
    if (v.ok) return res.status(200).json({ ok: true });
    return res.status(400).json({ error: v.error, code: v.code, triesLeft: v.triesLeft });
  }

  if (!isMailConfigured()) return res.status(503).json({ error: 'Email is not set up on the server, so no code can be sent.', code: 'MAIL_NOT_CONFIGURED' });
  // Not more than 12 codes per employee in 10 minutes
  const limit = checkRateLimit(`action-code:${employeeId}`, { windowMs: 10 * 60 * 1000, maxRequests: 12 });
  if (!limit.allowed) return res.status(429).json({ error: 'Too many codes asked for. Wait a few minutes and try again.', code: 'RATE_LIMITED' });

  const r = await auth.mainClient.from('staff_employees').select('employee_id, full_name, personal_email, active').eq('employee_id', employeeId).maybeSingle();
  if (r.error) return res.status(502).json({ error: 'Could not check the employee ID. Try again.', code: 'LOOKUP_FAILED' });
  const emp = r.data;
  if (!emp || emp.active === false) return res.status(404).json({ error: 'No active employee has this Employee ID.', code: 'EMPLOYEE_NOT_FOUND' });
  if (!emp.personal_email) return res.status(400).json({ error: 'This employee has no email for codes. Ask the super admin to add it.', code: 'NO_EMAIL' });

  const code = generateCode();
  const { challenge } = makeChallenge({ employeeId, action, ref, code });
  const label = ACTIONS[action];
  const minutes = Math.round(CODE_TTL_MS / 60000);
  try {
    await sendNotice({
      to: emp.personal_email,
      subject: `${code} is your code to confirm ${label}`,
      text: [
        `Hello ${emp.full_name || ''},`.trim(),
        '',
        `Your code to confirm ${label} is: ${code}`,
        '',
        `It works for ${minutes} minutes, only for this one confirmation.`,
        'If you did not ask for it, do not share it and tell your super admin.',
        '',
        'SSR Hallmark Center'
      ].join('\n')
    });
  } catch (e) {
    console.error('action-code mail failed:', e && e.message);
    return res.status(502).json({ error: 'The code could not be emailed. Try again in a minute.', code: 'MAIL_FAILED' });
  }
  console.log(`[action-code] ${action} code sent to employee ${employeeId}`);
  return res.status(200).json({ sent: true, challenge, sentTo: maskEmail(emp.personal_email), expiresInSeconds: Math.round(CODE_TTL_MS / 1000), label, employeeId, employeeName: emp.full_name || '' });
};
