// test_supabase_integration.js
// Automated Deep Verification Test Suite for Supabase Authentication, Database, and Storage Integration

const assert = require('assert');
const fs = require('fs');

console.log('=== RUNNING SUPABASE INTEGRATION DEEP TEST SUITE ===\n');

// -------------------------------------------------------------
// SETUP DOM STUBS & ENVIRONMENT
// -------------------------------------------------------------
const localStore = {};
global.localStorage = {
  getItem: (k) => (k in localStore ? localStore[k] : null),
  setItem: (k, v) => { localStore[k] = String(v); },
  removeItem: (k) => { delete localStore[k]; },
  clear: () => { Object.keys(localStore).forEach(k => delete localStore[k]); }
};

// Global DOM mocks with element tracking
const domElements = {};
function getOrCreateEl(id) {
  if (!domElements[id]) {
    domElements[id] = {
      id: id,
      classList: {
        classes: new Set(),
        add: (...cls) => cls.forEach(c => domElements[id].classList.classes.add(c)),
        remove: (...cls) => cls.forEach(c => domElements[id].classList.classes.delete(c)),
        contains: (c) => domElements[id].classList.classes.has(c)
      },
      setAttribute: (k, v) => { domElements[id][k] = v; },
      getAttribute: (k) => domElements[id][k] || null,
      removeAttribute: (k) => { delete domElements[id][k]; },
      style: {},
      value: '',
      textContent: '',
      appendChild: () => {},
      remove: () => {}
    };
  }
  return domElements[id];
}

const toastLog = [];
global.window = global;
global.window.localStorage = global.localStorage;
global.window.addEventListener = () => {};
global.window.scrollTo = () => {};
global.window.location = { hash: '#/dashboard', href: 'index.html#/dashboard' };
global.requestAnimationFrame = (cb) => cb();
global.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  createElement: () => getOrCreateEl(`tag-${Date.now()}`),
  querySelector: () => null,
  querySelectorAll: (sel) => {
    if (sel === '.page-view') return ['view-access-restricted', 'view-dashboard', 'view-settings', 'view-bill-generation', 'view-assay-center-receive', 'view-receive'].map(id => getOrCreateEl(id));
    if (sel === '[data-path]') return ['dashboard', 'assay_center_receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings'].map(p => {
      const el = getOrCreateEl(`nav-${p}`);
      el.setAttribute('data-path', p);
      return el;
    });
    if (sel === '.role-switch-btn') return ['SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'PAYMENT'].map(r => {
      const el = getOrCreateEl(`btn-role-${r}`);
      el.textContent = r;
      return el;
    });
    return [];
  },
  getElementById: (id) => {
    // Elements purged from production DOM for security
    if (['supabase-config-url', 'supabase-config-key', 'supabase-config-autosync', 'supabase-settings-status-badge', 'supabase-quick-modal'].includes(id)) {
      return null;
    }
    return getOrCreateEl(id);
  },
  documentElement: { classList: { add: () => {}, remove: () => {} } },
  body: { style: {}, classList: { add: () => {}, remove: () => {} }, appendChild: () => {} }
};
global.navigator = { clipboard: { writeText: async () => {} } };

// Mock Toast & Navigation Tracking
global.showToast = (msg, type) => {
  toastLog.push({ msg, type });
};

// Read Core Files
const indexHtml = fs.readFileSync('./index.html', 'utf8');
const signinHtml = fs.readFileSync('./signin.html', 'utf8');
const loginHtml = fs.readFileSync('./login.html', 'utf8');
const schemaSql = fs.readFileSync('./supabase_schema.sql', 'utf8');

// Load Supabase Client Module
const LabSupabase = require('./js/supabase-client.js');
global.LabSupabase = LabSupabase;

// Load App.js
require('./js/app.js');

// -------------------------------------------------------------
// SUITE 1: SQL SCHEMA VALIDATION & INTEGRITY
// -------------------------------------------------------------
console.log('[Suite 1] SQL Schema Validation & Table Architecture:');

// 1. Verify schema file exists and defines all 7 required tables
const expectedTables = [
  'public.customers',
  'public.intake_batches',
  'public.piece_custody_records',
  'public.bills',
  'public.delivery_records',
  'public.lab_settings',
  'public.user_profiles'
];

expectedTables.forEach(table => {
  const tableRegex = new RegExp(`create table if not exists ${table.replace('.', '\\.')}`, 'i');
  assert.strictEqual(tableRegex.test(schemaSql), true, `FAIL: Table ${table} not declared in supabase_schema.sql`);
  console.log(`  ✓ Table ${table} definition verified.`);
});

// 2. Verify Row-Level Security (RLS) is enabled on all tables
expectedTables.forEach(table => {
  const rlsRegex = new RegExp(`alter table ${table.replace('.', '\\.')} enable row level security`, 'i');
  assert.strictEqual(rlsRegex.test(schemaSql), true, `FAIL: RLS not enabled on table ${table}`);
});
console.log('  ✓ Row-Level Security (RLS) enabled across all tables.');

// 3. Verify Supabase Storage buckets creation
assert.strictEqual(schemaSql.includes("'article-photos'"), true, 'FAIL: article-photos bucket missing');
assert.strictEqual(schemaSql.includes("'custody-photos'"), true, 'FAIL: custody-photos bucket missing');
assert.strictEqual(schemaSql.includes("'dossiers'"), true, 'FAIL: dossiers bucket missing');
console.log('  ✓ Supabase Storage buckets (article-photos, custody-photos, dossiers) verified.');

