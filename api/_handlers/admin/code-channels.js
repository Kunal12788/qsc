// api/admin/code-channels (handler)
// Super admin only: for each role account, send sign-in codes on WhatsApp or by email.
// GET                              -> { roles, channels, whatsappReady, emailReady, updatedAt, updatedBy }
// POST { role, channel }           -> the same, after saving one role
// POST { channels: { ROLE: CH } }  -> the same, after saving several
// Only the Hallmark Center (super admin) role account, signed in with a super admin employee ID
// (where migration 18 is run), may read or change it.

const { setCorsHeaders, authenticateAndAuthorize, ALL_ROLES } = require('../../_lib/auth');
const { CHANNELS, DEFAULT_CHANNEL, NOT_SET_UP, cleanChannels, isMissingColumn, readCodeChannels } = require('../../_lib/code-channels');
const { isWhatsAppConfigured } = require('../../_lib/whatsapp');
const { isMailConfigured } = require('../../_lib/mailer');

// The signed-in employee must be a super admin (migration 18). The role alone is enough
// before migration 18, or while no employee is marked super admin yet (nobody is locked out).
async function isSuperAdminEmployee(auth) {
  const empId = auth.employee && auth.employee.id;
  if (!empId) return false;
  const r = await auth.mainClient.from('staff_employees').select('active, is_super_admin').eq('employee_id', empId).maybeSingle();
  if (r.error) return /is_super_admin|column/i.test(r.error.message || '');
  if (r.data && r.data.active !== false && r.data.is_super_admin === true) return true;
  const any = await auth.mainClient.from('staff_employees').select('employee_id').eq('is_super_admin', true).eq('active', true).limit(1);
  return !any.error && Array.isArray(any.data) && any.data.length === 0;
}

function answer(res, state, extra) {
  return res.status(200).json(Object.assign({
    ok: true,
    roles: ALL_ROLES,
    choices: CHANNELS,
    defaultChannel: DEFAULT_CHANNEL,
    channels: state.channels,
    updatedAt: state.updatedAt || null,
    updatedBy: state.updatedBy || null,
    whatsappReady: isWhatsAppConfigured(),
    emailReady: isMailConfigured()
  }, extra || {}));
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'manage-employees', { maxRequests: 60 });
  if (!auth.ok) return;
  if (!(await isSuperAdminEmployee(auth))) {
    return res.status(403).json({ error: 'Only a super admin employee ID can change where sign-in codes go.', code: 'SUPER_ADMIN_ONLY' });
  }
  const db = auth.mainClient;

  const current = await readCodeChannels(db);
  if (current.error) {
    const missing = isMissingColumn(current.error);
    return res.status(missing ? 409 : 500).json({ error: missing ? NOT_SET_UP : 'Could not read the sign-in code settings.', code: missing ? 'NOT_SET_UP' : 'LOAD_FAILED' });
  }
  if (req.method === 'GET') return answer(res, current);

  const body = req.body || {};
  let wanted;
  if (body.channels && typeof body.channels === 'object') {
    wanted = body.channels;
  } else {
    const role = String(body.role || '').toUpperCase();
    const channel = String(body.channel || '').toUpperCase();
    if (!ALL_ROLES.includes(role)) return res.status(400).json({ error: 'Unknown role.', code: 'INVALID_ROLE' });
    if (!CHANNELS.includes(channel)) return res.status(400).json({ error: 'Choose WhatsApp or Email.', code: 'INVALID_CHANNEL' });
    wanted = { [role]: channel };
  }
  const changes = cleanChannels(wanted);
  if (!Object.keys(changes).length) return res.status(400).json({ error: 'Nothing to save.', code: 'INVALID_INPUT' });

  const channels = Object.assign({}, current.channels, changes);
  const by = (auth.employee && auth.employee.id) || auth.user.email || 'super admin';
  const now = new Date().toISOString();
  const { error } = await db
    .from('lab_access_settings')
    .upsert({ id: 1, code_channels: channels, code_channels_updated_by: by, code_channels_updated_at: now }, { onConflict: 'id' });
  if (error) {
    const missing = isMissingColumn(error);
    return res.status(missing ? 409 : 500).json({ error: missing ? NOT_SET_UP : 'Could not save the sign-in code settings.', code: missing ? 'NOT_SET_UP' : 'SAVE_FAILED' });
  }
  console.log(`[code-channels] ${Object.entries(changes).map(([r, c]) => `${r}=${c}`).join(', ')} by ${by}`);
  return answer(res, { channels, updatedAt: now, updatedBy: by });
};
