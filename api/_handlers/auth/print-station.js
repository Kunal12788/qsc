// api/auth/print-station (handler)
// Public, for the SSR print program on a print-station PC (nobody signs in there).
// GET  ?code=XXX-XXX-XXX          -> the setup file for that PC (the code is put inside it)
// POST { action: 'PAIR', code, printers: [{ kind: TAGS|BILL|RECEIPT, name }], computerName }
//                                  -> the station's printer key + where to collect jobs.
// The pairing code is one-time and expires after 15 minutes. The key it gives can only
// collect this station's print jobs and report them (database functions, migration 10).

const { getProjectClient, getProjectConfig } = require('../../_lib/supabase-clients');
const { setCorsHeaders, sanitizeString } = require('../../_lib/auth');
const ps = require('../../_lib/print-stations');

function siteOf(req) {
  const host = String((req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || '').split(',')[0].trim();
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return '';
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const proto = String((req.headers && req.headers['x-forwarded-proto']) || (local ? 'http' : 'https')).split(',')[0].trim();
  return `${proto === 'http' ? 'http' : 'https'}://${host}`;
}

function setupFile(site, code) {
  return [
    '@echo off',
    'title SSR Print Station setup',
    'echo.',
    'echo   SSR Print Station setup',
    'echo   This sets up this PC to print tags sent from other computers.',
    'echo.',
    `set "SSR_SITE=${site}"`,
    `set "SSR_CODE=${code}"`,
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference=\'Stop\'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $f=Join-Path $env:TEMP \'ssr-print-station-install.ps1\'; $wc=New-Object System.Net.WebClient; [IO.File]::WriteAllBytes($f, $wc.DownloadData($env:SSR_SITE + \'/print-station/install.ps1?t=\' + [DateTime]::UtcNow.Ticks)); & $f -Site $env:SSR_SITE -Code $env:SSR_CODE"',
    'echo.',
    'pause',
    ''
  ].join('\r\n');
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const code = ps.cleanPairCode(req.query && req.query.code);
    const site = siteOf(req);
    if (code.length !== 9 || !site) return res.status(400).json({ error: 'Open the link shown in Settings → Print stations.' });
    const pretty = `${code.slice(0, 3)}-${code.slice(3, 6)}-${code.slice(6)}`;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="SSR-Print-Station-Setup.cmd"');
    return res.status(200).end(setupFile(site, pretty));
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const body = req.body || {};
  if (String(body.action || '').toUpperCase() !== 'PAIR') return res.status(400).json({ error: 'Unknown action.' });
  const code = ps.cleanPairCode(body.code);
  if (code.length !== 9) return res.status(400).json({ error: 'The pairing code has 9 letters and numbers, like 7K4-Q9M-2XD.', code: 'BAD_CODE' });

  const main = getProjectClient('main');
  if (!main.configured || !main.client) return res.status(503).json({ error: 'The cloud is not set up.' });
  const db = main.client;
  const { data: st, error } = await db.from('ssr_print_stations').select('*').eq('pair_code_hash', ps.sha256(code)).maybeSingle();
  if (ps.tablesMissing(error)) return res.status(503).json({ error: ps.NOT_SET_UP, code: 'STATIONS_NOT_SET_UP' });
  if (error) return res.status(502).json({ error: 'Could not check the code. Try again.' });
  if (!st || !st.pair_expires_at || Date.parse(st.pair_expires_at) <= Date.now()) {
    return res.status(404).json({ error: 'This pairing code is wrong, used or expired. Make a new one in Settings → Print stations.', code: 'BAD_CODE' });
  }

  const choices = ps.cleanPrinterChoices(body, sanitizeString);
  if (!choices.length) return res.status(400).json({ error: 'Choose at least one printer (tags, bills or receipts).', code: 'NO_PRINTER' });
  const first = (kind) => (choices.find((p) => p.kind === kind) || {}).name || '';
  const key = ps.newStationKey();
  const { data: done, error: upErr } = await db.from('ssr_print_stations')
    .update({
      key_hash: ps.sha256(key),
      pair_code_hash: null,
      pair_expires_at: null,
      paired_at: new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
      printer_name: first('TAGS'),
      bill_printer: first('BILL'),
      receipt_printer: first('RECEIPT'),
      computer_name: sanitizeString(body.computerName, 80) || ''
    })
    .eq('id', st.id).eq('pair_code_hash', ps.sha256(code)).select('id, name').maybeSingle();
  if (upErr) return res.status(502).json({ error: 'Could not finish the setup. Try again.' });
  if (!done) return res.status(409).json({ error: 'This code was just used. Make a new one in Settings → Print stations.', code: 'BAD_CODE' });
  // The PC's printers (same ones keep their name, profile and queue)
  const synced = await ps.syncStationPrinters(db, done.id, choices);
  if (synced.error) return res.status(502).json({ error: 'Could not save the printers. Run the setup again.' });

  const cfg = getProjectConfig('main');
  return res.status(200).json({
    ok: true,
    stationId: done.id,
    stationName: done.name,
    key,
    supabaseUrl: cfg.url,
    anonKey: cfg.anonKey
  });
};

module.exports.setupFile = setupFile;
