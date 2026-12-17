// api/_lib/whatsapp.js
// Sends employee sign-in codes on WhatsApp through Meta's WhatsApp Cloud API.
//
// Set on the server (Vercel → Settings → Environment Variables):
//   WHATSAPP_ACCESS_TOKEN     permanent access token of the WhatsApp Business app (secret)
//   WHATSAPP_PHONE_NUMBER_ID  the "Phone number ID" of the sending number (not the number itself)
//   WHATSAPP_TEMPLATE_NAME    approved Authentication template (default: login_code)
//   WHATSAPP_TEMPLATE_LANG    its language code (default: en)
//   WHATSAPP_COPY_BUTTON      "false" if the template has no "Copy code" button (default: has one)
//   WHATSAPP_VERIFY_TOKEN     any long secret word, typed the same in Meta's webhook settings
//   WHATSAPP_APP_SECRET       the Meta app's "App secret": proves a webhook call really comes from Meta
// WhatsApp only lets a business start a chat with an approved template, so the code is sent
// as the Authentication template's {{1}}.

const GRAPH = 'https://graph.facebook.com/v21.0';
const TIMEOUT_MS = 8000;
let testSender = null;

function env(name, fallback) {
  const v = String(process.env[name] || '').trim();
  return v || fallback || '';
}

function isWhatsAppConfigured() {
  return Boolean(testSender || (env('WHATSAPP_ACCESS_TOKEN') && env('WHATSAPP_PHONE_NUMBER_ID')));
}

// "98300 12345", "+91 98300-12345", "09830012345" → "919830012345" (10 digits get India's 91)
function normalizeWhatsAppNumber(value) {
  let d = String(value == null ? '' : value).replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = '91' + d.slice(1);
  else if (d.length === 10) d = '91' + d;
  d = d.replace(/\D/g, '');
  return /^[1-9]\d{9,14}$/.test(d) ? d : '';
}

function maskPhone(number) {
  const d = String(number || '');
  if (d.length < 6) return '';
  const cc = d.length > 10 ? '+' + d.slice(0, d.length - 10) + ' ' : '';
  return `${cc}••••• ${d.slice(-5)}`;
}

async function sendWhatsAppCode({ to, code }) {
  const number = normalizeWhatsAppNumber(to);
  if (!number) throw new Error('No valid WhatsApp number');
  const t0 = Date.now();
  if (testSender) {
    const out = await testSender({ to: number, code });
    return { how: 'test', ms: Date.now() - t0, id: (out && out.id) || null, to: number };
  }
  const components = [{ type: 'body', parameters: [{ type: 'text', text: code }] }];
  if (!/^(false|0|no)$/i.test(env('WHATSAPP_COPY_BUTTON'))) {
    components.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(env('WHATSAPP_PHONE_NUMBER_ID'))}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('WHATSAPP_ACCESS_TOKEN')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: number,
        type: 'template',
        template: {
          name: env('WHATSAPP_TEMPLATE_NAME', 'login_code'),
          language: { code: env('WHATSAPP_TEMPLATE_LANG', 'en') },
          components
        }
      }),
      signal: controller.signal
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.messages) {
      const e = body && body.error;
      throw new Error(`WhatsApp refused (${res.status}${e && e.code ? `, code ${e.code}` : ''}): ${(e && (e.error_user_msg || e.message)) || 'no reason given'}`);
    }
    return { how: 'whatsapp', ms: Date.now() - t0, id: (body.messages[0] && body.messages[0].id) || null, to: number };
  } finally {
    clearTimeout(timer);
  }
}

// A normal text message (a reply from the inbox). WhatsApp allows it only within 24 hours of
// the person's last message to the number.
let testTextSender = null;
async function sendWhatsAppText({ to, text }) {
  const number = normalizeWhatsAppNumber(to);
  if (!number) throw new Error('No valid WhatsApp number');
  if (testTextSender) {
    const out = await testTextSender({ to: number, text });
    return { id: (out && out.id) || null, to: number };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(env('WHATSAPP_PHONE_NUMBER_ID'))}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('WHATSAPP_ACCESS_TOKEN')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: number, type: 'text', text: { preview_url: false, body: text } }),
      signal: controller.signal
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.messages) {
      const e = body && body.error;
      throw new Error(`WhatsApp refused (${res.status}${e && e.code ? `, code ${e.code}` : ''}): ${(e && (e.error_user_msg || e.message)) || 'no reason given'}`);
    }
    return { id: (body.messages[0] && body.messages[0].id) || null, to: number };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  isWhatsAppConfigured,
  normalizeWhatsAppNumber,
  maskPhone,
  sendWhatsAppCode,
  sendWhatsAppText,
  _setTestSender(fn) { testSender = fn; },
  _setTestTextSender(fn) { testTextSender = fn; }
};
