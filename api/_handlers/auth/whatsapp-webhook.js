// api/auth/whatsapp-webhook (handler)
// Meta calls this for the lab's WhatsApp number:
//   GET  once, when the webhook is set up in Meta: answer the challenge if the verify token matches
//   POST every delivery report (sent / delivered / read / failed) and every message people send
// It is public (Meta has no sign-in), so a POST is trusted only with Meta's signature
// (X-Hub-Signature-256, made with the app secret WHATSAPP_APP_SECRET).

const crypto = require('crypto');
const { getProjectClient } = require('../../_lib/supabase-clients');
const { applyWebhook, signatureOk, notSetUp } = require('../../_lib/whatsapp-log');

function env(name) { return String(process.env[name] || '').trim(); }

async function readRaw(req) {
  if (req.rawBody && req.rawBody.length) return Buffer.isBuffer(req.rawBody) ? req.rawBody : Buffer.from(String(req.rawBody));
  if (typeof req.on !== 'function' || req.readableEnded) return null;
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

function sameText(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const q = req.query || {};
    const token = env('WHATSAPP_VERIFY_TOKEN');
    if (q['hub.mode'] === 'subscribe' && token && q['hub.verify_token'] && sameText(q['hub.verify_token'], token)) {
      res.setHeader('Content-Type', 'text/plain; charset=UTF-8');
      res.statusCode = 200;
      return res.end(String(q['hub.challenge'] || ''));
    }
    res.statusCode = 403;
    return res.end('Forbidden');
  }
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('Method not allowed'); }

  let raw = null;
  try { raw = await readRaw(req); } catch (e) { raw = null; }
  const secret = env('WHATSAPP_APP_SECRET');
  const sig = req.headers && (req.headers['x-hub-signature-256'] || req.headers['X-Hub-Signature-256']);
  if (!signatureOk(raw, sig, secret)) {
    console.warn('[whatsapp-webhook] refused: signature does not match');
    res.statusCode = 401;
    return res.end('Bad signature');
  }
  let payload = null;
  try { payload = raw && raw.length ? JSON.parse(raw.toString('utf8')) : req.body; } catch (e) { payload = req.body; }

  const main = getProjectClient('main');
  if (!main.configured || !main.client) { res.statusCode = 200; return res.end('ok'); }
  try {
    const done = await applyWebhook(main.client, payload);
    if (done.statuses || done.messages) console.log(`[whatsapp-webhook] ${done.statuses} status update(s), ${done.messages} message(s)`);
  } catch (e) {
    if (!notSetUp(e)) console.error('[whatsapp-webhook] failed:', e && e.message);
  }
  // Always 200: otherwise Meta keeps sending the same report again
  res.statusCode = 200;
  return res.end('ok');
};
