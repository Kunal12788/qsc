// api/auth/otp-send (handler)
// Step 1 of employee sign-in. The caller has already signed in to the shared role account
// (Supabase token). This looks up the typed employee ID, creates a 6-digit code and sends it
// on WhatsApp (Meta Cloud API) to the employee's WhatsApp number when the server and the
// employee have one; otherwise, or if WhatsApp refuses, it emails it through Gmail SMTP to the
// employee's personal email. Both are set by the super admin.
// The super admin also chooses, for each role account, WhatsApp or email (migration 20,
// Settings → Security → Sign-in codes). WhatsApp chosen: email is the fallback if WhatsApp
// fails or the employee has no number. Email chosen: WhatsApp only if there is no email.
// Speed: the lookups run together, and the email is sent in the background after the browser
// has its answer (Gmail takes 1-2 seconds). If the email fails, the code is voided and marked,
// and the code check tells the user to ask for a new one.

const { setCorsHeaders, authenticateAndAuthorize, checkRateLimit } = require('../../_lib/auth');
const {
  CODE_TTL_MS, CODE_RESEND_MS,
  getSecret, normalizeEmployeeId, isValidEmployeeId, maskEmail, generateCode, hashCode
} = require('../../_lib/staff-session');
const { isMailConfigured, sendLoginCode, warmUp, preconnect } = require('../../_lib/mailer');
const { runInBackground } = require('../../_lib/background');
const { isWhatsAppConfigured, normalizeWhatsAppNumber, maskPhone, sendWhatsAppCode } = require('../../_lib/whatsapp');
const { readCodeChannels, channelFor } = require('../../_lib/code-channels');
const { recordCode, cleanOldCodes } = require('../../_lib/whatsapp-log');

