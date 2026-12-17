// api/admin/print-stations.js
// Super admin only: the print stations (migration 10).
// GET                                      -> the stations, with online / paired status
// POST { action: 'CREATE', name, profileId? }   -> a new station and its one-time pairing code
// POST { action: 'NEW_CODE', id }          -> a fresh pairing code (to set the program up again)
// POST { action: 'UPDATE', id, name?, profileId? }
// POST { action: 'TEST', id }              -> a test on each of its printers
// POST { action: 'QUEUE', id }             -> its print queue (all printers)
// POST { action: 'UPDATE_PRINTER', id, printerId, label?, tsplSettings? } -> name / TSC settings of one printer
// POST { action: 'CANCEL', id, jobId }     -> cancel a waiting job
// DELETE { id }                            -> remove it (its program stops at once)

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString, isValidUuid } = require('../../_lib/auth');
const ps = require('../../_lib/print-stations');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'manage-equipment', { maxRequests: 120 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const by = (auth.employee && auth.employee.id) || auth.user.email || 'super admin';
  const body = req.body || {};
  const missing = (error) => ps.tablesMissing(error);

  if (req.method === 'GET') {
    const { data, error } = await db.from('ssr_print_stations').select('*').order('name', { ascending: true });
    if (missing(error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print stations.' });
    const printers = await ps.readPrinters(db, []);
    if (printers.error && !missing(printers.error)) return res.status(502).json({ error: printers.error.message || 'Could not read the printers.' });
    const now = Date.now();
    return res.status(200).json({ ok: true, stations: (data || []).map((r) => ps.publicStation(r, now, printers.rows || [])) });
  }

  const id = body.id ? String(body.id).trim() : '';
  if (id && !isValidUuid(id)) return res.status(400).json({ error: 'Unknown print station.' });
  const profileId = body.profileId ? String(body.profileId).trim() : null;
  if (profileId && !isValidUuid(profileId)) return res.status(400).json({ error: 'Unknown printer profile.' });

  if (req.method === 'DELETE') {
    if (!id) return res.status(400).json({ error: 'Which print station? (id missing)' });
    const { error } = await db.from('ssr_print_stations').delete().eq('id', id);
    if (missing(error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (error) return res.status(502).json({ error: error.message || 'Could not remove the print station.' });
    return res.status(200).json({ ok: true, removed: id });
  }

  const action = String(body.action || '').toUpperCase();
  const withCode = async (stationId, extra) => {
    const code = ps.newPairCode();
    const expires = new Date(Date.now() + ps.CODE_TTL_MS).toISOString();
    const { data, error } = await db.from('ssr_print_stations')
      .update(Object.assign({ pair_code_hash: ps.sha256(ps.cleanPairCode(code)), pair_expires_at: expires }, extra || {}))
      .eq('id', stationId).select().maybeSingle();
    if (error) return res.status(502).json({ error: error.message || 'Could not make a pairing code.' });
    if (!data) return res.status(404).json({ error: 'This print station was removed meanwhile.' });
    return res.status(200).json({ ok: true, station: ps.publicStation(data), pairCode: code, pairExpiresAt: expires });
  };

  if (action === 'CREATE') {
    const name = sanitizeString(body.name, 60);
    if (!name) return res.status(400).json({ error: 'Give the print station a name, for example "PC 1 – TSC counter".' });
    const { data, error } = await db.from('ssr_print_stations').insert({ name, profile_id: profileId, created_by: by }).select().single();
    if (missing(error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (error && error.code === '23505') return res.status(409).json({ error: `A print station named "${name}" already exists.`, code: 'NAME_USED' });
    if (error) return res.status(502).json({ error: error.message || 'Could not add the print station.' });
    return withCode(data.id);
  }
  if (!id) return res.status(400).json({ error: 'Which print station? (id missing)' });

  if (action === 'NEW_CODE') return withCode(id);

  // One printer: its own name (label) and, for tag printers, its printer profile
  if (action === 'UPDATE_PRINTER') {
    const printerId = String(body.printerId || '').trim();
    if (!isValidUuid(printerId)) return res.status(400).json({ error: 'Unknown printer.' });
    const changes = {};
    if (body.label !== undefined) {
      const label = sanitizeString(body.label, 60);
      if (!label) return res.status(400).json({ error: 'Give the printer a name, for example "TSC left".' });
      changes.label = label;
    }
    if (body.profileId !== undefined) changes.profile_id = profileId;
    if (body.tsplSettings !== undefined) changes.tspl_settings = ps.cleanTsplSettings(body.tsplSettings);
    if (!Object.keys(changes).length) return res.status(400).json({ error: 'Nothing to change.' });
    const { data, error } = await db.from('ssr_station_printers').update(changes).eq('id', printerId).eq('station_id', id).select().maybeSingle();
    if (missing(error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (error) return res.status(502).json({ error: error.message || 'Could not save the printer.' });
    if (!data) return res.status(404).json({ error: 'This printer was removed meanwhile.' });
    return res.status(200).json({ ok: true, printer: ps.publicPrinter(data) });
  }

  // The whole queue of a station (all its printers), and cancelling any waiting job
  if (action === 'QUEUE') {
    const pr = await ps.readPrinters(db, [id]);
    const names = {};
    (pr.rows || []).forEach((p) => { names[p.id] = p.label || p.printer_name; });
    const q = await ps.readQueue(db, { stationId: id }, ps.KIND_LIST, ps.senderKey(auth), true, names);
    if (missing(q.error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (q.error) return res.status(502).json({ error: q.error.message || 'Could not read the print queue.' });
    return res.status(200).json(Object.assign({ ok: true }, q));
  }
  if (action === 'CANCEL') {
    const jobId = String(body.jobId || '').trim();
    if (!isValidUuid(jobId)) return res.status(400).json({ error: 'Unknown print job.' });
    const r = await ps.cancelJob(db, jobId, ['TAGS', 'BILL', 'RECEIPT'], ps.senderKey(auth), true);
    return res.status(r.status).json(r.body);
  }

  if (action === 'UPDATE') {
    const changes = {};
    if (body.name !== undefined) {
      const name = sanitizeString(body.name, 60);
      if (!name) return res.status(400).json({ error: 'A print station needs a name.' });
      changes.name = name;
    }
    if (body.profileId !== undefined) changes.profile_id = profileId;
    const { data, error } = await db.from('ssr_print_stations').update(changes).eq('id', id).select().maybeSingle();
    if (missing(error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (error && error.code === '23505') return res.status(409).json({ error: 'Another print station has this name.', code: 'NAME_USED' });
    if (error) return res.status(502).json({ error: error.message || 'Could not save the print station.' });
    if (!data) return res.status(404).json({ error: 'This print station was removed meanwhile.' });
    return res.status(200).json({ ok: true, station: ps.publicStation(data) });
  }

  if (action === 'TEST') {
    const { data: st, error: stErr } = await db.from('ssr_print_stations').select('*').eq('id', id).maybeSingle();
    if (missing(stErr)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (stErr) return res.status(502).json({ error: stErr.message || 'Could not read the print station.' });
    if (!st) return res.status(404).json({ error: 'This print station was removed meanwhile.' });
    if (!st.key_hash) return res.status(409).json({ error: 'This print station is not set up yet. Run the program on its PC with the pairing code first.', code: 'NOT_PAIRED' });
    // One test on each printer the station has (or just the one asked for)
    const pr = await ps.readPrinters(db, [id]);
    if (pr.error) return res.status(missing(pr.error) ? 503 : 502).json({ error: missing(pr.error) ? ps.NOT_SET_UP : (pr.error.message || 'Could not read the printers.') });
    const only = body.printerId ? String(body.printerId) : '';
    const tests = (pr.rows || []).filter((p) => !only || p.id === only).map((p) => {
      const name = p.label || p.printer_name;
      if (p.kind === 'TAGS') return { printer: p, label: `Test print (${name})`, commands: ps.testTagCommands(`${st.name} · ${name}`, p.tspl_settings) };
      return { printer: p, label: `Test print (${name})`, commands: ps.testDocument(p.kind, `${st.name} · ${name}`) };
    });
    if (!tests.length) return res.status(409).json({ error: 'This print station has no printer chosen. Set it up again.', code: 'NO_PRINTER' });
    const jobs = [];
    for (const t of tests) {
      const { data: job, error } = await db.from('ssr_print_jobs')
        .insert({ station_id: id, printer_id: t.printer.id, kind: t.printer.kind, label: t.label, commands: t.commands, copies: 1, sent_by: by, sent_by_key: ps.senderKey(auth) }).select('id, kind, status, created_at').single();
      if (error) return res.status(502).json({ error: error.message || 'Could not send the test print.' });
      jobs.push(job);
    }
    return res.status(200).json({ ok: true, job: jobs[0], jobs, online: ps.isOnline(st) });
  }

  return res.status(400).json({ error: 'Unknown action.' });
};
