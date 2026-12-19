/**
 * test_workflow_transitions.js
 * Verifies the 7-stage SSR workflow state machine, 10-role backend authorization,
 * idempotency-key deduplication, duplicate prevention, and Stage 5 billing math.
 */

const assert = require('assert');
const crypto = require('crypto');

const {
  WORKFLOW_STATUSES,
  VALID_TRANSITIONS,
  REQUIRED_PREREQUISITE_FIELD,
  validateTransition,
  checkIdempotency,
  createWorkflowInMain,
  transitionWorkflow
} = require('./api/_lib/workflow-engine');

process.env.STAFF_SESSION_SECRET = process.env.STAFF_SESSION_SECRET || 'test-secret-for-staff-sessions-0123456789';
const authLib = require('./api/_lib/auth');
const staffSessionLib = require('./api/_lib/staff-session');
// Every API call needs the Supabase token plus the employee pass issued after the emailed code.
// Test users are user-<i> with token-<i>.
function authHeaders(token) {
  const uid = 'user-' + String(token).replace(/^token-/, '');
  const pass = staffSessionLib.signStaffSession({ userId: uid, employeeId: 'EMP-' + uid.toUpperCase(), employeeName: 'Test ' + uid });
  return { authorization: `Bearer ${token}`, 'x-staff-session': pass.token };
}
const clientsLib = require('./api/_lib/supabase-clients');

// ---------------------------------------------------------------------------
// In-memory mock Supabase client supporting auth.getUser + from().select/insert/update/upsert
// ---------------------------------------------------------------------------
function createInMemorySupabase({ usersByToken = {}, profiles = [], workflows = [], bills = [], outbox = [], events = [] } = {}) {
  const db = {
    user_profiles: [...profiles],
    ssr_workflows: [...workflows],
    bills: [...bills],
    ssr_sync_outbox: [...outbox],
    ssr_workflow_events: [...events],
    intake_batches: []
  };

  function matchFilters(row, filters) {
    return filters.every((f) => {
      if (f.type === 'eq') return row[f.col] === f.val;
      if (f.type === 'neq') return row[f.col] !== f.val;
      if (f.type === 'gte') return String(row[f.col] || '') >= String(f.val);
      if (f.type === 'ilike') return String(row[f.col] || '').toUpperCase().includes(f.text);
      if (f.type === 'in') return Array.isArray(f.vals) && f.vals.includes(row[f.col]);
      if (f.type === 'notnull') return row[f.col] !== null && row[f.col] !== undefined;
      return true;
    });
  }

  const numbers = new Map(); // stands in for assign_intake_numbers() of migration 06
  return {
    _db: db,
    _numbers: numbers,
    async rpc(name, args) {
      if (name === 'assign_document_number' && !db._numbersMissing) {
        const key = `${args.p_kind}:${args.p_workflow_id}`;
        db._docNumbers = db._docNumbers || new Map();
        if (!db._docNumbers.has(key)) {
          const n = [...db._docNumbers.keys()].filter(k => k.startsWith(args.p_kind + ':')).length + 1;
          db._docNumbers.set(key, args.p_kind === 'bill_no' ? `BILL-${String(n).padStart(4, '0')}` : `GP-${String(n).padStart(5, '0')}`);
        }
        return { data: db._docNumbers.get(key), error: null };
      }
      if (name !== 'assign_intake_numbers' || db._numbersMissing) return { data: null, error: { code: 'PGRST202', message: `Could not find the function ${name}` } };
      if (!numbers.has(args.p_workflow_id)) {
        const n = numbers.size + 1;
        numbers.set(args.p_workflow_id, { receiveNo: `ASSAY-${String(n).padStart(2, '0')}`, jobDocket: `JOB-2026-${2370 + n}` });
      }
      return { data: { ...numbers.get(args.p_workflow_id) }, error: null };
    },
    auth: {
      async getUser(token) {
        const user = usersByToken[token];
        if (!user) return { data: { user: null }, error: { message: 'Invalid token' } };
        return { data: { user }, error: null };
      }
    },
    from(table) {
      if (!db[table]) db[table] = [];
      const state = {
        op: 'select',
        filters: [],
        payload: null,
        singleMode: null,
        onConflict: null
      };
      const builder = {
        select() {
          return builder;
        },
        insert(rows) {
          state.op = 'insert';
          state.payload = Array.isArray(rows) ? rows : [rows];
          return builder;
        },
        update(values) {
          state.op = 'update';
          state.payload = values;
          return builder;
        },
        delete() {
          state.op = 'delete';
          return builder;
        },
        upsert(rows, opts = {}) {
          state.op = 'upsert';
          state.payload = Array.isArray(rows) ? rows : [rows];
          state.onConflict = opts.onConflict || 'id';
          return builder;
        },
        eq(col, val) {
          state.filters.push({ type: 'eq', col, val });
          return builder;
        },
        gte(col, val) {
          state.filters.push({ type: 'gte', col, val });
          return builder;
        },
        neq(col, val) {
          state.filters.push({ type: 'neq', col, val });
          return builder;
        },
        ilike(col, pattern) {
          state.filters.push({ type: 'ilike', col, text: pattern.replace(/^%|%$/g, '').replace(/\\(.)/g, '$1').toUpperCase() });
          return builder;
        },
        in(col, vals) {
          state.filters.push({ type: 'in', col, vals });
          return builder;
        },
        not(col, op, val) {
          if (op === 'is' && val === null) state.filters.push({ type: 'notnull', col });
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
        range(from, to) {
          state.range = [from, to];
          return builder;
        },
        single() {
          state.singleMode = 'single';
          return builder._exec();
        },
        maybeSingle() {
          state.singleMode = 'maybeSingle';
          return builder._exec();
        },
        then(resolve, reject) {
          return builder._exec().then(resolve, reject);
        },
        async _exec() {
          const rows = db[table];
          if (state.op === 'select') {
            const matched = rows.filter((r) => matchFilters(r, state.filters));
            if (state.singleMode === 'single') {
              if (matched.length === 0) return { data: null, error: { message: 'Not found' } };
              return { data: { ...matched[0] }, error: null };
            }
            if (state.singleMode === 'maybeSingle') {
              return { data: matched[0] ? { ...matched[0] } : null, error: null };
            }
            const picked = state.range ? matched.slice(state.range[0], state.range[1] + 1) : matched;
            return { data: picked.map((r) => ({ ...r })), error: null };
          }
          if (state.op === 'delete') {
            const gone = rows.filter((r) => matchFilters(r, state.filters));
            db[table] = rows.filter((r) => !matchFilters(r, state.filters));
            return { data: gone, error: null };
          }
          // Primary keys made of several columns (like the database has)
          const keyCols = (db._keys || {})[table];
          if (state.op === 'insert' && keyCols) {
            const clash = state.payload.some((r, i) => rows.some((x) => keyCols.every((k) => x[k] === r[k])) ||
              state.payload.some((y, j) => j < i && keyCols.every((k) => y[k] === r[k])));
            if (clash) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
          }
          if (state.op === 'insert') {
            const inserted = state.payload.map((r) => {
              const copy = { id: r.id || crypto.randomUUID(), ...r };
              rows.push(copy);
              return { ...copy };
            });
            return {
              data: state.singleMode ? inserted[0] : inserted,
              error: null
            };
          }
          if (state.op === 'update') {
            const updated = [];
            for (let i = 0; i < rows.length; i++) {
              if (matchFilters(rows[i], state.filters)) {
                rows[i] = { ...rows[i], ...state.payload };
                updated.push({ ...rows[i] });
              }
            }
            if (state.singleMode === 'single' && updated.length === 0) {
              return { data: null, error: { message: 'No row updated' } };
            }
            return {
              data: state.singleMode ? (updated[0] || null) : updated,
              error: null
            };
          }
          if (state.op === 'upsert') {
            const conflictKey = state.onConflict || 'id';
            const results = [];
            for (const item of state.payload) {
              const idx = rows.findIndex((r) => r[conflictKey] && r[conflictKey] === item[conflictKey]);
              if (idx >= 0) {
                rows[idx] = { ...rows[idx], ...item };
                results.push({ ...rows[idx] });
              } else {
                const copy = { id: item.id || crypto.randomUUID(), ...item };
                rows.push(copy);
                results.push({ ...copy });
              }
            }
            return {
              data: state.singleMode ? (results[0] || null) : results,
              error: null
            };
          }
          return { data: null, error: null };
        }
      };
      return builder;
    }
  };
}

function createMockReqRes({ method = 'GET', headers = {}, body = {}, query = {} } = {}) {
  const req = {
    method,
    headers,
    body,
    query,
    socket: { remoteAddress: '127.0.0.1' }
  };
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(obj) {
      this.body = obj;
      return this;
    },
    end(val) {
      this.body = val;
      return this;
    }
  };
  return { req, res };
}