const MAIL_FAILED = 'MAIL_FAILED';

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    // The sign-in page calls this while the user is typing, so the function is already
    // loaded when they press "Send code". (No mail connection is opened here: it could go
    // stale while the server is paused between requests.)
    if (isMailConfigured()) warmUp();
    return res.status(200).end();
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const mailOn = isMailConfigured();
  const whatsappOn = isWhatsAppConfigured();
  if (!getSecret() || (!mailOn && !whatsappOn)) {
    return res.status(503).json({
      error: 'Sign-in codes are not set up on the server yet. Ask the super admin.',
      code: 'OTP_NOT_CONFIGURED'
    });
  }

  const t0 = Date.now();
  const steps = {};
  // Start connecting to Gmail now, while the checks below talk to the database.
  if (mailOn) runInBackground(preconnect());

  const auth = await authenticateAndAuthorize(req, res, 'staff-otp', { maxRequests: 20, allowWithoutStaffSession: true, employeeId: normalizeEmployeeId((req.body || {}).employeeId) });
  if (!auth.ok) return;
  steps.auth = Date.now() - t0;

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
  // The WhatsApp number column comes with migration 17; before that, email only.
  const findEmployee = async () => {
    const r = await db.from('staff_employees')
      .select('employee_id, full_name, personal_email, whatsapp_number, active')
      .eq('employee_id', employeeId)
      .maybeSingle();
    if (!r.error || !/whatsapp_number|column/i.test(r.error.message || '')) return r;
    return db.from('staff_employees')
      .select('employee_id, full_name, personal_email, active')
      .eq('employee_id', employeeId)
      .maybeSingle();
  };
  const [empRes, recentRes, channelsRes] = await Promise.all([
    findEmployee(),
    db.from('staff_login_codes')
      .select('created_at, sent_to')
      .eq('user_id', auth.user.id)
      .eq('employee_id', employeeId)
      .order('created_at', { ascending: false })
      .limit(1),
    readCodeChannels(db)
  ]);
  steps.lookups = Date.now() - t0 - steps.auth;
  if (empRes.error) {
    console.error('otp-send lookup failed:', empRes.error.message);
    return res.status(500).json({ error: 'Could not check the employee ID. Try again.', code: 'LOOKUP_FAILED' });
  }
  const employee = empRes.data;
  if (!employee || !employee.active) {
    return res.status(404).json({
      error: 'This employee ID is not registered or is switched off. Ask the super admin.',
      code: 'EMPLOYEE_NOT_FOUND'
    });
  }
  const last = recentRes.data && recentRes.data[0];
  if (last && last.sent_to !== MAIL_FAILED && Date.now() - Date.parse(last.created_at) < CODE_RESEND_MS) {
    return res.status(429).json({ error: 'A code was just sent. Wait a minute before asking for another.', code: 'RESEND_TOO_SOON' });
  }

  // Where this role's codes go (the super admin's choice)
  const chosen = channelFor(channelsRes && channelsRes.channels, auth.role);
  let phone = whatsappOn ? normalizeWhatsAppNumber(employee.whatsapp_number) : '';
  const email = mailOn ? employee.personal_email : '';
  if (chosen === 'EMAIL' && email) phone = ''; // email chosen: no WhatsApp message
  if (!phone && !email) {
    return res.status(400).json({
      error: chosen === 'EMAIL'
        ? 'This employee has no email for sign-in codes. Ask the super admin to add it.'
        : 'This employee has no WhatsApp number for sign-in codes. Ask the super admin to add it.',
      code: 'NO_CODE_DESTINATION'
    });
  }

  const code = generateCode();
  const { data: row, error: insErr } = await db
    .from('staff_login_codes')
    .insert({
      user_id: auth.user.id,
      employee_id: employeeId,
      code_hash: hashCode(code, auth.user.id, employeeId),
      sent_to: phone ? `whatsapp:+${phone}` : email,
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString()
    })
    .select('id')
    .single();
  if (insErr) {
    console.error('otp-send insert failed:', insErr.message);
    return res.status(500).json({ error: 'Could not create a code. Try again.', code: 'CODE_CREATE_FAILED' });
  }

  const minutes = Math.round(CODE_TTL_MS / 60000);
  const voidCode = () => db.from('staff_login_codes')
    .update({ sent_to: MAIL_FAILED, expires_at: new Date().toISOString() })
    .eq('id', row.id);

  // WhatsApp first: wait for Meta's answer (about a second), so the page can say where the code went
  let whatsappError = '';
  if (phone) {
    try {
      const sent = await sendWhatsAppCode({ to: phone, code, minutes });
      // Kept for MASTER HALLMARK CENTER → WhatsApp (who got a code; the code itself is never kept).
      // Saved before answering, so Meta's delivery report always finds the row.
      await recordCode(db, { waId: sent && sent.id, phone, employeeId, employeeName: employee.full_name, role: auth.role, ok: true });
      runInBackground(cleanOldCodes(db)); // records older than 7 days go
      steps.answer = Date.now() - t0;
      console.log(`[sign-in timing] send-code: WhatsApp accepted after ${steps.answer} ms (checks ${steps.auth} ms, lookups ${steps.lookups} ms, WhatsApp ${sent && sent.ms} ms)`);
      res.setHeader('Server-Timing', `auth;dur=${steps.auth}, lookups;dur=${steps.lookups}, total;dur=${steps.answer}`);
      return res.status(200).json({
        sent: true,
        channel: 'whatsapp',
        chosen,
        sentTo: maskPhone(phone),
        expiresInSeconds: Math.round(CODE_TTL_MS / 1000)
      });
    } catch (waErr) {
      // No numbers or codes are logged
      whatsappError = (waErr && waErr.message) || 'failed';
      console.error('otp-send WhatsApp failed:', whatsappError);
      await recordCode(db, { phone, employeeId, employeeName: employee.full_name, role: auth.role, ok: false, error: whatsappError });
      if (!email) {
        await voidCode();
        return res.status(502).json({ error: 'The code could not be sent on WhatsApp. Try again in a minute, or ask the super admin.', code: 'WHATSAPP_FAILED' });
      }
      await db.from('staff_login_codes').update({ sent_to: email }).eq('id', row.id);
    }
  }

  steps.answer = Date.now() - t0;
  runInBackground(
    sendLoginCode({
      to: employee.personal_email,
      employeeName: employee.full_name,
      code,
      role: auth.role,
      minutes
    }).then((sent) => {
      // One line per code sent; no codes or email addresses are logged.
      console.log(`[sign-in timing] send-code: answered in ${steps.answer} ms (checks ${steps.auth} ms, lookups ${steps.lookups} ms); email handed to Gmail after ${Date.now() - t0} ms via ${sent && sent.how} (${sent && sent.ms} ms)`);
    }).catch(async (mailErr) => {
      console.error('otp-send mail failed:', mailErr && mailErr.message);
      // Void the code and leave a mark so the code check can say what happened.
      await voidCode();
    })
  );

  res.setHeader('Server-Timing', `auth;dur=${steps.auth}, lookups;dur=${steps.lookups}, total;dur=${steps.answer}`);
  return res.status(200).json({
    sent: true,
    channel: 'email',
    chosen,
    whatsappFailed: Boolean(whatsappError) || undefined,
    sentTo: maskEmail(employee.personal_email),
    expiresInSeconds: Math.round(CODE_TTL_MS / 1000)
  });
};

module.exports.MAIL_FAILED = MAIL_FAILED;
