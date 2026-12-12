// api/_lib/live.js
// After every save the server tells all open devices "batch X changed" through Supabase
// Realtime (a broadcast on the "ssr-live" channel). Each device then fetches just that
// change, so everyone sees it within about a second. Only ids are sent, never customer
// details. The message goes out after the answer to the saving device (it never slows a
// save down), and a failure here only means devices fall back to their regular check.

const { getProjectConfig } = require('./supabase-clients');
const { runInBackground } = require('./background');

const LIVE_TOPIC = 'ssr-live';

async function sendBroadcast(event, payload) {
  const cfg = getProjectConfig('main');
  if (!cfg.configured || typeof fetch !== 'function') return { ok: false, skipped: true };
  const url = `${cfg.url.replace(/\/+$/, '')}/realtime/v1/api/broadcast`;
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { apikey: cfg.secretKey, Authorization: `Bearer ${cfg.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: LIVE_TOPIC, event, payload: payload || {}, private: false }] }),
      signal: controller ? controller.signal : undefined
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: err && err.message };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// workflowId: the batch that changed; status: where it is now (both optional)
function announceChange(workflowId, status) {
  return runInBackground(sendBroadcast('changed', { workflowId: workflowId || null, status: status || null, at: Date.now() }));
}

module.exports = { announceChange, sendBroadcast, LIVE_TOPIC };