// 4. Verify triggers for automatic updated_at timestamps
assert.strictEqual(schemaSql.includes('update_modified_column()'), true, 'FAIL: update_modified_column function missing');
assert.strictEqual(schemaSql.includes('handle_new_user()'), true, 'FAIL: handle_new_user trigger function missing');
assert.strictEqual(schemaSql.includes('unq_delivery_job unique (job_docket)'), true, 'FAIL: unq_delivery_job unique constraint missing on delivery_records');
assert.strictEqual(schemaSql.includes("coalesce(new.raw_user_meta_data->>'phone', '')"), true, 'FAIL: phone metadata handling missing in handle_new_user');

// 5. Verify Updated 4 Roles and check constraints in supabase_schema.sql
assert.strictEqual(
  schemaSql.includes("check (role in ('SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'PAYMENT'))"),
  true,
  "FAIL: Role check constraint missing 4 laboratory roles ('SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'PAYMENT')"
);
assert.strictEqual(
  schemaSql.includes("coalesce(new.raw_user_meta_data->>'role', 'SUPER ADMIN')"),
  true,
  "FAIL: handle_new_user must default role to 'SUPER ADMIN'"
);
assert.strictEqual(
  schemaSql.includes("exception when unique_violation then"),
  true,
  "FAIL: handle_new_user must handle unique violation for email conflict"
);
console.log('  ✓ Automatic updated_at triggers, phone metadata hook, and unq_delivery_job constraint verified.');
console.log('  ✓ Updated 4-role check constraint, SUPER ADMIN default, and email conflict handling verified.\n');

// -------------------------------------------------------------
// SUITE 2: CLIENT CONFIGURATION & LIFECYCLE
// -------------------------------------------------------------
console.log('[Suite 2] Supabase Client Configuration & State Lifecycle:');

// 1. Initial offline state when unconfigured
LabSupabase.saveConfig('', '');
assert.strictEqual(LabSupabase.isConfigured(), false, 'FAIL: Should report unconfigured when keys are empty');
assert.strictEqual(LabSupabase.config.status, 'offline', 'FAIL: Default status should be offline');
console.log('  ✓ Unconfigured state correctly identifies offline mode.');

// 2. Mock Supabase Client Provider for tests
function createMockSupabaseClient() {
  const database = {
    customers: [],
    intake_batches: [],
    piece_custody_records: [],
    bills: [],
    delivery_records: [],
    lab_settings: [],
    user_profiles: []
  };

  const storageBuckets = {
    'custody-photos': {},
    'article-photos': {},
    'dossiers': {}
  };

  let mockUser = null;

  return {
    _db: database,
    _storage: storageBuckets,
    auth: {
      getSession: async () => ({ data: { session: mockUser ? { user: mockUser } : null }, error: null }),
      signInWithPassword: async ({ email, password }) => {
        if (password === 'WrongPass') {
          return { data: null, error: new Error('Invalid login credentials') };
        }
        mockUser = {
          id: 'usr-mock-' + Date.now(),
          email: email,
          user_metadata: {
            full_name: email.split('@')[0],
            role: email.includes('admin') ? 'Admin' : 'Assay Master'
          }
        };
        return { data: { user: mockUser, session: { access_token: 'mock-jwt-token' } }, error: null };
      },
      signUp: async ({ email, password, options }) => {
        mockUser = {
          id: 'usr-mock-' + Date.now(),
          email: email,
          user_metadata: options.data || { role: 'Quality Auditor' }
        };
        return { data: { user: mockUser }, error: null };
      },
      signOut: async () => {
        mockUser = null;
        return { error: null };
      },
      signInWithOAuth: async ({ provider }) => ({ data: { provider, url: 'https://accounts.google.com/o/oauth2/auth' }, error: null }),
      updateUser: async ({ data }) => {
        if (mockUser) {
          mockUser.user_metadata = Object.assign(mockUser.user_metadata || {}, data);
        }
        return { data: { user: mockUser }, error: null };
      },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } })
    },
    from: (tableName) => ({
      select: (cols, opts) => {
        const queryPromise = Promise.resolve({
          data: database[tableName] || [],
          count: (database[tableName] || []).length,
          error: null
        });
        queryPromise.limit = async (n) => ({
          data: (database[tableName] || []).slice(0, n),
          error: null
        });
        return queryPromise;
      },
      upsert: async (records, opts) => {
        const rows = Array.isArray(records) ? records : [records];
        if (!database[tableName]) database[tableName] = [];
        rows.forEach(r => {
          const keyField = tableName === 'intake_batches' ? 'job_docket' : (tableName === 'bills' ? 'bill_no' : (tableName === 'delivery_records' ? 'job_docket' : 'id'));
          const existingIdx = database[tableName].findIndex(x => {
            if (tableName === 'piece_custody_records') {
              return x.job_docket === r.job_docket && x.piece_index === r.piece_index;
            }
            return x[keyField] === r[keyField];
          });
          if (existingIdx >= 0) database[tableName][existingIdx] = Object.assign({}, database[tableName][existingIdx], r);
          else database[tableName].push(r);
        });
        return { data: rows, error: null };
      },
      update: (fields) => ({
        eq: async (col, val) => {
          if (database[tableName]) {
            database[tableName].forEach(r => {
              if (r[col] === val) Object.assign(r, fields);
            });
          }
          return { data: fields, error: null };
        }
      })
    }),
    storage: {
      from: (bucket) => ({
        upload: async (path, body, opts) => {
          if (!storageBuckets[bucket]) storageBuckets[bucket] = {};
          storageBuckets[bucket][path] = body;
          return { data: { path }, error: null };
        },
        getPublicUrl: (path) => ({
          data: { publicUrl: `https://mock-supabase.co/storage/v1/object/public/${bucket}/${path}` }
        })
      })
    }
  };
}

