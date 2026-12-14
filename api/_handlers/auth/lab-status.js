// api/auth/lab-status (handler)
// Public: tells the sign-in page whether working hours are open, so it can show the
// "working hours are closed" warning before anyone types. Reveals nothing else.
// The real enforcement is on the server and in the database, not here.

const { getProjectClient } = require('../../_lib/supabase-clients');
const { setCorsHeaders } = require('../../_lib/auth');
const { LAB_CLOSED_MESSAGE, MAINTENANCE_MESSAGE, readLabState, isClosedResult, maintenanceUntil } = require('../../_lib/lab-hours');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  res.setHeader('Cache-Control', 'no-store');

  const main = getProjectClient('main');
  if (!main.configured || !main.client) return res.status(200).json({ closed: false });
  const result = await readLabState(main.client);
  const closed = isClosedResult(result);
  const until = maintenanceUntil(result);
  const maintenance = until ? { maintenance: true, until: new Date(until).toISOString(), secondsLeft: Math.ceil((until - Date.now()) / 1000), maintenanceMessage: MAINTENANCE_MESSAGE } : {};
  return res.status(200).json(closed ? { closed: true, message: LAB_CLOSED_MESSAGE, ...maintenance } : { closed: false, ...maintenance });
};
