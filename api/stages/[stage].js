// api/stages/[stage].js: one serverless function for every /api/stages/* endpoint.
// See api/_lib/dispatch.js for why the endpoints are grouped.
const { createDispatcher } = require('../_lib/dispatch');

module.exports = createDispatcher('stage', {
  'assay-receive': () => require('../_handlers/stages/assay-receive'),
  'bill-generation': () => require('../_handlers/stages/bill-generation'),
  'bootstrap': () => require('../_handlers/stages/bootstrap'),
  'center-image': () => require('../_handlers/stages/center-image'),
  'delivery-assay': () => require('../_handlers/stages/delivery-assay'),
  'delivery': () => require('../_handlers/stages/delivery'),
  'print': () => require('../_handlers/stages/print'),
  'sheet-entry': () => require('../_handlers/stages/sheet-entry'),
  'receive-batch': () => require('../_handlers/stages/receive-batch'),
  'tag-generation': () => require('../_handlers/stages/tag-generation'),
});
