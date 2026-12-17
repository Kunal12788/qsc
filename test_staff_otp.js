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
      upsert(row) { mode = 'upsert'; payload = row; return q; },
      update(row) { mode = 'update'; payload = row; return q; },
      delete() { mode = 'delete'; return q; },
      eq(c, v) { filters.push((r) => r[c] === v); return q; },
      is(c, v) { filters.push((r) => (r[c] == null) === (v == null)); return q; },
      gt(c, v) { filters.push((r) => r[c] > v); return q; },
      lt(c, v) { filters.push((r) => r[c] < v); return q; },
      in(c, v) { filters.push((r) => v.includes(r[c])); return q; },
      order(c, o) { order = { c, asc: !o || o.ascending !== false }; return q; },
      limit(n) { limit = n; return q; },
      single() { single = 'single'; return q; },
      maybeSingle() { single = 'maybe'; return q; },
      then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); }
    };
    function run() {
      const rows = table(name);
      if (mode === 'upsert') {
        const existing = rows.find((r) => r.id === payload.id);
        const row = existing ? Object.assign(existing, payload) : Object.assign({}, payload);
        if (!existing) rows.push(row);
        return { data: single ? row : [row], error: null };
      }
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
        if (name === 'staff_employees' && payload.employee_id && rows.some((r) => r.employee_id === payload.employee_id && !hit.includes(r))) {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
        }
        hit.forEach((r) => Object.assign(r, payload));
        if (single) return { data: hit[0] || null, error: null };
        return { data: wantRows ? hit : null, error: null };
      }
      if (mode === 'delete') {
        db[name] = rows.filter((r) => !hit.includes(r));
        return { data: wantRows ? hit : null, error: null };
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
        const users = { 'tok-receive': { id: 'uid-receive', email: 'receive@ssr.test', user_metadata: { role: 'RECEIVE BATCH' } },
                        'tok-super': { id: 'uid-super', email: 'super@ssr.test', user_metadata: { role: 'SUPER ADMIN' } },
                        // a stranger who registered and wrote SUPER ADMIN into their own metadata
                        'tok-stranger': { id: 'uid-stranger', email: 'evil@x.in', user_metadata: { role: 'SUPER ADMIN' } } };
        users[JWT_SESS_A] = users['tok-receive'];
        users[JWT_SESS_B] = users['tok-receive'];
        users[JWT_RECEIVE] = users['tok-receive'];
        users[JWT_FORGED] = users['tok-receive']; // real token of the receive account, but its body claims the super admin's ID
        const u = users[token];
        return u ? { data: { user: u }, error: null } : { data: null, error: new Error('bad token') };
      }
    }
  };
}

function fakeJwt(sub, salt) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return b({ alg: 'HS256' }) + '.' + b({ sub, role: 'authenticated' }) + '.' + salt;
}
const JWT_RECEIVE = fakeJwt('uid-receive', 'sig1');
const JWT_FORGED = fakeJwt('uid-super', 'sig2');
function fakeJwtSession(sub, sid, salt) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return b({ alg: 'HS256' }) + '.' + b({ sub, session_id: sid }) + '.' + salt;
}
const JWT_SESS_A = fakeJwtSession('uid-receive', 'session-A', 'a');
const JWT_SESS_B = fakeJwtSession('uid-receive', 'session-B', 'b');

