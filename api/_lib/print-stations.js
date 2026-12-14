// api/_lib/print-stations.js
// Print stations (migration 10): a PC with printers runs the small SSR print program.
// The program never signs in; it holds a printer key (only its hash is stored) that can
// collect its own jobs and report them, through two database functions.

const crypto = require('crypto');
const { tablesMissing } = require('./trays');

const NOT_SET_UP = 'Print stations are not set up in the database yet. Ask the administrator to run migration 10.';
const ONLINE_MS = 60 * 1000; // seen in the last minute = online
const CODE_TTL_MS = 15 * 60 * 1000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L

function sha256(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

// A one-time pairing code like 7K4-Q9M-2XD
function newPairCode() {
  const bytes = crypto.randomBytes(9);
  let raw = '';
  for (let i = 0; i < 9; i++) raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return `${raw.slice(0, 3)}-${raw.slice(3, 6)}-${raw.slice(6)}`;
}
function cleanPairCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function newStationKey() {
  return crypto.randomBytes(32).toString('base64url');
}

function isOnline(row, now = Date.now()) {
  const t = row && row.last_seen_at ? Date.parse(row.last_seen_at) : 0;
  return Boolean(t && now - t < ONLINE_MS);
}

// What staff and the super admin may see about a station (never the key or code)
function publicStation(row, now = Date.now(), printers = []) {
  return {
    id: row.id,
    name: row.name,
    profileId: row.profile_id || null,
    computerName: row.computer_name || '',
    printers: printers.filter((p) => p.station_id === row.id).map((p) => {
      const now2 = printerState(p, isOnline(row, now), now);
      return Object.assign(publicPrinter(p), { printerState: now2.state, printerStateText: now2.text });
    }),
    paired: Boolean(row.key_hash),
    pairingOpen: Boolean(row.pair_code_hash && row.pair_expires_at && Date.parse(row.pair_expires_at) > now),
    pairExpiresAt: row.pair_expires_at || null,
    pairedAt: row.paired_at || null,
    lastSeenAt: row.last_seen_at || null,
    online: isOnline(row, now)
  };
}
function publicPrinter(p) {
  return { id: p.id, kind: p.kind, printerName: p.printer_name, label: p.label || p.printer_name, profileId: p.profile_id || null,
    state: p.state || null, stateText: p.state_text || '', stateAt: p.state_at || null,
    tsplSettings: p.kind === 'TAGS' ? cleanTsplSettings(p.tspl_settings) : null };
}
// A tag printer's TSC settings, kept inside what the TSC accepts (anything else is dropped)
function cleanTsplSettings(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  const num = (v, lo, hi, step) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return undefined;
    const r = step ? Math.round(n / step) * step : n;
    return Math.min(hi, Math.max(lo, Number(r.toFixed(2))));
  };
  if (raw.dpi !== undefined) out.dpi = Number(raw.dpi) === 300 ? 300 : 203;
  const set = (k, v) => { if (v !== undefined) out[k] = v; };
  set('density', raw.density === undefined ? undefined : num(raw.density, 1, 15, 1));
  set('speed', raw.speed === undefined ? undefined : num(raw.speed, 1, 6, 1));
  set('gap', raw.gap === undefined ? undefined : num(raw.gap, 0, 10, 0.5));
  if (raw.direction !== undefined) out.direction = String(raw.direction) === '0' ? 0 : 1;
  set('shiftX', raw.shiftX === undefined ? undefined : num(raw.shiftX, -40, 40, 0.5));
  set('shiftY', raw.shiftY === undefined ? undefined : num(raw.shiftY, -25, 25, 0.5));
  return Object.keys(out).length ? out : null;
}
// How a printer is now, as its PC last said (UNKNOWN when the PC is off or has not said lately)
function printerState(p, stationOnline, now = Date.now()) {
  if (!stationOnline || !p.state || !p.state_at || now - Date.parse(p.state_at) > 60000) return { state: 'UNKNOWN', text: '' };
  return { state: p.state, text: p.state_text || '' };
}

