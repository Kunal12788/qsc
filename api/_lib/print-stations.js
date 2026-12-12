// api/_lib/print-stations.js
// Print stations (migration 10): a PC with a tag printer runs the small SSR print program.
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
function publicStation(row, now = Date.now()) {
  return {
    id: row.id,
    name: row.name,
    profileId: row.profile_id || null,
    printerName: row.printer_name || '',
    billPrinter: row.bill_printer || '',
    receiptPrinter: row.receipt_printer || '',
    computerName: row.computer_name || '',
    paired: Boolean(row.key_hash),
    pairingOpen: Boolean(row.pair_code_hash && row.pair_expires_at && Date.parse(row.pair_expires_at) > now),
    pairExpiresAt: row.pair_expires_at || null,
    pairedAt: row.paired_at || null,
    lastSeenAt: row.last_seen_at || null,
    online: isOnline(row, now)
  };
}

// What each page may print, and which printer of the station does it
const KINDS = { TAGS: 'printer_name', BILL: 'bill_printer', RECEIPT: 'receipt_printer' };
const MAX_JOB_CHARS = 3900000;

function hasPrinterFor(row, kind) {
  return Boolean(row && row.key_hash && String(row[KINDS[kind]] || '').trim());
}

// A bill or receipt page: the page (HTML) and its paper, checked and kept as one text
function cleanDocument(doc) {
  if (!doc || typeof doc !== 'object' || typeof doc.html !== 'string' || !doc.html.trim()) return null;
  const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
  const pageWmm = num(doc.pageWmm, 40, 420);
  const pageHmm = num(doc.pageHmm, 20, 600);
  const heightMm = num(doc.heightMm, 10, 6000);
  if (!pageWmm || !pageHmm || !heightMm) return null;
  return JSON.stringify({ html: doc.html, pageWmm, pageHmm, heightMm });
}

// Who sent a job (staff share one login per role, so the employee ID decides)
function senderKey(auth) {
  if (auth && auth.employee && auth.employee.id) return 'emp:' + auth.employee.id;
  return 'user:' + ((auth && auth.user && auth.user.id) || '');
}
const JOB_FIELDS = 'id, kind, label, status, error, copies, sent_by, sent_by_key, created_at, claimed_at, done_at';

// A station's print queue: waiting and printing jobs (oldest first, numbered per printer),
// then the last finished ones. kinds: which printers; me: sender key; admin: may cancel all.
async function readQueue(db, stationId, kinds, me, admin) {
  const active = await db.from('ssr_print_jobs').select(JOB_FIELDS).eq('station_id', stationId).in('status', ['QUEUED', 'PRINTING']).order('created_at', { ascending: true }).limit(500);
  if (active.error) return { error: active.error };
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const recent = await db.from('ssr_print_jobs').select(JOB_FIELDS).eq('station_id', stationId).gte('created_at', since).order('created_at', { ascending: false }).limit(200);
  if (recent.error) return { error: recent.error };
  const wanted = (j) => kinds.includes(j.kind || 'TAGS');
  const byTime = (a, b) => String(a.created_at).localeCompare(String(b.created_at));
  const place = {};
  const shape = (j) => {
    const kind = j.kind || 'TAGS';
    let position = null;
    if (j.status === 'QUEUED') { place[kind] = (place[kind] || 0) + 1; position = place[kind]; }
    const mine = Boolean(me) && j.sent_by_key === me;
    return { id: j.id, kind, label: j.label, status: j.status, error: j.error || null, copies: j.copies, sentBy: j.sent_by || '',
      sentAt: j.created_at, startedAt: j.claimed_at || null, doneAt: j.done_at || null, position, mine,
      canCancel: j.status === 'QUEUED' && (admin || mine) };
  };
  const waiting = (active.data || []).filter(wanted).sort(byTime);
  // PRINTING first in each line, then waiting in time order
  const live = waiting.filter((j) => j.status === 'PRINTING').concat(waiting.filter((j) => j.status === 'QUEUED')).map(shape);
  const done = (recent.data || []).filter((j) => wanted(j) && !['QUEUED', 'PRINTING'].includes(j.status)).slice(0, 15).map(shape);
  return { live, done };
}

// Cancel a waiting job: whoever sent it, or the super admin. kinds limits which printers.
async function cancelJob(db, jobId, kinds, me, admin) {
  const { data: job, error } = await db.from('ssr_print_jobs').select(JOB_FIELDS + ', station_id').eq('id', jobId).maybeSingle();
  if (error) return { status: 502, body: { error: error.message || 'Could not read the print job.' } };
  if (!job || !kinds.includes(job.kind || 'TAGS')) return { status: 404, body: { error: 'This print job is no longer there.' } };
  if (!admin && job.sent_by_key !== me) return { status: 403, body: { error: 'Only the person who sent it, or the super admin, can cancel this.', code: 'NOT_YOURS' } };
  if (job.status !== 'QUEUED') return { status: 409, body: { error: job.status === 'PRINTING' ? 'It is already printing.' : 'It is not waiting any more.', code: 'NOT_WAITING' } };
  const { data: done, error: upErr } = await db.from('ssr_print_jobs').update({ status: 'CANCELLED', error: 'Cancelled', done_at: new Date().toISOString() })
    .eq('id', jobId).eq('status', 'QUEUED').select('id, status').maybeSingle();
  if (upErr) return { status: 502, body: { error: upErr.message || 'Could not cancel.' } };
  if (!done) return { status: 409, body: { error: 'It started printing just now.', code: 'NOT_WAITING' } };
  return { status: 200, body: { ok: true, job: done } };
}

