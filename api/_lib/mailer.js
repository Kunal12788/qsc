// api/_lib/mailer.js
// Sends sign-in codes through Google's SMTP server (Gmail).
// Needs GMAIL_USER (the Gmail or Google Workspace address that sends) and
// GMAIL_APP_PASSWORD (a 16-character App Password; the account needs 2-Step Verification).
// Optional MAIL_FROM_NAME (defaults to "SSR Bullion").

let transport = null;
let testTransport = null;

function isMailConfigured() {
  return Boolean(testTransport || (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD));
}

function getTransport() {
  if (testTransport) return testTransport;
  if (!transport) {
    const nodemailer = require('nodemailer');
    // pool: a warm server instance reuses its open Gmail connection for the next code.
    transport = nodemailer.createTransport({
      service: 'gmail',
      pool: true,
      maxConnections: 1,
      auth: {
        user: process.env.GMAIL_USER,
        pass: String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '')
      }
    });
  }
  return transport;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function sendLoginCode({ to, employeeName, employeeId, code, role, minutes }) {
  const fromName = process.env.MAIL_FROM_NAME || 'SSR Bullion';
  const from = `"${fromName.replace(/"/g, '')}" <${process.env.GMAIL_USER || 'no-reply@localhost'}>`;
  const who = employeeName ? employeeName.split(' ')[0] : 'there';
  const text =
    `Hi ${who},\n\n` +
    `Your SSR Bullion sign-in code is ${code}\n\n` +
    `It was requested for employee ID ${employeeId} on the ${role} account and works for ${minutes} minutes.\n` +
    `If you didn't try to sign in, tell your super admin straight away.\n`;
  const html =
    `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#16181d">` +
      `<p style="margin:0 0 16px">Hi ${escapeHtml(who)},</p>` +
      `<p style="margin:0 0 8px">Your SSR Bullion sign-in code is</p>` +
      `<p style="margin:0 0 20px;font-size:32px;font-weight:700;letter-spacing:8px">${escapeHtml(code)}</p>` +
      `<p style="margin:0 0 8px;color:#484a52">Requested for employee ID <b>${escapeHtml(employeeId)}</b> on the ` +
        `<b>${escapeHtml(role)}</b> account. It works for ${minutes} minutes.</p>` +
      `<p style="margin:0;color:#484a52">If you didn't try to sign in, tell your super admin straight away.</p>` +
    `</div>`;
  const message = { from, to, subject: `${code} is your SSR Bullion sign-in code`, text, html };
  try {
    return await getTransport().sendMail(message);
  } catch (err) {
    // A pooled connection can go stale while the server sleeps: start fresh and try once more.
    if (testTransport) throw err;
    try { if (transport) transport.close(); } catch (e) {}
    transport = null;
    return getTransport().sendMail(message);
  }
}

// Loads the mail library and sets up the transport ahead of time (no email is sent).
async function warmUp() {
  if (!isMailConfigured()) return;
  getTransport();
}

module.exports = {
  isMailConfigured,
  sendLoginCode,
  warmUp,
  // Tests swap in a fake transport.
  _setTestTransport(t) { testTransport = t; }
};
