// test_deploy_security.js
// Checks the website's publishing rules: private files are never uploaded to Vercel, the
// pages still have everything they load, and the security headers are set.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ignore = fs.readFileSync(path.join(ROOT, '.vercelignore'), 'utf8')
  .split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

function toRegex(pattern) {
  return pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*');
}

function ignored(rel) {
  rel = '/' + rel.replace(/\\/g, '/');
  return ignore.some((p) => {
    if (p.startsWith('/')) return new RegExp('^' + toRegex(p) + '(/|$)').test(rel);
    return new RegExp('(^|/)' + toRegex(p) + '(/|$)').test(rel);
  });
}

console.log('\n=== RUNNING DEPLOY SECURITY TESTS ===');

// 1. Private files are not published
for (const p of ['server.js', 'migrations/01_main_supabase.sql', 'supabase_schema.sql', 'test_staff_otp.js',
                 'scripts/asset-versions.js', 'all work to be done', 'README.md', '.env', '.env.local',
                 'stitch_bis_hallmarking_management_software/index.html', 'newsigninpage/x.html',
                 'imported_sign_in/x.html', 'design-system/x.html', '.claude/settings.local.json', 'tailwind.config.js']) {
  assert.ok(ignored(p), 'FAIL: ' + p + ' would be published');
}
console.log('  ✓ Database files, server code, tests, notes and old app copies are not published.');

// 2. Everything the pages load is still published
for (const page of ['index.html', 'signin.html', 'login.html']) {
  assert.ok(!ignored(page), 'FAIL: ' + page + ' must be published');
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="((?:js|css|assets)\/[^"?#]+)/g)) {
    assert.ok(!ignored(m[1]), `FAIL: ${page} loads ${m[1]}, which would not be published`);
    assert.ok(fs.existsSync(path.join(ROOT, m[1])), `FAIL: ${page} loads ${m[1]}, which doesn't exist`);
  }
}
for (const f of ['api/config.js', 'api/stages/[stage].js', 'api/auth/[action].js', 'api/admin/[resource].js',
                 'api/_lib/auth.js', 'api/_handlers/auth/otp-send.js', 'package.json']) {
  assert.ok(!ignored(f), 'FAIL: ' + f + ' must be deployed');
}
console.log('  ✓ Every file the pages and the API need is still deployed.');

// 3. Security headers
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const all = (vercel.headers || []).find((h) => h.source === '/(.*)');
assert.ok(all, 'FAIL: no headers for every page');
const get = (k) => (all.headers.find((h) => h.key.toLowerCase() === k.toLowerCase()) || {}).value || '';
assert.strictEqual(get('X-Frame-Options'), 'SAMEORIGIN', 'FAIL: other sites must not frame the app');
assert.ok(/frame-ancestors 'self'/.test(get('Content-Security-Policy')), 'FAIL: frame-ancestors');
assert.strictEqual(get('X-Content-Type-Options'), 'nosniff');
assert.ok(/camera=\(self\)/.test(get('Permissions-Policy')), 'FAIL: the app needs the camera on its own pages');
console.log('  ✓ Security headers: no framing by other sites, no type sniffing, camera only for the app.');

console.log('\n=== ALL DEPLOY SECURITY TESTS PASSED! ===\n');