// What each page prints
const KIND_LIST = ['TAGS', 'BILL', 'RECEIPT'];
const KIND_WORD = { TAGS: 'tag', BILL: 'bill', RECEIPT: 'receipt' };
const MAX_JOB_CHARS = 3900000;
const byOrder = (a, b) => (a.sort_order || 0) - (b.sort_order || 0) || String(a.created_at || '').localeCompare(String(b.created_at || ''));

// The printers of some stations (all when stationIds is empty). null when not set up.
async function readPrinters(db, stationIds) {
  let q = db.from('ssr_station_printers').select('*');
  if (stationIds && stationIds.length) q = q.in('station_id', stationIds);
  const { data, error } = await q;
  if (error) return { error };
  return { rows: (data || []).slice().sort(byOrder) };
}
function hasPrinterFor(printers, stationId, kind) {
  return (printers || []).some((p) => p.station_id === stationId && p.kind === kind);
}

// The printers a PC chose at setup: [{ kind, name }] (older setups sent three names)
function cleanPrinterChoices(body, sanitizeString) {
  const out = [];
  const add = (kind, name) => {
    const n = sanitizeString(name, 200);
    if (!KIND_LIST.includes(kind) || !n) return;
    if (!out.some((p) => p.kind === kind && p.name === n)) out.push({ kind, name: n });
  };
  if (Array.isArray(body.printers)) body.printers.slice(0, 30).forEach((p) => p && add(String(p.kind || '').toUpperCase(), p.name));
  add('TAGS', body.printerName); add('BILL', body.billPrinterName); add('RECEIPT', body.receiptPrinterName);
  return out;
}
// Make the station's printers match the setup: same printers keep their name, profile and queue
async function syncStationPrinters(db, stationId, choices) {
  const have = await readPrinters(db, [stationId]);
  if (have.error) return { error: have.error };
  const keep = new Set();
  for (let i = 0; i < choices.length; i++) {
    const ch = choices[i];
    const old = have.rows.find((p) => p.kind === ch.kind && p.printer_name === ch.name && !keep.has(p.id));
    if (old) {
      keep.add(old.id);
      await db.from('ssr_station_printers').update({ sort_order: i + 1 }).eq('id', old.id);
    } else {
      const { data, error } = await db.from('ssr_station_printers').insert({ station_id: stationId, kind: ch.kind, printer_name: ch.name, label: ch.name, sort_order: i + 1 }).select().single();
      if (error) return { error };
      keep.add(data.id);
    }
  }
  for (const p of have.rows) if (!keep.has(p.id)) await db.from('ssr_station_printers').delete().eq('id', p.id);
  return { ok: true };
}

// A bill or receipt page: the page (HTML) and its paper, checked and kept as one text
function cleanDocument(doc) {
  if (!doc || typeof doc !== 'object' || typeof doc.html !== 'string' || !doc.html.trim()) return null;
  const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
  const pageWmm = num(doc.pageWmm, 40, 420);
  const pageHmm = num(doc.pageHmm, 20, 600);
  const heightMm = num(doc.heightMm, 10, 6000);
  if (!pageWmm || !pageHmm || !heightMm) return null;
  const out = { html: doc.html, pageWmm, pageHmm, heightMm };
  // Receipts: the same receipt as printer text (ESC/POS) for QZ Tray, with a small logo picture
  if (typeof doc.escpos === 'string' && doc.escpos.length > 10 && doc.escpos.length < 200000 && /^\x1B@/.test(doc.escpos)) {
    out.escpos = doc.escpos;
    if (typeof doc.logo === 'string' && doc.logo.length < 400000 && PNG_B64.test(doc.logo)) out.logo = doc.logo;
    // The receipt as designed, as a black-and-white picture at the printer's dot size
    if (typeof doc.raster === 'string' && doc.raster.length < 1500000 && PNG_B64.test(doc.raster)) out.raster = doc.raster;
  }
  return JSON.stringify(out);
}

