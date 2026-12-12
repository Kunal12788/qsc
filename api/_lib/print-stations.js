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
    computerName: row.computer_name || '',
    paired: Boolean(row.key_hash),
    pairingOpen: Boolean(row.pair_code_hash && row.pair_expires_at && Date.parse(row.pair_expires_at) > now),
    pairExpiresAt: row.pair_expires_at || null,
    pairedAt: row.paired_at || null,
    lastSeenAt: row.last_seen_at || null,
    online: isOnline(row, now)
  };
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
  isOnline, publicStation, testLabelCommands, tablesMissing
};
