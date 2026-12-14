// Erase all data (Settings, super admin): refuses without the typed words / own employee ID,
// stops if the main database is not set up, else empties stage tables and every photo.
const assert = require('assert');
const path = require('path');
const authPath = require.resolve('./api/_lib/auth');
const cfgPath = require.resolve('./api/_lib/supabase-clients');
const staffPath = require.resolve('./api/_lib/staff-session');

let rpcResult = { data: { ok: true, erased: { intake_batches: 3 } }, error: null };
const calls = [];
require.cache[authPath] = { id: authPath, filename: authPath, loaded: true, exports: {
  setCorsHeaders() {},
  async authenticateAndAuthorize() { return { ok: true, employee: { id: 'SA1', name: 'BOSS' }, mainClient: { rpc: async (fn) => { calls.push('rpc:' + fn); return rpcResult; } } }; }
} };
require.cache[cfgPath] = { id: cfgPath, filename: cfgPath, loaded: true, exports: {
  getProjectConfig: (k) => ({ key: k, label: k, configured: true, url: `https://${k}.example`, secretKey: 'x' })
} };
require.cache[staffPath] = { id: staffPath, filename: staffPath, loaded: true, exports: {
  normalizeEmployeeId: (s) => String(s || '').trim().toUpperCase(),
  async findActiveEmployee(db, id) { return ['SA1', 'OTHER'].includes(String(id).toUpperCase()) ? { ok: true, employee: { id: String(id).toUpperCase() } } : { ok: false, notFound: true }; }
} };

// Fake storage: each bucket has a folder with photos
const store = {};
global.fetch = async (url, opts) => {
  const u = new URL(url);
  const m = opts.method;
  calls.push(`${m} ${u.host}${u.pathname}`);
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => JSON.stringify(body) });
  if (u.pathname.startsWith('/rest/v1/')) return reply(204, null);
  const lm = u.pathname.match(/^\/storage\/v1\/object\/list\/(.+)$/);
  if (lm) {
    const b = decodeURIComponent(lm[1]);
    if (!store[b]) store[b] = ['wf1/a.jpg', 'wf1/b.jpg', 'wf2/c.jpg'];
    const { prefix } = JSON.parse(opts.body);
    const files = store[b].filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
    const names = [...new Set(files.map((f) => f.split('/')[0]))];
    return reply(200, names.map((n) => (files.includes(n) ? { name: n, id: 'id-' + n } : { name: n, id: null })));
  }
  const dm = u.pathname.match(/^\/storage\/v1\/object\/(.+)$/);
  if (dm && m === 'DELETE') {
    const b = decodeURIComponent(dm[1]);
    const { prefixes } = JSON.parse(opts.body);
    store[b] = store[b].filter((p) => !prefixes.includes(p));
    return reply(200, prefixes.map((name) => ({ name })));
  }
  return reply(404, { message: 'not found' });
};

const handler = require('./api/_handlers/admin/erase-all');
async function run(body) {
  let status = 0; let out = null;
  const res = { status(s) { status = s; return this; }, json(j) { out = j; return this; }, end() { return this; }, setHeader() {} };
  await handler({ method: 'POST', body, headers: {} }, res);
  return { status, body: out };
}

(async () => {
  let r = await run({ confirm: 'erase all', employeeId: 'SA1' });
  assert.strictEqual(r.body.code, 'CONFIRM_WORDS');
  r = await run({ confirm: 'ERASE ALL DATA', employeeId: '' });
  assert.strictEqual(r.body.code, 'EMPLOYEE_REQUIRED');
  r = await run({ confirm: 'ERASE ALL DATA', employeeId: 'NOPE' });
  assert.strictEqual(r.body.code, 'EMPLOYEE_NOT_FOUND');
  r = await run({ confirm: 'ERASE ALL DATA', employeeId: 'other' });
  assert.strictEqual(r.body.code, 'NOT_YOUR_ID');
  assert.ok(!calls.length, 'nothing touched before the checks pass');

  rpcResult = { data: null, error: { message: 'Could not find the function public.ssr_erase_all_data', code: 'PGRST202' } };
  r = await run({ confirm: 'ERASE ALL DATA', employeeId: 'sa1' });
  assert.strictEqual(r.status, 409); assert.strictEqual(r.body.code, 'NOT_SET_UP');
  assert.deepStrictEqual(calls, ['rpc:ssr_erase_all_data'], 'main not ready: stage databases and photos untouched');

  rpcResult = { data: { ok: true, erased: { intake_batches: 3 } }, error: null };
  calls.length = 0;
  r = await run({ confirm: 'ERASE ALL DATA', employeeId: 'sa1' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.more, false);
  ['assay_receive_records', 'center_image_verifications', 'delivery_verifications', 'delivery_assay_verifications']
    .forEach((t) => assert.ok(calls.some((c) => c.startsWith('DELETE') && c.endsWith('/rest/v1/' + t)), t));
  ['custody-photos', 'article-photos', 'dossiers', 'assay-receive-images', 'center-image-captures', 'delivery-images', 'delivery-assay-images']
    .forEach((b) => { assert.deepStrictEqual(store[b], [], b + ' emptied'); assert.strictEqual(r.body.report.photos[b].removed, 3); });
  console.log('Erase all data: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
