// test_api_routes.js
// Vercel's Hobby plan allows at most 12 serverless functions per deployment (each .js file
// under /api that isn't in a folder or file starting with "_"). This checks we stay under
// that limit and that every API URL the app calls still reaches its handler, both through
// the grouped Vercel functions and through the local server (server.js).

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const API_DIR = path.join(__dirname, 'api');
const VERCEL_HOBBY_FUNCTION_LIMIT = 12;

function listFunctions(dir, rel = '') {
  let out = [];
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('_') || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out = out.concat(listFunctions(full, rel + name + '/'));
    else if (name.endsWith('.js')) out.push(rel + name);
  }
  return out;
}

// Every API URL the browser code uses
function urlsUsedByApp() {
  const urls = new Set();
  for (const f of fs.readdirSync(path.join(__dirname, 'js'))) {
    if (!f.endsWith('.js')) continue;
    const src = fs.readFileSync(path.join(__dirname, 'js', f), 'utf8');
    for (const m of src.matchAll(/['"`](\/api\/[a-z0-9/_-]+)/gi)) urls.add(m[1].replace(/\/+$/, ''));
  }
  return [...urls].sort();
}

function fakeCall(handler, url, query) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.statusCode = c; return this; },
      json(b) { resolve({ status: this.statusCode, body: b }); return this; },
      end() { resolve({ status: this.statusCode }); return this; }
    };
    Promise.resolve(handler({ method: 'OPTIONS', url, query, headers: {}, body: {} }, res)).catch((e) => resolve({ status: 500, error: e }));
  });
}

(async () => {
  console.log('\n=== RUNNING API ROUTE & FUNCTION LIMIT TESTS ===');

  const fns = listFunctions(API_DIR);
  assert.ok(fns.length <= VERCEL_HOBBY_FUNCTION_LIMIT,
    `FAIL: ${fns.length} serverless functions (${fns.join(', ')}); Vercel Hobby allows ${VERCEL_HOBBY_FUNCTION_LIMIT}`);
  console.log(`  ✓ ${fns.length} serverless functions (limit ${VERCEL_HOBBY_FUNCTION_LIMIT}): ${fns.join(', ')}`);

  const urls = urlsUsedByApp();
  assert.ok(urls.length >= 14, 'FAIL: expected to find the app’s API URLs');

  // Through the Vercel functions: /api/<group>/<name> -> api/<group>/[param].js with param=<name>
  for (const url of urls) {
    const rel = url.replace(/^\/api\//, '');
    const direct = path.join(API_DIR, rel + '.js');
    let handler, query = {};
    if (fs.existsSync(direct)) {
      handler = require(direct);
    } else {
      const dir = path.join(API_DIR, path.dirname(rel));
      const dyn = fs.readdirSync(dir).find((n) => /^\[[A-Za-z0-9_]+\]\.js$/.test(n));
      assert.ok(dyn, 'FAIL: no function serves ' + url);
      handler = require(path.join(dir, dyn));
      query = { [dyn.slice(1, -4)]: path.basename(rel) };
    }
    const r = await fakeCall(handler, url, query);
    assert.notStrictEqual(r.status, 404, 'FAIL: ' + url + ' is not routed on Vercel');
    assert.strictEqual(r.status, 200, 'FAIL: ' + url + ' answered ' + r.status + (r.error ? ' ' + r.error.message : ''));
  }
  const unknown = await fakeCall(require('./api/stages/[stage].js'), '/api/stages/nope', { stage: 'nope' });
  assert.strictEqual(unknown.status, 404, 'FAIL: unknown endpoints must be 404');
  const proto = await fakeCall(require('./api/stages/[stage].js'), '/api/stages/constructor', { stage: 'constructor' });
  assert.strictEqual(proto.status, 404, 'FAIL: built-in object names must not resolve');
  console.log(`  ✓ All ${urls.length} API URLs used by the app reach their handlers on Vercel; unknown ones are 404.`);

  // Through the local server
  const server = require('./server');
  const port = await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
  const ask = (p) => new Promise((resolve) => {
    http.request({ host: '127.0.0.1', port, path: p, method: 'OPTIONS' }, (res) => { res.resume(); resolve(res.statusCode); }).end();
  });
  for (const url of urls) {
    assert.strictEqual(await ask(url), 200, 'FAIL: local server does not route ' + url);
  }
  assert.strictEqual(await ask('/api/stages/nope'), 404);
  assert.strictEqual(await ask('/api/_handlers/stages/bootstrap'), 404, 'FAIL: internal handlers must not be reachable');
  assert.strictEqual(await ask('/api/_lib/auth'), 404, 'FAIL: internal libraries must not be reachable');
  console.log('  ✓ Local server routes the same URLs and hides internal files.');

  console.log('\n=== ALL API ROUTE & FUNCTION LIMIT TESTS PASSED! ===\n');
  process.exit(0);
})().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
