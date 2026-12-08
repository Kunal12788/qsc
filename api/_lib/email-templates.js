// api/_lib/email-templates.js
// The sign-in code email. Email-safe HTML (tables + inline styles) that works in Gmail
// (web, Android, iPhone) and Outlook, plus a plain-text version. The code is shown
// directly in the subject and the body (no link to open). No employee ID is included.
// Kept short on purpose: on a phone the whole email, code included, fits on one screen
// below Gmail's own header, with no scrolling. Colours are the app's orange (#EA580C).

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function roleLabel(role) {
  return String(role || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\(Assay Center\)/i, '(Assay Centre)');
}

// The app's accent colours (css/theme.css)
const ORANGE = '#EA580C';       // --gold 234 88 12
const ORANGE_DEEP = '#C9450C';  // --gold-btn 201 69 12
const ORANGE_INK = '#B84008';   // --gold-ink 184 64 8
const ORANGE_SOFT = '#FFEDE0';  // --gold-soft 255 237 224
const INK = '#16181D';
const MUTED = '#5F6168';

function buildLoginCodeEmail({ employeeName, code, role, minutes, logoUrl }) {
  const who = employeeName ? employeeName.trim().split(/\s+/)[0] : 'there';
  const name = who.charAt(0).toUpperCase() + who.slice(1).toLowerCase();
  const digits = String(code).split('').map(escapeHtml);
  const roleText = roleLabel(role);

  const codeCells = digits.map((d) =>
    `<td style="padding:0 3px"><div style="width:40px;height:52px;line-height:52px;text-align:center;font-family:'Courier New',Courier,monospace;font-size:28px;font-weight:700;color:${ORANGE_INK};background:#ffffff;border-radius:10px;box-shadow:0 2px 0 rgba(184,64,8,.18)">${d}</div></td>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Your SSR Bullion sign-in code</title></head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(code)} is your sign-in code. It works for ${minutes} minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff">
<tr><td align="center" style="padding:8px 8px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;border-radius:18px;overflow:hidden;background:#ffffff;border:1px solid #F3D9C6">
    <tr><td style="background:${ORANGE};background-image:linear-gradient(135deg,${ORANGE} 0%,${ORANGE_DEEP} 100%);padding:14px 18px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td width="40" valign="middle"><img src="${escapeHtml(logoUrl)}" width="36" height="36" alt="SSR" style="display:block;border:0;border-radius:50%;background:#ffffff"></td>
        <td valign="middle" style="padding-left:10px;font-family:Arial,Helvetica,sans-serif;color:#ffffff">
          <div style="font-size:16px;font-weight:700;line-height:1.2">SSR Bullion</div>
          <div style="font-size:12px;line-height:1.3;color:#FFE2CC">Hallmark &amp; Assay Centre</div>
        </td>
        <td align="right" valign="middle" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;color:#ffffff">
          <span style="display:inline-block;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.18)">Sign-in code</span>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="padding:16px 18px 4px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:${INK}">
      Hi <b>${escapeHtml(name)}</b>, here's your code for the <b style="color:${ORANGE_INK}">${escapeHtml(roleText)}</b> account:
    </td></tr>
    <tr><td align="center" style="padding:12px 10px 6px">
      <table role="presentation" cellpadding="0" cellspacing="0" style="background:${ORANGE_SOFT};border-radius:16px">
        <tr><td style="padding:12px 9px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${codeCells}</tr></table></td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:6px 18px 14px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.4;color:${MUTED}">
      Works for <b style="color:${INK}">${minutes} minutes</b> and only once.
    </td></tr>
    <tr><td style="padding:10px 18px 14px;border-top:1px solid #F6E3D6;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.45;color:${MUTED}">
      <b style="color:${ORANGE_INK}">Not you?</b> Tell your super admin straight away. Never share this code with anyone.
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;

  const text =
    `Hi ${name},\n\n` +
    `Your SSR Bullion sign-in code for the ${roleText} account is ${code}\n\n` +
    `It works for ${minutes} minutes and only once.\n\n` +
    `Not you? Tell your super admin straight away. Never share this code with anyone.\n`;

  return { subject: `${code} is your SSR Bullion sign-in code`, html, text };
}

module.exports = { buildLoginCodeEmail };
