// api/_lib/trays.js
// Shared vault trays (migration 08). A tray space belongs to one batch at a time: the
// primary key of ssr_tray_spaces (tray_id, slot) makes a clash impossible even when two
// devices save at the same moment. Without the tables (migration 08 not run yet) nothing is
// reserved and nothing is blocked.

function tablesMissing(error) {
  return Boolean(error && (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message || '')));
}

// [{ trayId, slots: [..] }] from what the app sent, cleaned up (at most 1000 spaces).
function normalizeTraySpaces(input) {
  const out = [];
  let count = 0;
  (Array.isArray(input) ? input : []).forEach((t) => {
    const trayId = String((t && (t.trayId || t.boxId)) || '').trim().toUpperCase().slice(0, 20);
    if (!trayId) return;
    const slots = [...new Set((Array.isArray(t.slots) ? t.slots : []).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 100000))];
    if (!slots.length || count + slots.length > 1000) return;
    count += slots.length;
    out.push({ trayId, slots: slots.sort((a, b) => a - b) });
  });
  return out;
}

// Spaces already held by another batch, and spaces that do not exist.
// -> { taken: [{ trayId, slot }], invalid: [..], unavailable?: true }
async function checkTraySpaces(mainClient, spaces, workflowId) {
  const wanted = normalizeTraySpaces(spaces);
  if (!wanted.length) return { taken: [], invalid: [] };
  const ids = wanted.map((t) => t.trayId);
  const [{ data: trays, error: trayErr }, { data: used, error: usedErr }] = await Promise.all([
    mainClient.from('ssr_vault_trays').select('id, capacity, slot_start').in('id', ids),
    mainClient.from('ssr_tray_spaces').select('tray_id, slot, workflow_id').in('tray_id', ids)
  ]);
  if (tablesMissing(trayErr) || tablesMissing(usedErr)) return { taken: [], invalid: [], unavailable: true };
  if (trayErr || usedErr) throw trayErr || usedErr;
  const trayById = new Map((trays || []).map((t) => [t.id, t]));
  const usedBy = new Map((used || []).map((u) => [`${u.tray_id}:${u.slot}`, u.workflow_id]));
  const taken = [];
  const invalid = [];
  wanted.forEach((t) => {
    const tray = trayById.get(t.trayId);
    t.slots.forEach((slot) => {
      const first = tray ? tray.slot_start || 1 : 0;
      if (!tray || slot < first || slot > first + tray.capacity - 1) invalid.push({ trayId: t.trayId, slot });
      else {
        const owner = usedBy.get(`${t.trayId}:${slot}`);
        if (owner && owner !== workflowId) taken.push({ trayId: t.trayId, slot });
      }
    });
  });
  return { taken, invalid };
}

function describeSpaces(list) {
  const byTray = {};
  list.forEach(({ trayId, slot }) => { (byTray[trayId] = byTray[trayId] || []).push(slot); });
  return Object.entries(byTray).map(([t, s]) => `${t} space${s.length === 1 ? '' : 's'} ${s.join(', ')}`).join('; ');
}

// Give these spaces to this batch (replacing what it held before). Safe to repeat.
// -> { ok: true } | { ok: false, code: 'SPACES_TAKEN' | 'SPACES_INVALID', error, taken }
async function reserveTraySpaces(mainClient, workflowId, spaces) {
  const wanted = normalizeTraySpaces(spaces);
  const check = await checkTraySpaces(mainClient, wanted, workflowId);
  if (check.unavailable) return { ok: true, skipped: true };
  if (check.invalid.length) return { ok: false, code: 'SPACES_INVALID', error: `These tray spaces do not exist: ${describeSpaces(check.invalid)}.` };
  if (check.taken.length) return { ok: false, code: 'SPACES_TAKEN', taken: check.taken, error: `These tray spaces were just given to another batch: ${describeSpaces(check.taken)}. Choose other spaces.` };

  const { error: delErr } = await mainClient.from('ssr_tray_spaces').delete().eq('workflow_id', workflowId);
  if (delErr && !tablesMissing(delErr)) return { ok: false, error: delErr.message || 'Could not reserve the tray spaces.' };
  const rows = [];
  wanted.forEach((t) => t.slots.forEach((slot) => rows.push({ tray_id: t.trayId, slot, workflow_id: workflowId })));
  if (!rows.length) return { ok: true };
  const { error: insErr } = await mainClient.from('ssr_tray_spaces').insert(rows);
  if (!insErr) return { ok: true };
  if (insErr.code === '23505') {
    // Another device took one of them a moment ago
    const again = await checkTraySpaces(mainClient, wanted, workflowId);
    return { ok: false, code: 'SPACES_TAKEN', taken: again.taken, error: `These tray spaces were just given to another batch: ${describeSpaces(again.taken)}. Choose other spaces.` };
  }
  return { ok: false, error: insErr.message || 'Could not reserve the tray spaces.' };
}

// The batch has left the vault: its spaces are free for the next batch.
async function releaseTraySpaces(mainClient, workflowId) {
  try {
    const { error } = await mainClient.from('ssr_tray_spaces').delete().eq('workflow_id', workflowId);
    return { ok: !error || tablesMissing(error) };
  } catch (_) {
    return { ok: false };
  }
}

module.exports = { tablesMissing, normalizeTraySpaces, checkTraySpaces, reserveTraySpaces, releaseTraySpaces, describeSpaces };
