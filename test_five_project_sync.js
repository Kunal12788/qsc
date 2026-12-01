/**
 * test_five_project_sync.js
 * Verifies 5-project Supabase configuration, .env.example safety, /api/config secret-free responses,
 * ssr_sync_outbox / retryOutboxItem eventual-consistency recovery, and server.js HTTP round-trip.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const {
  PROJECTS,
  getProjectConfig,
  getProjectClient,
  getAllProjectStatus
} = require('./api/_lib/supabase-clients');
const configHandler = require('./api/config');
const {
  createWorkflowInMain,
  transitionWorkflow,
  retryOutboxItem
} = require('./api/_lib/workflow-engine');
const server = require('./server');

const ENV_KEYS = [
  'MAIN_SUPABASE_URL',
  'MAIN_SUPABASE_SECRET_KEY',
  'MAIN_SUPABASE_ANON_KEY',
  'ASSAY_RECEIVE_SUPABASE_URL',
  'ASSAY_RECEIVE_SUPABASE_SECRET_KEY',
  'CENTER_IMAGE_SUPABASE_URL',
  'CENTER_IMAGE_SUPABASE_SECRET_KEY',
  'DELIVERY_SUPABASE_URL',
  'DELIVERY_SUPABASE_SECRET_KEY',
  'DELIVERY_ASSAY_SUPABASE_URL',
  'DELIVERY_ASSAY_SUPABASE_SECRET_KEY'
];

function createFaultInjectableMainClient() {
  const db = {
    ssr_workflows: [],
    ssr_workflow_events: [],
    ssr_sync_outbox: []
  };
  let failWorkflowInsert = false;
  let failWorkflowUpdate = false;

  function matchFilters(row, filters) {
    return filters.every((f) => (f.type === 'eq' ? row[f.col] === f.val : true));
  }

  return {
    _db: db,
    setFaults({ insertWorkflowFail = false, updateWorkflowFail = false } = {}) {
      failWorkflowInsert = insertWorkflowFail;
      failWorkflowUpdate = updateWorkflowFail;
    },
    from(table) {
      if (!db[table]) db[table] = [];
      const state = { op: 'select', filters: [], payload: null, singleMode: null, onConflict: null };
      const builder = {
        select() { return builder; },
        insert(rows) { state.op = 'insert'; state.payload = Array.isArray(rows) ? rows : [rows]; return builder; },
        update(values) { state.op = 'update'; state.payload = values; return builder; },
        upsert(rows, opts = {}) {
          state.op = 'upsert';
          state.payload = Array.isArray(rows) ? rows : [rows];
          state.onConflict = opts.onConflict || 'id';
          return builder;
        },
        eq(col, val) { state.filters.push({ type: 'eq', col, val }); return builder; },
        single() { state.singleMode = 'single'; return builder._exec(); },
        maybeSingle() { state.singleMode = 'maybeSingle'; return builder._exec(); },
        then(resolve, reject) { return builder._exec().then(resolve, reject); },
        async _exec() {
          const rows = db[table];
          if (state.op === 'select') {
            const matched = rows.filter((r) => matchFilters(r, state.filters));
            if (state.singleMode === 'single') {
              return matched.length ? { data: { ...matched[0] }, error: null } : { data: null, error: { message: 'Not found' } };
            }
            if (state.singleMode === 'maybeSingle') {
              return { data: matched[0] ? { ...matched[0] } : null, error: null };
            }
            return { data: matched.map((r) => ({ ...r })), error: null };
          }
          if (state.op === 'insert') {
            if (table === 'ssr_workflows' && failWorkflowInsert) {
              return { data: null, error: { message: 'Simulated Main Supabase insert outage' } };
            }
            const inserted = state.payload.map((r) => {
              const copy = { id: r.id || crypto.randomUUID(), ...r };
              rows.push(copy);
              return { ...copy };
            });
            return { data: state.singleMode ? inserted[0] : inserted, error: null };
          }
          if (state.op === 'update') {
            if (table === 'ssr_workflows' && failWorkflowUpdate) {
              return { data: null, error: { message: 'Simulated Main Supabase update outage' } };
            }
            const updated = [];
            for (let i = 0; i < rows.length; i++) {
              if (matchFilters(rows[i], state.filters)) {
                rows[i] = { ...rows[i], ...state.payload };
                updated.push({ ...rows[i] });
              }
            }
            if (state.singleMode === 'single' && updated.length === 0) {
              return { data: null, error: { message: 'Update failed' } };
            }
            return { data: state.singleMode ? (updated[0] || null) : updated, error: null };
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
            return { data: state.singleMode ? (results[0] || null) : results, error: null };
          }
          return { data: null, error: null };
        }
      };
      return builder;
    }
  };
}

(async () => {
  console.log('=== RUNNING FIVE-PROJECT SYNC & CONFIG TEST SUITE ===');

  // -------------------------------------------------------------------------
  // 1. .env.example placeholders (10+ keys, empty values, no invented creds)
  // -------------------------------------------------------------------------
  const envExamplePath = path.join(__dirname, '.env.example');
  assert.strictEqual(fs.existsSync(envExamplePath), true, '.env.example must exist');
  const envLines = fs.readFileSync(envExamplePath, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const parsedEnv = {};
  for (const line of envLines) {
    const eq = line.indexOf('=');
    assert.ok(eq > 0, `Invalid .env.example line: ${line}`);
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim();
    parsedEnv[k] = v;
  }

  assert.ok(Object.keys(parsedEnv).length >= 11, '.env.example must have at least 11 placeholders');
  for (const k of ENV_KEYS) {
    assert.ok(Object.prototype.hasOwnProperty.call(parsedEnv, k), `Missing placeholder ${k} in .env.example`);
    assert.strictEqual(parsedEnv[k], '', `Placeholder ${k} must have an empty value (no invented credentials)`);
  }
  console.log('  ✓ .env.example verified with all 11 empty placeholders and zero credentials.');

  // -------------------------------------------------------------------------
  // 2. Unconfigured placeholder projects handled gracefully
  // -------------------------------------------------------------------------
  const savedEnv = {};
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }

  for (const projectKey of Object.keys(PROJECTS)) {
    const cfg = getProjectConfig(projectKey);
    assert.strictEqual(cfg.configured, false, `${projectKey} should be unconfigured`);
    const conn = getProjectClient(projectKey);
    assert.strictEqual(conn.configured, false, `getProjectClient(${projectKey}) should return configured: false`);
    assert.strictEqual(conn.client, null, `getProjectClient(${projectKey}) should return client: null`);
  }
  const allStatusEmpty = getAllProjectStatus();
  assert.deepStrictEqual(allStatusEmpty, {
    main: false,
    assayReceive: false,
    centerImage: false,
    delivery: false,
    deliveryAssay: false
  });
  console.log('  ✓ api/_lib/supabase-clients.js handles unconfigured projects gracefully.');

  // -------------------------------------------------------------------------
  // 3. api/config.js returns boolean flags and NEVER exposes secret keys
  // -------------------------------------------------------------------------
  const secretSentinels = [
    'SUPER_SECRET_MAIN_KEY_12345',
    'SUPER_SECRET_ASSAY_KEY_12345',
    'SUPER_SECRET_CENTER_KEY_12345',
    'SUPER_SECRET_DELIVERY_KEY_12345',
    'SUPER_SECRET_DELIVERY_ASSAY_KEY_12345'
  ];

  process.env.MAIN_SUPABASE_URL = 'https://main-test.supabase.co';
  process.env.MAIN_SUPABASE_ANON_KEY = 'public-anon-key-main';
  process.env.MAIN_SUPABASE_SECRET_KEY = secretSentinels[0];
  process.env.ASSAY_RECEIVE_SUPABASE_URL = 'https://assay-test.supabase.co';
  process.env.ASSAY_RECEIVE_SUPABASE_SECRET_KEY = secretSentinels[1];
  process.env.CENTER_IMAGE_SUPABASE_URL = 'https://center-test.supabase.co';
  process.env.CENTER_IMAGE_SUPABASE_SECRET_KEY = secretSentinels[2];
  process.env.DELIVERY_SUPABASE_URL = 'https://delivery-test.supabase.co';
  process.env.DELIVERY_SUPABASE_SECRET_KEY = secretSentinels[3];
  process.env.DELIVERY_ASSAY_SUPABASE_URL = 'https://delivery-assay-test.supabase.co';
  process.env.DELIVERY_ASSAY_SUPABASE_SECRET_KEY = secretSentinels[4];

  let configResBody = null;
  let configStatusCode = 0;
  const mockRes = {
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { configStatusCode = c; return this; },
    json(obj) { configResBody = obj; return this; },
    end() { return this; }
  };
  configHandler({ method: 'GET', headers: {} }, mockRes);

  assert.strictEqual(configStatusCode, 200);
  assert.strictEqual(configResBody.configured, true);
  assert.strictEqual(configResBody.mainSupabaseUrl, 'https://main-test.supabase.co');
  assert.strictEqual(configResBody.mainSupabaseAnonKey, 'public-anon-key-main');
  assert.deepStrictEqual(configResBody.projects, {
    main: true,
    assayReceive: true,
    centerImage: true,
    delivery: true,
    deliveryAssay: true
  });
  for (const val of Object.values(configResBody.projects)) {
    assert.strictEqual(typeof val, 'boolean');
  }
  const serializedConfig = JSON.stringify(configResBody);
  for (const s of secretSentinels) {
    assert.strictEqual(serializedConfig.includes(s), false, `Secret key ${s} must NEVER appear in /api/config`);
  }
  assert.strictEqual(/secret/i.test(serializedConfig), false, 'No secret field names allowed in /api/config');
  console.log('  ✓ api/config.js returns boolean project flags and never exposes secret keys.');

  // -------------------------------------------------------------------------
  // 4. ssr_sync_outbox / retryOutboxItem eventual-consistency recovery
  // -------------------------------------------------------------------------
  const faultMain = createFaultInjectableMainClient();
  const wfId = crypto.randomUUID();

  // 4a. Simulate Main Supabase failure during WORKFLOW_CREATED after operational save
  faultMain.setFaults({ insertWorkflowFail: true });
  const failedCreate = await createWorkflowInMain(faultMain, {
    workflowId: wfId,
    customerId: 'CUST-OUTBOX-1',
    customerName: 'OUTBOX JEWELLERS',
    assayReceiveRecordId: 'AR-OUTBOX-1',
    idempotencyKey: 'idem-outbox-create',
    performedBy: 'assay@ssr.test'
  });
  assert.strictEqual(failedCreate.ok, false);
  assert.strictEqual(failedCreate.syncStatus, 'sync_failed');
  assert.strictEqual(faultMain._db.ssr_sync_outbox.length, 1);
  assert.strictEqual(faultMain._db.ssr_sync_outbox[0].status, 'FAILED');

  // Recover Main Supabase and retry outbox item
  faultMain.setFaults({ insertWorkflowFail: false });
  const outboxCreateId = faultMain._db.ssr_sync_outbox[0].id;
  const recoveredCreate = await retryOutboxItem(faultMain, outboxCreateId, 'admin@ssr.test');
  assert.strictEqual(recoveredCreate.ok, true, `Outbox create recovery failed: ${recoveredCreate.error}`);
  assert.strictEqual(recoveredCreate.workflow.workflow_status, 'PENDING_CENTER_IMAGE');
  assert.strictEqual(faultMain._db.ssr_sync_outbox[0].status, 'SYNCED');
  assert.strictEqual(faultMain._db.ssr_sync_outbox[0].retry_count, 1);
  assert.strictEqual(faultMain._db.ssr_sync_outbox[0].last_error, null);

  // 4b. Simulate Main Supabase failure during Stage 2 transition -> retryOutboxItem recovers
  faultMain.setFaults({ updateWorkflowFail: true });
  const failedTransition = await transitionWorkflow(faultMain, {
    workflowId: wfId,
    targetStatus: 'IMAGE_VERIFIED',
    sourceProject: 'center_image',
    sourceRecordId: 'CI-OUTBOX-1',
    eventType: 'CENTER_IMAGE_VERIFIED',
    idempotencyKey: 'idem-outbox-stage2',
    performedBy: 'center@ssr.test',
    workflowUpdates: { center_image_record_id: 'CI-OUTBOX-1' }
  });
  assert.strictEqual(failedTransition.ok, false);
  assert.strictEqual(failedTransition.syncStatus, 'sync_failed');
  const stage2Outbox = faultMain._db.ssr_sync_outbox.find((o) => o.idempotency_key === 'idem-outbox-stage2');
  assert.ok(stage2Outbox);
  assert.strictEqual(stage2Outbox.status, 'FAILED');

  faultMain.setFaults({ updateWorkflowFail: false });
  const recoveredStage2 = await retryOutboxItem(faultMain, stage2Outbox.id, 'admin@ssr.test');
  assert.strictEqual(recoveredStage2.ok, true, `Outbox stage2 recovery failed: ${recoveredStage2.error}`);
  assert.strictEqual(recoveredStage2.workflow.workflow_status, 'IMAGE_VERIFIED');
  const updatedStage2Outbox = faultMain._db.ssr_sync_outbox.find((o) => o.idempotency_key === 'idem-outbox-stage2');
  assert.strictEqual(updatedStage2Outbox.status, 'SYNCED');
  assert.strictEqual(updatedStage2Outbox.retry_count, 1);
  console.log('  ✓ ssr_sync_outbox and retryOutboxItem eventual-consistency recovery verified.');

  // -------------------------------------------------------------------------
  // 5. server.js /api/config HTTP round-trip on an ephemeral test port
  // -------------------------------------------------------------------------
  await new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', async () => {
      try {
        const addr = server.address();
        const resp = await fetch(`http://127.0.0.1:${addr.port}/api/config`);
        assert.strictEqual(resp.status, 200);
        const json = await resp.json();
        assert.strictEqual(json.configured, true);
        assert.deepStrictEqual(json.projects, {
          main: true,
          assayReceive: true,
          centerImage: true,
          delivery: true,
          deliveryAssay: true
        });
        const bodyText = JSON.stringify(json);
        for (const s of secretSentinels) {
          assert.strictEqual(bodyText.includes(s), false, 'HTTP /api/config must not leak secret keys');
        }
        resolve();
      } catch (e) {
        reject(e);
      } finally {
        server.close();
      }
    });
  });
  console.log('  ✓ server.js /api/config HTTP round-trip on test port verified.');

  // Restore env
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }

  console.log('\n=== ALL FIVE-PROJECT SYNC & CONFIG TESTS PASSED! ===');
})().catch((err) => {
  try { server.close(); } catch (_) {}
  console.error('TEST FAILED:', err);
  process.exit(1);
});
