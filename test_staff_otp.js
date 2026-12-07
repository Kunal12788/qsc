// test_staff_otp.js
// Employee sign-in on shared role accounts:
//   role email + password -> employee ID -> code emailed (Gmail SMTP) to the employee's
//   personal email -> code checked -> sign-in recorded -> signed employee pass.
// Also covers the super admin's employee list API.

const assert = require('assert');
const crypto = require('crypto');

process.env.STAFF_SESSION_SECRET = 'test-secret-for-staff-sessions-0123456789';

// ---------------------------------------------------------------- tiny in-memory Supabase
function createDb(seed) {
  const db = JSON.parse(JSON.stringify(seed));
  function table(name) { return (db[name] = db[name] || []); }
  function query(name) {
    const filters = [];
    let order = null, limit = null, mode = 'select', payload = null, wantRows = false, single = null;
    const q = {
      select() { wantRows = true; return q; },
      insert(row) { mode = 'insert'; payload = row; return q; },
      update(row) { mode = 'update'; payload = row; return q; },
      delete() { mode = 'delete'; return q; },
      eq(c, v) { filters.push((r) => r[c] === v); return q; },
      is(c, v) { filters.push((r) => (r[c] == null) === (v == null)); return q; },
      gt(c, v) { filters.push((r) => r[c] > v); return q; },
      order(c, o) { order = { c, asc: !o || o.ascending !== false }; return q; },
      limit(n) { limit = n; return q; },
      single() { single = 'single'; return q; },
      maybeSingle() { single = 'maybe'; return q; },
      then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); }
    };
    function run() {
      const rows = table(name);
      if (mode === 'insert') {
        if (name === 'staff_employees' && rows.some((r) => r.employee_id === payload.employee_id)) {
          return { data: null, error: { message: 'duplicate key value violates unique constraint' } };
        }
        const row = Object.assign({ id: crypto.randomUUID(), created_at: new Date().toISOString(), recorded_at: new Date().toISOString(), active: true, attempts: 0, used_at: null }, payload);
        rows.push(row);
        return { data: single ? row : [row], error: null };
      }
      let hit = rows.filter((r) => filters.every((f) => f(r)));
      if (mode === 'update') {
        hit.forEach((r) => Object.assign(r, payload));
        if (single) return { data: hit[0] || null, error: null };
        return { data: wantRows ? hit : null, error: null };
      }
      if (mode === 'delete') {
        db[name] = rows.filter((r) => !hit.includes(r));
        return { data: null, error: null };
      }
      if (order) hit = hit.slice().sort((a, b) => (a[order.c] > b[order.c] ? 1 : -1) * (order.asc ? 1 : -1));
      if (limit != null) hit = hit.slice(0, limit);
      if (single) return { data: hit[0] || null, error: null };
      return { data: hit, error: null };
    }
    return q;
  }
  return {
    _db: db,
    from: query,
    auth: {
      getUser: async (token) => {
        const u = { 'tok-receive': { id: 'uid-receive', email: 'receive@ssr.test', user_metadata: { role: 'RECEIVE BATCH' } },
                    'tok-super': { id: 'uid-super', email: 'super@ssr.test', user_metadata: { role: 'SUPER ADMIN' } } }[token];
        return u ? { data: { user: u }, error: null } : { data: null, error: new Error('bad token') };
      }
    }
  };
}

const mainDb = createDb({
  user_profiles: [],
  staff_employees: [
    { employee_id: 'SSR-0142', full_name: 'Priya Sharma', personal_email: 'priya@gmail.com', active: true },
    { employee_id: 'SSR-0099', full_name: 'Old Staff', personal_email: 'old@gmail.com', active: false },
    { employee_id: 'SSR-0001', full_name: 'Super Admin', personal_email: 'boss@gmail.com', active: true }
  ],
  staff_login_codes: [],
  staff_access_log: []
});

const clients = require('./api/_lib/supabase-clients');
clients.getProjectClient = (key) => (key === 'main' ? { configured: true, client: mainDb } : { configured: false });

const sentMail = [];
const mailer = require('./api/_lib/mailer');
mailer._setTestTransport({ sendMail: async (m) => { sentMail.push(m); return { messageId: 'x' }; } });

