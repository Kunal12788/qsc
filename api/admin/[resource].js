// api/admin/[resource].js: one serverless function for every /api/admin/* endpoint.
// See api/_lib/dispatch.js for why the endpoints are grouped.
const { createDispatcher } = require('../_lib/dispatch');

module.exports = createDispatcher('resource', {
  'employees': () => require('../_handlers/admin/employees'),
  'lab-hours': () => require('../_handlers/admin/lab-hours'),
  'workflows': () => require('../_handlers/admin/workflows'),
  'vault-trays': () => require('../_handlers/admin/vault-trays'),
  'print-stations': () => require('../_handlers/admin/print-stations'),
  'erase-all': () => require('../_handlers/admin/erase-all'),
  'removals': () => require('../_handlers/admin/removals'),
  'code-channels': () => require('../_handlers/admin/code-channels'),
  'customers': () => require('../_handlers/admin/customers'),
  'whatsapp': () => require('../_handlers/admin/whatsapp'),
});
