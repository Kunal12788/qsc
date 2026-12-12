// /api/stages/print: the one Print window of every page sends here. Any signed-in staff member
// may list the printers of a kind (tags, bills / A4, receipts), send to one, follow a job and
// cancel their own waiting job. kind comes in the body: TAGS, BILL or RECEIPT.
const { setCorsHeaders, authenticateAndAuthorize } = require('../../_lib/auth');
const ps = require('../../_lib/print-stations');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  const auth = await authenticateAndAuthorize(req, res, 'bootstrap');
  if (!auth.ok) return;
  if (req.method !== 'POST' || !ps.isStationAction(req.body)) return res.status(400).json({ error: 'Unknown action.' });
  const kind = String((req.body && req.body.kind) || '').toUpperCase();
  if (!ps.KIND_LIST.includes(kind)) return res.status(400).json({ error: 'Choose tags, bill or receipt.' });
  return ps.handleStageAction(req, res, auth, kind);
};
