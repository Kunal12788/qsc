// api/admin/lab-hours (handler)
// Super admin only: open or close working hours.
// GET  -> { closed, updatedAt, updatedBy }
// POST { closed: true|false } -> the new state
// While closed, everyone except the super admin is refused at sign-in and on every request
// (see authenticateAndAuthorize and current_user_role() in the database).

const { setCorsHeaders, authenticateAndAuthorize } = require('../../_lib/auth');
const { readLabState } = require('../../_lib/lab-hours');

function shape(row) {
  return {
    closed: Boolean(row && row.closed),
    updatedAt: (row && row.updated_at) || null,
    updatedBy: (row && row.updated_by) || null
  };
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'manage-employees', { maxRequests: 60 });
  if (!auth.ok) return;
  const db = auth.mainClient;

  if (req.method === 'GET') {
    const { data, error } = await readLabState(db);
    if (error) return res.status(500).json({ error: 'Could not read working hours. Run the latest database file.', code: 'LOAD_FAILED' });
    return res.status(200).json(shape(data));
  }

  const body = req.body || {};
  if (typeof body.closed !== 'boolean') {
    return res.status(400).json({ error: 'closed must be true or false.', code: 'INVALID_INPUT' });
  }
  const by = (auth.employee && auth.employee.id) || auth.user.email || 'super admin';
  const { data, error } = await db
    .from('lab_access_settings')
    .upsert({ id: 1, closed: body.closed, updated_by: by, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    .select('closed, updated_at, updated_by')
    .single();
  if (error) return res.status(500).json({ error: 'Could not save working hours. Run the latest database file.', code: 'SAVE_FAILED' });
  return res.status(200).json(shape(data));
};
