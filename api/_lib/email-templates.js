// api/_lib/email-templates.js
// The sign-in code email. Email-safe HTML (tables + inline styles) that works in Gmail
// (web, Android, iPhone) and Outlook, plus a plain-text version. The code is shown
// directly in the subject and the body (no link to open). No employee ID is included.

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function roleLabel(role) {
  return String(role || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\(Assay Center\)/i, '(Assay Centre)');
}

function buildLoginCodeEmail({ employeeName, code, role, minutes, logoUrl }) {
  const who = employeeName ? employeeName.trim().split(/\s+/)[0] : 'there';
  const name = who.charAt(0).toUpperCase() + who.slice(1).toLowerCase();
  const digits = String(code).split('').map(escapeHtml);
  const roleText = roleLabel(role);
  const ink = '#1d1b16', muted = '#6b6458', gold = '#b8892b', goldSoft = '#fbf5e6', line = '#ece4d3';

  const codeCells = digits.map((d) =>
    `<td style="padding:0 3px"><div style="width:38px;height:50px;line-height:50px;text-align:center;font-family:'Courier New',Courier,monospace;font-size:26px;font-weight:700;color:${ink};background:#ffffff;border:1px solid ${line};border-radius:10px">${d}</div></td>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Your SSR Bullion sign-in code</title></head>
<body style="margin:0;padding:0;background:#f4f1ea">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(code)} is your sign-in code. It works for ${minutes} minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid ${line}">
    <tr><td style="height:6px;background:${gold};font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td align="center" style="padding:28px 24px 4px">
      <img src="${escapeHtml(logoUrl)}" width="64" height="64" alt="SSR" style="display:block;border:0;border-radius:50%">
      <div style="margin-top:12px;font-family:Arial,Helvetica,sans-serif;font-size:13px;letter-spacing:1px;color:${muted}">SSR HALLMARK CENTRE</div>
    </td></tr>
    <tr><td style="padding:16px 24px 0;font-family:Arial,Helvetica,sans-serif;color:${ink}">
      <h1 style="margin:0 0 8px;font-size:24px;line-height:1.3;font-weight:700;text-align:center">Your sign-in code</h1>
      <p style="margin:0;font-size:15px;line-height:1.6;color:${muted};text-align:center">Hi ${escapeHtml(name)}, enter this code on the sign-in page to finish signing in to the <b style="color:${ink}">${escapeHtml(roleText)}</b> account.</p>
    </td></tr>
    <tr><td align="center" style="padding:24px 12px 8px">
      <table role="presentation" cellpadding="0" cellspacing="0" style="background:${goldSoft};border-radius:16px">
        <tr><td style="padding:14px 9px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${codeCells}</tr></table></td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:4px 24px 24px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${muted}">
      Works for <b style="color:${ink}">${minutes} minutes</b> and can be used once.
    </td></tr>
    <tr><td style="padding:0 24px 28px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fdf2f0;border-radius:12px">
        <tr><td style="padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.55;color:#7a2e22">
          <b>Didn't try to sign in?</b> Someone may know this account's password. Tell your super admin straight away. Never share this code with anyone, not even SSR staff.
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:18px 24px;border-top:1px solid ${line};font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#9a9283;text-align:center">
      This is an automatic message from SSR Bullion. Please don't reply.
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;

  const text =
    `Hi ${name},\n\n` +
    `Your SSR Bullion sign-in code is ${code}\n\n` +
    `Enter it on the sign-in page to finish signing in to the ${roleText} account.\n` +
    `It works for ${minutes} minutes and can be used once.\n\n` +
    `Didn't try to sign in? Someone may know this account's password. Tell your super admin straight away.\n` +
    `Never share this code with anyone, not even SSR staff.\n`;

  return { subject: `${code} is your SSR Bullion sign-in code`, html, text };
}

module.exports = { buildLoginCodeEmail };