const mainDb = createDb({
  // Roles come only from profiles (user_metadata is editable by the user and never trusted)
  user_profiles: [
    { id: 'uid-receive', email: 'receive@ssr.test', full_name: 'Receive desk', role: 'RECEIVE BATCH' },
    { id: 'uid-super', email: 'super@ssr.test', full_name: 'Super', role: 'MASTER HALLMARK CENTER' }
  ],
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
const otpSend = require('./api/_handlers/auth/otp-send');
const otpVerify = require('./api/_handlers/auth/otp-verify');
const employees = require('./api/_handlers/admin/employees');
const labHours = require('./api/_handlers/admin/lab-hours');
const labStatus = require('./api/_handlers/auth/lab-status');
const authLib = require('./api/_lib/auth');

// Any protected API call, e.g. loading the app's data
function apiCall(token, pass) {
  return new Promise((resolve) => {
    const headers = { authorization: 'Bearer ' + token, 'x-forwarded-for': '10.1.1.' + Math.floor(Math.random() * 250) };
    if (pass) headers['x-staff-session'] = pass;
    const res = {
      statusCode: 200, setHeader() {},
      status(c) { this.statusCode = c; return this; },
      json(b) { this.body = b; return this; }
    };
    authLib.authenticateAndAuthorize({ method: 'GET', headers, socket: {} }, res, 'bootstrap')
      .then((out) => resolve({ ok: out.ok, status: out.ok ? 200 : res.statusCode, body: res.body }));
  });
}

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
  assert.ok(/Hallmark Center/i.test(sentMail[0].text), 'FAIL: email names the role account (old Receive batch account = HALLMARK CENTER)');
  assert.ok(!/SSR-0142/.test(sentMail[0].text + sentMail[0].html), 'FAIL: the email must not show the employee ID');
  assert.ok(/^\d{6} is your SSR Bullion sign-in code$/.test(sentMail[0].subject), 'FAIL: the code is in the subject');
  assert.ok(sentMail[0].html.includes('cid:') && sentMail[0].attachments && sentMail[0].attachments[0].cid && !/src="https?:/.test(sentMail[0].html), 'FAIL: the logo is carried inside the email, no outside pictures');
  assert.ok(sentMail[0].html.includes('#EA580C'), 'FAIL: the email uses the app orange');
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
  assert.strictEqual(log.role, 'HALLMARK CENTER');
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

  // 5. Super admin: free-form IDs, add, edit, rename, suspend, remove
  const superPass = staff.signStaffSession({ userId: 'uid-super', employeeId: 'SSR-0001', employeeName: 'Super Admin' }).token;
  const asSuper = (method, body) => call(employees, { method, token: 'tok-super', pass: superPass, body });
  r = await call(employees, { method: 'GET', token: 'tok-receive', pass });
  assert.strictEqual(r.status, 403, 'FAIL: only the super admin manages employees');
  r = await call(employees, { method: 'GET', token: 'tok-super' });
  assert.strictEqual(r.status, 401, 'FAIL: super admin also needs the employee pass');

  // New employee IDs are exactly 6 numbers
  r = await asSuper('POST', { employeeId: ' 123456 ', fullName: ' Name  Six', personalEmail: 'P.six@Gmail.com' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  assert.strictEqual(r.body.employee.employee_id, '123456', 'FAIL: a 6-number ID is added');
  for (const badId of ['ravi7', 'A', '12345', '1234567', '12345A', '---', 'x;y', 'A'.repeat(33)]) {
    r = await asSuper('POST', { employeeId: badId, fullName: 'X', personalEmail: 'x@y.in' });
    assert.strictEqual(r.status, 400, 'FAIL: ID ' + badId + ' is not 6 numbers and must be refused');
  }
  // Older IDs (from before the 6-number rule) keep working
  for (const [id, name] of [['RAVI7', 'Name ravi7'], ['A', 'Name a'], ['SHOP.2/B_1-X', 'Name shop']]) {
    mainDb._db.staff_employees.push({ employee_id: id, full_name: name, personal_email: 'p.' + id.replace(/[^a-z0-9]/gi, '').toLowerCase() + '@gmail.com', active: true });
  }
  r = await asSuper('POST', { employeeId: '123456', fullName: 'X', personalEmail: 'x@y.in' });
  assert.strictEqual(r.status, 409, 'FAIL: duplicate employee ID -> 409');
  r = await asSuper('POST', { employeeId: '654321', fullName: 'X', personalEmail: 'not-an-email' });
  assert.strictEqual(r.status, 400);

  // The signed-in employee can use the app...
  r = await apiCall('tok-receive', pass);
  assert.strictEqual(r.ok, true, 'FAIL: active employee with a pass can use the API');
  // ...suspend stops them on their very next request...
  r = await asSuper('PATCH', { employeeId: 'SSR-0142', active: false });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.employee.active, false);
  r = await apiCall('tok-receive', pass);
  assert.strictEqual(r.status, 401, 'FAIL: a suspended employee is stopped at once');
  assert.strictEqual(r.body.code, 'STAFF_ACCESS_REVOKED');
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'SSR-0142' } });
  assert.strictEqual(r.status, 404, 'FAIL: a suspended employee gets no code');
  // ...and allowing again lets them back in.
  r = await asSuper('PATCH', { employeeId: 'SSR-0142', active: true });
  r = await apiCall('tok-receive', pass);
  assert.strictEqual(r.ok, true, 'FAIL: allowing sign-in again works');

  // Rename: the old ID stops working, the new one gets codes
  r = await asSuper('PATCH', { employeeId: 'SSR-0142', newEmployeeId: 'priya-2' });
  assert.strictEqual(r.status, 400, 'FAIL: a changed ID must be 6 numbers');
  r = await asSuper('PATCH', { employeeId: 'SSR-0142', newEmployeeId: ' 777001', fullName: 'Priya S', personalEmail: 'priya.new@gmail.com' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.employee.employee_id, '777001');
  assert.strictEqual(r.body.employee.personal_email, 'priya.new@gmail.com');
  r = await apiCall('tok-receive', pass);
  assert.strictEqual(r.status, 401, 'FAIL: after a rename the old pass stops working');
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'SSR-0142' } });
  assert.strictEqual(r.status, 404, 'FAIL: the old ID gets no code');
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: '777001' } });
  assert.strictEqual(r.status, 200, 'FAIL: the new ID gets a code: ' + JSON.stringify(r.body));
  assert.strictEqual(sentMail[sentMail.length - 1].to, 'priya.new@gmail.com');
  r = await asSuper('PATCH', { employeeId: 'RAVI7', newEmployeeId: '123456' });
  assert.strictEqual(r.status, 409, 'FAIL: renaming to an ID in use -> 409');
  r = await asSuper('PATCH', { employeeId: 'A', fullName: 'Name a2' });
  assert.strictEqual(r.status, 200, 'FAIL: an older ID can still be edited without changing it');

  // Remove
  r = await asSuper('DELETE', { employeeId: 'ravi7' });
  assert.strictEqual(r.status, 200);
  r = await asSuper('DELETE', { employeeId: 'RAVI7' });
  assert.strictEqual(r.status, 404, 'FAIL: removed employee is gone');
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'RAVI7' } });
  assert.strictEqual(r.status, 404, 'FAIL: a removed employee gets no code');

  // The super admin can't lock themselves out
  for (const [method, body] of [['PATCH', { employeeId: 'SSR-0001', active: false }], ['PATCH', { employeeId: 'SSR-0001', newEmployeeId: 'BOSS' }], ['DELETE', { employeeId: 'SSR-0001' }]]) {
    r = await asSuper(method, body);
    assert.strictEqual(r.status, 400, 'FAIL: super admin cannot suspend, rename or remove their own ID: ' + JSON.stringify(body));
  }

  r = await asSuper('GET');
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.body.employees.map((e) => e.employee_id).sort(), ['123456', '777001', 'A', 'SHOP.2/B_1-X', 'SSR-0001', 'SSR-0099']);
  // Block / allow several at once (never your own ID)
  r = await asSuper('POST', { action: 'SET_ACTIVE', employeeIds: ['123456', 'a', 'SSR-0001'], active: false });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.deepStrictEqual(r.body.done.sort(), ['123456', 'A']);
  assert.deepStrictEqual(r.body.skipped, ['SSR-0001'], 'FAIL: your own ID is never blocked');
  assert.strictEqual(mainDb._db.staff_employees.find((e) => e.employee_id === 'A').active, false);
  assert.strictEqual(mainDb._db.staff_employees.find((e) => e.employee_id === 'SSR-0001').active !== false, true);
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: '123456' } });
  assert.strictEqual(r.status, 404, 'FAIL: a blocked employee gets no code');
  r = await asSuper('POST', { action: 'SET_ACTIVE', employeeIds: ['123456', 'A'], active: true });
  assert.deepStrictEqual(r.body.done.sort(), ['123456', 'A']);
  r = await call(employees, { method: 'POST', token: 'tok-receive', pass, body: { action: 'SET_ACTIVE', employeeIds: ['A'], active: false } });
  assert.strictEqual(r.status, 403, 'FAIL: only the super admin blocks employees');
  r = await asSuper('GET');
  assert.strictEqual(r.body.recent[0].employee_id, 'SSR-0142', 'FAIL: past sign-ins keep the ID used at the time');
  console.log('  ✓ Super admin chooses IDs, edits, renames, suspends (takes effect at once) and removes employees.');

  // 6. Speed paths: lookups start in parallel from the ID claimed in the token
  r = await apiCall(JWT_RECEIVE, staff.signStaffSession({ userId: 'uid-receive', employeeId: '777001' }).token);
  assert.strictEqual(r.ok, true, 'FAIL: parallel path should accept a genuine token + pass');
  // A token whose body claims someone else's ID must not borrow their profile, role or employee
  r = await apiCall(JWT_FORGED, staff.signStaffSession({ userId: 'uid-super', employeeId: 'SSR-0001' }).token);
  assert.strictEqual(r.status, 401, 'FAIL: a pass for the claimed (not real) user must be refused');
  r = await call(employees, { method: 'GET', token: JWT_FORGED, pass: staff.signStaffSession({ userId: 'uid-receive', employeeId: '777001' }).token });
  assert.strictEqual(r.status, 403, 'FAIL: the real account’s role decides, not the claimed ID');
  console.log('  ✓ Parallel lookups are only trusted after the token is confirmed.');

  // 7. The email goes out after the answer; if it fails, the code check says so
  mailer._setTestTransport({ sendMail: async () => { throw new Error('535 bad credentials'); } });
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: '777001' } });
  assert.strictEqual(r.status, 200, 'FAIL: the page gets its answer without waiting for Gmail');
  await new Promise((done) => setTimeout(done, 20));
  r = await call(otpVerify, { token: 'tok-receive', body: { employeeId: '777001', code: '123456' } });
  assert.strictEqual(r.status, 502, 'FAIL: a failed email must be reported at the code step');
  assert.strictEqual(r.body.code, 'MAIL_FAILED');
  mailer._setTestTransport({ sendMail: async (m) => { sentMail.push(m); return { messageId: 'y' }; } });
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: '777001' } });
  assert.strictEqual(r.status, 200, 'FAIL: after a failed email a new code can be asked for at once');
  console.log('  ✓ Email is sent in the background; a failed email is reported and can be retried at once.');

  // 8. Security hardening
  r = await call(otpSend, { token: 'tok-stranger', body: { employeeId: '777001' } });
  assert.strictEqual(r.status, 403, 'FAIL: a role written into user_metadata must not be trusted');
  // The code is confirmed in session A: the log records it and the pass only works in session A
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: JWT_SESS_A, body: { employeeId: '777001' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  r = await call(otpVerify, { token: JWT_SESS_A, body: { employeeId: '777001', code: lastCode() } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.role, 'HALLMARK CENTER', 'FAIL: the app gets the role from the server (old Receive batch account = HALLMARK CENTER)');
  const logA = mainDb._db.staff_access_log[mainDb._db.staff_access_log.length - 1];
  assert.strictEqual(logA.session_id, 'session-A', 'FAIL: the sign-in record keeps the session the code was confirmed in');
  const passA = r.body.staffSession;
  r = await apiCall(JWT_SESS_A, passA);
  assert.strictEqual(r.ok, true, 'FAIL: the pass works in its own session');
  r = await apiCall(JWT_SESS_B, passA);
  assert.strictEqual(r.status, 401, 'FAIL: the pass must not work with another sign-in on the same shared account');
  console.log('  ✓ Roles only from profiles; employee pass and database access are tied to one sign-in session.');

  // 9. Working hours
  const superPass9 = staff.signStaffSession({ userId: 'uid-super', employeeId: 'SSR-0001' }).token;
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(labStatus, { method: 'GET' });
  assert.deepStrictEqual(r.body, { closed: false }, 'FAIL: open by default (no row yet)');
  r = await call(labHours, { method: 'POST', token: 'tok-receive', pass, body: { closed: true } });
  assert.strictEqual(r.status, 403, 'FAIL: only the super admin may switch working hours');
  r = await call(labHours, { method: 'POST', token: 'tok-super', pass: superPass9, body: { closed: 'yes' } });
  assert.strictEqual(r.status, 400);
  r = await call(labHours, { method: 'POST', token: 'tok-super', pass: superPass9, body: { closed: true } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.closed, true);
  assert.strictEqual(r.body.updatedBy, 'SSR-0001');
  r = await call(labStatus, { method: 'GET' });
  assert.strictEqual(r.body.closed, true, 'FAIL: the sign-in page can see that the lab is closed');
  // staff: no sign-in code, and a signed-in staff session is refused
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: '777001' } });
  assert.strictEqual(r.status, 403, 'FAIL: staff get no code while closed');
  assert.strictEqual(r.body.code, 'LAB_CLOSED');
  const staffPass9 = staff.signStaffSession({ userId: 'uid-receive', employeeId: '777001' }).token;
  r = await apiCall('tok-receive', staffPass9);
  assert.strictEqual(r.status, 403, 'FAIL: signed-in staff are refused while closed');
  assert.strictEqual(r.body.code, 'LAB_CLOSED');
  // super admin: always allowed
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0001' } });
  assert.strictEqual(r.status, 200, 'FAIL: the super admin can always get a code: ' + JSON.stringify(r.body));
  r = await call(labHours, { method: 'GET', token: 'tok-super', pass: superPass9 });
  assert.strictEqual(r.body.closed, true);
  // open again
  r = await call(labHours, { method: 'POST', token: 'tok-super', pass: superPass9, body: { closed: false } });
  assert.strictEqual(r.body.closed, false);
  r = await apiCall('tok-receive', pass);
  assert.notStrictEqual(r.status, 403, 'FAIL: staff are let in again once open');
  console.log('  ✓ Working hours: closed refuses staff sign-in and requests, the super admin always gets in.');

  // 10. WhatsApp: the super admin saves a number; codes go there, email is the backup
  const whatsapp = require('./api/_lib/whatsapp');
  assert.strictEqual(whatsapp.normalizeWhatsAppNumber('98300 12345'), '919830012345', 'FAIL: 10 digits get India’s 91');
  assert.strictEqual(whatsapp.normalizeWhatsAppNumber('+1 (415) 555-0100'), '14155550100');
  assert.strictEqual(whatsapp.normalizeWhatsAppNumber('12345'), '', 'FAIL: too short');
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass9, body: { employeeId: 'SSR-0001', whatsappNumber: '123' } });
  assert.strictEqual(r.status, 400, 'FAIL: a wrong WhatsApp number is refused');
  r = await call(employees, { method: 'PATCH', token: 'tok-receive', pass, body: { employeeId: 'SSR-0001', whatsappNumber: '98300 12345' } });
  assert.strictEqual(r.status, 403, 'FAIL: only the super admin sets WhatsApp numbers');
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass9, body: { employeeId: 'SSR-0001', whatsappNumber: '+91 98300-12345' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.employee.whatsapp_number, '919830012345');
  const sentWa = [];
  whatsapp._setTestSender(async (m) => { sentWa.push(m); });
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  const mailBefore = sentMail.length;
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0001' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.channel, 'whatsapp', 'FAIL: the code goes on WhatsApp');
  assert.strictEqual(r.body.sentTo, '+91 ••••• 12345', 'FAIL: masked WhatsApp number');
  assert.strictEqual(sentWa[0].to, '919830012345');
  await new Promise((done) => setTimeout(done, 20));
  assert.strictEqual(sentMail.length, mailBefore, 'FAIL: no email when WhatsApp took the code');
  r = await call(otpVerify, { token: 'tok-super', body: { employeeId: 'SSR-0001', code: sentWa[0].code } });
  assert.strictEqual(r.status, 200, 'FAIL: the WhatsApp code signs in: ' + JSON.stringify(r.body));
  // WhatsApp refuses: the same request falls back to email
  whatsapp._setTestSender(async () => { throw new Error('WhatsApp refused (400, code 132001): template does not exist'); });
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0001' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.channel, 'email', 'FAIL: email is the backup');
  assert.strictEqual(r.body.whatsappFailed, true);
  await new Promise((done) => setTimeout(done, 20));
  assert.strictEqual(sentMail[sentMail.length - 1].to, 'boss@gmail.com', 'FAIL: backup email goes to the personal email');
  r = await call(otpVerify, { token: 'tok-super', body: { employeeId: 'SSR-0001', code: lastCode() } });
  assert.strictEqual(r.status, 200, 'FAIL: the backup email code signs in: ' + JSON.stringify(r.body));
  // The super admin chooses WhatsApp or Email for each role
  const codeChannels = require('./api/_handlers/admin/code-channels');
  r = await call(codeChannels, { method: 'GET', token: 'tok-super', pass: superPass9 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.roles.length === 3 && r.body.roles.includes('MASTER HALLMARK CENTER') && r.body.roles.includes('ASSAY CENTER PART'), 'FAIL: every role is listed');
  assert.strictEqual(r.body.defaultChannel, 'WHATSAPP');
  r = await call(codeChannels, { method: 'POST', token: 'tok-receive', pass, body: { role: 'HALLMARK CENTER', channel: 'EMAIL' } });
  assert.strictEqual(r.status, 403, 'FAIL: only the super admin chooses');
  r = await call(codeChannels, { method: 'POST', token: 'tok-super', pass: superPass9, body: { role: 'MASTER HALLMARK CENTER', channel: 'BOTH' } });
  assert.strictEqual(r.status, 400, 'FAIL: only WhatsApp or Email');
  r = await call(codeChannels, { method: 'POST', token: 'tok-super', pass: superPass9, body: { role: 'MASTER HALLMARK CENTER', channel: 'EMAIL' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.channels['MASTER HALLMARK CENTER'], 'EMAIL');
  whatsapp._setTestSender(async (m) => { sentWa.push(m); });
  const waBefore = sentWa.length;
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0001' } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.channel, 'email', 'FAIL: Email chosen: the code goes by email');
  assert.strictEqual(r.body.chosen, 'EMAIL');
  assert.strictEqual(sentWa.length, waBefore, 'FAIL: Email chosen: no WhatsApp message');
  await new Promise((done) => setTimeout(done, 20));
  r = await call(otpVerify, { token: 'tok-super', body: { employeeId: 'SSR-0001', code: lastCode() } });
  assert.strictEqual(r.status, 200, 'FAIL: the email code signs in: ' + JSON.stringify(r.body));
  r = await call(codeChannels, { method: 'POST', token: 'tok-super', pass: superPass9, body: { role: 'MASTER HALLMARK CENTER', channel: 'WHATSAPP' } });
  assert.strictEqual(r.body.channels['MASTER HALLMARK CENTER'], 'WHATSAPP');
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0001' } });
  assert.strictEqual(r.body.channel, 'whatsapp', 'FAIL: WhatsApp chosen again: the code goes on WhatsApp');
  console.log('  ✓ Sign-in codes: the super admin chooses WhatsApp or Email for each role; the code goes there.');
  // Clearing the number: back to email only
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass9, body: { employeeId: 'SSR-0001', whatsappNumber: '' } });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.employee.whatsapp_number, null);
  whatsapp._setTestSender(null);
  console.log('  ✓ WhatsApp: super admin saves numbers, codes go on WhatsApp, email takes over if WhatsApp refuses.');
  // WhatsApp record: codes sent are kept (never the code), Meta's reports update them, messages arrive
  {
    const waLog = require('./api/_lib/whatsapp-log');
    const crypto = require('crypto');
    const db = mainDb._db;
    db.ssr_whatsapp_messages = [];
    whatsapp._setTestSender(async () => ({ id: 'wamid.CODE1' }));
    db.staff_employees.push({ employee_id: '300300', full_name: 'Wa Test', personal_email: 'wa@gmail.com', active: true, whatsapp_number: '919830012345' });
    mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
    r = await call(otpSend, { token: 'tok-receive', body: { employeeId: '300300' } });
    assert.strictEqual(r.body.channel, 'whatsapp', JSON.stringify(r.body));
    const row = db.ssr_whatsapp_messages.find((m) => m.wa_id === 'wamid.CODE1');
    assert.ok(row, 'FAIL: the code sent is recorded');
    assert.strictEqual(row.kind, 'CODE'); assert.strictEqual(row.status, 'sent'); assert.strictEqual(row.employee_id, '300300');
    assert.ok(!JSON.stringify(db.ssr_whatsapp_messages).match(/"body":"\d{6}"/), 'FAIL: the code itself is never kept');
    const hook = (statuses, messages, contacts) => ({ entry: [{ changes: [{ value: { statuses, messages, contacts } }] }] });
    await waLog.applyWebhook(mainDb, hook([{ id: 'wamid.CODE1', status: 'delivered', timestamp: '1797500000' }]));
    assert.strictEqual(row.status, 'delivered');
    await waLog.applyWebhook(mainDb, hook([{ id: 'wamid.CODE1', status: 'sent', timestamp: '1797500001' }]));
    assert.strictEqual(row.status, 'delivered', 'FAIL: a status never goes back');
    await waLog.applyWebhook(mainDb, hook([{ id: 'wamid.CODE1', status: 'read', timestamp: '1797500002' }]));
    assert.strictEqual(row.status, 'read');
    await waLog.applyWebhook(mainDb, hook(undefined, [{ id: 'wamid.IN1', from: '919830012345', timestamp: '1797500100', type: 'text', text: { body: 'Code not coming' } }], [{ wa_id: '919830012345', profile: { name: 'Boss' } }]));
    const inMsg = db.ssr_whatsapp_messages.find((m) => m.wa_id === 'wamid.IN1');
    assert.ok(inMsg && inMsg.direction === 'IN' && inMsg.body === 'Code not coming', 'FAIL: incoming message saved');
    assert.strictEqual(inMsg.employee_id, '300300', 'FAIL: the sender is matched to the employee by number');
    // Meta's signature
    const raw = Buffer.from('{"entry":[]}');
    const good = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(raw).digest('hex');
    assert.strictEqual(waLog.signatureOk(raw, good, 'app-secret'), true);
    assert.strictEqual(waLog.signatureOk(raw, 'sha256=00', 'app-secret'), false, 'FAIL: a wrong signature is refused');
    assert.strictEqual(waLog.signatureOk(raw, undefined, 'app-secret'), false);
    // The webhook check with Meta (GET)
    const webhook = require('./api/_handlers/auth/whatsapp-webhook');
    process.env.WHATSAPP_VERIFY_TOKEN = 'verify-me-123';
    const getHook = (token) => new Promise((done) => {
      const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { done({ status: this.statusCode, body: b }); } };
      webhook({ method: 'GET', headers: {}, query: { 'hub.mode': 'subscribe', 'hub.verify_token': token, 'hub.challenge': '4242' } }, res);
    });
    assert.deepStrictEqual(await getHook('verify-me-123'), { status: 200, body: '4242' });
    assert.strictEqual((await getHook('wrong')).status, 403);
    delete process.env.WHATSAPP_VERIFY_TOKEN;
    // Inbox: MASTER super admin only; reply only within 24 hours
    const waApi = require('./api/_handlers/admin/whatsapp');
    whatsapp._setTestTextSender(async () => ({ id: 'wamid.OUT1' }));
    inMsg.created_at = new Date().toISOString();
    r = await call(waApi, { method: 'GET', token: 'tok-receive', pass, body: {} });
    assert.strictEqual(r.status, 403, 'FAIL: only MASTER sees WhatsApp');
    db.staff_employees.find((e) => e.employee_id === 'SSR-0001').is_super_admin = true;
    r = await call(waApi, { method: 'POST', token: 'tok-super', pass: superPass9, body: { action: 'REPLY', phone: '9830012345', text: 'Sending it by email' } });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(db.ssr_whatsapp_messages.some((m) => m.wa_id === 'wamid.OUT1' && m.direction === 'OUT' && m.sent_by === 'SSR-0001'));
    inMsg.created_at = new Date(Date.now() - 25 * 3600000).toISOString();
    r = await call(waApi, { method: 'POST', token: 'tok-super', pass: superPass9, body: { action: 'REPLY', phone: '9830012345', text: 'Late' } });
    assert.strictEqual(r.body.code, 'WINDOW_CLOSED', 'FAIL: no reply after 24 hours');
    db.staff_employees.find((e) => e.employee_id === 'SSR-0001').is_super_admin = undefined;
    // Auto-clean: sign-in code records older than 7 days go; conversations stay
    const old = new Date(Date.now() - 8 * 24 * 3600000).toISOString();
    db.ssr_whatsapp_messages.push({ id: 'old-code', direction: 'OUT', kind: 'CODE', phone: '919800000000', status: 'read', created_at: old },
      { id: 'old-chat', direction: 'IN', kind: 'TEXT', phone: '919800000000', body: 'hello', status: 'received', created_at: old });
    const cleaned = await waLog.cleanOldCodes(mainDb, true);
    assert.strictEqual(cleaned.removed, 1, JSON.stringify(cleaned));
    assert.ok(!db.ssr_whatsapp_messages.some((m) => m.id === 'old-code'), 'FAIL: a code record older than 7 days is deleted');
    assert.ok(db.ssr_whatsapp_messages.some((m) => m.id === 'old-chat'), 'FAIL: inbox messages are kept');
    assert.ok(db.ssr_whatsapp_messages.some((m) => m.wa_id === 'wamid.CODE1'), 'FAIL: a recent code record stays');
    whatsapp._setTestTextSender(null);
    whatsapp._setTestSender(null);
    db.staff_employees.find((e) => e.employee_id === '300300').whatsapp_number = null;
  }
  console.log('  ✓ WhatsApp record: codes kept without the code, delivery reports, incoming messages, signature, 24-hour replies, 7-day clean-up of code records.');

  // 11. Maintenance: who counts as super admin is decided by the EMPLOYEE ID, not the role email
  mainDb._db.staff_employees.push({ employee_id: 'SSR-0500', full_name: 'Second Boss', personal_email: 'boss2@gmail.com', active: true, is_super_admin: false });
  mainDb._db.staff_employees.push({ employee_id: 'SSR-0600', full_name: 'Normal Staff', personal_email: 'staff6@gmail.com', active: true, is_super_admin: false });
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass9, body: { employeeId: 'SSR-0500', superAdmin: 'yes' } });
  assert.strictEqual(r.status, 400, 'FAIL: superAdmin must be true or false');
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass9, body: { employeeId: 'SSR-0500', superAdmin: true } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.employee.is_super_admin, true, 'FAIL: the super admin marks an employee as super admin');
  r = await call(employees, { method: 'PATCH', token: 'tok-super', pass: superPass9, body: { employeeId: 'SSR-0001', superAdmin: false } });
  assert.strictEqual(r.body.code, 'SELF_DEMOTE', 'FAIL: you can’t take super admin away from yourself');
  const lab = mainDb._db.lab_access_settings || (mainDb._db.lab_access_settings = []);
  let labRow = lab.find((x) => x.id === 1);
  if (!labRow) { labRow = { id: 1, closed: false }; lab.push(labRow); }
  labRow.closed = false;
  labRow.maintenance_until = new Date(Date.now() + 5 * 60000).toISOString();
  // A normal employee is kept out, even with the super admin role email
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0600' } });
  assert.strictEqual(r.status, 403, 'FAIL: during maintenance a normal employee gets no code, even on the super admin email');
  assert.strictEqual(r.body.code, 'MAINTENANCE');
  const prPass = staff.signStaffSession({ userId: 'uid-receive', employeeId: 'SSR-0600', employeeName: 'Normal Staff' }).token;
  r = await apiCall('tok-receive', prPass);
  assert.strictEqual(r.status, 403, 'FAIL: a signed-in normal employee is refused during maintenance');
  assert.strictEqual(r.body.code, 'MAINTENANCE');
  // A super admin employee gets in, whichever role email they use
  r = await call(otpSend, { token: 'tok-receive', body: { employeeId: 'SSR-0500' } });
  assert.strictEqual(r.status, 200, 'FAIL: a super admin employee gets a code during maintenance: ' + JSON.stringify(r.body));
  await new Promise((done) => setTimeout(done, 20));
  assert.strictEqual(sentMail[sentMail.length - 1].to, 'boss2@gmail.com');
  r = await call(otpVerify, { token: 'tok-receive', body: { employeeId: 'SSR-0500', code: lastCode() } });
  assert.strictEqual(r.status, 200, 'FAIL: a super admin employee signs in during maintenance: ' + JSON.stringify(r.body));
  assert.strictEqual(r.body.employee.superAdmin, true, 'FAIL: the app is told this employee is a super admin');
  r = await apiCall('tok-receive', r.body.staffSession);
  assert.strictEqual(r.status, 200, 'FAIL: a super admin employee keeps working during maintenance');
  // The super admin role email alone is no longer enough
  r = await apiCall('tok-super', superPass9);
  assert.strictEqual(r.status, 200, 'FAIL: before the flag is set (old database) the super admin role still gets in');
  mainDb._db.staff_employees.find((e) => e.employee_id === 'SSR-0001').is_super_admin = false;
  r = await apiCall('tok-super', superPass9);
  assert.strictEqual(r.status, 403, 'FAIL: super admin role email with a normal employee ID is refused during maintenance');
  mainDb._db.staff_employees.find((e) => e.employee_id === 'SSR-0001').is_super_admin = true;
  r = await apiCall('tok-super', superPass9);
  assert.strictEqual(r.status, 200);
  // After maintenance everyone is back
  labRow.maintenance_until = new Date(Date.now() - 1000).toISOString();
  r = await apiCall('tok-receive', prPass);
  assert.strictEqual(r.status, 200, 'FAIL: after maintenance normal employees get in again');
  console.log('  ✓ Maintenance: only employees marked super admin get in, whichever role email they use.');
  // MASTER HALLMARK CENTER: only super admin employee IDs, even outside maintenance
  labRow.maintenance_until = null;
  mainDb._db.staff_login_codes.forEach((c) => { c.created_at = new Date(Date.now() - 120000).toISOString(); });
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0600' } });
  assert.strictEqual(r.status, 403, 'FAIL: a normal employee gets no code on the MASTER account');
  assert.strictEqual(r.body.code, 'MASTER_SUPER_ADMIN_ONLY');
  r = await call(otpSend, { token: 'tok-super', body: { employeeId: 'SSR-0500' } });
  assert.strictEqual(r.status, 200, 'FAIL: a super admin employee signs in to MASTER: ' + JSON.stringify(r.body));
  console.log('  ✓ MASTER HALLMARK CENTER: only super admin employee IDs can sign in.');
  // A super admin's ID, email and WhatsApp number are locked on the website
  const asBoss = (method, body) => call(employees, { method, token: 'tok-super', pass: superPass9, body });
  for (const change of [{ newEmployeeId: '999999' }, { personalEmail: 'other@gmail.com' }, { whatsappNumber: '98300 99999' }, { superAdmin: false }]) {
    r = await asBoss('PATCH', Object.assign({ employeeId: 'SSR-0500' }, change));
    assert.strictEqual(r.status, 403, 'FAIL: a super admin is locked: ' + JSON.stringify(change));
    assert.strictEqual(r.body.code, 'SUPER_ADMIN_LOCKED');
  }
  r = await asBoss('DELETE', { employeeId: 'SSR-0500' });
  assert.strictEqual(r.status, 403, 'FAIL: a super admin cannot be removed from the website');
  r = await asBoss('PATCH', { employeeId: 'SSR-0500', fullName: 'Second Boss R', personalEmail: 'BOSS2@gmail.com' });
  assert.strictEqual(r.status, 200, 'FAIL: the name can still be fixed (same email): ' + JSON.stringify(r.body));
  assert.strictEqual(mainDb._db.staff_employees.find((e) => e.employee_id === 'SSR-0500').personal_email, 'boss2@gmail.com');
  r = await asBoss('PATCH', { employeeId: 'SSR-0600', personalEmail: 'staff6.new@gmail.com', whatsappNumber: '98300 11111' });
  assert.strictEqual(r.status, 200, 'FAIL: a normal employee’s email and number are changed by the super admin');
  console.log('  ✓ Super admins: ID, email and WhatsApp locked on the website; others changed only by a super admin.');

  console.log('\n=== ALL EMPLOYEE SIGN-IN CODE TESTS PASSED! ===\n');
})().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
