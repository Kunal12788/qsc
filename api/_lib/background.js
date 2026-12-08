// api/_lib/background.js
// Lets a handler answer the browser first and finish slow work (like sending an email)
// afterwards. On Vercel this uses waitUntil, which keeps the function alive until the
// work is done. Locally (server.js) the process stays up anyway, so the work just runs.

let vercelWaitUntil = null;
try {
  ({ waitUntil: vercelWaitUntil } = require('@vercel/functions'));
} catch (e) {
  vercelWaitUntil = null;
}

function runInBackground(promise) {
  const safe = Promise.resolve(promise).catch((err) => {
    console.error('background task failed:', err && err.message);
  });
  if (typeof vercelWaitUntil === 'function') {
    try { vercelWaitUntil(safe); } catch (e) { /* outside a Vercel request: nothing to extend */ }
  }
  return safe;
}

module.exports = { runInBackground };
