// api/admin/vault-trays.js
// Admins and super admins: the shared list of vault trays (migration 08).
// POST   { id, name?, capacity, slotStart?, type? }  -> add a tray, or change one
// DELETE { id }                                       -> remove a tray (only when no batch is in it)
// Every device gets the list from /api/stages/bootstrap.

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString } = require('../../_lib/auth');
const { tablesMissing } = require('../../_lib/trays');
const { announceChange } = require('../../_lib/live');

const NOT_SET_UP = 'Shared trays are not set up in the database yet. Ask the administrator to run migration 08.';

function cleanId(v) {
  return sanitizeString(v, 20).toUpperCase().replace(/\s+/g, '');
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  // Admins and super admins (by employee ID), on HALLMARK CENTER or MASTER HALLMARK CENTER.
  const auth = await authenticateAndAuthorize(req, res, 'manage-equipment', { maxRequests: 60 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const by = (auth.employee && auth.employee.id) || auth.user.email || 'super admin';
  const body = req.body || {};
  const id = cleanId(body.id);
  if (!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(id)) {
    return res.status(400).json({ error: 'Tray code: up to 20 letters, numbers and -, starting with a letter or number.' });
  }

  const { data: used, error: usedErr } = await db.from('ssr_tray_spaces').select('slot, workflow_id').eq('tray_id', id);
  if (tablesMissing(usedErr)) return res.status(503).json({ error: NOT_SET_UP, code: 'TRAYS_NOT_SET_UP' });
  if (usedErr) return res.status(502).json({ error: usedErr.message || 'Could not read the tray.' });
  const usedSlots = (used || []).map((u) => u.slot);

  if (req.method === 'DELETE') {
    if (usedSlots.length) {
      return res.status(409).json({ error: `Tray ${id} still holds ${usedSlots.length} piece space${usedSlots.length === 1 ? '' : 's'} of a batch. It can be removed once that batch is delivered.`, code: 'TRAY_IN_USE' });
    }
    const { error } = await db.from('ssr_vault_trays').delete().eq('id', id);
    if (error) return res.status(502).json({ error: error.message || 'Could not remove the tray.' });
    announceChange(null, 'TRAYS');
    return res.status(200).json({ ok: true, removed: id });
  }

  const capacity = Math.floor(Number(body.capacity));
  const slotStart = Math.max(1, Math.floor(Number(body.slotStart) || 1));
  if (!Number.isFinite(capacity) || capacity < 1 || capacity > 500) {
    return res.status(400).json({ error: 'A tray has 1 to 500 spaces.' });
  }
  // Shrinking or moving a tray must not drop a space a batch is using
  const outside = usedSlots.filter((s) => s < slotStart || s > slotStart + capacity - 1);
  if (outside.length) {
    return res.status(409).json({ error: `Tray ${id} has batch pieces in space${outside.length === 1 ? '' : 's'} ${outside.join(', ')}. Those spaces must stay until the batch is delivered.`, code: 'TRAY_IN_USE' });
  }
  const row = {
    id,
    name: sanitizeString(body.name, 60) || `Tray ${id}`,
    capacity,
    slot_start: slotStart,
    type: sanitizeString(body.type, 80) || 'General Ornaments',
    updated_by: by
  };
  if (body.sortOrder !== undefined) row.sort_order = Math.floor(Number(body.sortOrder)) || 1000;
  const { data, error } = await db.from('ssr_vault_trays').upsert(row, { onConflict: 'id' }).select().single();
  if (tablesMissing(error)) return res.status(503).json({ error: NOT_SET_UP, code: 'TRAYS_NOT_SET_UP' });
  if (error) return res.status(502).json({ error: error.message || 'Could not save the tray.' });
  announceChange(null, 'TRAYS');
  return res.status(200).json({ ok: true, tray: data });
};
