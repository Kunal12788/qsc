// scripts/asset-versions.js
// Browsers keep files linked with ?v=... for a year (see vercel.json), so a file's ?v= must
// change whenever the file changes. This records a fingerprint of every versioned file.
//   node scripts/asset-versions.js         -> check (used by npm test)
//   node scripts/asset-versions.js --write -> save fingerprints after bumping ?v=
// The check fails if a file's content changed but its ?v= in the HTML did not.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const PAGES = ['index.html', 'signin.html', 'login.html'];
const MANIFEST = path.join(__dirname, 'asset-versions.json');

function collect() {
  const found = {};
  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    for (const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+\.(?:js|css))\?v=([^"&]+)"/g)) {
      const [, file, v] = m;
      const prev = found[file];
      if (prev && prev.v !== v) throw new Error(`${file} is linked as ?v=${prev.v} and ?v=${v} on different pages`);
      const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 16);
      found[file] = { v, hash };
    }
  }
  return Object.fromEntries(Object.keys(found).sort().map((k) => [k, found[k]]));
}

function check() {
  const now = collect();
  const saved = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
  const problems = [];
  for (const [file, cur] of Object.entries(now)) {
    const old = saved[file];
    if (!old) { problems.push(`${file}: not recorded yet (run: node scripts/asset-versions.js --write)`); continue; }
    if (old.hash !== cur.hash && old.v === cur.v) problems.push(`${file} changed but is still ?v=${cur.v}: bump its ?v= in the HTML`);
    if (old.hash !== cur.hash || old.v !== cur.v) problems.push(`${file}: record the new version (run: node scripts/asset-versions.js --write)`);
  }
  return { now, problems };
}

if (require.main === module) {
  if (process.argv.includes('--write')) {
    fs.writeFileSync(MANIFEST, JSON.stringify(collect(), null, 2) + '\n');
    console.log('Saved fingerprints for versioned files.');
  } else {
    const { now, problems } = check();
    if (problems.length) {
      console.error('ASSET VERSION CHECK FAILED:\n  ' + [...new Set(problems)].join('\n  '));
      process.exit(1);
    }
    console.log(`=== ALL ${Object.keys(now).length} VERSIONED FILES HAVE MATCHING ?v= NUMBERS ===`);
  }
}

module.exports = { collect, check };