// Tags: one picture (PNG, base64) per tag. The printer PC prints each one on a label with
// its own Windows printer settings (label size, darkness, speed).
const PNG_B64 = /^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/;
function cleanTagImages(doc) {
  // TSC commands, handed to QZ Tray on the print station
  if (doc && typeof doc.tspl === 'string') {
    const t = doc.tspl;
    if (!t.trim() || t.length > MAX_JOB_CHARS - 100 || !/\bPRINT\b/.test(t) || !/\bSIZE\b/.test(t)) return null;
    return JSON.stringify({ tspl: t });
  }
  const list = doc && Array.isArray(doc.images) ? doc.images : null;
  if (!list || !list.length || list.length > 2000) return null;
  if (!list.every((b) => typeof b === 'string' && b.length < 400000 && PNG_B64.test(b))) return null;
  return JSON.stringify({ images: list });
}

// Who sent a job (staff share one login per role, so the employee ID decides)
function senderKey(auth) {
  if (auth && auth.employee && auth.employee.id) return 'emp:' + auth.employee.id;
  return 'user:' + ((auth && auth.user && auth.user.id) || '');
}
const JOB_FIELDS = 'id, kind, label, status, error, copies, sent_by, sent_by_key, created_at, claimed_at, done_at, printer_id, station_id';
// With the job's note ("Printer is off - waiting"); before migration 11 the column is not there yet
async function selectJobs(build) {
  const res = await build(JOB_FIELDS + ', note');
  if (res && res.error && /note/i.test(String(res.error.message || ''))) return build(JOB_FIELDS);
  return res;
}

// A print queue: waiting and printing jobs (oldest first, numbered per printer), then the
// last finished ones. where: { stationId } or { printerId }; kinds: which kinds;
// me: sender key; admin: may cancel all; names: printer id -> label (shown on each job)
async function readQueue(db, where, kinds, me, admin, names) {
  const col = where.printerId ? 'printer_id' : 'station_id';
  const val = where.printerId || where.stationId;
  const active = await selectJobs((f) => db.from('ssr_print_jobs').select(f).eq(col, val).in('status', ['QUEUED', 'PRINTING']).order('created_at', { ascending: true }).limit(500));
  if (active.error) return { error: active.error };
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const recent = await selectJobs((f) => db.from('ssr_print_jobs').select(f).eq(col, val).gte('created_at', since).order('created_at', { ascending: false }).limit(200));
  if (recent.error) return { error: recent.error };
  const wanted = (j) => kinds.includes(j.kind || 'TAGS');
  const byTime = (a, b) => String(a.created_at).localeCompare(String(b.created_at));
  const place = {};
  const shape = (j) => {
    const kind = j.kind || 'TAGS';
    const line = j.printer_id || kind;
    let position = null;
    if (j.status === 'QUEUED') { place[line] = (place[line] || 0) + 1; position = place[line]; }
    const mine = Boolean(me) && j.sent_by_key === me;
    return { id: j.id, kind, printerId: j.printer_id || null, printer: (names && names[j.printer_id]) || '', label: j.label, status: j.status, error: j.error || null,
      copies: j.copies, sentBy: j.sent_by || '', sentAt: j.created_at, startedAt: j.claimed_at || null, doneAt: j.done_at || null, position, mine,
      note: j.status === 'PRINTING' ? (j.note || null) : null,
      canCancel: canBeCancelled(j) && (admin || mine) };
  };
  const waiting = (active.data || []).filter(wanted).sort(byTime);
  const live = waiting.filter((j) => j.status === 'PRINTING').concat(waiting.filter((j) => j.status === 'QUEUED')).map(shape);
  const done = (recent.data || []).filter((j) => wanted(j) && !['QUEUED', 'PRINTING'].includes(j.status)).slice(0, 15).map(shape);
  return { live, done };
}