const staff = require('./api/_lib/staff-session');
const otpSend = require('./api/auth/otp-send');
const otpVerify = require('./api/auth/otp-verify');
const employees = require('./api/admin/employees');

function call(handler, { method = 'POST', token, pass, body, ip = '10.0.0.' + Math.floor(Math.random() * 250) } = {}) {
  return new Promise((resolve) => {
    const headers = { 'user-agent': 'TestBrowser', 'x-forwarded-for': ip };
    if (token) headers.authorization = 'Bearer ' + token;
    if (pass) headers['x-staff-session'] = pass;
    const res = {
      headers: {}, statusCode: 200,
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.statusCode = c; return this; },
      json(b) { resolve({ status: this.statusCode, body: b }); },
      end() { resolve({ status: this.statusCode }); }
    };
    handler({ method, headers, body, socket: {} }, res);
  });
}

function lastCode() {
  const m = sentMail[sentMail.length - 1];
  return /\b(\d{6})\b/.exec(m.text)[1];
}

(async () => {
  console.log('\n=== RUNNING EMPLOYEE SIGN-IN CODE TESTS ===');

  // 1. Pass signing
  const p = staff.signStaffSession({ userId: 'u1', employeeId: 'ssr-1', employeeName: 'A' });
  assert.ok(staff.verifyStaffSession(p.token, 'u1'), 'FAIL: genuine pass must verify');
  assert.strictEqual(staff.verifyStaffSession(p.token, 'u2'), null, 'FAIL: pass is bound to its user');
  assert.strictEqual(staff.verifyStaffSession(p.token.slice(0, -2) + 'xx', 'u1'), null, 'FAIL: tampered pass must fail');
  assert.strictEqual(staff.verifyStaffSession(p.token, 'u1', Date.now() + staff.SESSION_TTL_MS + 1), null, 'FAIL: expired pass must fail');
  console.log('  ✓ Employee pass is signed, bound to the account and expires.');

  // 2. Sending a code
  let r = await call(otpSend, { body: { employeeId: 'SSR-0142' } });
  assert.strictEqual(r.status, 401, 'FAIL: no Supabase token -> 401');
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'NOPE-1' } });
  assert.strictEqual(r.status, 404, 'FAIL: unknown employee -> 404');
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'SSR-0099' } });
  assert.strictEqual(r.status, 404, 'FAIL: switched-off employee -> 404');
  assert.strictEqual(sentMail.length, 0, 'FAIL: no email for unknown or switched-off employees');

  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'ssr-0142' } });
  assert.strictEqual(r.status, 200, 'FAIL: code should be sent: ' + JSON.stringify(r.body));
  assert.strictEqual(r.body.sentTo, 'pr•••@gmail.com', 'FAIL: masked personal email');
  assert.strictEqual(sentMail[0].to, 'priya@gmail.com', 'FAIL: code must go to the employee’s personal email');
  assert.ok(/RECEIVE BATCH/.test(sentMail[0].text) && /SSR-0142/.test(sentMail[0].text), 'FAIL: email names the role and employee');
  const code = lastCode();
  const stored = mainDb._db.staff_login_codes[0];
  assert.notStrictEqual(stored.code_hash, code, 'FAIL: the code must not be stored in plain text');
  assert.ok(!JSON.stringify(mainDb._db.staff_login_codes).includes(code), 'FAIL: plain code found in the database');

  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'SSR-0142' } });
  assert.strictEqual(r.status, 429, 'FAIL: a second code within a minute -> 429');
  console.log('  ✓ Code goes by email to the registered personal email; unknown or switched-off IDs get none.');

  // 3. Checking the code
  r = await call(otpVerify, { token: 'tok-super', body: { employeeId: 'SSR-0142', code } });
  assert.strictEqual(r.status, 400, 'FAIL: a code is only valid on the account that asked for it');
  const wrong = code === '000000' ? '111111' : '000000';
  r = await call(otpVerify, { token: 'tok-receive', body: { employeeId: 'SSR-0142', code: wrong } });
  assert.strictEqual(r.status, 400);
  assert.strictEqual(r.body.code, 'CODE_WRONG');
  assert.strictEqual(r.body.attemptsLeft, 4);
  assert.strictEqual(mainDb._db.staff_access_log.length, 0, 'FAIL: wrong code must not record a sign-in');

  r = await call(otpVerify, { token: 'tok-receive', body: { employeeId: 'SSR-0142', code } });
  assert.strictEqual(r.status, 200, 'FAIL: right code should pass: ' + JSON.stringify(r.body));
  assert.strictEqual(r.body.employee.name, 'Priya Sharma');
  const pass = r.body.staffSession;
  const payload = staff.verifyStaffSession(pass, 'uid-receive');
  assert.ok(payload && payload.emp === 'SSR-0142', 'FAIL: pass names the employee');
  const log = mainDb._db.staff_access_log[0];
  assert.strictEqual(log.employee_id, 'SSR-0142');
  assert.strictEqual(log.employee_name, 'Priya Sharma');
  assert.strictEqual(log.account_email, 'receive@ssr.test');
  assert.strictEqual(log.role, 'RECEIVE BATCH');
  assert.strictEqual(log.code_sent_to, 'priya@gmail.com');

  r = await call(otpVerify, { token: 'tok-receive', body: { employeeId: 'SSR-0142', code } });
  assert.strictEqual(r.status, 400, 'FAIL: a code works only once');
  console.log('  ✓ Right code signs in once, records who it was, and returns the employee pass.');

  // 4. Too many wrong tries void the code
  mainDb._db.staff_login_codes[0].created_at = new Date(Date.now() - 120000).toISOString();
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'SSR-0142' } });
  assert.strictEqual(r.status, 200);
  const code2 = lastCode();
  const bad = code2 === '000000' ? '111111' : '000000';
  for (let i = 0; i < staff.CODE_MAX_ATTEMPTS; i++) {
    await call(otpVerify, { token: 'tok-receive', body: { employeeId: 'SSR-0142', code: bad } });
  }
  r = await call(otpVerify, { token: 'tok-receive', body: { employeeId: 'SSR-0142', code: code2 } });
  assert.strictEqual(r.status, 429, 'FAIL: after 5 wrong tries even the right code is refused');
  console.log('  ✓ Five wrong tries void the code.');

  // 5. Super admin's employee list
  const superPass = staff.signStaffSession({ userId: 'uid-super', employeeId: 'SSR-0001', employeeName: 'Super Admin' }).token;
  r = await call(employees, { method: 'GET', token: 'tok-receive', pass });
  assert.strictEqual(r.status, 403, 'FAIL: only the super admin manages employees');
  r = await call(employees, { method: 'GET', token: 'tok-super' });
  assert.strictEqual(r.status, 401, 'FAIL: super admin also needs the employee pass');
  r = await call(employees, { method: 'POST', token: 'tok-super', pass: superPass, body: { employeeId: 'ssr-0200', fullName: ' Ravi  Kumar ', personalEmail: 'Ravi.K@Gmail.com' } });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  assert.deepStrictEqual([r.body.employee.employee_id, r.body.employee.full_name, r.body.employee.personal_email], ['SSR-0200', 'Ravi Kumar', 'ravi.k@gmail.com']);
  r = await call(employees, { method: 'POST', token: 'tok-super', pass: superPass, body: { employeeId: 'SSR-0200', fullName: 'X', personalEmail: 'x@y.in' } });
  assert.strictEqual(r.status, 409, 'FAIL: duplicate employee ID -> 409');
  r = await call(employees, { method: 'POST', token: 'tok-super', pass: superPass, body: { employeeId: 'SSR-0201', fullName: 'X', personalEmail: 'not-an-email' } });
  assert.strictEqual(r.status, 400);
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass, body: { employeeId: 'SSR-0200', active: false } });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.employee.active, false);
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass, body: { employeeId: 'SSR-0001', active: false } });
  assert.strictEqual(r.status, 400, 'FAIL: super admin cannot switch off their own ID');
  r = await call(employees, { method: 'GET', token: 'tok-super', pass: superPass });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.employees.length, 4);
  assert.strictEqual(r.body.recent[0].employee_id, 'SSR-0142');
  console.log('  ✓ Super admin adds, edits and switches off employees; others are refused.');

  console.log('\n=== ALL EMPLOYEE SIGN-IN CODE TESTS PASSED! ===\n');
})().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
