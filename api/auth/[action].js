// api/auth/[action].js: one serverless function for every /api/auth/* endpoint.
// See api/_lib/dispatch.js for why the endpoints are grouped.
const { createDispatcher } = require('../_lib/dispatch');

module.exports = createDispatcher('action', {
  'otp-send': () => require('../_handlers/auth/otp-send'),
  'lab-status': () => require('../_handlers/auth/lab-status'),
  'otp-verify': () => require('../_handlers/auth/otp-verify'),
  'print-station': () => require('../_handlers/auth/print-station'),
  'whatsapp-webhook': () => require('../_handlers/auth/whatsapp-webhook'),
});
