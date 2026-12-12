// api/admin/[resource].js: one serverless function for every /api/admin/* endpoint.
// See api/_lib/dispatch.js for why the endpoints are grouped.
const { createDispatcher } = require('../_lib/dispatch');

module.exports = createDispatcher('resource', {
  'employees': () => require('../_handlers/admin/employees'),
  'lab-hours': () => require('../_handlers/admin/lab-hours'),
  'workflows': () => require('../_handlers/admin/workflows'),
  'vault-trays': () => require('../_handlers/admin/vault-trays'),
  'printer-profiles': () => require('../_handlers/admin/printer-profiles'),
  'print-stations': () => require('../_handlers/admin/print-stations'),
});
