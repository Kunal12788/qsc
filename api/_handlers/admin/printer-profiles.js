// api/admin/printer-profiles.js
// Super admin only: the shared list of tag printer profiles (migration 09).
// POST   { id?, name, brand?, model?, printerName?, printMethod?, notes?, settings }  -> add or change one
// DELETE { id }                                                                      -> remove one
// Every device gets the list from /api/stages/bootstrap.

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString, isValidUuid } = require('../../_lib/auth');
const { tablesMissing } = require('../../_lib/trays');
const { announceChange } = require('../../_lib/live');

const NOT_SET_UP = 'Printer profiles are not set up in the database yet. Ask the administrator to run migration 09.';

// Each setting: [lowest, highest] for numbers, or the allowed values
const SETTINGS = {
  dpi: ['203', '300', '600'],
  density: [1, 15],
  speed: [1, 6],
  gap: [0, 10],
  direction: ['0', '1'],
  shiftX: [-40, 40],
  shiftY: [-25, 25],
  baud: ['9600', '19200', '38400', '57600', '115200'],
  calTop: [0, 6],
  calLeft: [0, 8],
  calBottom: [0, 6],
  calGap: [0, 30],
  fontScale: [70, 130]
};

// Only known settings, each inside its range, kept as text like the page's boxes
function cleanSettings(input) {
  const out = {};
  const src = input && typeof input === 'object' ? input : {};
  Object.keys(SETTINGS).forEach((key) => {
    if (src[key] === undefined || src[key] === null || src[key] === '') return;
    const rule = SETTINGS[key];
    if (typeof rule[0] === 'string') {
      const v = String(src[key]).trim();
      if (rule.includes(v)) out[key] = v;
      return;
    }
    const n = Number(src[key]);
    if (!Number.isFinite(n)) return;
    out[key] = String(Math.min(rule[1], Math.max(rule[0], n)));
  });
  return out;
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  // Same permission as managing employees and trays: the super admin only.
  const auth = await authenticateAndAuthorize(req, res, 'manage-employees', { maxRequests: 60 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const by = (auth.employee && auth.employee.id) || auth.user.email || 'super admin';
  const body = req.body || {};
  const id = body.id ? String(body.id).trim() : '';
  if (id && !isValidUuid(id)) return res.status(400).json({ error: 'Unknown printer profile.' });

  if (req.method === 'DELETE') {
    if (!id) return res.status(400).json({ error: 'Which profile? (id missing)' });
    const { error } = await db.from('ssr_printer_profiles').delete().eq('id', id);
    if (tablesMissing(error)) return res.status(503).json({ error: NOT_SET_UP, code: 'PROFILES_NOT_SET_UP' });
    if (error) return res.status(502).json({ error: error.message || 'Could not remove the profile.' });
    announceChange(null, 'PRINTERS');
    return res.status(200).json({ ok: true, removed: id });
  }

  const name = sanitizeString(body.name, 60);
  if (!name) return res.status(400).json({ error: 'Give the profile a name, for example "TSC TE244 counter 1".' });
  const row = {
    name,
    brand: sanitizeString(body.brand, 40) || '',
    model: sanitizeString(body.model, 60) || '',
    printer_name: sanitizeString(body.printerName, 120) || '',
    print_method: body.printMethod === 'driver' ? 'driver' : 'direct',
    notes: sanitizeString(body.notes, 300) || '',
    settings: cleanSettings(body.settings),
    updated_by: by
  };
  if (body.sortOrder !== undefined) row.sort_order = Math.floor(Number(body.sortOrder)) || 1000;

  const query = id
    ? db.from('ssr_printer_profiles').update(row).eq('id', id).select().maybeSingle()
    : db.from('ssr_printer_profiles').insert(row).select().single();
  const { data, error } = await query;
  if (tablesMissing(error)) return res.status(503).json({ error: NOT_SET_UP, code: 'PROFILES_NOT_SET_UP' });
  if (error && error.code === '23505') return res.status(409).json({ error: `A printer profile named "${name}" already exists. Choose another name.`, code: 'NAME_USED' });
  if (error) return res.status(502).json({ error: error.message || 'Could not save the profile.' });
  if (!data) return res.status(404).json({ error: 'This profile was removed meanwhile.' });
  announceChange(null, 'PRINTERS');
  return res.status(200).json({ ok: true, profile: data });
};

module.exports.cleanSettings = cleanSettings;