// The print-station actions a stage page may use: list, send, follow a job.
// kind: TAGS (Tag generation), BILL (Bill generation), RECEIPT (Receive batch)
async function handleStageAction(req, res, auth, kind) {
  const { sanitizeString, isValidUuid } = require('./auth');
  const db = auth.mainClient;
  const body = req.body || {};
  const action = String(body.action || '').toUpperCase();
  if (action === 'LIST_PRINT_STATIONS') {
    const { data, error } = await db.from('ssr_print_stations').select('*').not('key_hash', 'is', null).order('name', { ascending: true });
    if (tablesMissing(error)) return res.status(200).json({ ok: true, stations: [], notSetUp: true });
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print stations.' });
    const now = Date.now();
    return res.status(200).json({ ok: true, kind, stations: (data || []).filter((r) => hasPrinterFor(r, kind)).map((r) => {
      const p = publicStation(r, now);
      return { id: p.id, name: p.name, profileId: p.profileId, printerName: r[KINDS[kind]] || '', online: p.online, lastSeenAt: p.lastSeenAt };
    }) });
  }
  if (action === 'SEND_TO_PRINT_STATION') {
    const stationId = String(body.stationId || '').trim();
    if (!isValidUuid(stationId)) return res.status(400).json({ error: 'Choose a print station.' });
    const commands = kind === 'TAGS' ? (typeof body.commands === 'string' ? body.commands : '') : (cleanDocument(body.document) || '');
    if (!commands.trim()) return res.status(400).json({ error: 'Nothing to print.' });
    if (commands.length > MAX_JOB_CHARS) return res.status(413).json({ error: 'This is too large to send to a print station.' });
    const copies = Math.min(10, Math.max(1, Math.floor(Number(body.copies) || 1)));
    const { data: st, error: stErr } = await db.from('ssr_print_stations').select('*').eq('id', stationId).maybeSingle();
    if (tablesMissing(stErr)) return res.status(503).json({ error: NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
    if (stErr) return res.status(502).json({ error: stErr.message || 'Could not read the print station.' });
    if (!st || !st.key_hash) return res.status(404).json({ error: 'This print station is not set up. Ask the super admin.' });
    if (!hasPrinterFor(st, kind)) return res.status(409).json({ error: `This print station has no ${kind === 'BILL' ? 'bill' : kind === 'RECEIPT' ? 'receipt' : 'tag'} printer. Set it up again to choose one.`, code: 'NO_PRINTER' });
    const workflowId = isValidUuid(String(body.workflowId || '')) ? String(body.workflowId) : null;
    const { data: job, error } = await db.from('ssr_print_jobs').insert({
      station_id: stationId,
      workflow_id: workflowId,
      kind,
      label: sanitizeString(body.label, 120) || (kind === 'BILL' ? 'Bill' : kind === 'RECEIPT' ? 'Receipt' : 'Tags'),
      commands,
      copies,
      sent_by_key: senderKey(auth),
      sent_by: (auth.employee && auth.employee.name) || (auth.profile && (auth.profile.full_name || auth.profile.email)) || auth.user.id
    }).select('id, status, created_at').single();
    if (error) return res.status(502).json({ error: error.message || 'Could not send to the print station.' });
    return res.status(200).json({ ok: true, job, station: { id: st.id, name: st.name, online: isOnline(st) } });
  }
  if (action === 'PRINT_JOB_STATUS') {
    const jobId = String(body.jobId || '').trim();
    if (!isValidUuid(jobId)) return res.status(400).json({ error: 'Unknown print job.' });
    const { data: job, error } = await db.from('ssr_print_jobs').select('id, kind, status, error, created_at, claimed_at, done_at, station_id').eq('id', jobId).maybeSingle();
    if (error) return res.status(502).json({ error: error.message || 'Could not read the print job.' });
    if (!job) return res.status(404).json({ error: 'This print job is no longer there.' });
    return res.status(200).json({ ok: true, job });
  }
  if (action === 'PRINT_QUEUE') {
    const stationId = String(body.stationId || '').trim();
    if (!isValidUuid(stationId)) return res.status(400).json({ error: 'Choose a print station.' });
    const q = await readQueue(db, stationId, [kind], senderKey(auth), auth.role === 'SUPER ADMIN');
    if (q.error) return res.status(502).json({ error: q.error.message || 'Could not read the print queue.' });
    return res.status(200).json(Object.assign({ ok: true, kind }, q));
  }
  if (action === 'CANCEL_PRINT_JOB') {
    const jobId = String(body.jobId || '').trim();
    if (!isValidUuid(jobId)) return res.status(400).json({ error: 'Unknown print job.' });
    const r = await cancelJob(db, jobId, [kind], senderKey(auth), auth.role === 'SUPER ADMIN');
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

// A small TSPL test label (50 x 15 mm)
function testLabelCommands(stationName) {
  const when = new Date().toISOString().replace('T', ' ').slice(0, 16);
  const safe = (s) => String(s || '').replace(/["\r\n]+/g, ' ').slice(0, 30);
  return [
    'SIZE 50 mm,15 mm', 'GAP 2 mm,0 mm', 'DIRECTION 1', 'CLS',
    'TEXT 16,16,"2",0,1,1,"SSR TEST PRINT"',
    `TEXT 16,56,"1",0,1,1,"${safe(stationName)}"`,
    `TEXT 16,82,"1",0,1,1,"${when} UTC"`,
    'PRINT 1,1', ''
  ].join('\r\n');
}

module.exports = {
  NOT_SET_UP, ONLINE_MS, CODE_TTL_MS, sha256, newPairCode, cleanPairCode, newStationKey,
  isOnline, publicStation, testLabelCommands, tablesMissing,
  KINDS, hasPrinterFor, cleanDocument, handleStageAction, isStationAction, testDocument,
  senderKey, readQueue, cancelJob
};