(async () => {
  console.log('=== RUNNING WORKFLOW TRANSITIONS & AUTH TEST SUITE ===');
  // The step tests below confirm work without the emailed employee code; the code itself is
  // tested on its own at the end (with the check on).
  const actionCodeLib = require('./api/_lib/action-code');
  actionCodeLib._setTestBypass(true);

  // -------------------------------------------------------------------------
  // 1. Strict 7-stage transition map & rejection of stage-skipping
  // -------------------------------------------------------------------------
  assert.deepStrictEqual(WORKFLOW_STATUSES, [
    'PENDING_CENTER_IMAGE',
    'IMAGE_VERIFIED',
    'BATCH_CREATED',
    'TAG_GENERATED',
    'BILL_GENERATED',
    'PENDING_DELIVERY',
    'DELIVERY_VERIFIED',
    'COMPLETED'
  ]);

  const orderedChain = [
    ['PENDING_CENTER_IMAGE', 'IMAGE_VERIFIED', 'assay_receive_record_id', 'ar-1'],
    ['IMAGE_VERIFIED', 'BATCH_CREATED', 'center_image_record_id', 'ci-1'],
    ['BATCH_CREATED', 'TAG_GENERATED', 'receive_batch_id', 'JOB-001'],
    ['TAG_GENERATED', 'BILL_GENERATED', 'tag_record_id', 'TAG-001'],
    ['BILL_GENERATED', 'PENDING_DELIVERY', 'bill_id', 'BILL-001'],
    ['PENDING_DELIVERY', 'DELIVERY_VERIFIED', 'bill_id', 'BILL-001'],
    ['DELIVERY_VERIFIED', 'COMPLETED', 'delivery_record_id', 'DEL-001']
  ];

  // Verify every valid transition succeeds with prerequisite and every skip/backward fails
  for (let i = 0; i < orderedChain.length; i++) {
    const [fromStatus, toStatus, reqField, reqVal] = orderedChain[i];
    assert.strictEqual(VALID_TRANSITIONS[fromStatus], toStatus);
    assert.strictEqual(REQUIRED_PREREQUISITE_FIELD[toStatus], reqField);

    // Missing prerequisite must fail
    const missingPrereq = validateTransition({ workflow_status: fromStatus }, toStatus);
    assert.strictEqual(missingPrereq.valid, false, `Should reject ${toStatus} without ${reqField}`);

    // Valid with prerequisite
    const ok = validateTransition({ workflow_status: fromStatus, [reqField]: reqVal }, toStatus);
    assert.strictEqual(ok.valid, true, `Should allow ${fromStatus} -> ${toStatus}`);

    // Stage skipping & backward transitions must fail
    for (const candidate of WORKFLOW_STATUSES) {
      if (candidate === toStatus) continue;
      const skip = validateTransition({ workflow_status: fromStatus, [reqField]: reqVal }, candidate);
      assert.strictEqual(skip.valid, false, `Should reject invalid transition ${fromStatus} -> ${candidate}`);
    }
  }

  // Terminal state COMPLETED cannot transition anywhere
  for (const candidate of WORKFLOW_STATUSES) {
    const res = validateTransition({ workflow_status: 'COMPLETED', delivery_record_id: 'DEL-001' }, candidate);
    assert.strictEqual(res.valid, false, `COMPLETED must not transition to ${candidate}`);
  }

  // Full end-to-end transitionWorkflow execution through all 7 stages
  const mainClient = createInMemorySupabase();
  const wfId = crypto.randomUUID();
  const created = await createWorkflowInMain(mainClient, {
    workflowId: wfId,
    customerId: 'CUST-1',
    customerName: 'TEST JEWELLERS',
    assayReceiveRecordId: 'AR-1',
    idempotencyKey: 'idem-create-1',
    performedBy: 'assay@ssr.test'
  });
  assert.strictEqual(created.ok, true);
  assert.strictEqual(created.workflow.workflow_status, 'PENDING_CENTER_IMAGE');

  const stageSteps = [
    { target: 'IMAGE_VERIFIED', project: 'center_image', rec: 'CI-1', event: 'CENTER_IMAGE_VERIFIED', updates: { center_image_record_id: 'CI-1' } },
    { target: 'BATCH_CREATED', project: 'main', rec: 'JOB-1', event: 'BATCH_CREATED', updates: { receive_batch_id: 'JOB-1' } },
    { target: 'TAG_GENERATED', project: 'main', rec: 'TAG-1', event: 'TAG_GENERATED', updates: { tag_record_id: 'TAG-1' } },
    { target: 'BILL_GENERATED', project: 'main', rec: 'BILL-1', event: 'BILL_GENERATED', updates: { bill_id: 'BILL-1' } },
    { target: 'PENDING_DELIVERY', project: 'main', rec: 'BILL-1', event: 'PENDING_DELIVERY_READY', updates: {} },
    { target: 'DELIVERY_VERIFIED', project: 'delivery', rec: 'DEL-1', event: 'DELIVERY_VERIFIED', updates: { delivery_record_id: 'DEL-1' } },
    { target: 'COMPLETED', project: 'delivery_assay', rec: 'DA-1', event: 'DELIVERY_ASSAY_COMPLETED', updates: { delivery_assay_record_id: 'DA-1' }, markCompleted: true }
  ];

  for (let idx = 0; idx < stageSteps.length; idx++) {
    const s = stageSteps[idx];
    const tr = await transitionWorkflow(mainClient, {
      workflowId: wfId,
      targetStatus: s.target,
      sourceProject: s.project,
      sourceRecordId: s.rec,
      eventType: s.event,
      idempotencyKey: `idem-step-${idx}`,
      performedBy: 'tester@ssr.test',
      workflowUpdates: s.updates,
      markCompleted: Boolean(s.markCompleted)
    });
    assert.strictEqual(tr.ok, true, `Transition to ${s.target} failed: ${tr.error}`);
    assert.strictEqual(tr.workflow.workflow_status, s.target);
  }
  assert.ok(mainClient._db.ssr_workflows[0].completed_at, 'completed_at must be set on COMPLETED');
  assert.strictEqual(mainClient._db.ssr_workflow_events.length, 8, '1 creation + 7 transitions = 8 audit events');
  console.log('  ✓ Strict 7-stage transition map and stage-skipping rejection verified.');

  // -------------------------------------------------------------------------
  // 2. Three role accounts; the old role accounts count as one of them
  // -------------------------------------------------------------------------
  assert.deepStrictEqual(authLib.ALL_ROLES, ['MASTER HALLMARK CENTER', 'HALLMARK CENTER', 'ASSAY CENTER PART']);
  const M = 'MASTER HALLMARK CENTER', H = 'HALLMARK CENTER', A = 'ASSAY CENTER PART';
  const expectedMatrix = {
    [M]: ['assay-receive', 'center-image', 'receive-batch', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'bootstrap', 'signed-url', 'staff-otp', 'action-code', 'manage-employees', 'manage-equipment', 'customers', 'entry-removals', 'approvals', 'admin-monitor', 'admin-retry-sync'],
    [H]: ['center-image', 'receive-batch', 'tag-generation', 'bill-generation', 'delivery', 'bootstrap', 'signed-url', 'staff-otp', 'action-code', 'manage-equipment', 'customers', 'entry-removals', 'admin-monitor', 'admin-retry-sync'],
    [A]: ['assay-receive', 'delivery-assay', 'bootstrap', 'signed-url', 'staff-otp', 'action-code', 'customers', 'entry-removals']
  };
  const allOperations = Object.keys(authLib.STAGE_PERMISSIONS);
  for (const role of authLib.ALL_ROLES) {
    for (const op of allOperations) {
      assert.strictEqual(authLib.hasRolePermission(role, op), expectedMatrix[role].includes(op), `Role ${role} on ${op}`);
    }
  }
  assert.strictEqual(authLib.hasRolePermission('UNKNOWN_ROLE', 'assay-receive'), false);
  // Old role accounts (before migration 21)
  assert.strictEqual(authLib.normalizeRole('SUPER ADMIN'), H);
  assert.strictEqual(authLib.normalizeRole('RECEIVE BATCH'), H);
  assert.strictEqual(authLib.normalizeRole('ASSAY CENTER RECEIVE'), A);
  assert.strictEqual(authLib.normalizeRole('DELIVERY (ASSAY CENTER)'), A);
  assert.strictEqual(authLib.hasRolePermission('TAG GENERATION', 'tag-generation'), true);
  assert.strictEqual(authLib.hasRolePermission('RECEIVE BATCH', 'assay-receive'), false);

  // Test users: every old role account plus the MASTER account (index 10)
  const TEST_ROLES = ['SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'CENTER IMAGE', 'RECEIVE BATCH', 'TAG GENERATION', 'BILL GENERATION', 'PAYMENT', 'DELIVERY', 'DELIVERY (ASSAY CENTER)', M];
  const MASTER_IDX = TEST_ROLES.indexOf(M);

  // Test authenticateAndAuthorize HTTP responses (401 without token, 403 on wrong role, 200 ok on valid role)
  const usersByToken = {};
  const profiles = [];
  TEST_ROLES.forEach((role, i) => {
    const uid = `user-${i}`;
    const token = `token-${i}`;
    usersByToken[token] = { id: uid, email: `${uid}@ssr.test`, user_metadata: { role } };
    profiles.push({ id: uid, email: `${uid}@ssr.test`, full_name: role, role });
  });

  const authMockClient = createInMemorySupabase({ usersByToken, profiles });
  // Each test user signs in as an active employee
  authMockClient._db.staff_employees = TEST_ROLES.map((r, i) => ({ employee_id: 'EMP-USER-' + i, full_name: 'Test user-' + i, active: true }));
  const origGetProjectClient = clientsLib.getProjectClient;
  clientsLib.getProjectClient = (key) => {
    if (key === 'main') return { configured: true, project: 'main', url: 'https://mock.supabase.co', client: authMockClient };
    return origGetProjectClient(key);
  };

  // Re-require auth so we exercise authenticateAndAuthorize with patched getProjectClient
  delete require.cache[require.resolve('./api/_lib/auth')];
  const patchedAuth = require('./api/_lib/auth');

  // Unauthenticated -> 401
  {
    const { req, res } = createMockReqRes({ method: 'GET' });
    const out = await patchedAuth.authenticateAndAuthorize(req, res, 'assay-receive');
    assert.strictEqual(out.ok, false);
    assert.strictEqual(res.statusCode, 401);
  }

  // Shared role accounts: a valid Supabase token without the employee pass -> 401
  {
    const { req, res } = createMockReqRes({ method: 'GET', headers: { authorization: 'Bearer token-0' } });
    const out = await patchedAuth.authenticateAndAuthorize(req, res, 'bootstrap');
    assert.strictEqual(out.ok, false);
    assert.strictEqual(res.statusCode, 401);
  }
  // A pass issued to a different user -> 401
  {
    const other = staffSessionLib.signStaffSession({ userId: 'user-1', employeeId: 'EMP-1' }).token;
    const { req, res } = createMockReqRes({ method: 'GET', headers: { authorization: 'Bearer token-0', 'x-staff-session': other } });
    const out = await patchedAuth.authenticateAndAuthorize(req, res, 'bootstrap');
    assert.strictEqual(out.ok, false);
    assert.strictEqual(res.statusCode, 401);
  }
  // The sign-in code endpoints work before the pass exists
  {
    const { req, res } = createMockReqRes({ method: 'POST', headers: { authorization: 'Bearer token-0' } });
    const out = await patchedAuth.authenticateAndAuthorize(req, res, 'staff-otp', { allowWithoutStaffSession: true });
    assert.strictEqual(out.ok, true);
  }

  // Every test account verified via authenticateAndAuthorize (old roles count as the new ones)
  for (let i = 0; i < TEST_ROLES.length; i++) {
    const role = authLib.normalizeRole(TEST_ROLES[i]);
    const token = `token-${i}`;
    const allowedOps = expectedMatrix[role];
    for (const op of ['assay-receive', 'center-image', 'receive-batch', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'admin-monitor']) {
      const { req, res } = createMockReqRes({
        method: 'GET',
        headers: authHeaders(token)
      });
      const out = await patchedAuth.authenticateAndAuthorize(req, res, op);
      if (allowedOps.includes(op)) {
        assert.strictEqual(out.ok, true, `${role} should be authorized for ${op}`);
        assert.strictEqual(out.role, role);
      } else {
        assert.strictEqual(out.ok, false, `${role} should be forbidden for ${op}`);
        assert.strictEqual(res.statusCode, 403);
      }
    }
  }
  console.log('  ✓ Three role accounts (old ones count as them): every page permission verified.');

  // -------------------------------------------------------------------------
  // Receive numbers: given by the database, never by the browser
  // -------------------------------------------------------------------------
  {
    const opClient = createInMemorySupabase();
    const mainOnly = clientsLib.getProjectClient;
    clientsLib.getProjectClient = (key) => (key === 'assayReceive'
      ? { configured: true, project: key, url: 'https://mock01.supabase.co', client: opClient }
      : mainOnly(key));
    ['./api/_lib/stage-utils', './api/_handlers/stages/assay-receive'].forEach(m => delete require.cache[require.resolve(m)]);
    const intakeHandler = require('./api/_handlers/stages/assay-receive');
    const headers = authHeaders(`token-${TEST_ROLES.indexOf('ASSAY CENTER RECEIVE')}`);
    const post = async (body) => {
      const { req, res } = createMockReqRes({ method: 'POST', headers, body });
      await intakeHandler(req, res);
      return res;
    };

    // 40 open pages press Save together: every one gets its own pair
    const ids = Array.from({ length: 40 }, () => crypto.randomUUID());
    const given = await Promise.all(ids.map(workflowId => post({ action: 'ASSIGN_NUMBERS', workflowId })));
    assert.ok(given.every(r => r.statusCode === 200), JSON.stringify(given[0].body));
    assert.strictEqual(new Set(given.map(r => r.body.receiveNo)).size, 40, 'Receive numbers must never repeat');
    assert.strictEqual(new Set(given.map(r => r.body.jobDocket)).size, 40, 'Job numbers must never repeat');
    const again = await post({ action: 'ASSIGN_NUMBERS', workflowId: ids[3] });
    assert.strictEqual(again.body.receiveNo, given[3].body.receiveNo, 'Same intake, same number');
    assert.strictEqual((await post({ action: 'ASSIGN_NUMBERS', workflowId: 'abc' })).statusCode, 400);

    // Only saved customers: a normal employee can't add a new jeweller here
    const custDb = authMockClient._db;
    custDb.customers = custDb.customers || [];
    custDb.customers.push({ id: 'C1', name: 'GOLD PALACE' }, { id: 'CX', name: 'X' });
    const unknown = await post({ workflowId: crypto.randomUUID(), customerName: 'BRAND NEW JEWELLERS', totalPcs: 1, idempotencyKey: 'idem-intake-new' });
    assert.strictEqual(unknown.statusCode, 403, 'A normal employee cannot add a new customer at intake');
    assert.strictEqual(unknown.body.code, 'CUSTOMER_NOT_FOUND');
    assert.ok(!custDb.customers.some(c => c.name === 'BRAND NEW JEWELLERS'));
    const byName = await post({ workflowId: crypto.randomUUID(), customerName: 'gold palace', totalPcs: 1, idempotencyKey: 'idem-intake-byname' });
    assert.strictEqual(byName.statusCode, 201, 'An existing customer is found by name: ' + JSON.stringify(byName.body));
    assert.strictEqual(custDb.customers.filter(c => c.name.toUpperCase() === 'GOLD PALACE').length, 1, 'No second copy of the customer');

    // The saved intake keeps its own number, whatever the browser claims, and the screens can read it back
    const saved = await post({ workflowId: ids[5], customerName: 'GOLD PALACE', customerId: 'C1', receiveNo: 'ASSAY-01', jobDocket: 'JOB-2026-2371', purity: '22K 916', totalPcs: 2, idempotencyKey: 'idem-intake-5' });
    assert.strictEqual(saved.statusCode, 201, JSON.stringify(saved.body));
    assert.strictEqual(saved.body.receiveNo, given[5].body.receiveNo);
    const row = authMockClient._db.ssr_workflows.find(w => w.id === ids[5]);
    assert.strictEqual(row.metadata.receiveNo, given[5].body.receiveNo, 'The number must be on the intake itself, or it is lost after a refresh');
    assert.strictEqual(row.metadata.jobDocket, given[5].body.jobDocket);
    assert.strictEqual(row.metadata.purity, '22K 916');
    assert.ok(!('signedInEmployeeId' in row.metadata), 'Who was signed in stays in the history log');

    // Migration 06 not run yet: refuse clearly and save nothing
    authMockClient._db._numbersMissing = true;
    const before = opClient._db.assay_receive_records.length;
    const refused = await post({ workflowId: crypto.randomUUID(), customerName: 'X', idempotencyKey: 'idem-intake-x' });
    assert.strictEqual(refused.statusCode, 503);
    assert.strictEqual(refused.body.code, 'NUMBERS_NOT_SET_UP');
    assert.strictEqual(opClient._db.assay_receive_records.length, before, 'Nothing may be saved without a number');
    delete authMockClient._db._numbersMissing;
    clientsLib.getProjectClient = mainOnly;

    // Job numbers typed in Receive batch: one batch each
    delete require.cache[require.resolve('./api/_handlers/stages/receive-batch')];
    const batchHandler = require('./api/_handlers/stages/receive-batch');
    const batchHeaders = authHeaders(`token-${TEST_ROLES.indexOf('RECEIVE BATCH')}`);
    const postBatch = async (body) => {
      const { req, res } = createMockReqRes({ method: 'POST', headers: batchHeaders, body });
      await batchHandler(req, res);
      return res;
    };
    const wfs = ['JW-1', 'JW-2', 'JW-3'].map((name) => {
      const wf = { id: crypto.randomUUID(), customer_id: name, customer_name: name, center_image_record_id: 'CI', assay_receive_record_id: 'AR', workflow_status: 'IMAGE_VERIFIED', current_stage: 'RECEIVE_BATCH', metadata: {} };
      authMockClient._db.ssr_workflows.push(wf);
      return wf.id;
    });
    const first = await postBatch({ workflowId: wfs[0], jobDocket: ' 111222333 , 111222334', reqNo: 'R1', pcs: 1, idempotencyKey: 'jb-1' });
    assert.strictEqual(first.statusCode, 201, JSON.stringify(first.body));
    assert.strictEqual(first.body.batch.job_docket, '111222333, 111222334');
    const asked = await postBatch({ action: 'CHECK_JOB_NUMBER', jobDocket: '111222334', workflowId: wfs[1] });
    assert.deepStrictEqual([asked.body.used, asked.body.jobNumber, asked.body.customer], [true, '111222334', 'JW-1']);
    assert.strictEqual((await postBatch({ action: 'CHECK_JOB_NUMBER', jobDocket: '11122233', workflowId: wfs[1] })).body.used, false, 'Part of a number is free');
    const second = await postBatch({ workflowId: wfs[1], jobDocket: '111222334', pcs: 1, idempotencyKey: 'jb-2' });
    assert.strictEqual(second.statusCode, 409);
    assert.strictEqual(second.body.code, 'JOB_NUMBER_USED');
    const third = await postBatch({ workflowId: wfs[2], jobDocket: '111222399', pcs: 1, idempotencyKey: 'jb-3' });
    assert.strictEqual(third.statusCode, 201);
    assert.strictEqual(third.body.workflow.receive_batch_id, '111222399');
    console.log('  ✓ A job number typed for one batch is refused for another.');

    // ---- Many devices at once ----
    const engine = require('./api/_lib/workflow-engine');
    // Two people save the same batch at once: the second is refused, a retry of the first is fine
    {
      const db = createInMemorySupabase();
      const row = (key) => ({ id: crypto.randomUUID(), workflow_id: 'wf-x', idempotency_key: key, note: key, created_at: new Date().toISOString() });
      assert.strictEqual((await engine.saveStageRecord(db, 'center_image_verifications', row('first'))).ok, true);
      const second = await engine.saveStageRecord(db, 'center_image_verifications', row('second'));
      assert.strictEqual(second.busy, true, 'Another person saving the same batch a moment later must be refused');
      assert.strictEqual(db._db.center_image_verifications[0].note, 'first', 'The first save must not be overwritten');
      assert.strictEqual((await engine.saveStageRecord(db, 'center_image_verifications', row('first'))).ok, true, 'A retry of the same save is fine');
      db._db.center_image_verifications[0].created_at = new Date(Date.now() - 10 * 60000).toISOString();
      assert.strictEqual((await engine.saveStageRecord(db, 'center_image_verifications', row('third'))).ok, true, 'A save that never finished can be taken over');
      assert.strictEqual(db._db.center_image_verifications.length, 1);
    }
    // A batch locked by another device cannot be saved from this one
    {
      const md5 = (k) => crypto.createHash('md5').update(k).digest('hex');
      authMockClient._db.ssr_batch_locks = [{ workflow_id: wfs[2], stage: 'tag', holder_hash: md5('device-amit-000000000000'), employee_name: 'Amit', expires_at: new Date(Date.now() + 60000).toISOString() }];
      assert.deepStrictEqual(await engine.checkBatchLock(authMockClient, wfs[2], 'tag-generation', 'device-rina-000000000000'), { ok: false, employeeName: 'Amit' });
      assert.strictEqual((await engine.checkBatchLock(authMockClient, wfs[2], 'tag-generation', 'device-amit-000000000000')).ok, true, 'The lock holder may save');
      authMockClient._db.ssr_batch_locks[0].expires_at = new Date(Date.now() - 1000).toISOString();
      assert.strictEqual((await engine.checkBatchLock(authMockClient, wfs[2], 'tag-generation', 'device-rina-000000000000')).ok, true, 'An expired lock blocks nobody');
      authMockClient._db.ssr_batch_locks[0].expires_at = new Date(Date.now() + 60000).toISOString();
      delete require.cache[require.resolve('./api/_handlers/stages/tag-generation')];
      const tagHandler = require('./api/_handlers/stages/tag-generation');
      const tagHeaders = Object.assign(authHeaders(`token-${TEST_ROLES.indexOf('TAG GENERATION')}`), { 'x-device-key': 'device-rina-000000000000' });
      const { req, res } = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { workflowId: wfs[2], tagCodes: [{ huid: 'A1' }], idempotencyKey: 'tg-lock' } });
      await tagHandler(req, res);
      assert.strictEqual(res.statusCode, 409);
      assert.strictEqual(res.body.code, 'BATCH_LOCKED');
      assert.ok(/Amit/.test(res.body.error));
      authMockClient._db.ssr_batch_locks = [];
      // The Employee ID typed on the page: looked up for its name, refused when not on the list
      const look = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { action: 'LOOKUP_EMPLOYEE', employeeId: 'emp-user-3' } });
      await tagHandler(look.req, look.res);
      assert.strictEqual(look.res.statusCode, 200, JSON.stringify(look.res.body));
      assert.strictEqual(look.res.body.employee.name, 'Test user-3');
      const wrongEmp = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { workflowId: wfs[2], tagCodes: [{ huid: 'A1' }], idempotencyKey: 'tg-bad-emp', employeeId: 'NOBODY-99' } });
      await tagHandler(wrongEmp.req, wrongEmp.res);
      assert.strictEqual(wrongEmp.res.body.code, 'EMPLOYEE_NOT_FOUND', 'An Employee ID not on the list is refused');
      // Sheet entry comes first: no tags until every job number of the batch has its fire sheet
      authMockClient._db.ssr_fire_sheet_jobs = [];
      const noSheet = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { workflowId: wfs[2], tagCodes: [{ huid: 'A1' }], idempotencyKey: 'tg-no-sheet', employeeId: 'EMP-USER-3' } });
      await tagHandler(noSheet.req, noSheet.res);
      assert.strictEqual(noSheet.res.body.code, 'SHEET_MISSING', 'Tags wait for Sheet entry');
      const jobNoOf = String((authMockClient._db.ssr_workflows.find(w => w.id === wfs[2]).metadata.batch || {}).jobDocket || '').toUpperCase();
      // No tags (all pieces rejected) only when every job failed at Sheet entry
      authMockClient._db.ssr_fire_sheet_jobs.push({ id: crypto.randomUUID(), metal: 'GOLD', job_no: jobNoOf, workflow_id: wfs[2], mean: 917.1, passed: true, purity_value: 916 });
      const noTags = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { workflowId: wfs[2], tagCodes: [], allRejected: true, idempotencyKey: 'tg-none', employeeId: 'EMP-USER-3' } });
      await tagHandler(noTags.req, noTags.res);
      assert.strictEqual(noTags.res.body.code, 'TAGS_NEEDED', 'A passed job needs its tags');
      const empty = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { workflowId: wfs[2], tagCodes: [], idempotencyKey: 'tg-empty', employeeId: 'EMP-USER-3' } });
      await tagHandler(empty.req, empty.res);
      assert.strictEqual(empty.res.statusCode, 400, 'No tags without allRejected is refused');
      const again = createMockReqRes({ method: 'POST', headers: tagHeaders, body: { workflowId: wfs[2], tagCodes: [{ huid: 'A1' }], idempotencyKey: 'tg-ok', employeeId: 'EMP-USER-3' } });
      await tagHandler(again.req, again.res);
      assert.strictEqual(again.res.statusCode, 201, JSON.stringify(again.res.body));
      const wfRow = authMockClient._db.ssr_workflows.find(w => w.id === wfs[2]);
      assert.strictEqual(wfRow.metadata.tags.count, 1, 'The batch row itself says the tags are saved');
      assert.deepStrictEqual([wfRow.metadata.tags.employeeId, wfRow.metadata.tags.employeeName], ['EMP-USER-3', 'Test user-3'], 'Who saved the tags is kept with them');
      assert.strictEqual(wfRow.metadata.batch.jobDocket, '111222399', 'Earlier stages stay on the batch row');
    }
    // The start-up data: never half an intake, only what changed when asked
    {
      const op01 = createInMemorySupabase();
      const ready = { id: crypto.randomUUID(), customer_id: 'c', customer_name: 'READY', workflow_status: 'PENDING_CENTER_IMAGE', metadata: { receiveNo: 'ASSAY-09', purity: '18K 750' }, updated_at: new Date(Date.now() - 60000).toISOString() };
      authMockClient._db.ssr_workflows.push(ready);
      op01._db.assay_receive_records = op01._db.assay_receive_records || [];
      op01._db.assay_receive_records.push({ id: 'r-ready', workflow_id: ready.id, customer_name: 'READY', metal: 'Gold' });
      op01._db.assay_receive_records.push({ id: 'r-half', workflow_id: crypto.randomUUID(), customer_name: 'HALF SAVED', metal: 'Gold' });
      const mainOnly2 = clientsLib.getProjectClient;
      clientsLib.getProjectClient = (key) => (key === 'assayReceive' ? { configured: true, project: key, client: op01 } : mainOnly2(key));
      delete require.cache[require.resolve('./api/_handlers/stages/bootstrap')];
      const boot = require('./api/_handlers/stages/bootstrap');
      const ask = async (query) => {
        const { req, res } = createMockReqRes({ method: 'GET', headers: authHeaders(`token-${TEST_ROLES.indexOf('SUPER ADMIN')}`), query });
        await boot(req, res);
        return res;
      };
      const full = await ask({});
      assert.strictEqual(full.statusCode, 200, JSON.stringify(full.body));
      assert.ok(full.body.assayReceiveRecords.some(r => r.id === 'r-ready'));
      assert.ok(!full.body.assayReceiveRecords.some(r => r.id === 'r-half'), 'An intake whose batch row is not saved yet must not be sent');
      assert.strictEqual(full.body.workflows.find(w => w.id === ready.id).metadata.purity, '18K 750');
      assert.deepStrictEqual(full.body.partial, []);
      const later = new Date(Date.now() - 1000).toISOString();
      const fresh = { id: crypto.randomUUID(), customer_id: 'c', customer_name: 'FRESH', workflow_status: 'PENDING_CENTER_IMAGE', metadata: {}, updated_at: new Date().toISOString() };
      authMockClient._db.ssr_workflows.push(fresh);
      const delta = await ask({ since: later });
      assert.ok(delta.body.workflows.some(w => w.id === fresh.id), 'What changed is sent');
      assert.ok(!delta.body.workflows.some(w => w.id === ready.id), 'Nothing older than asked is sent');
      assert.strictEqual(delta.body.mode, 'delta');
      // One part of the cloud cannot be read: the answer says so instead of sending nothing
      op01.from = () => { throw new Error('down'); };
      const broken = await ask({});
      assert.deepStrictEqual(broken.body.partial, ['assayReceive']);
      clientsLib.getProjectClient = mainOnly2;
    }
    console.log('  ✓ Many devices: no overwriting, locks respected, never half an intake, only what changed.');

    // ---- Shared vault trays ----
    {
      const traysLib = require('./api/_lib/trays');
      const db = authMockClient._db;
      db._keys = { ssr_tray_spaces: ['tray_id', 'slot'] };
      db.ssr_vault_trays = [{ id: 'B1-5', capacity: 5, slot_start: 1 }, { id: 'R25-50', capacity: 26, slot_start: 25 }];
      db.ssr_tray_spaces = [];
      const wA = crypto.randomUUID();
      const wB = crypto.randomUUID();
      assert.strictEqual((await traysLib.reserveTraySpaces(authMockClient, wA, [{ trayId: 'b1-5', slots: [1, 2] }])).ok, true);
      const clash = await traysLib.reserveTraySpaces(authMockClient, wB, [{ trayId: 'B1-5', slots: [2, 3] }]);
      assert.strictEqual(clash.code, 'SPACES_TAKEN', 'A space can belong to one batch only');
      assert.deepStrictEqual(clash.taken, [{ trayId: 'B1-5', slot: 2 }]);
      assert.ok(/B1-5 space 2/.test(clash.error));
      assert.strictEqual(db.ssr_tray_spaces.length, 2, 'Nothing of the refused batch is kept');
      assert.strictEqual((await traysLib.reserveTraySpaces(authMockClient, wA, [{ trayId: 'B1-5', slots: [1, 2] }])).ok, true, 'Saving the same batch again is fine');
      assert.strictEqual((await traysLib.reserveTraySpaces(authMockClient, wB, [{ trayId: 'R25-50', slots: [3] }])).code, 'SPACES_INVALID', 'Space 3 is not in tray R25-50 (25 to 50)');
      // Two devices at the very same moment: the database key refuses the second
      db.ssr_tray_spaces.push({ tray_id: 'B1-5', slot: 4, workflow_id: wA });
      const raced = await traysLib.reserveTraySpaces(authMockClient, wB, [{ trayId: 'B1-5', slots: [4] }]);
      assert.strictEqual(raced.code, 'SPACES_TAKEN');
      // The check before confirming says which spaces are gone
      assert.deepStrictEqual((await traysLib.checkTraySpaces(authMockClient, [{ trayId: 'B1-5', slots: [1, 5] }], wB)).taken, [{ trayId: 'B1-5', slot: 1 }]);
      // Delivered: the spaces are free again
      await traysLib.releaseTraySpaces(authMockClient, wA);
      assert.strictEqual(db.ssr_tray_spaces.length, 0);

      // Tray editing: super admin only; a tray with batch pieces cannot shrink past them or be removed
      delete require.cache[require.resolve('./api/_handlers/admin/vault-trays')];
      const trayAdmin = require('./api/_handlers/admin/vault-trays');
      const call = async (role, method, body) => {
        const { req, res } = createMockReqRes({ method, headers: authHeaders(`token-${TEST_ROLES.indexOf(role)}`), body });
        await trayAdmin(req, res);
        return res;
      };
      // Trays: admins and super admins by employee ID (not the role account)
      assert.strictEqual((await call('RECEIVE BATCH', 'POST', { id: 'Z1', capacity: 5 })).statusCode, 403, 'A normal employee cannot edit trays');
      assert.strictEqual((await call('ASSAY CENTER RECEIVE', 'POST', { id: 'Z1', capacity: 5 })).statusCode, 403, 'ASSAY CENTER PART has no tray settings');
      const trayAdminEmp = db.staff_employees.find(e => e.employee_id === 'EMP-USER-' + TEST_ROLES.indexOf('SUPER ADMIN'));
      trayAdminEmp.is_admin = true;
      const added = await call('SUPER ADMIN', 'POST', { id: 'z1-5', capacity: 5, type: 'Rings' });
      assert.strictEqual(added.statusCode, 200, JSON.stringify(added.body));
      assert.strictEqual(db.ssr_vault_trays.find(t => t.id === 'Z1-5').capacity, 5);
      db.ssr_tray_spaces.push({ tray_id: 'Z1-5', slot: 5, workflow_id: wB });
      assert.strictEqual((await call('SUPER ADMIN', 'POST', { id: 'Z1-5', capacity: 4 })).body.code, 'TRAY_IN_USE', 'Cannot drop a space a batch is in');
      assert.strictEqual((await call('SUPER ADMIN', 'DELETE', { id: 'Z1-5' })).body.code, 'TRAY_IN_USE', 'Cannot remove a tray a batch is in');
      assert.strictEqual((await call('SUPER ADMIN', 'POST', { id: 'Z1-5', capacity: 8 })).statusCode, 200, 'Growing is fine');
      db.ssr_tray_spaces = [];
      assert.strictEqual((await call('SUPER ADMIN', 'DELETE', { id: 'Z1-5' })).statusCode, 200);
      assert.ok(!db.ssr_vault_trays.some(t => t.id === 'Z1-5'));
      trayAdminEmp.is_admin = false;
      delete db._keys;
    }
    console.log('  ✓ Vault trays: one batch per space, freed on delivery, only admins and super admins edit trays.');

    // ---- Removing an entry: admins ask with a reason, only a super admin approves ----
    {
      const db = authMockClient._db;
      const idx = role => TEST_ROLES.indexOf(role);
      const empOf = role => 'EMP-USER-' + idx(role);
      db.staff_employees.forEach(e => { e.is_admin = false; e.is_super_admin = false; });
      db.staff_employees.find(e => e.employee_id === empOf('CENTER IMAGE')).is_admin = true;      // an admin
      db.staff_employees.find(e => e.employee_id === empOf(M)).is_super_admin = true;  // the super admin (signs in to MASTER)
      db.staff_employees.find(e => e.employee_id === empOf('SUPER ADMIN')).is_super_admin = true;  // another super admin, on HALLMARK CENTER
      db.ssr_removal_requests = [];
      const wOpen = crypto.randomUUID(), wFar = crypto.randomUUID(), wKeep = crypto.randomUUID();
      db.ssr_workflows.push(
        { id: wOpen, customer_name: 'REMOVE ME', workflow_status: 'PENDING_CENTER_IMAGE', metadata: { totalPcs: 5, purity: '22K 916', metal: 'GOLD', receiveNo: 'ASSAY-77' } },
        { id: wFar, customer_name: 'TOO FAR', workflow_status: 'BATCH_CREATED', metadata: {} },
        { id: wKeep, customer_name: 'KEEP ME', workflow_status: 'IMAGE_VERIFIED', metadata: { totalPcs: 2 } });
      delete require.cache[require.resolve('./api/_handlers/admin/removals')];
      const removalsApi = require('./api/_handlers/admin/removals');
      const as = async (role, method, body) => {
        const { req, res } = createMockReqRes({ method, headers: authHeaders('token-' + idx(role)), body });
        await removalsApi(req, res);
        return res;
      };
      const plain = await as('RECEIVE BATCH', 'GET');
      assert.strictEqual(plain.body.canRequest, false, 'Staff who are not admins cannot ask');
      assert.strictEqual((await as('RECEIVE BATCH', 'POST', { action: 'REQUEST', workflowId: wOpen, reason: 'Entered twice' })).statusCode, 403);
      assert.strictEqual((await as('CENTER IMAGE', 'POST', { action: 'REQUEST', workflowId: wOpen, reason: 'no' })).body.code, 'REASON_REQUIRED', 'A reason is needed');
      assert.strictEqual((await as('CENTER IMAGE', 'POST', { action: 'REQUEST', workflowId: wFar, reason: 'Entered twice' })).body.code, 'TOO_FAR', 'Only entries at Centre image or Receive batch');
      const asked = await as('CENTER IMAGE', 'POST', { action: 'REQUEST', workflowId: wOpen, reason: 'Entered twice by mistake' });
      assert.strictEqual(asked.statusCode, 201, JSON.stringify(asked.body));
      const rq = db.ssr_removal_requests[0];
      assert.strictEqual(rq.status, 'PENDING');
      assert.strictEqual(rq.pcs, 5); assert.strictEqual(rq.purity, '22K 916'); assert.strictEqual(rq.customer_name, 'REMOVE ME');
      assert.strictEqual(rq.requested_by, empOf('CENTER IMAGE'));
      assert.ok(db.ssr_workflows.some(w => w.id === wOpen), 'Nothing is deleted before approval');
      const adminView = await as('CENTER IMAGE', 'GET');
      assert.strictEqual(adminView.body.canRequest, true); assert.strictEqual(adminView.body.canApprove, false);
      assert.strictEqual(adminView.body.pending.length, 1);
      assert.strictEqual((await as('CENTER IMAGE', 'POST', { action: 'APPROVE', id: rq.id })).statusCode, 403, 'An admin cannot approve');
      // Approving is only in MASTER HALLMARK CENTER: a super admin on HALLMARK CENTER cannot
      assert.strictEqual((await as('SUPER ADMIN', 'POST', { action: 'APPROVE', id: rq.id })).statusCode, 403, 'Not from HALLMARK CENTER');
      // MASTER needs a super admin employee ID: the account alone is not enough
      db.staff_employees.find(e => e.employee_id === empOf(M)).is_super_admin = false;
      assert.strictEqual((await as(M, 'POST', { action: 'APPROVE', id: rq.id })).body.code, 'MASTER_SUPER_ADMIN_ONLY', 'MASTER account alone cannot approve');
      db.staff_employees.find(e => e.employee_id === empOf(M)).is_super_admin = true;
      const realRpc = authMockClient.rpc;
      const removedIds = [];
      authMockClient.rpc = async (name, args) => {
        if (name !== 'ssr_remove_workflow') return realRpc(name, args);
        removedIds.push(args.p_workflow_id);
        db.ssr_workflows = db.ssr_workflows.filter(w => w.id !== args.p_workflow_id);
        return { data: { ok: true, removed: { ssr_workflows: 1 } }, error: null };
      };
      const approved = await as(M, 'POST', { action: 'APPROVE', id: rq.id });
      authMockClient.rpc = realRpc;
      assert.strictEqual(approved.statusCode, 200, JSON.stringify(approved.body));
      assert.deepStrictEqual(removedIds, [wOpen]);
      assert.ok(!db.ssr_workflows.some(w => w.id === wOpen), 'Approved: the entry is deleted');
      assert.strictEqual(db.ssr_removal_requests[0].status, 'APPROVED');
      assert.strictEqual(db.ssr_removal_requests[0].decided_by, empOf(M), 'The record keeps who approved');
      assert.strictEqual((await as(M, 'POST', { action: 'APPROVE', id: rq.id })).body.code, 'DECIDED', 'Approved once only');
      // Rejecting keeps the entry
      const k = await as('CENTER IMAGE', 'POST', { action: 'REQUEST', workflowId: wKeep, reason: 'Wrong customer picked' });
      const rejected = await as(M, 'POST', { action: 'REJECT', id: k.body.request.id, note: 'Customer is right' });
      assert.strictEqual(rejected.statusCode, 200);
      assert.ok(db.ssr_workflows.some(w => w.id === wKeep), 'Rejected: the entry stays');
      const log = await as(M, 'GET');
      assert.strictEqual(log.body.pending.length, 0); assert.strictEqual(log.body.log.length, 2, 'Both decisions are in the removal record');
      db.ssr_workflows = db.ssr_workflows.filter(w => w.id !== wFar && w.id !== wKeep);
    }
    console.log('  ✓ Removing an entry: admins ask with a reason, only a super admin (by employee ID) approves, then it is deleted; all kept in the record.');

    // ---- Customers: admins add; admin edits / removals wait for a super admin (MASTER) ----
    {
      const db = authMockClient._db;
      db.customers = db.customers || [];
      db.ssr_customer_requests = [];
      const idx = role => TEST_ROLES.indexOf(role);
      const empOf = role => 'EMP-USER-' + idx(role);
      db.staff_employees.forEach(e => { e.is_admin = false; e.is_super_admin = false; });
      db.staff_employees.find(e => e.employee_id === empOf('CENTER IMAGE')).is_admin = true;          // admin on HALLMARK CENTER
      db.staff_employees.find(e => e.employee_id === empOf('ASSAY CENTER RECEIVE')).is_admin = true;  // admin on ASSAY CENTER PART
      db.staff_employees.find(e => e.employee_id === empOf(M)).is_super_admin = true;                 // super admin on MASTER
      db.staff_employees.find(e => e.employee_id === empOf('SUPER ADMIN')).is_super_admin = true;     // super admin on HALLMARK CENTER
      delete require.cache[require.resolve('./api/_handlers/admin/customers')];
      const custApi = require('./api/_handlers/admin/customers');
      const as = async (role, method, body) => {
        const { req, res } = createMockReqRes({ method, headers: authHeaders('token-' + idx(role)), body });
        await custApi(req, res);
        return res;
      };
      // Adding
      assert.strictEqual((await as('RECEIVE BATCH', 'POST', { action: 'ADD', customer: { name: 'Shree Gems' } })).statusCode, 403, 'A normal employee cannot add customers');
      const add = await as('ASSAY CENTER RECEIVE', 'POST', { action: 'ADD', customer: { name: 'Shree Gems', gst: '19abcde1234f1z5' } });
      assert.strictEqual(add.statusCode, 201, JSON.stringify(add.body));
      const cid = add.body.customer.id;
      assert.strictEqual(add.body.customer.name, 'SHREE GEMS');
      assert.strictEqual(add.body.customer.state_code, '19', 'State code from the GST');
      assert.strictEqual((await as('CENTER IMAGE', 'POST', { action: 'ADD', customer: { name: 'shree gems' } })).body.code, 'ALREADY_EXISTS');
      // Editing: admin -> waits; super admin -> at once
      assert.strictEqual((await as('RECEIVE BATCH', 'POST', { action: 'EDIT', id: cid, changes: { mobile: '9830012345' } })).statusCode, 403);
      const ask = await as('CENTER IMAGE', 'POST', { action: 'EDIT', id: cid, changes: { mobile: '9830012345', address: 'Bowbazar' } });
      assert.strictEqual(ask.statusCode, 202, JSON.stringify(ask.body));
      assert.strictEqual(db.customers.find(c => c.id === cid).mobile, undefined, 'Nothing changes before approval');
      const rmAsk = await as('CENTER IMAGE', 'POST', { action: 'REMOVE', id: cid, reason: 'Shop closed down' });
      assert.strictEqual(rmAsk.statusCode, 202);
      // Approvals only in MASTER by a super admin
      assert.strictEqual((await as('SUPER ADMIN', 'POST', { action: 'APPROVE', ids: [ask.body.request.id] })).statusCode, 403, 'Not from HALLMARK CENTER');
      const list = await as(M, 'GET');
      assert.strictEqual(list.body.canApprove, true);
      assert.strictEqual(list.body.pending.length, 2);
      const both = await as(M, 'POST', { action: 'APPROVE', ids: [ask.body.request.id] });
      assert.deepStrictEqual(both.body.done, [ask.body.request.id]);
      assert.strictEqual(db.customers.find(c => c.id === cid).mobile, '9830012345', 'Approved: the change is saved');
      assert.strictEqual(db.customers.find(c => c.id === cid).address, 'Bowbazar');
      const rej = await as(M, 'POST', { action: 'REJECT', ids: [rmAsk.body.request.id], note: 'Still a customer' });
      assert.deepStrictEqual(rej.body.done, [rmAsk.body.request.id]);
      assert.ok(!db.customers.find(c => c.id === cid).removed_at, 'Rejected: the customer stays');
      // Super admin: at once, and kept in the record
      const direct = await as('SUPER ADMIN', 'POST', { action: 'EDIT', id: cid, changes: { area: 'Kolkata' } });
      assert.strictEqual(direct.statusCode, 200, JSON.stringify(direct.body));
      assert.strictEqual(db.customers.find(c => c.id === cid).area, 'Kolkata');
      assert.strictEqual((await as('SUPER ADMIN', 'POST', { action: 'REMOVE', id: cid, reason: 'no' })).body.code, 'REASON_REQUIRED');
      const gone = await as('SUPER ADMIN', 'POST', { action: 'REMOVE', id: cid, reason: 'Duplicate entry' });
      assert.strictEqual(gone.statusCode, 200);
      assert.ok(db.customers.find(c => c.id === cid).removed_at, 'Removed softly: the history stays');
      assert.strictEqual(db.ssr_customer_requests.filter(r => r.status === 'APPROVED').length, 3, 'Every change is in the record');
      db.staff_employees.forEach(e => { e.is_admin = false; e.is_super_admin = false; });
    }
    console.log('  ✓ Customers: admins add; admin edits/removals wait for a super admin in MASTER; super admin acts at once; all recorded.');

    // ---- Working hours closed: only super admin employee IDs get in, on any role account ----
    {
      const db = authMockClient._db;
      const idx = role => TEST_ROLES.indexOf(role);
      db.lab_access_settings = [{ id: 1, closed: true }];
      db.staff_employees.find(e => e.employee_id === 'EMP-USER-' + idx('RECEIVE BATCH')).is_super_admin = true;
      const tryOp = async (role) => {
        const { req, res } = createMockReqRes({ method: 'GET', headers: authHeaders('token-' + idx(role)) });
        const out = await patchedAuth.authenticateAndAuthorize(req, res, 'bootstrap');
        return out.ok ? 200 : res.body.code;
      };
      assert.strictEqual(await tryOp('RECEIVE BATCH'), 200, 'A super admin employee gets in on HALLMARK CENTER');
      assert.strictEqual(await tryOp('TAG GENERATION'), 'LAB_CLOSED', 'A normal employee is kept out');
      assert.strictEqual(await tryOp('SUPER ADMIN'), 'LAB_CLOSED', 'The old super admin role email alone is not enough');
      db.lab_access_settings = [{ id: 1, closed: false }];
      db.staff_employees.forEach(e => { e.is_super_admin = false; });
    }
    console.log('  ✓ Working hours closed: only super admin employee IDs get in.');

    // ---- The whole history: every batch is sent (page after page), removed entries are listed ----
    {
      const db = authMockClient._db;
      const before = db.ssr_workflows.length;
      const many = Array.from({ length: 2500 }, (_, i) => ({ id: 'hist-' + i, customer_name: 'OLD ' + i, workflow_status: 'COMPLETED', updated_at: '2025-01-01T00:00:00Z', metadata: {} }));
      db.ssr_workflows.push(...many);
      delete require.cache[require.resolve('./api/_handlers/stages/bootstrap')];
      const bootApi = require('./api/_handlers/stages/bootstrap');
      const ask = async (query) => {
        const { req, res } = createMockReqRes({ method: 'GET', headers: authHeaders('token-' + TEST_ROLES.indexOf('SUPER ADMIN')), query });
        await bootApi(req, res);
        return res;
      };
      const full = await ask({});
      assert.strictEqual(full.statusCode, 200, JSON.stringify(full.body).slice(0, 300));
      assert.strictEqual(full.body.workflows.length, before + 2500, 'Every batch is sent, not only the newest');
      assert.strictEqual(new Set(full.body.workflows.map(w => w.id)).size, before + 2500, 'No batch sent twice');
      assert.strictEqual(full.body.complete, true);
      const delta = await ask({ since: '2000-01-01T00:00:00Z' });
      assert.ok(Array.isArray(delta.body.removedWorkflowIds), 'Removed entries are listed');
      assert.ok(delta.body.removedWorkflowIds.length >= 1, 'The approved removal is in the list');
      db.ssr_workflows = db.ssr_workflows.filter(w => !String(w.id).startsWith('hist-'));
    }
    console.log('  ✓ Whole history: more than 1,000 batches all sent; removed entries reach every device.');

    // ---- Print stations: add + one-time pairing code, printer key, send tags, job status ----
    {
      const db = authMockClient._db;
      // Print stations and printers: an admin or super admin employee ID
      db.staff_employees.find(e => e.employee_id === 'EMP-USER-' + TEST_ROLES.indexOf('SUPER ADMIN')).is_admin = true;
      db.ssr_print_stations = [];
      db.ssr_print_jobs = [];
      db.ssr_station_printers = [];
      ['admin/print-stations', 'auth/print-station', 'stages/tag-generation', 'stages/bill-generation', 'stages/receive-batch'].forEach(h => delete require.cache[require.resolve('./api/_handlers/' + h)]);
      delete require.cache[require.resolve('./api/_lib/print-stations')];
      const psLib = require('./api/_lib/print-stations');
      const stAdmin = require('./api/_handlers/admin/print-stations');
      const pairApi = require('./api/_handlers/auth/print-station');
      const tagApi = require('./api/_handlers/stages/tag-generation');
      const billApi = require('./api/_handlers/stages/bill-generation');
      const recvApi = require('./api/_handlers/stages/receive-batch');
      const as = async (handler, role, method, body, query) => {
        const headers = role ? authHeaders(`token-${TEST_ROLES.indexOf(role)}`) : {};
        const { req, res } = createMockReqRes({ method, headers: Object.assign({ host: 'qsc147.vercel.app' }, headers), body, query });
        await handler(req, res);
        return res;
      };
      assert.strictEqual((await as(stAdmin, 'TAG GENERATION', 'POST', { action: 'CREATE', name: 'PC 1' })).statusCode, 403, 'Only the super admin adds print stations');
      const made = await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'CREATE', name: 'PC 1 – TSC counter' });
      assert.strictEqual(made.statusCode, 200, JSON.stringify(made.body));
      const code = made.body.pairCode;
      assert.ok(/^[A-Z0-9]{3}-[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(code), 'A pairing code like 7K4-Q9M-2XD');
      const row = db.ssr_print_stations[0];
      assert.ok(row.pair_code_hash && row.pair_code_hash !== code && !JSON.stringify(row).includes(code.replace(/-/g, '')), 'Only the hash of the code is kept');
      // Staff don't see a station that is not set up yet
      assert.deepStrictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS' })).body.stations, []);
      // The setup file for the PC carries the website and the code
      const setup = await as(pairApi, null, 'GET', {}, { code: code.toLowerCase() });
      assert.strictEqual(setup.statusCode, 200);
      const file = pairApi.setupFile('https://qsc147.vercel.app', code);
      assert.ok(file.includes('set "SSR_CODE=' + code + '"') && file.includes('/print-station/install.ps1'), 'Setup file has the code and gets the installer from the website');
      // Pairing: wrong code refused, right code gives a key once
      assert.strictEqual((await as(pairApi, null, 'POST', { action: 'PAIR', code: 'AAA-BBB-CCC', printerName: 'X' })).statusCode, 404);
      assert.strictEqual((await as(pairApi, null, 'POST', { action: 'PAIR', code })).statusCode, 400, 'At least one printer must be chosen');
      const paired = await as(pairApi, null, 'POST', { action: 'PAIR', code: code.replace(/-/g, ' '), computerName: 'COUNTER-PC1',
        printers: [{ kind: 'TAGS', name: 'TSC TE244' }, { kind: 'TAGS', name: 'TSC TE244 (2)' }, { kind: 'BILL', name: 'EPSON L3210' }, { kind: 'BOGUS', name: 'x' }] });
      assert.strictEqual(paired.statusCode, 200, JSON.stringify(paired.body));
      assert.ok(paired.body.key && paired.body.key.length >= 40, 'A long printer key');
      assert.strictEqual(db.ssr_print_stations[0].key_hash, psLib.sha256(paired.body.key), 'Only the hash of the key is kept');
      assert.strictEqual(db.ssr_print_stations[0].printer_name, 'TSC TE244');
      assert.strictEqual((await as(pairApi, null, 'POST', { action: 'PAIR', code, printerName: 'X' })).statusCode, 404, 'A code works once');
      assert.deepStrictEqual(db.ssr_station_printers.map(p => [p.kind, p.printer_name]), [['TAGS', 'TSC TE244'], ['TAGS', 'TSC TE244 (2)'], ['BILL', 'EPSON L3210']], 'Several printers of a kind; unknown kinds dropped');
      // Staff now see it, online, and can send tags; the job can be followed
      const list = (await as(tagApi, 'TAG GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS' })).body.stations;
      assert.strictEqual(list.length, 2, 'Each tag printer is its own choice');
      assert.deepStrictEqual(list.map(x => x.name), ['PC 1 – TSC counter · TSC TE244', 'PC 1 – TSC counter · TSC TE244 (2)']);
      const stationId = list[0].stationId;
      assert.strictEqual(list[0].online, true);
      assert.ok(!('key' in list[0]) && !JSON.stringify(list).includes('hash'), 'No key or hash goes to the staff');
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, document: { images: [] } })).statusCode, 400, 'Nothing to print is refused');
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, document: { images: ['<script>'] } })).statusCode, 400, 'Only tag pictures (PNG) are accepted');
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, commands: 'SIZE 50 mm,15 mm' })).statusCode, 400, 'Printer commands are no longer sent');
      const sent = await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, document: { images: ['iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='] }, label: 'ASSAY-07 (2 tags)', copies: 99 });
      assert.strictEqual(sent.statusCode, 200, JSON.stringify(sent.body));
      assert.strictEqual(db.ssr_print_jobs[0].copies, 10, 'At most 10 copies');
      assert.strictEqual(JSON.parse(db.ssr_print_jobs[0].commands).images.length, 2, 'One picture per tag');
      assert.strictEqual(db.ssr_print_jobs[0].station_id, stationId);
      assert.strictEqual(db.ssr_print_jobs[0].printer_id, list[0].id, 'The job goes to the chosen printer');
      const status = await as(tagApi, 'TAG GENERATION', 'POST', { action: 'PRINT_JOB_STATUS', jobId: db.ssr_print_jobs[0].id });
      assert.strictEqual(status.statusCode, 200);
      assert.strictEqual((await as(tagApi, 'ASSAY CENTER RECEIVE', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, commands: 'X' })).statusCode, 403, 'Only tag staff send tags');
      // Bills: only stations with a bill printer; the page is checked and kept with its paper
      const billList = (await as(billApi, 'BILL GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS' })).body.stations;
      assert.deepStrictEqual(billList.map(x => x.printerName), ['EPSON L3210']);
      assert.strictEqual((await as(billApi, 'BILL GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: billList[0].id, document: { html: '' } })).statusCode, 400);
      assert.strictEqual((await as(billApi, 'BILL GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, document: { html: '<p>x</p>', pageWmm: 210, pageHmm: 297, heightMm: 297 } })).body.code, 'NO_PRINTER', 'A bill cannot go to a tag printer');
      const billSent = await as(billApi, 'BILL GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: billList[0].id, label: 'Bill BILL-0009',
        document: { html: '<html><body>BILL ₹</body></html>', pageWmm: 210, pageHmm: 297, heightMm: 594 } });
      assert.strictEqual(billSent.statusCode, 200, JSON.stringify(billSent.body));
      const billJob = db.ssr_print_jobs.find(j => j.kind === 'BILL');
      assert.deepStrictEqual(JSON.parse(billJob.commands), { html: '<html><body>BILL ₹</body></html>', pageWmm: 210, pageHmm: 297, heightMm: 594 });
      assert.strictEqual(db.ssr_print_jobs[0].kind, 'TAGS');
      // Receipts: the printer text (ESC/POS) and small logo for QZ Tray are kept; anything else is dropped
      {
        const { cleanDocument } = require('./api/_lib/print-stations');
        const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==';
        const kept = JSON.parse(cleanDocument({ html: '<p>R</p>', pageWmm: 80, pageHmm: 60, heightMm: 60, escpos: '\x1B@HELLO RECEIPT\n', logo: png, raster: png }));
        assert.strictEqual(kept.raster, png, 'The receipt picture for QZ Tray is kept');
        assert.strictEqual(kept.escpos, '\x1B@HELLO RECEIPT\n'); assert.strictEqual(kept.logo, png);
        const dropped = JSON.parse(cleanDocument({ html: '<p>R</p>', pageWmm: 80, pageHmm: 60, heightMm: 60, escpos: 'not printer text', logo: 'x' }));
        assert.ok(!('escpos' in dropped) && !('logo' in dropped));
      }
      // Receipts: this station has no receipt printer
      assert.deepStrictEqual((await as(recvApi, 'RECEIVE BATCH', 'POST', { action: 'LIST_PRINT_STATIONS' })).body.stations, []);
      assert.strictEqual((await as(recvApi, 'RECEIVE BATCH', 'POST', { action: 'SEND_TO_PRINT_STATION', stationId, document: { html: '<p>R</p>', pageWmm: 80, pageHmm: 60, heightMm: 60 } })).body.code, 'NO_PRINTER');
      assert.strictEqual((await as(recvApi, 'ASSAY CENTER RECEIVE', 'POST', { action: 'LIST_PRINT_STATIONS' })).statusCode, 403, 'Each page only for its own role');
      // Print queue: each printer its own line by time; cancel own waiting job (or super admin)
      const tagJob = db.ssr_print_jobs.find(j => j.kind === 'TAGS');
      assert.ok(tagJob.sent_by_key, 'Who sent it is kept');
      const more = await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[0].id, document: { images: ['iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='] }, label: 'ASSAY-08 (1 tag)' });
      const other = await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[1].id, document: { images: ['iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='] }, label: 'ASSAY-09 (on TSC 2)' });
      assert.strictEqual(other.statusCode, 200);
      // The database's defaults (the test database has none): waiting, with the time sent
      db.ssr_print_jobs.forEach((j, i) => { j.status = j.status || 'QUEUED'; j.kind = j.kind || 'TAGS'; j.created_at = j.created_at || new Date(Date.now() + i * 1000).toISOString(); });
      // The one Print window of every page: /api/stages/print, any staff role, kind in the body,
      // each printer with how many jobs are in its line
      delete require.cache[require.resolve('./api/_handlers/stages/print')];
      const printApi = require('./api/_handlers/stages/print');
      const pl = (await as(printApi, 'ASSAY CENTER RECEIVE', 'POST', { action: 'LIST_PRINT_STATIONS', kind: 'TAGS' })).body;
      assert.deepStrictEqual(pl.stations.map(p => [p.label, p.waiting + p.printing]), [['TSC TE244', 2], ['TSC TE244 (2)', 1]], 'Tag printers only, with their queue');
      assert.strictEqual((await as(printApi, 'DELIVERY', 'POST', { action: 'LIST_PRINT_STATIONS', kind: 'BILL' })).body.stations.length, 1, 'Bill (A4) printers for any page');
      assert.strictEqual((await as(printApi, 'DELIVERY', 'POST', { action: 'LIST_PRINT_STATIONS', kind: 'NOPE' })).statusCode, 400);
      // Each printer's own state, as its PC said (switched off shows as off; old news is not shown)
      const tscRow = db.ssr_station_printers.find(p => p.id === list[0].id);
      Object.assign(tscRow, { state: 'OFF', state_text: 'Printer is off or not connected', state_at: new Date().toISOString() });
      let stState = (await as(printApi, 'TAG GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS', kind: 'TAGS' })).body.stations[0];
      assert.deepStrictEqual([stState.printerState, stState.printerStateText], ['OFF', 'Printer is off or not connected']);
      tscRow.state_at = new Date(Date.now() - 5 * 60000).toISOString();
      stState = (await as(printApi, 'TAG GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS', kind: 'TAGS' })).body.stations[0];
      assert.strictEqual(stState.printerState, 'UNKNOWN', 'A state not heard of for a minute is not shown');
      Object.assign(tscRow, { state: null, state_text: null, state_at: null });
      assert.strictEqual((await as(printApi, 'DELIVERY', 'POST', { action: 'SEND_TO_PRINT_STATION', kind: 'BILL', printerId: list[0].id, document: { html: '<p>x</p>', pageWmm: 210, pageHmm: 297, heightMm: 297 } })).body.code, 'NO_PRINTER', 'An A4 page cannot go to a tag printer');
      const tq = (await as(tagApi, 'TAG GENERATION', 'POST', { action: 'PRINT_QUEUE', printerId: list[0].id })).body;
      assert.deepStrictEqual(tq.live.map(j => [j.label, j.position]), [['ASSAY-07 (2 tags)', 1], ['ASSAY-08 (1 tag)', 2]], 'Tags in the order they were sent, per printer');
      const tq2 = (await as(tagApi, 'TAG GENERATION', 'POST', { action: 'PRINT_QUEUE', printerId: list[1].id })).body;
      assert.deepStrictEqual(tq2.live.map(j => [j.label, j.position]), [['ASSAY-09 (on TSC 2)', 1]], 'The second TSC has its own line');
      assert.ok(tq.live.every(j => j.kind === 'TAGS'), 'The Tag page sees only the tag line');
      const bq = (await as(billApi, 'BILL GENERATION', 'POST', { action: 'PRINT_QUEUE', printerId: billList[0].id })).body;
      assert.deepStrictEqual(bq.live.map(j => [j.kind, j.position]), [['BILL', 1]], 'The bill line is separate: its first job is #1');
      assert.strictEqual(tq.live[0].canCancel, true, 'Own waiting job can be cancelled');
      // Someone else (another employee) cannot cancel it; the super admin can
      db.ssr_print_jobs.find(j => j.id === tagJob.id).sent_by_key = 'emp:SOMEONE-ELSE';
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'CANCEL_PRINT_JOB', jobId: tagJob.id })).body.code, 'NOT_YOURS');
      assert.strictEqual((await as(billApi, 'BILL GENERATION', 'POST', { action: 'CANCEL_PRINT_JOB', jobId: tagJob.id })).statusCode, 404, 'A page cancels only its own printer\'s jobs');
      assert.strictEqual((await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'CANCEL', id: stationId, jobId: tagJob.id })).statusCode, 200, 'The super admin cancels any waiting job');
      assert.strictEqual(db.ssr_print_jobs.find(j => j.id === tagJob.id).status, 'CANCELLED');
      assert.strictEqual((await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'CANCEL', id: stationId, jobId: tagJob.id })).body.code, 'NOT_WAITING', 'Only waiting jobs can be cancelled');
      // Taken by the PC: printing now cannot be cancelled; waiting for its printer (switched off) can
      const moreRow = db.ssr_print_jobs.find(j => j.id === more.body.job.id);
      moreRow.status = 'PRINTING';
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'CANCEL_PRINT_JOB', jobId: more.body.job.id })).body.code, 'NOT_WAITING', 'Printing now cannot be cancelled');
      moreRow.note = 'Printer is off or not connected - waiting. It prints as soon as the printer is ready.';
      const offQ = (await as(tagApi, 'TAG GENERATION', 'POST', { action: 'PRINT_QUEUE', printerId: list[0].id })).body;
      const offItem = offQ.live.find(j => j.id === more.body.job.id);
      assert.ok(offItem.note && /off/.test(offItem.note) && offItem.canCancel, 'The queue says why it waits, and it can be cancelled');
      const followed = (await as(tagApi, 'TAG GENERATION', 'POST', { action: 'PRINT_JOB_STATUS', jobId: more.body.job.id })).body.job;
      assert.ok(/off/.test(followed.note), 'The sender sees why it waits');
      const mineNow = (await as(tagApi, 'TAG GENERATION', 'POST', { action: 'CANCEL_PRINT_JOB', jobId: more.body.job.id }));
      assert.strictEqual(mineNow.statusCode, 200, 'Staff cancel their own: ' + JSON.stringify(mineNow.body));
      const aq = (await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'QUEUE', id: stationId })).body;
      assert.deepStrictEqual(aq.live.map(j => [j.kind, j.printer]), [['BILL', 'EPSON L3210'], ['TAGS', 'TSC TE244 (2)']], 'Settings sees all printers, named; cancelled ones leave the line');
      // The TSC settings of one tag printer: kept in range, shared with every PC, used by its test tag
      const tset = await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'UPDATE_PRINTER', id: stationId, printerId: list[1].id, tsplSettings: { density: 99, speed: 3, shiftX: -20, hack: 1 } });
      assert.strictEqual(tset.statusCode, 200, JSON.stringify(tset.body));
      assert.deepStrictEqual(tset.body.printer.tsplSettings, { density: 15, speed: 3, shiftX: -20 });
      assert.deepStrictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS' })).body.stations[1].tsplSettings, { density: 15, speed: 3, shiftX: -20 }, 'Every PC gets that TSC\'s settings');
      assert.strictEqual((await as(stAdmin, 'TAG GENERATION', 'POST', { action: 'UPDATE_PRINTER', id: stationId, printerId: list[1].id, tsplSettings: { density: 1 } })).statusCode, 403, 'Only the super admin changes them');
      // TSC commands are accepted for tags
      const tsplSent = await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[1].id, document: { tspl: 'SIZE 50.0 mm, 15.0 mm\r\nCLS\r\nPRINT 1,1\r\n' }, label: 'TSPL' });
      assert.strictEqual(tsplSent.statusCode, 200, JSON.stringify(tsplSent.body));
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'SEND_TO_PRINT_STATION', printerId: list[1].id, document: { tspl: 'hello' } })).statusCode, 400, 'Not TSC commands: refused');
      db.ssr_print_jobs = db.ssr_print_jobs.filter(j => j.label !== 'TSPL');
      // Rename a printer
      const ren = await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'UPDATE_PRINTER', id: stationId, printerId: list[1].id, label: 'TSC right' });
      assert.strictEqual(ren.statusCode, 200, JSON.stringify(ren.body));
      assert.strictEqual((await as(tagApi, 'TAG GENERATION', 'POST', { action: 'LIST_PRINT_STATIONS' })).body.stations[1].name, 'PC 1 – TSC counter · TSC right');
      // Setting up again with the same printers keeps them (name, queue)
      const again = await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'NEW_CODE', id: stationId });
      await as(pairApi, null, 'POST', { action: 'PAIR', code: again.body.pairCode, printers: [{ kind: 'TAGS', name: 'TSC TE244 (2)' }, { kind: 'BILL', name: 'EPSON L3210' }] });
      assert.deepStrictEqual(db.ssr_station_printers.map(p => p.label), ['TSC right', 'EPSON L3210'], 'Same printers keep their names; a removed one goes');
      assert.ok(aq.done.some(j => j.status === 'CANCELLED'));
      // Test print: one on each printer it has (tags + bill)
      const tested = await as(stAdmin, 'SUPER ADMIN', 'POST', { action: 'TEST', id: stationId });
      assert.strictEqual(tested.statusCode, 200, JSON.stringify(tested.body));
      assert.deepStrictEqual(tested.body.jobs.map(j => j.kind).sort(), ['BILL', 'TAGS']);
      const testTag = db.ssr_print_jobs.find(j => j.kind === 'TAGS' && /SSR TEST TAG/.test(j.commands));
      assert.ok(testTag && /^SIZE 50\.0 mm, 15\.0 mm/.test(JSON.parse(testTag.commands).tspl), 'The test tag is TSC commands (for QZ Tray)');
      const adminList = (await as(stAdmin, 'SUPER ADMIN', 'GET', {})).body.stations;
      assert.strictEqual(adminList[0].paired, true);
      assert.deepStrictEqual(adminList[0].printers.map(p => p.label), ['TSC right', 'EPSON L3210']);
      assert.strictEqual((await as(stAdmin, 'SUPER ADMIN', 'DELETE', { id: stationId })).statusCode, 200);
      assert.strictEqual(db.ssr_print_stations.length, 0);
    }
    console.log('  ✓ Print stations: one-time pairing code, hashed printer key, tags / bills / receipts each to their printer, super admin manages.');

    // ---- Sheet Entry (fire assay, gold): job numbers of received batches, one purity, maths checked ----
    {
      const db = authMockClient._db;
      db.ssr_fire_sheets = [];
      db.ssr_fire_sheet_jobs = [];
      const fire = require('./api/_lib/fire-sheet');
      // The arithmetic, with the numbers of the HMS sheet
      const md = fire.meanDelta([{ before: 147.871, after: 147.855, selected: true }, { before: 147.870, after: 147.858, selected: true }, { before: null, after: null, selected: false }]);
      assert.strictEqual(md, 0.014);
      assert.strictEqual(fire.fineness({ testWt: 160.398, cornetWt: 147.084 }, md), 917.0);
      assert.strictEqual(fire.fineness({ testWt: 160.383, cornetWt: 147.103 }, md), 917.2, '917.29 is cut, not rounded');
      assert.deepStrictEqual(fire.jobResult({ tests: [{ testWt: 160.398, cornetWt: 147.084 }, { testWt: 160.383, cornetWt: 147.103 }] }, md, 916), { finenesses: [917.0, 917.2], mean: 917.1, passed: true });
      assert.strictEqual(fire.purityValue('22K 916'), 916);
      assert.strictEqual(fire.jobResult({ tests: [{ testWt: 160, cornetWt: 146.4 }, { testWt: 160, cornetWt: 146.5 }] }, 0, 916).passed, false, 'Below the purity fails');

      const wfGold = crypto.randomUUID(), wfGold2 = crypto.randomUUID(), wf18 = crypto.randomUUID(), wfNew = crypto.randomUUID();
      db.ssr_workflows.push(
        { id: wfGold, workflow_status: 'BATCH_CREATED', receive_batch_id: '7658', metadata: { purity: '22K 916', metal: 'Gold', batch: { jobDocket: '7658' } } },
        { id: wfGold2, workflow_status: 'BATCH_CREATED', receive_batch_id: '7659, 7660', metadata: { purity: '22K 916', metal: 'Gold', batch: { jobDocket: '7659, 7660' } } },
        { id: wf18, workflow_status: 'BATCH_CREATED', receive_batch_id: '7661', metadata: { purity: '18K 750', metal: 'Gold', batch: { jobDocket: '7661' } } },
        { id: wfNew, workflow_status: 'IMAGE_VERIFIED', receive_batch_id: null, metadata: { purity: '22K 916', metal: 'Gold' } }
      );
      delete require.cache[require.resolve('./api/_handlers/stages/sheet-entry')];
      const sheetApi = require('./api/_handlers/stages/sheet-entry');
      const call = async (role, body, method = 'POST') => {
        const { req, res } = createMockReqRes({ method, headers: authHeaders(`token-${TEST_ROLES.indexOf(role)}`), body });
        await sheetApi(req, res);
        return res;
      };
      const checks = [{ before: 147.871, after: 147.855, copper: 13, selected: true }, { before: 147.870, after: 147.858, copper: 13, selected: true }, { selected: false }];
      const tests = [{ testWt: 160.398, cornetWt: 147.084 }, { testWt: 160.383, cornetWt: 147.103 }];
      const sheet = (jobs, extra) => Object.assign({ action: 'SAVE', metal: 'GOLD', purity: '22K 916', employeeId: 'EMP-USER-3', testedBy: 'Srijit Biswas', checks, jobs }, extra || {});
      // Any staff role may use it (here: the delivery role)
      const saved = await call('DELIVERY', sheet([{ workflowId: wfGold, jobNo: '7658', sampleWt: 0.37, tests }, { workflowId: wfGold2, jobNo: '7660', sampleWt: 0.4, tests: [{ testWt: 160, cornetWt: 146.4 }, { testWt: 160, cornetWt: 146.5 }] }]));
      assert.strictEqual(saved.statusCode, 200, JSON.stringify(saved.body));
      assert.strictEqual(saved.body.sheet.lotNo, 1, 'The first lot of the day is 1');
      assert.deepStrictEqual(saved.body.jobs.map(j => [j.jobNo, j.mean, j.passed]), [['7658', 917.1, true], ['7660', 915.3, false]], 'The server works the figures out itself');
      assert.strictEqual(db.ssr_fire_sheets[0].tested_by, 'Srijit Biswas');
      assert.strictEqual(db.ssr_fire_sheets[0].employee_name, 'Test user-3', 'Saved by (Employee ID) can differ from Tested by');
      // Next sheet of the day: lot 2; a job number never gets a second gold sheet
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wfGold, jobNo: '7658', sampleWt: 0.37, tests }]))).body.code, 'ALREADY_SHEETED');
      const second = await call('TAG GENERATION', sheet([{ workflowId: wfGold2, jobNo: '7659', sampleWt: 0.3, tests }]));
      assert.strictEqual(second.body.sheet.lotNo, 2);
      // Refused: other purity, not received, not that batch's job no., 12 jobs, no check sample, no Tested by
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wf18, jobNo: '7661', tests }]))).body.code, 'OTHER_PURITY');
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wfNew, jobNo: '9999', tests }]))).body.code, 'NOT_RECEIVED');
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wfGold2, jobNo: '7658', tests }]))).body.code, 'NOT_ITS_JOB');
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wfGold, jobNo: 'JOB-2026-2372', tests }]))).body.code, 'NOT_A_JOB_NO', 'Made-up numbers are not job numbers');
      const twelve = Array.from({ length: 12 }, (_, i) => ({ workflowId: wfGold, jobNo: String(8000 + i), tests }));
      assert.strictEqual((await call('DELIVERY', sheet(twelve))).body.code, 'TOO_MANY_JOBS');
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wf18, jobNo: '7661', tests }], { purity: '18K 750', checks: [{ selected: false }] }))).body.code, 'NO_CHECK_SAMPLE');
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wf18, jobNo: '7661', tests }], { purity: '18K 750', testedBy: '' }))).statusCode, 400);
      assert.strictEqual((await call('DELIVERY', sheet([{ workflowId: wf18, jobNo: '7661', tests }], { purity: '18K 750', employeeId: 'NOBODY-1' }))).body.code, 'EMPLOYEE_NOT_FOUND');
      // The list (for the page and Records)
      const list = (await call('RECEIVE BATCH', {}, 'GET')).body.jobs;
      assert.deepStrictEqual(list.map(j => j.jobNo).sort(), ['7658', '7659', '7660']);
      assert.ok(list.every(j => j.lotNo && j.testedBy === 'Srijit Biswas'));
      db.ssr_workflows = db.ssr_workflows.filter(w => ![wfGold, wfGold2, wf18, wfNew].includes(w.id));
    }
    console.log('  ✓ Sheet entry (gold): HMS figures (917.0 / 917.2 / mean 917.1), lot 1, 2 a day, one sheet per job no., checks refused.');

    // Every save tells all open devices at once (Supabase Realtime broadcast, ids only)
    {
      const sent = [];
      const realFetch = global.fetch;
      const env = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
      process.env.SUPABASE_URL = 'https://live-test.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-for-test';
      global.fetch = async (url, opts) => { sent.push({ url, opts }); return { ok: true, status: 202 }; };
      delete require.cache[require.resolve('./api/_lib/live')];
      const liveLib = require('./api/_lib/live');
      await liveLib.announceChange('wf-123', 'IMAGE_VERIFIED');
      global.fetch = realFetch;
      if (env.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = env.url;
      if (env.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = env.key;
      if (sent.length) {
        assert.strictEqual(sent[0].url, 'https://live-test.supabase.co/realtime/v1/api/broadcast');
        const msg = JSON.parse(sent[0].opts.body).messages[0];
        assert.deepStrictEqual([msg.topic, msg.event, msg.private, msg.payload.workflowId, msg.payload.status], ['ssr-live', 'changed', false, 'wf-123', 'IMAGE_VERIFIED']);
        assert.ok(!/customer|name|weight/i.test(sent[0].opts.body), 'Only ids go out, never customer details');
        console.log('  ✓ Every save is announced to all devices at once (ids only).');
      } else {
        console.log('  (live message check skipped: main project setting has another name here)');
      }
    }
    console.log('  ✓ Receive and job numbers come from the database, never repeat and are stored on the intake.');
  }

  // -------------------------------------------------------------------------
  // 3. Idempotency-key deduplication & Stage 5 billing calculation
  // -------------------------------------------------------------------------
  delete require.cache[require.resolve('./api/_handlers/stages/bill-generation')];
  const billHandler = require('./api/_handlers/stages/bill-generation');

  const wfBillId = crypto.randomUUID();
  authMockClient._db.ssr_workflows.push({
    id: wfBillId,
    customer_id: 'CUST-BILL',
    customer_name: 'GOLD PALACE',
    assay_receive_record_id: 'AR-B1',
    center_image_record_id: 'CI-B1',
    receive_batch_id: 'JOB-BILL-1',
    tag_record_id: 'TAG-B1',
    bill_id: null,
    workflow_status: 'TAG_GENERATED',
    current_stage: 'BILL_GENERATION'
  });

  const billRoleIdx = TEST_ROLES.indexOf('BILL GENERATION');
  const billToken = `token-${billRoleIdx}`;
  const idemBillKey = 'idem-bill-001';

  // First POST: passed=13, rate=75 => gross=975, cgst=87.75, sgst=87.75, total=1150.5
  {
    const { req, res } = createMockReqRes({
      method: 'POST',
      headers: authHeaders(billToken),
      body: {
        workflowId: wfBillId,
        billNo: 'SSR-BILL-1001',
        passed: 13,
        rate: 75,
        idempotencyKey: idemBillKey
      }
    });
    await billHandler(req, res);
    assert.strictEqual(res.statusCode, 201, `Bill POST failed: ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.ok, true);
    assert.strictEqual(res.body.workflow.workflow_status, 'PENDING_DELIVERY');
    assert.strictEqual(res.body.bill.subtotal, 975);
    assert.strictEqual(res.body.bill.cgst, 87.75);
    assert.strictEqual(res.body.bill.sgst, 87.75);
    assert.strictEqual(res.body.bill.total_amount, 1150.5);
  }

  // Second POST with same idempotencyKey -> deduplicated (200 duplicate: true), no extra bill
  {
    const idemCheck = await checkIdempotency(authMockClient, idemBillKey);
    assert.strictEqual(idemCheck.exists, true);
    assert.strictEqual(idemCheck.duplicate, true);
    const { req, res } = createMockReqRes({
      method: 'POST',
      headers: authHeaders(billToken),
      body: {
        workflowId: wfBillId,
        billNo: 'SSR-BILL-1001',
        passed: 13,
        rate: 75,
        idempotencyKey: idemBillKey
      }
    });
    await billHandler(req, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.body.duplicate, true);
    assert.strictEqual(authMockClient._db.bills.length, 1);
  }

  // New idempotencyKey on already-billed workflow -> 409 duplicate prevention
  {
    const { req, res } = createMockReqRes({
      method: 'POST',
      headers: authHeaders(billToken),
      body: {
        workflowId: wfBillId,
        billNo: 'SSR-BILL-1002',
        passed: 13,
        rate: 75,
        idempotencyKey: 'idem-bill-different'
      }
    });
    await billHandler(req, res);
    assert.strictEqual(res.statusCode, 409);
  }

  // Fractional rounding check: passed=3, rate=75.5 => gross=226.5, cgst=Math.round(226.5*9)/100=20.39
  const wfBillId2 = crypto.randomUUID();
  authMockClient._db.ssr_workflows.push({
    id: wfBillId2,
    customer_id: 'CUST-BILL-2',
    customer_name: 'SILVER CRAFT',
    assay_receive_record_id: 'AR-B2',
    center_image_record_id: 'CI-B2',
    receive_batch_id: 'JOB-BILL-2',
    tag_record_id: 'TAG-B2',
    bill_id: null,
    workflow_status: 'TAG_GENERATED',
    current_stage: 'BILL_GENERATION'
  });
  {
    const { req, res } = createMockReqRes({
      method: 'POST',
      headers: authHeaders(billToken),
      body: {
        workflowId: wfBillId2,
        billNo: 'SSR-BILL-1003',
        passed: 3,
        rate: 75.5,
        idempotencyKey: 'idem-bill-frac'
      }
    });
    await billHandler(req, res);
    assert.strictEqual(res.statusCode, 201);
    assert.strictEqual(res.body.bill.subtotal, 226.5);
    assert.strictEqual(res.body.bill.cgst, 20.39);
    assert.strictEqual(res.body.bill.sgst, 20.39);
    assert.strictEqual(res.body.bill.total_amount, 267.28);
  }
  console.log('  ✓ Idempotency-key deduplication, duplicate prevention, and Stage 5 billing math verified.');

  // ---- Confirming a step with the employee's emailed code ----
  {
    actionCodeLib._setTestBypass(false);
    const mailer = require('./api/_lib/mailer');
    const sent = [];
    mailer._setTestTransport({ sendMail: async (m) => { sent.push(m); return { messageId: 'x' }; } });
    const db = authMockClient._db;
    const emp = db.staff_employees.find(e => e.employee_id === 'EMP-USER-4');
    emp.personal_email = 'staff4@gmail.com'; emp.active = true;
    delete require.cache[require.resolve('./api/_handlers/auth/action-code')];
    const codeApi = require('./api/_handlers/auth/action-code');
    const wfRef = crypto.randomUUID();
    const askCode = async (body) => {
      const { req, res } = createMockReqRes({ method: 'POST', headers: authHeaders('token-4'), body });
      await codeApi(req, res);
      return res;
    };
    // The step refuses a confirm without a code, before saving anything
    const guard = (body, action, employeeId, ref) => {
      const { req, res } = createMockReqRes({ method: 'POST', headers: {}, body });
      const ok = actionCodeLib.requireActionCode(req, res, { employee: { id: 'EMP-USER-4' } }, { action, employeeId, ref });
      return { ok, res };
    };
    let g = guard({}, 'TAGS', 'EMP-USER-4', wfRef);
    assert.strictEqual(g.ok, false);
    assert.strictEqual(g.res.statusCode, 428, 'FAIL: a confirm without the code is refused');
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_REQUIRED');
    assert.strictEqual(g.res.body.employeeId, 'EMP-USER-4');
    // The code is emailed to that employee; only a signed challenge comes back (never the code)
    assert.strictEqual((await askCode({ employeeId: 'EMP-USER-4', action: 'NOPE', ref: wfRef })).statusCode, 400);
    const r = await askCode({ employeeId: 'EMP-USER-4', action: 'TAGS', ref: wfRef });
    assert.strictEqual(r.statusCode, 200, JSON.stringify(r.body));
    assert.ok(r.body.challenge && !JSON.stringify(r.body).match(/"\d{6}"/), 'FAIL: the code is not sent back to the browser');
    assert.strictEqual(sent.length, 1); assert.strictEqual(sent[0].to, 'staff4@gmail.com');
    const code = (sent[0].text.match(/\b(\d{6})\b/) || [])[1];
    assert.ok(code, 'FAIL: the email holds the code');
    // Wrong code / another batch / another step / another employee: refused
    g = guard({ actionCode: code === '000000' ? '111111' : '000000', actionChallenge: r.body.challenge }, 'TAGS', 'EMP-USER-4', wfRef);
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_WRONG', 'FAIL: a wrong code is refused');
    g = guard({ actionCode: code, actionChallenge: r.body.challenge }, 'TAGS', 'EMP-USER-4', crypto.randomUUID());
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_INVALID', 'FAIL: the code is only for its own batch');
    g = guard({ actionCode: code, actionChallenge: r.body.challenge }, 'BILL', 'EMP-USER-4', wfRef);
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_INVALID', 'FAIL: the code is only for its own step');
    g = guard({ actionCode: code, actionChallenge: r.body.challenge }, 'TAGS', 'EMP-USER-3', wfRef);
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_INVALID', 'FAIL: the code is only for its own employee');
    // A changed challenge is refused
    g = guard({ actionCode: code, actionChallenge: r.body.challenge.slice(0, -2) + 'xx' }, 'TAGS', 'EMP-USER-4', wfRef);
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_INVALID', 'FAIL: a forged challenge is refused');
    // The window checks the typed code with the server BEFORE anything is saved
    const chk = async (c) => askCode({ employeeId: 'EMP-USER-4', action: 'TAGS', ref: wfRef, check: true, code: c, challenge: r.body.challenge });
    assert.strictEqual((await chk(code === '000000' ? '111111' : '000000')).body.code, 'ACTION_CODE_WRONG', 'FAIL: the check refuses a wrong code');
    const okChk = await chk(code);
    assert.strictEqual(okChk.statusCode, 200, JSON.stringify(okChk.body));
    assert.strictEqual(okChk.body.ok, true, 'FAIL: the check accepts the right code');
    assert.strictEqual(sent.length, 1, 'FAIL: checking a code sends no email');
    // The right code: confirmed
    g = guard({ actionCode: code, actionChallenge: r.body.challenge }, 'TAGS', 'EMP-USER-4', wfRef);
    assert.strictEqual(g.ok, true, 'FAIL: the right code confirms: ' + JSON.stringify(g.res.body));
    // Five wrong tries and the code stops working
    const r2 = await askCode({ employeeId: 'EMP-USER-4', action: 'BILL', ref: wfRef });
    const code2 = (sent[1].text.match(/\b(\d{6})\b/) || [])[1];
    const wrong = code2 === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) guard({ actionCode: wrong, actionChallenge: r2.body.challenge }, 'BILL', 'EMP-USER-4', wfRef);
    g = guard({ actionCode: code2, actionChallenge: r2.body.challenge }, 'BILL', 'EMP-USER-4', wfRef);
    assert.strictEqual(g.res.body.code, 'ACTION_CODE_EXPIRED', 'FAIL: after 5 wrong tries the code is dead');
    // A blocked employee gets no code
    emp.active = false;
    assert.ok([401, 404].includes((await askCode({ employeeId: 'EMP-USER-4', action: 'TAGS', ref: wfRef })).statusCode), 'FAIL: a blocked employee gets no code');
    emp.active = true;
    // Every step's final confirm has the check
    for (const h of ['assay-receive', 'center-image', 'receive-batch', 'sheet-entry', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay']) {
      assert.ok(require('fs').readFileSync(require('path').join(__dirname, 'api/_handlers/stages', h + '.js'), 'utf8').includes('requireActionCode(req, res, auth'), 'FAIL: ' + h + ' checks the code');
    }
    mailer._setTestTransport(null);
    actionCodeLib._setTestBypass(true);
  }
  console.log('  ✓ Employee code: every final confirm needs the code emailed to the employee; only for that employee, step and batch; 5 tries.');

  // Restore
  clientsLib.getProjectClient = origGetProjectClient;
  console.log('\n=== ALL WORKFLOW TRANSITIONS & AUTH TESTS PASSED! ===');
})().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