// Waiting in the line, or taken but waiting for its printer (switched off, out of paper)
function canBeCancelled(j) {
  return j.status === 'QUEUED' || (j.status === 'PRINTING' && Boolean(j.note));
}
// Cancel a waiting job: whoever sent it, or the super admin. kinds limits which printers.
async function cancelJob(db, jobId, kinds, me, admin) {
  const { data: job, error } = await selectJobs((f) => db.from('ssr_print_jobs').select(f).eq('id', jobId).maybeSingle());
  if (error) return { status: 502, body: { error: error.message || 'Could not read the print job.' } };
  if (!job || !kinds.includes(job.kind || 'TAGS')) return { status: 404, body: { error: 'This print job is no longer there.' } };
  if (!admin && job.sent_by_key !== me) return { status: 403, body: { error: 'Only the person who sent it, or the super admin, can cancel this.', code: 'NOT_YOURS' } };
  if (!canBeCancelled(job)) return { status: 409, body: { error: job.status === 'PRINTING' ? 'It is already printing.' : 'It is not waiting any more.', code: 'NOT_WAITING' } };
  const { data: done, error: upErr } = await db.from('ssr_print_jobs').update({ status: 'CANCELLED', error: 'Cancelled', done_at: new Date().toISOString() })
    .eq('id', jobId).eq('status', job.status).select('id, status').maybeSingle();
  if (upErr) return { status: 502, body: { error: upErr.message || 'Could not cancel.' } };
  if (!done) return { status: 409, body: { error: 'It started printing just now.', code: 'NOT_WAITING' } };
  return { status: 200, body: { ok: true, job: done } };
}