const mockClient = createMockSupabaseClient();
LabSupabase.init(mockClient);
assert.strictEqual(LabSupabase.config.status, 'connected', 'FAIL: Custom client initialization should set status to connected');
console.log('  ✓ Custom Supabase Client successfully initialized and connected.\n');

// -------------------------------------------------------------
// SUITE 3: SUPABASE AUTHENTICATION & ROLE-BASED ACCESS
// -------------------------------------------------------------
console.log('[Suite 3] Supabase Authentication & Role-Based Access:');

(async () => {
  // 1. Verify LAB_ROLES and visual configurations (4 legacy + 6 operational roles)
  assert.deepStrictEqual(LabSupabase.LAB_ROLES, [
    'SUPER ADMIN',
    'ADMIN',
    'ASSAY CENTER RECEIVE',
    'CENTER IMAGE',
    'RECEIVE BATCH',
    'TAG GENERATION',
    'BILL GENERATION',
    'DELIVERY',
    'DELIVERY (ASSAY CENTER)',
    'PAYMENT'
  ], 'FAIL: LAB_ROLES mismatch');
  assert.strictEqual(LabSupabase.ROLE_CONFIGS['SUPER ADMIN'].bg, 'bg-amber-500', 'FAIL: SUPER ADMIN bg mismatch');
  assert.strictEqual(LabSupabase.ROLE_CONFIGS['ADMIN'].bg, 'bg-blue-600', 'FAIL: ADMIN bg mismatch');
  assert.strictEqual(LabSupabase.ROLE_CONFIGS['ASSAY CENTER RECEIVE'].bg, 'bg-emerald-600', 'FAIL: ASSAY CENTER RECEIVE bg mismatch');
  assert.strictEqual(LabSupabase.ROLE_CONFIGS['PAYMENT'].bg, 'bg-purple-600', 'FAIL: PAYMENT bg mismatch');
  console.log('  ✓ Laboratory Role Definitions & Visual Badges verified across all 4 roles.');

  // 2. Sign Up new staff with laboratory role
  const signupRes = await LabSupabase.signUp('vikram.anand@ssrhallmark.com', 'SecurePass123', {
    fullName: 'Vikram Anand',
    role: 'ASSAY CENTER RECEIVE'
  });
  assert.strictEqual(signupRes.success, true, 'FAIL: Sign up should succeed');
  assert.strictEqual(LabSupabase.getCurrentRole(), 'ASSAY CENTER RECEIVE', 'FAIL: Role should be ASSAY CENTER RECEIVE');
  // Sign-in lives only in memory: nothing about the session is written to the device
  assert.strictEqual(localStorage.getItem('ssr_authenticated'), null, 'FAIL: sign-in flag must not be saved on the device');
  assert.strictEqual(localStorage.getItem('ssr_active_user'), null, 'FAIL: signed-in user must not be saved on the device');
  assert.strictEqual(localStorage.getItem('supabase_active_role'), null, 'FAIL: role must not be saved on the device');
  assert.strictEqual(typeof LabSupabase.handOffSession, 'function', 'FAIL: handOffSession must exist for the sign-in hand-off');
  console.log('  ✓ Supabase staff registration and role assignment verified (ASSAY CENTER RECEIVE).');

  // 3. A role comes only from the signed-in account: there is no way to switch it in the browser
  assert.strictEqual(typeof LabSupabase.switchRole, 'undefined', 'FAIL: LabSupabase.switchRole must not exist');
  assert.strictEqual(typeof window.handleRoleSwitch, 'undefined', 'FAIL: window.handleRoleSwitch must not exist');
  const signInAs = (r) => LabSupabase.signUp(`${r.toLowerCase().replace(/[^a-z]+/g, '.')}@ssrhallmark.com`, 'SecurePass123', { fullName: r, role: r });
  for (const r of ['SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'PAYMENT']) {
    await signInAs(r);
    assert.strictEqual(LabSupabase.getCurrentRole(), r, `FAIL: Signing in as a ${r} account should give role ${r}`);
  }
  console.log('  ✓ Role switcher removed; each role is reached only by signing in with that account.');

  // 4. Rejection of invalid roles
  let caughtRoleErr = false;
  try {
    await signInAs('Quality Auditor');
  } catch (e) {
    caughtRoleErr = true;
  }
  assert.strictEqual(caughtRoleErr, true, 'FAIL: Invalid role should be rejected');
  console.log('  ✓ Invalid and obsolete roles strictly rejected by security constraint.');

  // 5. Workstation Navigation Filtering & Route Permission Tests
  const superAdminCfg = window.applyRolePermissions('SUPER ADMIN');
  assert.strictEqual(window.isRoutePermittedForRole('settings', 'SUPER ADMIN'), true);
  assert.strictEqual(window.isRoutePermittedForRole('bill-generation', 'SUPER ADMIN'), true);
  assert.strictEqual(superAdminCfg.visibleNav.length, 11, 'FAIL: SUPER ADMIN must see all 11 navigation items (with Sheet entry)');

  const adminCfg = window.applyRolePermissions('ADMIN');
  assert.strictEqual(window.isRoutePermittedForRole('settings', 'ADMIN'), true);
  assert.strictEqual(window.isRoutePermittedForRole('delivery-assay', 'ADMIN'), true);
  assert.strictEqual(adminCfg.visibleNav.length, 11, 'FAIL: ADMIN must see all 11 navigation items (with Sheet entry)');

  const assayCfg = window.applyRolePermissions('ASSAY CENTER RECEIVE');
  assert.strictEqual(window.isRoutePermittedForRole('assay_center_receive', 'ASSAY CENTER RECEIVE'), true);
  assert.strictEqual(window.isRoutePermittedForRole('assay-center-receive', 'ASSAY CENTER RECEIVE'), true, 'FAIL: hyphen alias must be permitted');
  assert.strictEqual(window.isRoutePermittedForRole('receive', 'ASSAY CENTER RECEIVE'), true);
  assert.strictEqual(window.isRoutePermittedForRole('bill-generation', 'ASSAY CENTER RECEIVE'), false);
  assert.strictEqual(window.isRoutePermittedForRole('settings', 'ASSAY CENTER RECEIVE'), false);
  assert.deepStrictEqual(assayCfg.visibleNav, ['dashboard', 'sheet-entry', 'assay_center_receive', 'receive']);
  assert.strictEqual(getOrCreateEl('workstation-header-banner').classList.contains('hidden'), false);
  assert.strictEqual(getOrCreateEl('workstation-banner-title').textContent.includes('INTAKE & PIECE PHOTOGRAPHY'), true);
  assert.strictEqual(getOrCreateEl('sidebar-user-role').textContent.includes('ASSAY CENTER RECEIVE'), true);

  const paymentCfg = window.applyRolePermissions('PAYMENT');
  assert.strictEqual(window.isRoutePermittedForRole('bill-generation', 'PAYMENT'), true);
  assert.strictEqual(window.isRoutePermittedForRole('records-history', 'PAYMENT'), true);
  assert.strictEqual(window.isRoutePermittedForRole('assay_center_receive', 'PAYMENT'), false);
  assert.strictEqual(window.isRoutePermittedForRole('settings', 'PAYMENT'), false);
  assert.deepStrictEqual(paymentCfg.visibleNav, ['dashboard', 'sheet-entry', 'bill-generation', 'records-history']);
  assert.strictEqual(getOrCreateEl('workstation-banner-title').textContent.includes('BILLING & STATUTORY SETTLEMENT'), true);
  assert.strictEqual(getOrCreateEl('sidebar-user-role').textContent.includes('PAYMENT'), true);
  console.log('  ✓ Role-based workstation navigation filtering and route permission rules verified.');

  // 6. Security Interception & Access Restricted View Guards
  await signInAs('ASSAY CENTER RECEIVE');
  window.navigateTo('settings');
  assert.strictEqual(window.location.hash, '#/access-restricted', 'FAIL: Restricted route must navigate to #/access-restricted');
  assert.strictEqual(getOrCreateEl('view-access-restricted').classList.contains('hidden'), false, 'FAIL: Access restricted view must be visible');
  assert.strictEqual(getOrCreateEl('restricted-role-name').textContent, 'ASSAY CENTER RECEIVE', 'FAIL: Role name mismatch on restricted view');
  assert.strictEqual(getOrCreateEl('restricted-return-label').textContent, 'Return to Assay Center Receive', 'FAIL: Return label mismatch');

  await signInAs('PAYMENT');
  window.navigateTo('assay_center_receive');
  assert.strictEqual(window.location.hash, '#/access-restricted', 'FAIL: Restricted route must navigate to #/access-restricted');
  assert.strictEqual(getOrCreateEl('restricted-role-name').textContent, 'PAYMENT', 'FAIL: Role name mismatch on restricted view for PAYMENT');
  assert.strictEqual(getOrCreateEl('restricted-return-label').textContent, 'Return to Bill Generation', 'FAIL: Return label mismatch for PAYMENT');

  // Direct navigation to access-restricted route preserves context-aware controls
  window.navigateTo('access-restricted');
  assert.strictEqual(getOrCreateEl('restricted-return-label').textContent, 'Return to Bill Generation');

  // Leaving a restricted screen means signing in with another account, not switching role
  assert.strictEqual(indexHtml.includes('Switch Role'), false, 'FAIL: No "Switch Role" button may remain');
  await signInAs('SUPER ADMIN');
  assert.strictEqual(LabSupabase.getCurrentRole(), 'SUPER ADMIN');
  console.log('  ✓ Security interception and access-restricted guard verified.');

  // 7. Sign Out
  await LabSupabase.signOut();
  assert.strictEqual(LabSupabase.getCurrentUser(), null, 'FAIL: Current user should be cleared on sign out');
  assert.strictEqual(localStorage.getItem('ssr_authenticated'), null, 'FAIL: No sign-in flag may remain on the device');
  console.log('  ✓ Supabase Sign-Out tears down session and clears local tokens.');

  // 5. Sign In with password
  const signinRes = await LabSupabase.signIn('sarah.jenkins@ssrhallmark.com', 'LaboratoryPass#2025');
  assert.strictEqual(signinRes.success, true, 'FAIL: Sign-in should succeed');
  assert.strictEqual(LabSupabase.getCurrentUser().email, 'sarah.jenkins@ssrhallmark.com');
  console.log('  ✓ Supabase Sign-In establishes session for Sarah Jenkins.');

  // 5b. Shared role account: role password, then a code emailed by our server to the employee
  const apiCalls = [];
  const realFetch = global.fetch;
  global.fetch = async (url, opts) => {
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    apiCalls.push({ url, headers: (opts && opts.headers) || {}, body });
    if (url === '/api/auth/otp-send') {
      return { ok: true, status: 200, json: async () => ({ sent: true, sentTo: 'pr•••@gmail.com', expiresInSeconds: 600 }) };
    }
    if (url === '/api/auth/otp-verify') {
      if (body.code !== '246810') return { ok: false, status: 400, json: async () => ({ error: 'That code is wrong. 4 tries left.' }) };
      return { ok: true, status: 200, json: async () => ({ ok: true, staffSession: 'v1.pass.sig', employee: { id: body.employeeId, name: 'Priya Sharma' } }) };
    }
    if (url === '/api/stages/bootstrap') return { ok: true, status: 200, json: async () => ({}) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  await LabSupabase.cancelSignIn();
  await assert.rejects(() => LabSupabase.requestSignInCode('receive@ssrhallmark.com', 'DeskPass#1', ''), /employee ID/i,
    'FAIL: a code must not be sent without an employee ID');
  await assert.rejects(() => LabSupabase.requestSignInCode('receive@ssrhallmark.com', 'WrongPass', 'SSR-0142'), /Invalid login/,
    'FAIL: a code must not be sent when the role password is wrong');
  assert.strictEqual(apiCalls.length, 0, 'FAIL: no code request after failed checks');
  const sent = await LabSupabase.requestSignInCode('receive@ssrhallmark.com', 'DeskPass#1', 'ssr-0142');
  assert.strictEqual(sent.sent, true);
  assert.strictEqual(sent.sentTo, 'pr•••@gmail.com', 'FAIL: the page shows where the code went');
  assert.strictEqual(apiCalls[0].url, '/api/auth/otp-send');
  assert.deepStrictEqual(apiCalls[0].body, { employeeId: 'SSR-0142' });
  assert.ok(/^Bearer /.test(apiCalls[0].headers.Authorization), 'FAIL: code request carries the role account token');
  assert.strictEqual(LabSupabase.getStaffSession(), '', 'FAIL: no employee pass before the code');
  await assert.rejects(() => LabSupabase.verifySignInCode('receive@ssrhallmark.com', '111111', 'SSR-0142'), /wrong/i);
  assert.strictEqual(LabSupabase.getStaffSession(), '', 'FAIL: a wrong code gives no pass');
  const verified = await LabSupabase.verifySignInCode('receive@ssrhallmark.com', '246 810', 'ssr-0142');
  assert.strictEqual(verified.success, true);
  assert.strictEqual(LabSupabase.getStaffSession(), 'v1.pass.sig');
  assert.strictEqual(LabSupabase.getEmployeeId(), 'SSR-0142');
  assert.strictEqual(LabSupabase.getCurrentUser().employeeName, 'Priya Sharma');
  await LabSupabase.fetchBootstrapData().catch(() => {});
  const later = apiCalls.filter((c) => c.url === '/api/stages/bootstrap')[0];
  assert.ok(later && later.headers['X-Staff-Session'] === 'v1.pass.sig', 'FAIL: later API calls carry the employee pass');
  ['ssr_employee_id', 'ssr_staff_session', 'ssr_employee_name'].forEach((k) => {
    assert.strictEqual(localStorage.getItem(k), null, 'FAIL: ' + k + ' must not be saved on the device');
  });
  global.fetch = realFetch;
  console.log('  ✓ Shared role account: role password, code to the employee’s email, employee pass on every API call.');

  // 6. Supabase OAuth provider verification
  const oauthRes = await LabSupabase.signInWithOAuth('google');
  assert.strictEqual(oauthRes.data.provider, 'google', 'FAIL: OAuth provider should be google');
  console.log('  ✓ Supabase OAuth flow verified for external providers.\n');

  // -------------------------------------------------------------
  // SUITE 4: DATABASE SYNCHRONIZATION ENGINE
  // -------------------------------------------------------------
  console.log('[Suite 4] Database Synchronization Engine (PostgreSQL Upsert):');

  // 1. Sync Customer
  const testCust = {
    id: 'CUST-999',
    name: 'TEST MAHALAXMI GOLDSMITHS',
    code: 'MLX-BOM',
    address: '42 Bullion Lane',
    region: 'Mumbai',
    bis: 'BIS-MH-2026-9999',
    gst: '27AAATM9999A1Z1',
    activeJobs: 5
  };
  const custRes = await LabSupabase.syncCustomer(testCust);
  assert.strictEqual(custRes.success, true, 'FAIL: Customer sync failed');
  assert.strictEqual(mockClient._db.customers.length, 1, 'FAIL: Customer should be saved in DB');
  console.log('  ✓ Customer record successfully synchronized to Supabase PostgreSQL.');

  // 2. Sync Intake Batch with 4-stage visual custody pieces
  const testBatch = {
    jobDocket: 'JOB-2026-SUPA1',
    receiptNo: 'REC-901',
    customer: 'TEST MAHALAXMI GOLDSMITHS',
    pcs: 2,
    metal: 'Gold',
    purity: '22K 916',
    netWt: 24.500,
    grossWt: 24.600,
    status: 'IN_PROCESS',
    visualCustody: [
      {
        pieceIndex: 1,
        hsnArticle: 'RING',
        grossWt: 12.300,
        netWt: 12.250,
        tagCode: 'JOB-2026-SUPA1-P01',
        stageA: { captured: true, timestamp: '10:00 AM', operator: 'Sarah Jenkins', photoUrl: 'data:image/jpeg;base64,mockA' },
        stageB: { captured: true, timestamp: '10:20 AM', matchScore: 98, status: 'MATCHED' },
        stageC: {},
        stageD: {},
        status: 'STAGE_B_VERIFIED'
      },
      {
        pieceIndex: 2,
        hsnArticle: 'BRACELET',
        grossWt: 12.300,
        netWt: 12.250,
        tagCode: 'JOB-2026-SUPA1-P02',
        stageA: { captured: true, timestamp: '10:00 AM', operator: 'Sarah Jenkins', photoUrl: 'data:image/jpeg;base64,mockB' },
        stageB: {},
        stageC: {},
        stageD: {},
        status: 'PENDING'
      }
    ]
  };

  const batchRes = await LabSupabase.syncBatch(testBatch);
  assert.strictEqual(batchRes.success, true, 'FAIL: Batch sync failed');
  assert.strictEqual(mockClient._db.intake_batches.length, 1, 'FAIL: Batch should be saved in DB');
  assert.strictEqual(mockClient._db.piece_custody_records.length, 2, 'FAIL: 2 custody pieces should be saved in DB');
  console.log('  ✓ Intake batch and piece custody records synchronized to PostgreSQL.');

  // 3. Sync Bill & Delivery
  const billRes = await LabSupabase.syncBill({
    billNo: '26-27/HM/SUPA1',
    jobDocket: 'JOB-2026-SUPA1',
    customerName: 'TEST MAHALAXMI GOLDSMITHS',
    totalAmount: 177.00
  });
  assert.strictEqual(billRes.success, true, 'FAIL: Bill sync failed');
  assert.strictEqual(mockClient._db.bills.length, 1, 'FAIL: Bill should be saved');

  const delivRes = await LabSupabase.syncDelivery({
    jobDocket: 'JOB-2026-SUPA1',
    customerName: 'TEST MAHALAXMI GOLDSMITHS',
    verifiedPieces: 2,
    totalPieces: 2,
    status: 'COMPLETED'
  });
  assert.strictEqual(delivRes.success, true, 'FAIL: Delivery sync failed');
  assert.strictEqual(mockClient._db.delivery_records.length, 1, 'FAIL: Delivery should be saved');
  console.log('  ✓ Bills and Delivery records synchronized.');

  // 4. Push All Data (Batch, Customer, Bill, Delivery, Settings)
  const pushRes = await LabSupabase.pushAllData({
    customers: [testCust],
    intakeBatches: [testBatch],
    historicalInvoices: [{
      billNo: '26-27/HM/SUPA1',
      jobDocket: 'JOB-2026-SUPA1',
      customerName: 'TEST MAHALAXMI GOLDSMITHS',
      totalAmount: 177.00
    }],
    deliveryLedger: [{
      jobDocket: 'JOB-2026-SUPA1',
      customerName: 'TEST MAHALAXMI GOLDSMITHS',
      totalPieces: 2,
      verifiedPieces: 2,
      recipientName: 'Devraj N.',
      gatepassNumber: 'GP-9012',
      dispatchTime: '11:15 AM IST',
      status: 'DELIVERED',
      stageDVerified: true
    }],
    labSettings: {
      legalName: 'SSR BULLION HALLMARK & ASSAY CENTER PRIVATE LIMITED'
    }
  });
  assert.strictEqual(pushRes.success, true, 'FAIL: Push all data failed');
  assert.strictEqual(pushRes.results.customersSynced, 1, 'FAIL: 1 customer synced');
  assert.strictEqual(pushRes.results.batchesSynced, 1, 'FAIL: 1 batch synced');
  assert.strictEqual(pushRes.results.billsSynced, 1, 'FAIL: 1 bill synced');
  assert.strictEqual(pushRes.results.deliveriesSynced, 1, 'FAIL: 1 delivery synced');
  assert.strictEqual(pushRes.results.settingsSynced, true, 'FAIL: lab settings should be synced');
  console.log('  ✓ Push All Data synchronizes batches, customers, bills, deliveries, and settings.');

  // 5. Bi-directional Pull & Merge
  const pullRes = await LabSupabase.pullAllData();
  assert.strictEqual(pullRes.success, true, 'FAIL: Pull all data failed');
  assert.strictEqual(pullRes.data.customers.length, 1, 'FAIL: 1 customer pulled');
  assert.strictEqual(pullRes.data.intakeBatches.length, 1, 'FAIL: 1 batch pulled');
  assert.strictEqual(pullRes.data.bills.length, 1, 'FAIL: 1 bill pulled');
  assert.strictEqual(pullRes.data.deliveries.length, 1, 'FAIL: 1 delivery pulled');
  console.log('  ✓ Bi-directional Pull & Merge correctly maps PostgreSQL rows into app state.\n');

  // -------------------------------------------------------------
  // SUITE 5: STORAGE PHOTO PIPELINE & RESILIENT FALLBACK
  // -------------------------------------------------------------
  console.log('[Suite 5] Supabase Storage Pipeline & Resilient Fallback:');

  // 1. Data URL to Blob converter
  const dummyBase64 = 'data:image/jpeg;base64,' + Buffer.from('MockJewelleryPhotoBinaryBytes').toString('base64');
  const blobObj = LabSupabase.dataUrlToBlob(dummyBase64);
  assert.strictEqual(blobObj !== null, true, 'FAIL: Blob conversion failed');
  console.log('  ✓ Base64 Data URL to binary byte buffer conversion verified.');

  // 2. Upload Jewellery Photo to custody-photos bucket
  const uploadRes = await LabSupabase.uploadJewelleryPhoto(dummyBase64, 'custody-photos', 'JOB-2026-SUPA1/piece_1_stage_a.jpg');
  assert.strictEqual(uploadRes.success, true, 'FAIL: Storage upload failed');
  // Photos are private: the record keeps a reference, never a public link
  assert.strictEqual(uploadRes.url, 'sbstorage://custody-photos/JOB-2026-SUPA1/piece_1_stage_a.jpg', 'FAIL: upload must return a private photo reference');
  assert.strictEqual(uploadRes.url.includes('/object/public/'), false, 'FAIL: photos must never get a public link');
  assert.strictEqual(uploadRes.fallback, false, 'FAIL: Should not be in fallback mode when connected');
  console.log('  ✓ Photo uploaded to a private bucket; the record keeps a private reference.');

  // 3. Upload to article-photos and dossiers buckets
  const articleUpload = await LabSupabase.uploadJewelleryPhoto(dummyBase64, 'article-photos', 'JOB-2026-SUPA1/sample_article.jpg');
  assert.strictEqual(articleUpload.success, true, 'FAIL: article-photos upload failed');
  assert.strictEqual(articleUpload.bucket, 'article-photos', 'FAIL: bucket should be article-photos');

  const dossierUpload = await LabSupabase.uploadJewelleryPhoto(dummyBase64, 'dossiers', 'JOB-2026-SUPA1/handover_dossier.jpg');
  assert.strictEqual(dossierUpload.success, true, 'FAIL: dossiers upload failed');
  assert.strictEqual(dossierUpload.bucket, 'dossiers', 'FAIL: bucket should be dossiers');
  console.log('  ✓ Supabase Storage multi-bucket pipeline (article-photos, dossiers) verified.');

  // 4. Fallback when disconnected / offline
  const tempClient = LabSupabase.getClient();
  LabSupabase.saveConfig('', ''); // Disconnect
  const fallbackUpload = await LabSupabase.uploadJewelleryPhoto(dummyBase64, 'custody-photos', 'piece_offline.jpg');
  assert.strictEqual(fallbackUpload.fallback, true, 'FAIL: Should report fallback when offline');
  assert.strictEqual(fallbackUpload.url, dummyBase64, 'FAIL: Should preserve original base64 URL');
  console.log('  ✓ Resilient offline fallback preserves base64 photo URL without crashing.');

  // Restore client
  LabSupabase.init(tempClient);

  // -------------------------------------------------------------
  // SUITE 6: SECURITY ENFORCEMENT, UI SANITIZATION & VERCEL CONFIG
  // -------------------------------------------------------------
  console.log('\n[Suite 6] DOM Structure, Security Sanitization & Vercel Env Management:');

  // 1. Header controls in index.html (Read-Only Status Pill)
  assert.strictEqual(indexHtml.includes('id="supabase-status-pill"'), false, 'FAIL: Header sync pill must be removed');
  assert.strictEqual(indexHtml.includes('id="header-role-indicator"'), false, 'FAIL: Header role switcher button must be removed');
  assert.strictEqual(indexHtml.includes('id="header-live-date"'), true, 'FAIL: Header date chip missing');
  assert.strictEqual(indexHtml.includes('openSupabaseQuickModal()'), false, 'FAIL: Header status pill must NOT trigger modal or expose credentials');
  console.log('  ✓ Header has no sync pill or role switcher; date chip present.');

  // 2. Settings 5th Tab and Credential Inputs completely removed from website UI
  // The old 5th tab (cloud credentials) is gone; tab 4 may only be Vault trays
  assert.ok(!indexHtml.includes('switchSettingsTab(4)') || /switchSettingsTab\(4\)[\s\S]{0,400}Vault trays/.test(indexHtml), 'FAIL: 5th tab switchSettingsTab(4) must only be Vault trays (no credentials tab)');
  assert.strictEqual(indexHtml.includes('id="settings-section-supabase"'), false, 'FAIL: #settings-section-supabase panel must be removed');
  assert.strictEqual(indexHtml.includes('id="settings-panel-supabase"'), false, 'FAIL: #settings-panel-supabase must be removed');
  assert.strictEqual(indexHtml.includes('id="supabase-config-url"'), false, 'FAIL: #supabase-config-url input must be removed from website');
  assert.strictEqual(indexHtml.includes('id="supabase-config-key"'), false, 'FAIL: #supabase-config-key input must be removed from website');
  assert.strictEqual(indexHtml.includes('id="supabase-config-autosync"'), false, 'FAIL: #supabase-config-autosync checkbox must be removed from website');
  console.log('  ✓ Supabase Project URL & Anon Key inputs completely purged from Settings UI.');

  // 3. Quick Credential Modal completely removed
  assert.strictEqual(indexHtml.includes('id="supabase-quick-modal"'), false, 'FAIL: #supabase-quick-modal must be removed from website');
  console.log('  ✓ Quick modal purged from DOM so no user can access or edit credentials.');

  // 4. Vercel Serverless API Route & Environment Variable Management
  const configApiExists = fs.existsSync('./api/config.js');
  assert.strictEqual(configApiExists, true, 'FAIL: api/config.js must exist for Vercel deployment');
  const configApiCode = fs.readFileSync('./api/config.js', 'utf8');
  const clientsLibCode = fs.readFileSync('./api/_lib/supabase-clients.js', 'utf8');
  assert.strictEqual(configApiCode.includes('getProjectConfig'), true, 'FAIL: api/config.js must use getProjectConfig');
  assert.strictEqual(clientsLibCode.includes('SUPABASE_URL'), true, 'FAIL: supabase-clients.js must support SUPABASE_URL from environment');
  assert.strictEqual(clientsLibCode.includes('SUPABASE_ANON_KEY'), true, 'FAIL: supabase-clients.js must support SUPABASE_ANON_KEY from environment');

  // Verify serverless route execution
  const vercelApiHandler = require('./api/config.js');
  let vercelResponse = {};
  const mockRes = {
    setHeader: () => {},
    status: (code) => ({
      json: (data) => { vercelResponse = { code, data }; },
      end: () => {}
    })
  };
  vercelApiHandler({ method: 'GET' }, mockRes);
  assert.strictEqual(vercelResponse.code, 200, 'FAIL: Vercel api/config must return 200 OK');
  assert.strictEqual('supabaseUrl' in vercelResponse.data, true, 'FAIL: response missing supabaseUrl property');
  assert.strictEqual('supabaseAnonKey' in vercelResponse.data, true, 'FAIL: response missing supabaseAnonKey property');
  assert.strictEqual(typeof LabSupabase.loadVercelEnvConfig, 'function', 'FAIL: LabSupabase.loadVercelEnvConfig missing');
  console.log('  ✓ Vercel serverless /api/config verified with environment variables.');

  // 5. Staff Auth Profile Modal and JavaScript SDKs preserved
  assert.strictEqual(indexHtml.includes('id="lab-auth-modal"'), true, 'FAIL: #lab-auth-modal missing');
  assert.strictEqual(indexHtml.includes('handleRoleSwitch('), false, 'FAIL: Role switch buttons must be removed');
  assert.strictEqual(indexHtml.includes('id="workstation-header-banner"'), true, 'FAIL: #workstation-header-banner missing in index.html');
  assert.strictEqual(indexHtml.includes('id="view-access-restricted"'), true, 'FAIL: #view-access-restricted missing in index.html');
  assert.strictEqual(indexHtml.includes('id="sidebar-user-role"'), true, 'FAIL: #sidebar-user-role element missing in index.html');
  assert.strictEqual(indexHtml.includes('id="mobile-drawer-user-role"'), true, 'FAIL: #mobile-drawer-user-role element missing in index.html');
  assert.strictEqual(indexHtml.includes('id="auth-modal-role-badge" class="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-amber-100 text-amber-900 border border-amber-300">HALLMARK CENTER</span>'), true, 'FAIL: auth-modal-role-badge default text should be HALLMARK CENTER (the SUPER ADMIN role as people see it)');
  assert.strictEqual(indexHtml.includes('js/supabase-client.js'), true, 'FAIL: js/supabase-client.js script tag missing in index.html');
  assert.strictEqual(indexHtml.includes('@supabase/supabase-js'), true, 'FAIL: @supabase/supabase-js script tag missing in index.html');
  console.log('  ✓ Supabase JavaScript SDK bundled, Staff Auth Modal & Workstation Banners preserved.');

  // 6. Signin.html & Login.html integration
  // Every inline script on the pages must parse, or the page stops working
  for (const [name, html] of [['index.html', indexHtml], ['signin.html', signinHtml], ['login.html', fs.readFileSync('./login.html', 'utf8')]]) {
    const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m;
    while ((m = re.exec(html))) { assert.doesNotThrow(() => new Function(m[1]), `FAIL: inline script in ${name} has a syntax error`); }
  }
  assert.strictEqual(indexHtml.includes('js/session-watch.js'), true, 'FAIL: session-watch.js (offline banner, idle sign-out) missing in index.html');
  assert.strictEqual(indexHtml.includes('js/guard.js'), true, 'FAIL: guard.js missing in index.html');
  assert.strictEqual(signinHtml.includes('js/supabase-client.js'), true, 'FAIL: supabase-client.js missing in signin.html');
  assert.strictEqual(loginHtml.includes('js/supabase-client.js'), true, 'FAIL: supabase-client.js missing in login.html');
  assert.strictEqual(signinHtml.includes('LabSupabase.signIn'), true, 'FAIL: LabSupabase.signIn missing in signin.html');
  assert.strictEqual(loginHtml.includes('LabSupabase.signIn'), true, 'FAIL: LabSupabase.signIn missing in login.html');
  assert.strictEqual(signinHtml.includes("dest = 'index.html#/assay_center_receive'"), true, 'FAIL: signin.html must route ASSAY CENTER RECEIVE role to assay_center_receive');
  assert.strictEqual(signinHtml.includes("dest = 'index.html#/bill-generation'"), true, 'FAIL: signin.html must route PAYMENT role to bill-generation');
  console.log('  ✓ Sign-in & Login pages wired to Supabase Auth with dedicated role destinations.');

  // 6. Window exports in app.js
  const expectedExports = [
    'openSupabaseQuickModal',
    'closeSupabaseQuickModal',
    'openFullSupabaseSettings',
    'openAuthProfileModal',
    'closeAuthProfileModal',
    'switchAuthTab',
    'toggleSupabaseKeyVisibility',
    'testSupabaseConnection',
    'saveSupabaseSettings',
    'pushAllToSupabase',
    'pullAllFromSupabase',
    'handleLabAuthSignIn',
    'handleLabAuthSignUp',
    'handleLabAuthSignOut',
    'applyRolePermissions',
    'isRoutePermittedForRole',
    'copySupabaseSchemaSql',
    'testStoragePhotoUpload'
  ];

  expectedExports.forEach(fnName => {
    assert.strictEqual(typeof window[fnName], 'function', `FAIL: window.${fnName} not exported in app.js`);
  });
  console.log('  ✓ All 18 Supabase & Role Controller functions properly exported to window.');

  // 7. Security Hardening: Ensure credentials are never leaked to localStorage or wiped by UI fallbacks
  assert.strictEqual(!localStorage.getItem('supabase_url'), true, 'FAIL: supabase_url must NOT be stored in localStorage');
  assert.strictEqual(!localStorage.getItem('supabase_anon_key'), true, 'FAIL: supabase_anon_key must NOT be stored in localStorage');

  // Verify safe execution of window functions when UI inputs are absent
  const clientBeforeSave = LabSupabase.getClient();
  window.saveSupabaseSettings(); // Must safely no-op without wiping active client/config
  assert.strictEqual(LabSupabase.getClient(), clientBeforeSave, 'FAIL: saveSupabaseSettings must not wipe client when inputs are absent');
  window.openSupabaseQuickModal(); // Must execute safely without error
  window.copySupabaseSchemaSql(); // Must execute safely without error
  console.log('  ✓ LocalStorage credential hygiene and safe UI fallback guards verified.');

  console.log('\n=== ALL SUPABASE INTEGRATION TESTS PASSED SUCCESSFULLY! ===\n');
})();
