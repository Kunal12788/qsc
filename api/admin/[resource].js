// api/admin/[resource].js: one serverless function for every /api/admin/* endpoint.
// See api/_lib/dispatch.js for why the endpoints are grouped.
const { createDispatcher } = require('../_lib/dispatch');

module.exports = createDispatcher('resource', {
  'employees': () => require('../_handlers/admin/employees'),
  'workflows': () => require('../_handlers/admin/workflows'),
});