// The print-station actions a stage page may use. kind: TAGS (Tag generation),
// BILL (Bill generation), RECEIPT (Receive batch). Staff choose a printer (not just a PC).
async function handleStageAction(req, res, auth, kind) {
  const { sanitizeString, isValidUuid } = require('./auth');
  const db = auth.mainClient;
  const body = req.body || {};
  const action = String(body.action || '').toUpperCase();
  const me = senderKey(auth);
  const admin = auth.role === 'SUPER ADMIN';

  // The chosen printer (or, from an older page, the first printer of this kind on a PC)
  const findPrinter = async () => {
    const printerId = String(body.printerId || '').trim();
    const stationId = String(body.stationId || '').trim();
    if (printerId && isValidUuid(printerId)) {
      const { data, error } = await db.from('ssr_station_printers').select('*').eq('id', printerId).maybeSingle();
      if (error) return { error };
      return { printer: data && data.kind === kind ? data : null };
    }
    if (stationId && isValidUuid(stationId)) {
      const all = await readPrinters(db, [stationId]);
      if (all.error) return { error: all.error };
      return { printer: all.rows.find((p) => p.kind === kind) || null };
    }
    return { printer: null };
  };

  if (action === 'LIST_PRINT_STATIONS') {
    const { data, error } = await db.from('ssr_print_stations').select('*').not('key_hash', 'is', null).order('name', { ascending: true });
    if (tablesMissing(error)) return res.status(200).json({ ok: true, stations: [], notSetUp: true });
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print stations.' });
    const printers = await readPrinters(db, (data || []).map((r) => r.id));
    if (printers.error && !tablesMissing(printers.error)) return res.status(502).json({ error: printers.error.message || 'Could not read the printers.' });
    const now = Date.now();
    const out = [];
    (data || []).forEach((st) => {
      (printers.rows || []).filter((p) => p.station_id === st.id && p.kind === kind).forEach((p) => {
        out.push({ id: p.id, stationId: st.id, stationName: st.name, name: `${st.name} · ${p.label || p.printer_name}`, printerName: p.printer_name,
          label: p.label || p.printer_name, online: isOnline(st, now), lastSeenAt: st.last_seen_at || null, waiting: 0, printing: 0,
          tsplSettings: kind === 'TAGS' ? cleanTsplSettings(p.tspl_settings) : null,
          printerState: printerState(p, isOnline(st, now), now).state, printerStateText: printerState(p, isOnline(st, now), now).text });
      });
    });
    // How many jobs each printer has in its line right now
    if (out.length) {
      const live = await db.from('ssr_print_jobs').select('printer_id, status').in('printer_id', out.map((p) => p.id)).in('status', ['QUEUED', 'PRINTING']).limit(2000);
      if (!live.error) (live.data || []).forEach((j) => {
        const p = out.find((x) => x.id === j.printer_id);
        if (p) { if (j.status === 'PRINTING') p.printing += 1; else p.waiting += 1; }
      });
    }
    return res.status(200).json({ ok: true, kind, stations: out });
  }
  if (action === 'SEND_TO_PRINT_STATION') {
    const commands = (kind === 'TAGS' ? cleanTagImages(body.document) : cleanDocument(body.document)) || '';
    if (!commands.trim()) return res.status(400).json({ error: 'Nothing to print.' });
    if (commands.length > MAX_JOB_CHARS) return res.status(413).json({ error: 'This is too large to send to a print station.' });
    const found = await findPrinter();
    if (found.error) return res.status(tablesMissing(found.error) ? 503 : 502).json({ error: tablesMissing(found.error) ? NOT_SET_UP : (found.error.message || 'Could not read the printer.') });
    const printer = found.printer;
    if (!printer) return res.status(409).json({ error: `Choose a ${KIND_WORD[kind]} printer of a print station.`, code: 'NO_PRINTER' });
    const { data: st, error: stErr } = await db.from('ssr_print_stations').select('*').eq('id', printer.station_id).maybeSingle();
    if (stErr) return res.status(502).json({ error: stErr.message || 'Could not read the print station.' });
    if (!st || !st.key_hash) return res.status(404).json({ error: 'This print station is not set up. Ask the super admin.' });
    const copies = Math.min(10, Math.max(1, Math.floor(Number(body.copies) || 1)));
    const workflowId = isValidUuid(String(body.workflowId || '')) ? String(body.workflowId) : null;
    const { data: job, error } = await db.from('ssr_print_jobs').insert({
      station_id: st.id,
      printer_id: printer.id,
      workflow_id: workflowId,
      kind,
      label: sanitizeString(body.label, 120) || (kind === 'BILL' ? 'Bill' : kind === 'RECEIPT' ? 'Receipt' : 'Tags'),
      commands,
      copies,
      sent_by_key: me,
      sent_by: (auth.employee && auth.employee.name) || (auth.profile && (auth.profile.full_name || auth.profile.email)) || auth.user.id
    }).select('id, status, created_at').single();
    if (error) return res.status(502).json({ error: error.message || 'Could not send to the print station.' });
    return res.status(200).json({ ok: true, job, station: { id: st.id, name: st.name, online: isOnline(st) }, printer: publicPrinter(printer) });
  }
  if (action === 'PRINT_JOB_STATUS') {
    const jobId = String(body.jobId || '').trim();
    if (!isValidUuid(jobId)) return res.status(400).json({ error: 'Unknown print job.' });
    const { data: job, error } = await selectJobs((f) => db.from('ssr_print_jobs').select(f).eq('id', jobId).maybeSingle());
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print job.' });
    if (!job) return res.status(404).json({ error: 'This print job is no longer there.' });
    return res.status(200).json({ ok: true, job });
  }
  if (action === 'PRINT_QUEUE') {
    const found = await findPrinter();
    if (found.error) return res.status(502).json({ error: found.error.message || 'Could not read the printer.' });
    if (!found.printer) return res.status(404).json({ error: 'Choose a printer.' });
    const q = await readQueue(db, { printerId: found.printer.id }, [kind], me, admin);
    if (q.error) return res.status(502).json({ error: q.error.message || 'Could not read the print queue.' });
    return res.status(200).json(Object.assign({ ok: true, kind }, q));
  }
  if (action === 'CANCEL_PRINT_JOB') {
    const jobId = String(body.jobId || '').trim();
    if (!isValidUuid(jobId)) return res.status(400).json({ error: 'Unknown print job.' });
    const r = await cancelJob(db, jobId, [kind], me, admin);
    return res.status(r.status).json(r.body);
  }
  return res.status(400).json({ error: 'Unknown action.' });
}
function isStationAction(body) {
  return Boolean(body) && /^(LIST_PRINT_STATIONS|SEND_TO_PRINT_STATION|PRINT_JOB_STATUS|PRINT_QUEUE|CANCEL_PRINT_JOB)$/.test(String(body.action || '').toUpperCase());
}

// Test pages for the bill and receipt printers
function testDocument(kind, stationName) {
  const when = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const safe = String(stationName || '').replace(/[<>&"]/g, '');
  const bill = kind === 'BILL';
  const w = bill ? 210 : 80;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:${w}mm auto;margin:0}html,body{margin:0;background:#fff;color:#000;font-family:Arial,sans-serif}`
    + `.p{width:${w}mm;padding:${bill ? 15 : 4}mm;box-sizing:border-box}h1{font-size:${bill ? 28 : 16}px;margin:0 0 8px;border-bottom:2px solid #000;padding-bottom:6px}p{margin:4px 0;font-size:${bill ? 14 : 11}px}</style></head>`
    + `<body><div class="p"><h1>SSR TEST PRINT</h1><p>${bill ? 'Bill printer (A4)' : 'Receipt printer'}</p><p>${safe}</p><p>${when}</p><p>If you can read this clearly, ${bill ? 'bills' : 'receipts'} will print correctly.</p></div></body></html>`;
  return JSON.stringify({ html, pageWmm: w, pageHmm: bill ? 297 : 60, heightMm: bill ? 297 : 60 });
}

// A test tag (50 x 15 mm), drawn by the printer PC and printed with its Windows settings
function testTagCommands(stationName, settings) {
  const st = Object.assign({ dpi: 203, density: 8, speed: 2, gap: 2, direction: 1, shiftX: -19, shiftY: 3.5 }, cleanTsplSettings(settings) || {});
  const dpm = st.dpi === 300 ? 12 : 8;
  const when = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const safe = (s) => String(s || '').replace(/["\r\n\\]+/g, ' ').slice(0, 30);
  const tspl = [
    'SIZE 50.0 mm, 15.0 mm', `GAP ${Number(st.gap).toFixed(1)} mm, 0 mm`, `DIRECTION ${st.direction},0`, 'REFERENCE 0,0', 'OFFSET 0 mm',
    `SHIFT ${Math.round(st.shiftX * dpm)},${Math.round(st.shiftY * dpm)}`, `SPEED ${st.speed}`, `DENSITY ${st.density}`, 'SET TEAR ON', 'CLS',
    `TEXT ${4 * dpm / 8 | 0},${4 * dpm / 8 | 0},"0",0,10,10,"SSR TEST TAG"`,
    `TEXT ${4 * dpm / 8 | 0},${dpm * 6},"0",0,7,7,"${safe(stationName)}"`,
    `TEXT ${4 * dpm / 8 | 0},${dpm * 10},"0",0,7,7,"${when}"`,
    'PRINT 1,1', ''
  ].join('\r\n');
  return JSON.stringify({ tspl });
}
function testTagDocument(stationName) {
  const when = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const safe = String(stationName || '').replace(/[<>&"]/g, '').slice(0, 40);
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff;color:#000;font-family:Arial,sans-serif}'
    + '.t{width:50mm;height:15mm;padding:1mm 1.5mm;box-sizing:border-box;overflow:hidden}b{display:block;font-size:9pt}span{display:block;font-size:6.5pt;white-space:nowrap;overflow:hidden}</style></head>'
    + `<body><div class="t"><b>SSR TEST TAG</b><span>${safe}</span><span>${when}</span></div></body></html>`;
  return JSON.stringify({ html, pageWmm: 50, pageHmm: 15, heightMm: 15 });
}

module.exports = {
  NOT_SET_UP, ONLINE_MS, CODE_TTL_MS, sha256, newPairCode, cleanPairCode, newStationKey,
  isOnline, publicStation, publicPrinter, printerState, cleanTsplSettings, testTagCommands, testTagDocument, tablesMissing,
  KIND_LIST, hasPrinterFor, readPrinters, cleanPrinterChoices, syncStationPrinters,
  cleanDocument, cleanTagImages, handleStageAction, isStationAction, testDocument,
  senderKey, readQueue, cancelJob
};
