// js/supabase-client.js
// Sovereign BIS Hallmarking Management Software - Supabase Integration Engine
// Provides Supabase Auth, Database Synchronization, Storage Photo Pipeline, and Resilient Offline Fallback

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LabSupabase = factory();
  }
})(typeof window !== 'undefined' ? window : global, function () {
  'use strict';

  // Available Laboratory Roles
  const LAB_ROLES = [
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
  ];

  // Role Color Badges & Workstation Specifications for UI
  // The name people see for a sign-in role. The stored role stays 'SUPER ADMIN' (security
  // rules and the server check that); people see HALLMARK CENTER so it is not mixed up with
  // the employee Super admin (decided by employee ID).
  function roleDisplayName(role) {
    const r = String(role || '').toUpperCase();
    return r === 'SUPER ADMIN' ? 'HALLMARK CENTER' : r;
  }

  const ROLE_CONFIGS = {
    'SUPER ADMIN': {
      bg: 'bg-amber-500',
      text: 'text-amber-400',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
      accentColor: '#fed488',
      label: 'HALLMARK CENTER',
      workstationTitle: 'MASTER LABORATORY CONTROL TERMINAL • HALLMARK CENTER MODE',
      workstationSubtitle: 'Unrestricted master control across all 7 operational steps, dashboard analytics, records, and system settings.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'assay_center_receive', 'assay-center-receive', 'center_image_receive', 'center-image-receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'assay_center_receive', 'center_image_receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings'],
      defaultRoute: 'dashboard'
    },
    'ADMIN': {
      bg: 'bg-blue-600',
      text: 'text-blue-400',
      badgeClass: 'bg-blue-100 text-blue-900 border-blue-300',
      accentColor: '#60a5fa',
      label: 'ADMIN',
      workstationTitle: 'OPERATIONS MANAGEMENT TERMINAL • ADMIN MODE',
      workstationSubtitle: 'Operations Manager control across all 7 operational steps, analytical dashboard, and audit records.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'assay_center_receive', 'assay-center-receive', 'center_image_receive', 'center-image-receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'assay_center_receive', 'center_image_receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay', 'records-history', 'settings'],
      defaultRoute: 'dashboard'
    },
    'ASSAY CENTER RECEIVE': {
      bg: 'bg-emerald-600',
      text: 'text-emerald-400',
      badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      accentColor: '#34d399',
      label: 'ASSAY CENTER RECEIVE',
      workstationTitle: 'INTAKE & PIECE PHOTOGRAPHY TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'Specialized intake terminal for batch registration, optical macro photography, and custody baseline initialization.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'assay_center_receive', 'assay-center-receive', 'receive', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'assay_center_receive', 'receive'],
      defaultRoute: 'assay_center_receive'
    },
    'CENTER IMAGE': {
      bg: 'bg-teal-600',
      text: 'text-teal-400',
      badgeClass: 'bg-teal-100 text-teal-900 border-teal-300',
      accentColor: '#2dd4bf',
      label: 'CENTER IMAGE',
      workstationTitle: 'CENTER IMAGE VERIFICATION TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'Dedicated image verification terminal for inspecting Assay Center Receive captures and approving custody records.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'center_image_receive', 'center-image-receive', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'center_image_receive'],
      defaultRoute: 'center_image_receive'
    },
    'RECEIVE BATCH': {
      bg: 'bg-cyan-600',
      text: 'text-cyan-400',
      badgeClass: 'bg-cyan-100 text-cyan-900 border-cyan-300',
      accentColor: '#22d3ee',
      label: 'RECEIVE BATCH',
      workstationTitle: 'RECEIVE BATCH REGISTRATION TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'Batch intake terminal for creating receive batches from verified Center Image customer records.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'receive', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'receive'],
      defaultRoute: 'receive'
    },
    'TAG GENERATION': {
      bg: 'bg-indigo-600',
      text: 'text-indigo-400',
      badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
      accentColor: '#818cf8',
      label: 'TAG GENERATION',
      workstationTitle: 'LASER & BARCODE TAG GENERATION TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'Dedicated tag generation terminal for printing QR/barcode jewellery tags for created receive batches.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'tag-generation', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'tag-generation'],
      defaultRoute: 'tag-generation'
    },
    'BILL GENERATION': {
      bg: 'bg-violet-600',
      text: 'text-violet-400',
      badgeClass: 'bg-violet-100 text-violet-900 border-violet-300',
      accentColor: '#a78bfa',
      label: 'BILL GENERATION',
      workstationTitle: 'BILLING & INVOICING TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'Dedicated billing terminal for generating GST-compliant hallmarking invoices for tagged batches.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'bill-generation', 'records-history', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'bill-generation', 'records-history'],
      defaultRoute: 'bill-generation'
    },
    'DELIVERY': {
      bg: 'bg-orange-600',
      text: 'text-orange-400',
      badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
      accentColor: '#fb923c',
      label: 'DELIVERY',
      workstationTitle: 'DELIVERY VERIFICATION TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'First-stage delivery verification terminal for billed batches and recipient custody validation.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'delivery', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'delivery'],
      defaultRoute: 'delivery'
    },
    'DELIVERY (ASSAY CENTER)': {
      bg: 'bg-rose-600',
      text: 'text-rose-400',
      badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
      accentColor: '#fb7185',
      label: 'DELIVERY (ASSAY CENTER)',
      workstationTitle: 'FINAL ASSAY CENTER DELIVERY TERMINAL • OPERATOR MODE',
      workstationSubtitle: 'Final delivery verification and workflow completion terminal at the Assay Center.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'delivery-assay', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'delivery-assay'],
      defaultRoute: 'delivery-assay'
    },
    'PAYMENT': {
      bg: 'bg-purple-600',
      text: 'text-purple-400',
      badgeClass: 'bg-purple-100 text-purple-900 border-purple-300',
      accentColor: '#c084fc',
      label: 'PAYMENT',
      workstationTitle: 'BILLING & STATUTORY SETTLEMENT TERMINAL • CASHIER & ACCOUNTS MODE',
      workstationSubtitle: 'Dedicated accounts terminal for hallmarking invoicing, GST compliance, receipt settlement, and billing ledger.',
      allowedRoutes: ['dashboard', 'sheet-entry', 'bill-generation', 'records-history', 'customer-information', 'sign-in'],
      visibleNav: ['dashboard', 'sheet-entry', 'bill-generation', 'records-history'],
      defaultRoute: 'bill-generation'
    }
  };

  // Safe localStorage helper
  const storage = {
    get: function (k, def) {
      try {
        if (typeof localStorage !== 'undefined') {
          const v = localStorage.getItem(k);
          return v !== null ? v : def;
        }
      } catch (e) {}
      return def;
    },
    set: function (k, v) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(k, v);
        }
      } catch (e) {}
    },
    remove: function (k) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(k);
        }
      } catch (e) {}
    }
  };

  // Sign-in sessions live only in this page's memory. Nothing about who is signed in is
  // written to the device, so a refresh, a new tab or closing the browser signs the user out.
  // The one exception is a single hand-off when the sign-in page opens the app: the session
  // is parked in sessionStorage for a few seconds, read once by the app page, then deleted.
  const AUTH_HANDOFF_KEY = 'ssr_auth_handoff';
  const AUTH_HANDOFF_MAX_AGE_MS = 30000;
  const memoryAuthStore = {};
  let handedOffConfig = null; // public settings (/api/config) passed from the sign-in page
  const memoryAuthStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(memoryAuthStore, k) ? memoryAuthStore[k] : null),
    setItem: (k, v) => { memoryAuthStore[k] = String(v); },
    removeItem: (k) => { delete memoryAuthStore[k]; }
  };
  function sessionStore() {
    try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch (e) { return null; }
  }
  (function claimAuthHandoff() {
    const ss = sessionStore();
    if (!ss) return;
    let raw = null;
    try { raw = ss.getItem(AUTH_HANDOFF_KEY); ss.removeItem(AUTH_HANDOFF_KEY); } catch (e) { return; }
    if (!raw) return;
    try {
      const h = JSON.parse(raw);
      if (h && h.items && typeof h.t === 'number' && Date.now() - h.t >= 0 && Date.now() - h.t < AUTH_HANDOFF_MAX_AGE_MS) {
        Object.keys(h.items).forEach((k) => { memoryAuthStore[k] = String(h.items[k]); });
        if (h.cfg && typeof h.cfg === 'object') handedOffConfig = h.cfg;
      }
    } catch (e) {}
  })();
  // The employee who is using a shared work account. Kept with the session in memory only.
  const EMPLOYEE_ID_KEY = 'ssr_employee_id';
  const EMPLOYEE_ID_PATTERN = /^[A-Z0-9_./-]{1,32}$/;
  function normalizeEmployeeId(value) {
    return String(value == null ? '' : value).trim().toUpperCase().replace(/\s+/g, '');
  }
  function isValidEmployeeId(value) {
    const id = normalizeEmployeeId(value);
    return EMPLOYEE_ID_PATTERN.test(id) && /[A-Z0-9]/.test(id);
  }
  const STAFF_SESSION_KEY = 'ssr_staff_session';
  const EMPLOYEE_NAME_KEY = 'ssr_employee_name';
  const VERIFIED_ROLE_KEY = 'ssr_verified_role';
  function getEmployeeId() {
    return memoryAuthStorage.getItem(EMPLOYEE_ID_KEY) || '';
  }
  function getEmployeeName() {
    return memoryAuthStorage.getItem(EMPLOYEE_NAME_KEY) || '';
  }
  function getStaffSession() {
    return memoryAuthStorage.getItem(STAFF_SESSION_KEY) || '';
  }
  // Super admin by employee ID (can stay in during maintenance)
  const EMPLOYEE_BOSS_KEY = 'ssr_employee_super_admin';
  function isEmployeeSuperAdmin() {
    const v = memoryAuthStorage.getItem(EMPLOYEE_BOSS_KEY);
    // Signed in before this was added: the role decides, as before
    if (v !== '1' && v !== '0') return String(state.currentRole || '').toUpperCase() === 'SUPER ADMIN';
    return v === '1';
  }
  function setEmployeeId(value) {
    const id = normalizeEmployeeId(value);
    if (id) memoryAuthStorage.setItem(EMPLOYEE_ID_KEY, id);
    else memoryAuthStorage.removeItem(EMPLOYEE_ID_KEY);
    if (state && state.currentUser) state.currentUser.employeeId = id;
  }

  // Called by the sign-in page right before it opens the app.
  function handOffSession() {
    const ss = sessionStore();
    if (!ss || !Object.keys(memoryAuthStore).length) return false;
    let cfg = null;
    try { cfg = cachedVercelConfig || null; } catch (e) { cfg = null; }
    try { ss.setItem(AUTH_HANDOFF_KEY, JSON.stringify({ t: Date.now(), items: memoryAuthStore, cfg: cfg })); return true; } catch (e) { return false; }
  }
  // Remove sign-in data that older versions of the app kept on the device.
  (function purgeStoredSignIn() {
    ['ssr_authenticated', 'ssr_active_user', 'supabase_active_role'].forEach((k) => storage.remove(k));
    try {
      if (typeof localStorage !== 'undefined') {
        Object.keys(localStorage).forEach((k) => {
          if (/^sb-.*-auth-token(-code-verifier)?$/.test(k)) localStorage.removeItem(k);
        });
      }
    } catch (e) {}
  })();

  // Strictly enforce security: proactively purge any plain-text Supabase credentials from browser localStorage
  storage.remove('supabase_url');
  storage.remove('supabase_anon_key');

  // Core Supabase Engine State (Credentials kept purely in runtime memory, never written to disk/localStorage)
  const state = {
    url: '',
    anonKey: '',
    autoSync: storage.get('supabase_auto_sync', 'true') === 'true',
    status: 'offline', // 'offline' | 'connecting' | 'connected' | 'syncing' | 'error'
    statusMessage: 'Local Storage Mode',
    lastSyncTime: storage.get('supabase_last_sync_time', null),
    client: null,
    currentUser: null,
    accessToken: null,
    projectStatus: {
      main: false,
      assayReceive: false,
      centerImage: false,
      delivery: false,
      deliveryAssay: false
    },
    currentRole: 'SUPER ADMIN',
    syncStats: {
      syncedBatches: 0,
      syncedCustomers: 0,
      syncedPhotos: 0,
      lastError: null
    },
    listeners: []
  };

  // Helper: notify all registered subscribers of state transitions
  function notifyListeners(event, payload) {
    state.listeners.forEach(fn => {
      try { fn(event, payload, state); } catch (e) { console.error('Supabase listener error:', e); }
    });
    updateUIElements();
  }

  // Helper: convert Base64 Data URL to Uint8Array/Blob
  function dataUrlToBlob(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    if (!dataUrl.startsWith('data:')) {
      // Already a plain URL or string
      return null;
    }
    try {
      const parts = dataUrl.split(',');
      const mime = parts[0].match(/:(.*?);/)[1];
      const binaryStr = (typeof atob !== 'undefined') ? atob(parts[1]) : Buffer.from(parts[1], 'base64').toString('binary');
      const n = binaryStr.length;
      const u8arr = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        u8arr[i] = binaryStr.charCodeAt(i);
      }
      if (typeof Blob !== 'undefined') {
        return new Blob([u8arr], { type: mime });
      }
      return u8arr;
    } catch (err) {
      console.warn('Failed to parse data URL to blob:', err);
      return null;
    }
  }

  // Determine if Supabase credentials are configured
  function isConfigured() {
    if (!state.url || !state.anonKey) return false;
    if (state.url.includes('•••') || state.anonKey.includes('•••')) return false;
    if (state.url.includes('Managed in Vercel')) return false;
    return Boolean(state.url.trim().length > 8 && state.anonKey.trim().length > 10 && (state.url.startsWith('http://') || state.url.startsWith('https://')));
  }

  // Get active Supabase client instance
  function getClient() {
    return state.client;
  }

  // Initialize Supabase Client
  function init(customClient) {
    if (customClient) {
      state.client = customClient;
      state.status = 'connected';
      state.statusMessage = 'Cloud Connected (Custom Client)';
      notifyListeners('init', { client: customClient });
      return state.client;
    }

    if (!isConfigured()) {
      state.status = 'offline';
      state.statusMessage = 'Offline / Local State Mode';
      notifyListeners('status_change', { status: state.status });
      return null;
    }

    try {
      let createClientFn = null;
      if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') {
        createClientFn = window.supabase.createClient;
      } else if (typeof require === 'function') {
        try {
          const sb = require('@supabase/supabase-js');
          createClientFn = sb.createClient;
        } catch (e) {}
      }

      if (!createClientFn) {
        state.status = 'offline';
        state.statusMessage = 'Supabase JS SDK not loaded. Using local fallback.';
        notifyListeners('status_change', { status: state.status });
        return null;
      }

      state.status = 'connecting';
      state.statusMessage = 'Connecting to Supabase Cloud...';
      notifyListeners('status_change', { status: state.status });

      state.client = createClientFn(state.url.trim(), state.anonKey.trim(), {
        auth: {
          persistSession: true,
          storage: memoryAuthStorage,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });

      // Hook Auth State Listener
      if (state.client.auth && typeof state.client.auth.onAuthStateChange === 'function') {
        state.client.auth.onAuthStateChange((event, session) => {
          handleAuthStateChange(event, session);
        });
      }

      // Check current user session
      if (state.client.auth && typeof state.client.auth.getSession === 'function') {
        state.client.auth.getSession().then(({ data, error }) => {
          if (!error && data && data.session && data.session.user) {
            applyUserSession(data.session.user, data.session);
          }
        }).catch(() => {});
      }

      testConnection().then(res => {
        if (res.success) {
          state.status = 'connected';
          state.statusMessage = 'Cloud Synced';
        } else {
          state.status = 'error';
          state.statusMessage = 'Connection Check Failed: ' + (res.error || 'Unknown error');
        }
        notifyListeners('status_change', { status: state.status, res });
      });

      return state.client;
    } catch (err) {
      console.error('Error initializing Supabase client:', err);
      state.status = 'error';
      state.statusMessage = 'Initialization Error: ' + err.message;
      notifyListeners('status_change', { status: state.status, error: err });
      return null;
    }
  }

  // Handle Supabase Auth state transitions
  function handleAuthStateChange(event, session) {
    if (session && session.user) {
      applyUserSession(session.user, session);
      notifyListeners('auth_change', { event, user: session.user, session });
    } else if (event === 'SIGNED_OUT') {
      state.currentUser = null;
      state.accessToken = null;
      notifyListeners('auth_change', { event, user: null, session: null });
    }
  }

  // Populate active user metadata and role
  function applyUserSession(user, session) {
    if (!user) return;
    if (session && session.access_token) {
      state.accessToken = session.access_token;
    }
    const metadata = user.user_metadata || {};
    // Prefer the role the server confirmed at sign-in (from the profile only the super admin
    // can change). The server and database enforce it either way; this keeps the screens in line.
    let role = memoryAuthStorage.getItem(VERIFIED_ROLE_KEY) || metadata.role || state.currentRole || 'SUPER ADMIN';
    if (!LAB_ROLES.includes(role)) role = 'SUPER ADMIN';
    const fullName = metadata.full_name || (user.email ? user.email.split('@')[0] : 'Lab Operator');

    state.currentUser = {
      id: user.id,
      email: user.email,
      fullName: fullName,
      role: role,
      phone: metadata.phone || '',
      employeeId: getEmployeeId(),
      employeeName: getEmployeeName(),
      lastSignIn: user.last_sign_in_at
    };
    state.currentRole = role;


    updateUIElements();
  }

  // Save new Supabase credentials and re-initialize (in-memory state, strictly protecting localStorage)
  async function saveConfig(url, anonKey, autoSync = true) {
    if (url && !url.includes('•••') && !url.includes('Managed in Vercel')) {
      state.url = url.trim();
    }
    if (anonKey && !anonKey.includes('•••') && !anonKey.includes('Managed in Vercel')) {
      state.anonKey = anonKey.trim();
    }
    state.autoSync = Boolean(autoSync);

    // Ensure sensitive credentials are NEVER written to browser localStorage
    storage.remove('supabase_url');
    storage.remove('supabase_anon_key');
    storage.set('supabase_auto_sync', state.autoSync ? 'true' : 'false');

    if (!isConfigured()) {
      state.client = null;
      state.status = 'offline';
      state.statusMessage = 'Local Storage Mode (Credentials Cleared)';
      notifyListeners('config_saved', { configured: false });
      return { success: true, message: 'Configuration cleared. Switched to offline mode.' };
    }

    init();
    const testResult = await testConnection();
    notifyListeners('config_saved', { configured: true, testResult });
    return testResult;
  }

  // Test live connection to Supabase
  async function testConnection() {
    if (!state.client) {
      return { success: false, error: 'Supabase client not initialized. Check URL and Public Anon Key.' };
    }

    const startTime = Date.now();
    try {
      // 1. Try querying public.lab_settings or checking auth getSession
      let querySuccess = false;
      let errorMsg = null;

      if (state.client.from) {
        try {
          const { error } = await state.client.from('lab_settings').select('id', { head: true, count: 'exact' });
          if (!error || error.code === 'PGRST116' || (error.message && error.message.includes('permission denied'))) {
            querySuccess = true;
          } else if (error && error.code === '42P01') {
            // Table does not exist yet, but connection to Postgres succeeded!
            querySuccess = true;
          } else if (error) {
            errorMsg = error.message || 'Database query failed';
          }
        } catch (e) {
          errorMsg = e.message;
        }
      }

      if (!querySuccess && state.client.auth) {
        // Fallback test via auth ping
        const { error: authErr } = await state.client.auth.getSession();
        if (!authErr) {
          querySuccess = true;
        } else {
          errorMsg = errorMsg || authErr.message;
        }
      }

      const latencyMs = Date.now() - startTime;
      if (querySuccess) {
        state.status = 'connected';
        state.statusMessage = `Cloud Connected (${latencyMs}ms)`;
        notifyListeners('status_change', { status: 'connected', latencyMs });
        return { success: true, latencyMs, message: `Connected to Supabase in ${latencyMs}ms.` };
      } else {
        state.status = 'error';
        state.statusMessage = 'Connection Error: ' + (errorMsg || 'Unable to reach project');
        notifyListeners('status_change', { status: 'error', error: errorMsg });
        return { success: false, error: errorMsg || 'Could not verify database endpoint.' };
      }
    } catch (err) {
      state.status = 'error';
      state.statusMessage = 'Connection Error: ' + err.message;
      notifyListeners('status_change', { status: 'error', error: err.message });
      return { success: false, error: err.message };
    }
  }

  // ==========================================================================
  // AUTHENTICATION ENGINE
  // ==========================================================================

  // Sign In with Email & Password
  async function signIn(email, password) {
    if (!email || !password) {
      throw new Error('Please provide email and password.');
    }

    // 1. Real Supabase Auth if client is configured
    if (state.client && state.client.auth && typeof state.client.auth.signInWithPassword === 'function') {
      try {
        const { data, error } = await state.client.auth.signInWithPassword({
          email: email.trim(),
          password: password
        });

        if (error) {
          throw error;
        }

        if (data && data.user) {
          applyUserSession(data.user, data.session);
          return {
            success: true,
            user: state.currentUser,
            accessToken: state.accessToken,
            session: data.session || null,
            mode: 'cloud'
          };
        }
      } catch (cloudErr) {
        // If credentials failed on cloud, throw unless we are in offline fallback mode
        if (cloudErr.message && !cloudErr.message.includes('fetch') && !cloudErr.message.includes('Failed to fetch')) {
          throw cloudErr;
        }
        console.warn('Supabase cloud sign in unreachable, attempting local fallback:', cloudErr.message);
      }
    }

    // 2. Resilient Local / Demo Fallback Mode
    const defaultRole = (email.toLowerCase().includes('sarah') || email.toLowerCase().includes('super')) ? 'SUPER ADMIN'
      : (email.toLowerCase().includes('admin') ? 'ADMIN'
      : (email.toLowerCase().includes('pay') ? 'PAYMENT' : 'ASSAY CENTER RECEIVE'));
    const fallbackUser = {
      id: 'local-' + Date.now(),
      email: email.trim(),
      fullName: email.split('@')[0].toUpperCase(),
      role: defaultRole
    };

    state.accessToken = null;
    applyUserSession({
      id: fallbackUser.id,
      email: fallbackUser.email,
      user_metadata: {
        full_name: fallbackUser.fullName,
        role: defaultRole
      }
    });

    return { success: true, user: state.currentUser, accessToken: null, mode: 'local_fallback' };
  }

  // ==========================================================================
  // Employee sign-in on shared role accounts
  // Each role has one email + password that several employees share. To know exactly who
  // is working, every sign-in also needs the employee's own ID and a 6-digit code that our
  // server emails (Gmail SMTP) to that employee's personal email, set by the super admin.
  // Step 1: password check on the role account, then POST /api/auth/otp-send.
  // Step 2: POST /api/auth/otp-verify -> the server records the sign-in and returns a
  //         signed employee pass that every later /api request carries.
  // ==========================================================================
  function hasCloudAuth() {
    return Boolean(state.client && state.client.auth && typeof state.client.auth.signInWithPassword === 'function');
  }

  // How long each sign-in step took in this browser (sent with the code, for the server log).
  let signInTimings = {};

  async function requestSignInCode(email, password, employeeId) {
    const tStart = Date.now();
    signInTimings = {};
    const mail = String(email || '').trim();
    if (!mail || !password) throw new Error('Enter the role email and password.');
    if (!isValidEmployeeId(employeeId)) {
      throw new Error('Enter your employee ID.');
    }
    if (!state.client && typeof window !== 'undefined' && window.location && String(window.location.protocol).startsWith('http')) {
      try { await loadVercelEnvConfig(); } catch (e) {}
    }
    if (!hasCloudAuth()) {
      return { sent: false, mode: 'local' };
    }

    // 1. The role account's password must be right (skipped when resending a code).
    if (!state.accessToken || !state.currentUser || state.currentUser.email !== mail) {
      const { data, error: pwErr } = await state.client.auth.signInWithPassword({ email: mail, password: password });
      if (pwErr) throw pwErr;
      if (data && data.user) applyUserSession(data.user, data.session);
    }
    signInTimings.password = Date.now() - tStart;
    const tSend = Date.now();
    // 2. Our server emails the code to the employee's personal email.
    const res = await apiRequest('POST', '/api/auth/otp-send', { employeeId: normalizeEmployeeId(employeeId) });
    if (!res.success) {
      throw new Error(res.error || 'Could not send the code. Try again.');
    }
    signInTimings.sendCode = Date.now() - tSend;
    signInTimings.codeBox = Date.now() - tStart;
    signInTimings.codeBoxAt = Date.now();
    return { sent: true, mode: 'cloud', sentTo: res.sentTo || '', channel: res.channel || 'email', whatsappFailed: Boolean(res.whatsappFailed), expiresInSeconds: res.expiresInSeconds || 600 };
  }

  async function verifySignInCode(email, code, employeeId) {
    const token = String(code || '').replace(/\D/g, '');
    if (token.length !== 6) throw new Error('Enter the 6-digit code from the email.');
    if (!isValidEmployeeId(employeeId)) throw new Error('Enter your employee ID.');
    if (!hasCloudAuth() || !state.accessToken) throw new Error('Start again: enter the role email and password.');

    const clientTimings = {
      password: signInTimings.password,
      sendCode: signInTimings.sendCode,
      codeBox: signInTimings.codeBox,
      waitForCode: signInTimings.codeBoxAt ? Date.now() - signInTimings.codeBoxAt : undefined
    };
    const res = await apiRequest('POST', '/api/auth/otp-verify', { employeeId: normalizeEmployeeId(employeeId), code: token, clientTimings });
    if (!res.success || !res.staffSession) {
      throw new Error(res.error || 'That code did not work.');
    }
    memoryAuthStorage.setItem(STAFF_SESSION_KEY, res.staffSession);
    memoryAuthStorage.setItem(EMPLOYEE_NAME_KEY, (res.employee && res.employee.name) || '');
    memoryAuthStorage.setItem(EMPLOYEE_BOSS_KEY, res.employee && res.employee.superAdmin ? '1' : '0');
    if (res.role && LAB_ROLES.includes(res.role)) {
      memoryAuthStorage.setItem(VERIFIED_ROLE_KEY, res.role);
      state.currentRole = res.role;
      if (state.currentUser) state.currentUser.role = res.role;
    }
    setEmployeeId(employeeId);
    if (state.currentUser) state.currentUser.employeeName = getEmployeeName();
    updateUIElements();
    return {
      success: true,
      user: state.currentUser,
      accessToken: state.accessToken,
      employee: res.employee || null,
      mode: 'cloud'
    };
  }

  // Leaves the code step: drops the half-finished sign-in on the role account.
  async function cancelSignIn() {
    try { if (state.client && state.client.auth) await state.client.auth.signOut({ scope: 'local' }); } catch (e) {}
    Object.keys(memoryAuthStore).forEach((k) => { delete memoryAuthStore[k]; });
    state.currentUser = null;
    state.accessToken = null;
  }

  // One intake photo -> Supabase 01 storage, before the intake is submitted. -> { success, path }
  // Save pressed on the intake form: the cloud gives this intake its receive number and job number.
  // Asking again for the same workflowId gives the same numbers back.
  async function assignIntakeNumbers(workflowId) {
    const answer = apiRequest('POST', '/api/stages/assay-receive', { action: 'ASSIGN_NUMBERS', workflowId });
    const tooSlow = new Promise(resolve => setTimeout(() => resolve({ success: false, offline: true, error: 'No answer from the cloud' }), 20000));
    return Promise.race([answer, tooSlow]);
  }

  async function uploadAssayReceiveImage(payload) {
    return apiRequest('POST', '/api/stages/assay-receive', Object.assign({ action: 'UPLOAD_IMAGES' }, payload || {}));
  }

  // Intake form: the name that belongs to an employee ID (only active employees).
  // -> { found: true, employee: { id, name } } | { found: false, reason: 'not_found' | 'error' | 'local', error }
  // stage: 'assay-receive' (default), 'center-image' or 'receive-batch' (each role may only call its own screen's endpoint).
  // Which page asks: each checks the ID through its own address (its role may use it)
  const EMPLOYEE_LOOKUP_URL = {
    'assay-receive': '/api/stages/assay-receive',
    'center-image': '/api/stages/center-image',
    'receive-batch': '/api/stages/receive-batch',
    'tag-generation': '/api/stages/tag-generation',
    'bill-generation': '/api/stages/bill-generation',
    'delivery': '/api/stages/delivery',
    'delivery-assay': '/api/stages/delivery-assay',
    'sheet-entry': '/api/stages/sheet-entry'
  };
  async function lookupEmployee(employeeId, stage) {
    const id = normalizeEmployeeId(employeeId);
    if (!isValidEmployeeId(id)) return { found: false, reason: 'not_found' };
    if (!hasCloudAuth() || !state.accessToken) return { found: false, reason: 'local' };
    const endpoint = EMPLOYEE_LOOKUP_URL[stage] || '/api/stages/assay-receive';
    const res = await apiRequest('POST', endpoint, { action: 'LOOKUP_EMPLOYEE', employeeId: id });
    if (res && res.success && res.employee) return { found: true, employee: res.employee };
    if (res && res.status === 404) return { found: false, reason: 'not_found' };
    return { found: false, reason: 'error', error: (res && res.error) || 'Could not check the employee ID.' };
  }

  // Receive batch: names of active employees (no IDs), for "Name of depositor".
  // -> { names: [...] } | null when it could not be loaded
  async function listEmployeeNames() {
    if (!hasCloudAuth() || !state.accessToken) return null;
    const res = await apiRequest('POST', '/api/stages/receive-batch', { action: 'LIST_EMPLOYEE_NAMES' });
    return res && res.success && Array.isArray(res.names) ? { names: res.names } : null;
  }

  // Super admin: employees who may sign in, and where their codes go.
  function listEmployees() { return apiRequest('GET', '/api/admin/employees'); }
  function addEmployee(employee) { return apiRequest('POST', '/api/admin/employees', employee || {}); }
  function updateEmployee(changes) { return apiRequest('PATCH', '/api/admin/employees', changes || {}); }
  // Removing an entry (admins ask, a super admin approves)
  function listRemovals() { return apiRequest('GET', '/api/admin/removals'); }
  function requestRemoval(workflowId, reason) { return apiRequest('POST', '/api/admin/removals', { action: 'REQUEST', workflowId, reason }); }
  function decideRemoval(id, approve, note) { return apiRequest('POST', '/api/admin/removals', { action: approve ? 'APPROVE' : 'REJECT', id, note: note || '' }); }
  // Shared vault trays (super admin): add or change one, or remove one.
  function saveVaultTray(tray) { return apiRequest('POST', '/api/admin/vault-trays', tray || {}); }
  function removeVaultTray(id) { return apiRequest('DELETE', '/api/admin/vault-trays', { id }); }
  // Tag printer profiles (super admin): add or change one, or remove one.
  // Print stations. Super admin: list, add (gives a pairing code), new code, test, remove.
  function listPrintStationsAdmin() { return apiRequest('GET', '/api/admin/print-stations'); }
  function printStationAdmin(body) { return apiRequest('POST', '/api/admin/print-stations', body || {}); }
  function removePrintStation(id) { return apiRequest('DELETE', '/api/admin/print-stations', { id }); }
  // Staff: the stations, send to one, and how a sent job is doing. kind: TAGS (Tag generation),
  // BILL (Bill generation) or RECEIPT (Receive batch); each page's own endpoint checks the role.
  // Sheet Entry (fire assay sheets): the job numbers that already have a sheet, and saving a sheet
  function listFireSheetJobs() { return apiRequest('GET', '/api/stages/sheet-entry'); }
  function saveFireSheet(sheet) { return apiRequest('POST', '/api/stages/sheet-entry', Object.assign({ action: 'SAVE' }, sheet || {})); }

  // Every page's Print window: one address for all, the kind (TAGS, BILL, RECEIPT) in the body
  const PRINT_URL = '/api/stages/print';
  function printKind(kind) { return ['TAGS', 'BILL', 'RECEIPT'].includes(kind) ? kind : 'TAGS'; }
  function listPrintStations(kind) { return apiRequest('POST', PRINT_URL, { action: 'LIST_PRINT_STATIONS', kind: printKind(kind) }); }
  function sendToPrintStation(job, kind) { return apiRequest('POST', PRINT_URL, Object.assign({ action: 'SEND_TO_PRINT_STATION' }, job || {}, { kind: printKind(kind) })); }
  function printJobStatus(jobId, kind) { return apiRequest('POST', PRINT_URL, { action: 'PRINT_JOB_STATUS', jobId, kind: printKind(kind) }); }
  function printQueue(printerId, kind) { return apiRequest('POST', PRINT_URL, { action: 'PRINT_QUEUE', printerId, kind: printKind(kind) }); }
  function cancelPrintJob(jobId, kind) { return apiRequest('POST', PRINT_URL, { action: 'CANCEL_PRINT_JOB', jobId, kind: printKind(kind) }); }
  // Working hours (super admin): read or switch.
  function getLabHours() { return apiRequest('GET', '/api/admin/lab-hours'); }
  function setLabHours(closed) { return apiRequest('POST', '/api/admin/lab-hours', { closed: Boolean(closed) }); }
  // Sign-in codes: WhatsApp or email for each role (super admin only)
  function getCodeChannels() { return apiRequest('GET', '/api/admin/code-channels'); }
  function setCodeChannel(role, channel) { return apiRequest('POST', '/api/admin/code-channels', { role, channel }); }
  // Super admin: erase all work data and photos in every project (Settings)
  function eraseAllData(confirm, employeeId, continuePhotos) { return apiRequest('POST', '/api/admin/erase-all', { confirm, employeeId, continuePhotos: Boolean(continuePhotos) }); }
  // Public: is the lab open? Used by the sign-in page and to sign staff out when it closes.
  async function getLabStatus() {
    try {
      const r = await fetch('/api/auth/lab-status', { cache: 'no-store' });
      return r.ok ? await r.json() : { closed: false };
    } catch (e) { return { closed: false }; }
  }

  function removeEmployee(employeeId) { return apiRequest('DELETE', '/api/admin/employees', { employeeId: employeeId }); }

  // Register New Laboratory Operator
  async function signUp(email, password, profileData = {}) {
    if (!email || !password) {
      throw new Error('Please provide email and password.');
    }

    const role = profileData.role || 'SUPER ADMIN';
    const fullName = profileData.fullName || email.split('@')[0];
    const phone = profileData.phone || '';

    if (!LAB_ROLES.includes(role)) {
      throw new Error(`Invalid laboratory role: ${role}. Must be one of: ${LAB_ROLES.join(', ')}`);
    }

    // 1. Supabase Cloud Sign-Up
    if (state.client && state.client.auth && typeof state.client.auth.signUp === 'function') {
      try {
        const { data, error } = await state.client.auth.signUp({
          email: email.trim(),
          password: password,
          options: {
            data: {
              full_name: fullName,
              role: role,
              phone: phone
            }
          }
        });

        if (error) throw error;

        if (data && data.user) {
          applyUserSession(data.user, data.session);
          // Sync profile to user_profiles table if connected
          if (state.client.from) {
            try {
              await state.client.from('user_profiles').upsert({
                id: data.user.id,
                email: email.trim(),
                full_name: fullName,
                role: role,
                phone: phone
              });
            } catch (pErr) {
              console.warn('Could not upsert user_profiles row:', pErr);
            }
          }
          return { success: true, user: state.currentUser, mode: 'cloud' };
        }
      } catch (cloudErr) {
        if (!cloudErr.message.includes('fetch')) {
          throw cloudErr;
        }
      }
    }

    // 2. Local Fallback Registration
    const fallbackUser = {
      id: 'usr-local-' + Date.now(),
      email: email.trim(),
      fullName: fullName,
      role: role
    };

    applyUserSession({
      id: fallbackUser.id,
      email: fallbackUser.email,
      user_metadata: {
        full_name: fullName,
        role: role,
        phone: phone
      }
    });

    return { success: true, user: state.currentUser, mode: 'local_fallback' };
  }

  // Sign In with OAuth provider (e.g. Google)
  async function signInWithOAuth(provider = 'google') {
    if (state.client && state.client.auth && typeof state.client.auth.signInWithOAuth === 'function') {
      try {
        let dest = 'index.html#/dashboard';
        if (typeof window !== 'undefined' && window.location) {
          const origin = window.location.origin || '';
          const path = (window.location.pathname || '').replace(/[^/]*$/, '');
          dest = origin + path + 'index.html#/dashboard';
        }
        const res = await state.client.auth.signInWithOAuth({
          provider: provider,
          options: { redirectTo: dest }
        });
        return res;
      } catch (err) {
        console.warn('OAuth sign-in exception:', err);
        throw err;
      }
    }
    return { success: false, error: 'Supabase client not connected. Configure credentials in Settings.' };
  }

  // Sign Out
  async function signOut() {
    if (state.client && state.client.auth && typeof state.client.auth.signOut === 'function') {
      try {
        // Only this device: the role account is shared, other devices stay signed in.
        await state.client.auth.signOut({ scope: 'local' });
      } catch (e) {
        console.warn('Supabase sign-out error:', e);
      }
    }

    state.currentUser = null;
    state.accessToken = null;
    Object.keys(memoryAuthStore).forEach((k) => { delete memoryAuthStore[k]; });
    try { const ss = sessionStore(); if (ss) ss.removeItem(AUTH_HANDOFF_KEY); } catch (e) {}
    try { await clearSavedHistory(); } catch (_) {}
    notifyListeners('signed_out', {});
    updateUIElements();
    return { success: true };
  }

  // ==========================================================================
  // STORAGE PHOTO PIPELINE
  // ==========================================================================

  // Upload Jewellery Photo to Supabase Storage Bucket
  // ==========================================================================
  // Private photos
  // Photo buckets in the main project are private. Records keep a reference
  // ("sbstorage://<bucket>/<path>") instead of a public link, and whenever a photo is shown
  // the page swaps it for a short-lived signed link (1 hour). Old public links to these
  // buckets are swapped the same way, so existing photos keep showing.
  // ==========================================================================
  const PRIVATE_PHOTO_BUCKETS = ['custody-photos', 'article-photos', 'dossiers'];
  const PHOTO_REF_PREFIX = 'sbstorage://';
  const SIGNED_PHOTO_SECONDS = 3600;
  const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const signedPhotoCache = new Map(); // "bucket/path" -> { url, expiresAt }
  const pendingPhotos = new Map();    // bucket -> Set(path)
  let photoFlushTimer = null;

  function photoRef(bucket, filePath) {
    return PHOTO_REF_PREFIX + bucket + '/' + filePath;
  }

  function isStoredPhoto(src) {
    return typeof src === 'string' && (src.startsWith(PHOTO_REF_PREFIX) || /^https?:\/\//.test(src));
  }

  // Which private photo a picture source points to, if any.
  function parsePhotoSource(src) {
    if (typeof src !== 'string' || !src) return null;
    if (src.startsWith(PHOTO_REF_PREFIX)) {
      const rest = src.slice(PHOTO_REF_PREFIX.length);
      const i = rest.indexOf('/');
      if (i <= 0) return null;
      const bucket = rest.slice(0, i);
      return PRIVATE_PHOTO_BUCKETS.includes(bucket) ? { bucket, path: rest.slice(i + 1) } : null;
    }
    const m = src.match(/^(https:\/\/[a-z0-9-]+\.supabase\.co)\/storage\/v1\/object\/public\/([^/]+)\/([^?#]+)/);
    if (m && PRIVATE_PHOTO_BUCKETS.includes(m[2]) && state.url && state.url.replace(/\/+$/, '') === m[1]) {
      return { bucket: m[2], path: decodeURIComponent(m[3]) };
    }
    return null;
  }

  function cachedSignedUrl(key) {
    const hit = signedPhotoCache.get(key);
    return hit && hit.expiresAt - Date.now() > 5 * 60 * 1000 ? hit.url : null;
  }

  function applySignedUrl(key, url) {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    document.querySelectorAll('img[data-photo-ref]').forEach((img) => {
      if (img.getAttribute('data-photo-ref') === key && img.getAttribute('src') !== url) img.setAttribute('src', url);
    });
  }

  async function flushPhotoQueue() {
    photoFlushTimer = null;
    const work = Array.from(pendingPhotos.entries());
    pendingPhotos.clear();
    if (!state.client || !state.client.storage) return;
    await Promise.all(work.map(async ([bucket, paths]) => {
      const list = Array.from(paths);
      try {
        const { data, error } = await state.client.storage.from(bucket).createSignedUrls(list, SIGNED_PHOTO_SECONDS);
        if (error || !Array.isArray(data)) return;
        data.forEach((item, i) => {
          const p = item.path || list[i];
          if (!item.signedUrl || item.error) return;
          const key = bucket + '/' + p;
          signedPhotoCache.set(key, { url: item.signedUrl, expiresAt: Date.now() + SIGNED_PHOTO_SECONDS * 1000 });
          applySignedUrl(key, item.signedUrl);
        });
      } catch (e) { /* the picture stays blank; it is retried the next time it is shown */ }
    }));
  }

  // Short-lived link for one private photo (used for downloads and printing as well).
  async function getPhotoUrl(src) {
    const ref = parsePhotoSource(src);
    if (!ref) return src;
    const key = ref.bucket + '/' + ref.path;
    const cached = cachedSignedUrl(key);
    if (cached) return cached;
    if (!state.client || !state.client.storage) return '';
    const { data, error } = await state.client.storage.from(ref.bucket).createSignedUrl(ref.path, SIGNED_PHOTO_SECONDS);
    if (error || !data || !data.signedUrl) return '';
    signedPhotoCache.set(key, { url: data.signedUrl, expiresAt: Date.now() + SIGNED_PHOTO_SECONDS * 1000 });
    return data.signedUrl;
  }

  function resolvePhotoImage(img) {
    const src = img.getAttribute('src');
    const ref = parsePhotoSource(src);
    if (!ref) return;
    const key = ref.bucket + '/' + ref.path;
    img.setAttribute('data-photo-ref', key);
    const cached = cachedSignedUrl(key);
    if (cached) { img.setAttribute('src', cached); return; }
    img.setAttribute('src', TRANSPARENT_PIXEL);
    if (!pendingPhotos.has(ref.bucket)) pendingPhotos.set(ref.bucket, new Set());
    pendingPhotos.get(ref.bucket).add(ref.path);
    if (!photoFlushTimer) photoFlushTimer = setTimeout(flushPhotoQueue, 30);
  }

  // For print frames and windows (the page watcher can't see inside them): gives every
  // private photo a signed link and waits (up to 4 s) for the pictures to load.
  async function resolvePhotosIn(doc) {
    if (!doc || !doc.querySelectorAll) return;
    const imgs = Array.from(doc.querySelectorAll('img[src]'));
    await Promise.all(imgs.map(async (img) => {
      const src = img.getAttribute('src');
      if (!parsePhotoSource(src)) return;
      const url = await getPhotoUrl(src).catch(() => '');
      img.setAttribute('src', url || TRANSPARENT_PIXEL);
      if (!img.complete) {
        await new Promise((done) => {
          const t = setTimeout(done, 4000);
          img.addEventListener('load', () => { clearTimeout(t); done(); }, { once: true });
          img.addEventListener('error', () => { clearTimeout(t); done(); }, { once: true });
        });
      }
    }));
  }

  // Watches the page for pictures of private photos and gives them signed links.
  function startPrivatePhotoWatcher() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined' || !document.documentElement) return;
    const scan = (root) => {
      if (!root || root.nodeType !== 1) return;
      if (root.tagName === 'IMG') resolvePhotoImage(root);
      if (root.querySelectorAll) root.querySelectorAll('img[src]').forEach(resolvePhotoImage);
    };
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes' && r.target.tagName === 'IMG') resolvePhotoImage(r.target);
        else r.addedNodes && r.addedNodes.forEach(scan);
      }
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
    scan(document.documentElement);
  }
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPrivatePhotoWatcher);
    else startPrivatePhotoWatcher();
  }

  async function uploadJewelleryPhoto(base64OrBlob, bucketName = 'custody-photos', filePath = '') {
    if (!base64OrBlob) {
      return { success: false, url: '', error: 'No image data provided' };
    }

    // Default file path if omitted
    if (!filePath) {
      const timestamp = Date.now();
      const rand = Math.floor(Math.random() * 10000);
      filePath = `capture_${timestamp}_${rand}.jpg`;
    }

    // 1. If Supabase is not configured or offline, gracefully return base64 URL
    if (!state.client || !state.client.storage) {
      return {
        success: false,
        fallback: true,
        url: typeof base64OrBlob === 'string' ? base64OrBlob : '',
        path: filePath,
        message: 'Storage offline: Using local image store.'
      };
    }

    try {
      let uploadBody = base64OrBlob;
      let contentType = 'image/jpeg';

      if (typeof base64OrBlob === 'string' && base64OrBlob.startsWith('data:')) {
        uploadBody = dataUrlToBlob(base64OrBlob);
        const mimeMatch = base64OrBlob.match(/^data:([^;]+);/);
        if (mimeMatch) contentType = mimeMatch[1];
      }

      if (!uploadBody) {
        return {
          success: false,
          fallback: true,
          url: base64OrBlob,
          path: filePath,
          error: 'Could not create binary payload from photo data.'
        };
      }

      const { data, error } = await state.client.storage
        .from(bucketName)
        .upload(filePath, uploadBody, {
          contentType: contentType,
          upsert: true
        });

      if (error) {
        console.warn(`Supabase Storage upload to [${bucketName}] failed:`, error.message);
        return {
          success: false,
          fallback: true,
          url: typeof base64OrBlob === 'string' ? base64OrBlob : '',
          path: filePath,
          error: error.message
        };
      }

      // Private bucket: keep a reference, never a public link. Pictures get a short-lived
      // signed link when they are shown (see startPrivatePhotoWatcher).
      let url;
      if (PRIVATE_PHOTO_BUCKETS.includes(bucketName)) {
        url = photoRef(bucketName, filePath);
        if (typeof base64OrBlob === 'string' && base64OrBlob.startsWith('data:')) {
          // Show the photo we already have straight away (no download needed this session).
          signedPhotoCache.set(bucketName + '/' + filePath, { url: base64OrBlob, expiresAt: Date.now() + 12 * 3600 * 1000 });
        }
      } else {
        const { data: pubData } = state.client.storage.from(bucketName).getPublicUrl(filePath);
        url = pubData ? pubData.publicUrl : '';
      }

      state.syncStats.syncedPhotos += 1;
      return {
        success: true,
        fallback: false,
        url: url || (typeof base64OrBlob === 'string' ? base64OrBlob : ''),
        path: filePath,
        bucket: bucketName
      };
    } catch (err) {
      console.warn('Storage upload exception, using fallback:', err);
      return {
        success: false,
        fallback: true,
        url: typeof base64OrBlob === 'string' ? base64OrBlob : '',
        path: filePath,
        error: err.message
      };
    }
  }

  // ==========================================================================
  // DATABASE SYNCHRONIZATION ENGINE
  // ==========================================================================

  // Sync Customer Record
  async function syncCustomer(customer) {
    if (!customer || !customer.id) return { success: false, error: 'Invalid customer' };
    if (!state.client || !state.client.from) {
      return { success: false, fallback: true, message: 'Offline mode: customer retained locally' };
    }

    try {
      // Only fields this record has: one left out keeps the value already saved in the cloud.
      const payload = { id: customer.id, name: customer.name || 'UNKNOWN JEWELLER' };
      const stateCode = customer.stateCode !== undefined ? customer.stateCode : customer.state_code;
      ['code', 'address', 'area', 'region', 'mobile', 'bis', 'gst', 'since'].forEach((k) => {
        if (customer[k] !== undefined && customer[k] !== null) payload[k] = customer[k];
      });
      if (stateCode !== undefined && stateCode !== null) payload.state_code = stateCode;
      if (customer.activeJobs !== undefined) payload.active_jobs = parseInt(customer.activeJobs || 0, 10);

      // Business details added later (owner, PAN, email, note): saved once the cloud has those
      // columns (migration 16); before that the rest is still saved
      const extra = ['owner', 'pan', 'email', 'notes'].filter((k) => customer[k] !== undefined && customer[k] !== null);
      extra.forEach((k) => { payload[k] = customer[k]; });
      payload.updated_at = new Date().toISOString();
      let { data, error } = await state.client.from('customers').upsert(payload, { onConflict: 'id' });
      if (error && extra.length && /column|schema cache|PGRST204/i.test(String(error.message || error.code || ''))) {
        extra.forEach((k) => { delete payload[k]; });
        ({ data, error } = await state.client.from('customers').upsert(payload, { onConflict: 'id' }));
        if (!error) console.warn('Customer saved without owner/PAN/email/note: run migration 16 in Supabase.');
      }
      if (error) throw error;
      state.syncStats.syncedCustomers += 1;
      return { success: true, data };
    } catch (err) {
      console.warn('Sync customer error:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Sync Intake Batch & Piece Custody Records
  async function syncBatch(batch) {
    if (!batch || !batch.jobDocket) return { success: false, error: 'Invalid batch docket' };
    if (!state.client || !state.client.from) {
      return { success: false, fallback: true, message: 'Offline mode: batch retained locally' };
    }

    try {
      const batchPayload = {
        job_docket: batch.jobDocket,
        receipt_no: batch.receiptNo || '',
        customer: batch.customer || '',
        customer_address: batch.customerAddress || '',
        bis: batch.bis || '',
        customer_gst: batch.customerGst || '',
        customer_state_code: batch.customerStateCode || '',
        req_no: batch.reqNo || '',
        metal: batch.metal || 'Gold',
        article_type: batch.articleType || '',
        product_breakdown: batch.productBreakdown || '',
        pcs: parseInt(batch.pcs || 1, 10),
        purity: batch.purity || '22K 916',
        rate: parseFloat(batch.rate || 75.00),
        stream: batch.stream || '',
        tray: batch.tray || '',
        net_wt: parseFloat(batch.netWt || 0),
        gross_wt: parseFloat(batch.grossWt || 0),
        depositor: batch.depositor || '',
        receiver: batch.receiver || '',
        date: batch.date || '',
        time: batch.time || '',
        status: batch.status || 'RECEIVED',
        bill_no: batch.billNo || '',
        stage1_status: batch.stage1Status || 'PENDING',
        stage2_status: batch.stage2Status || 'PENDING',
        stage3_status: batch.stage3Status || 'PENDING',
        stage4_status: batch.stage4Status || 'PENDING',
        delivery_photos: batch.deliveryPhotos || [],
        visual_custody: batch.visualCustody || []
      };

      const { data, error } = await state.client.from('intake_batches').upsert(batchPayload, { onConflict: 'job_docket' });
      if (error) throw error;

      // Sync piece custody records
      if (Array.isArray(batch.visualCustody) && batch.visualCustody.length > 0) {
        const custodyRows = batch.visualCustody.map(p => ({
          id: `${batch.jobDocket}_p${p.pieceIndex}`,
          job_docket: batch.jobDocket,
          piece_index: p.pieceIndex,
          hsn_article: p.hsnArticle || '',
          gross_wt: parseFloat(p.grossWt || 0),
          net_wt: parseFloat(p.netWt || 0),
          tag_code: p.tagCode || '',
          stage_a: p.stageA || {},
          stage_b: p.stageB || {},
          stage_c: p.stageC || {},
          stage_d: p.stageD || {},
          status: p.status || 'PENDING',
          supervisor_override: p.supervisorOverride || null
        }));

        const { error: custErr } = await state.client.from('piece_custody_records').upsert(custodyRows, {
          onConflict: 'job_docket,piece_index'
        });
        if (custErr) console.warn('Piece custody sync notice:', custErr.message);
      }

      state.syncStats.syncedBatches += 1;
      return { success: true, data };
    } catch (err) {
      console.warn('Sync batch error:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Sync Bill / Invoice Record
  async function syncBill(bill) {
    if (!bill || !bill.billNo) return { success: false, error: 'Invalid bill record' };
    if (!state.client || !state.client.from) {
      return { success: false, fallback: true, message: 'Offline mode: bill retained locally' };
    }

    try {
      const payload = {
        id: bill.id || bill.billNo,
        bill_no: bill.billNo,
        job_docket: bill.jobDocket || '',
        customer_name: bill.customerName || bill.customer || '',
        customer_bis: bill.customerBis || bill.bis || '',
        customer_gst: bill.customerGst || '',
        metal: bill.metal || 'Gold',
        pcs: parseInt(bill.pcs || 0, 10),
        gross_weight: parseFloat(bill.grossWeight || bill.grossWt || 0),
        net_weight: parseFloat(bill.netWeight || bill.netWt || 0),
        rate_per_piece: parseFloat(bill.ratePerPiece || bill.rate || 0),
        subtotal: parseFloat(bill.subtotal || 0),
        cgst: parseFloat(bill.cgst || 0),
        sgst: parseFloat(bill.sgst || 0),
        total_amount: parseFloat(bill.totalAmount || bill.total || 0),
        status: bill.status || 'PAID',
        payment_mode: bill.paymentMode || 'CASH',
        date: bill.date || '',
        time: bill.time || ''
      };

      const { data, error } = await state.client.from('bills').upsert(payload, { onConflict: 'bill_no' });
      if (error) throw error;
      return { success: true, data };
    } catch (err) {
      console.warn('Sync bill error:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Sync Delivery Record
  async function syncDelivery(delivery) {
    if (!delivery || !delivery.jobDocket) return { success: false, error: 'Invalid delivery record' };
    if (!state.client || !state.client.from) {
      return { success: false, fallback: true, message: 'Offline mode: delivery retained locally' };
    }

    try {
      const payload = {
        job_docket: delivery.jobDocket,
        customer_name: delivery.customerName || delivery.customer || '',
        verified_pieces: parseInt(delivery.verifiedPieces || 0, 10),
        total_pieces: parseInt(delivery.totalPieces || delivery.pcs || 0, 10),
        recipient_name: delivery.recipientName || '',
        recipient_phone: delivery.recipientPhone || '',
        gatepass_number: delivery.gatepassNumber || '',
        dispatch_time: delivery.dispatchTime || '',
        status: delivery.status || 'COMPLETED',
        dossier_url: delivery.dossierUrl || '',
        stage_d_verified: Boolean(delivery.stageDVerified)
      };

      const { data, error } = await state.client.from('delivery_records').upsert(payload, { onConflict: 'job_docket' });
      if (error) throw error;
      return { success: true, data };
    } catch (err) {
      console.warn('Sync delivery error:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Sync Lab Settings
  async function syncSettings(settings) {
    if (!settings) return { success: false, error: 'Invalid settings' };
    if (!state.client || !state.client.from) {
      return { success: false, fallback: true, message: 'Offline mode: settings saved locally' };
    }

    try {
      const payload = {
        id: 'primary_config',
        legal_name: settings.legalName || 'SSR BULLION HALLMARK & ASSAY CENTER PRIVATE LIMITED',
        recognition_no: settings.recognitionNo || 'AHC/WZ/2019/88492',
        gstin: settings.gstin || '27AAACS1482E1Z8',
        address: settings.address || '',
        phone: settings.phone || '',
        email: settings.email || '',
        parameters: settings.parameters || {},
        auto_cloud_sync: state.autoSync
      };

      const { data, error } = await state.client.from('lab_settings').upsert(payload, { onConflict: 'id' });
      if (error) throw error;
      return { success: true, data };
    } catch (err) {
      console.warn('Sync settings error:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Push All Local State to Supabase
  async function pushAllData(localState) {
    if (!localState) return { success: false, error: 'No local state provided' };
    if (!state.client || !state.client.from) {
      return { success: false, error: 'Supabase client not connected. Configure credentials in Settings.' };
    }

    state.status = 'syncing';
    state.statusMessage = 'Pushing local records to Supabase Cloud...';
    notifyListeners('sync_start', {});

    const results = {
      customersSynced: 0,
      batchesSynced: 0,
      billsSynced: 0,
      deliveriesSynced: 0,
      settingsSynced: false,
      errors: []
    };

    try {
      // 1. Customers
      if (Array.isArray(localState.customers)) {
        for (const cust of localState.customers) {
          const res = await syncCustomer(cust);
          if (res.success) results.customersSynced += 1;
          else if (res.error) results.errors.push(`Customer ${cust.id}: ${res.error}`);
        }
      }

      // 2. Intake Batches
      if (Array.isArray(localState.intakeBatches)) {
        for (const batch of localState.intakeBatches) {
          const res = await syncBatch(batch);
          if (res.success) results.batchesSynced += 1;
          else if (res.error) results.errors.push(`Batch ${batch.jobDocket}: ${res.error}`);
        }
      }

      // 3. Bills
      const bills = localState.historicalInvoices || localState.billingItems || [];
      if (Array.isArray(bills)) {
        for (const bill of bills) {
          const res = await syncBill(bill);
          if (res.success) results.billsSynced += 1;
          else if (res.error) results.errors.push(`Bill ${bill.billNo}: ${res.error}`);
        }
      }

      // 4. Delivery Records
      const deliveries = localState.deliveryLedger || [];
      if (Array.isArray(deliveries)) {
        for (const deliv of deliveries) {
          const res = await syncDelivery(deliv);
          if (res.success) results.deliveriesSynced += 1;
          else if (res.error) results.errors.push(`Delivery ${deliv.jobDocket}: ${res.error}`);
        }
      }

      // 5. Lab Settings
      if (localState.settings || localState.labSettings) {
        const sRes = await syncSettings(localState.settings || localState.labSettings);
        if (sRes.success) results.settingsSynced = true;
      }

      state.status = 'connected';
      state.statusMessage = 'Cloud Synced';
      state.lastSyncTime = new Date().toISOString();
      storage.set('supabase_last_sync_time', state.lastSyncTime);

      notifyListeners('sync_complete', results);
      return { success: true, results };
    } catch (err) {
      state.status = 'error';
      state.statusMessage = 'Sync Error: ' + err.message;
      notifyListeners('sync_error', { error: err.message });
      return { success: false, error: err.message, results };
    }
  }

  // Pull All Remote Data from Supabase into Local Workspace
  async function pullAllData() {
    if (!state.client || !state.client.from) {
      return { success: false, error: 'Supabase client not connected.' };
    }

    state.status = 'syncing';
    state.statusMessage = 'Pulling records from Supabase Cloud...';
    notifyListeners('pull_start', {});

    try {
      // Fetch all 6 tables in parallel for fast cloud hydration
      const safeSelect = async (table, limitRows) => {
        try {
          let q = state.client.from(table).select('*');
          if (limitRows && typeof q.limit === 'function') q = q.limit(limitRows);
          return await q;
        } catch (err) {
          return { data: null, error: err };
        }
      };

      const [cRes, bRes, pRes, billRes, delivRes, sRes] = await Promise.all([
        safeSelect('customers'),
        safeSelect('intake_batches'),
        safeSelect('piece_custody_records'),
        safeSelect('bills'),
        safeSelect('delivery_records'),
        safeSelect('lab_settings', 1)
      ]);

      if (cRes && cRes.error) throw cRes.error;
      if (bRes && bRes.error) throw bRes.error;
      const customers = (cRes && cRes.data) || [];
      const batches = (bRes && bRes.data) || [];
      const custodyRecords = (pRes && !pRes.error && pRes.data) ? pRes.data : [];
      if (pRes && pRes.error) console.warn('Piece custody pull notice:', pRes.error.message);
      const bills = (billRes && !billRes.error && billRes.data) ? billRes.data : [];
      if (billRes && billRes.error) console.warn('Bills pull notice:', billRes.error.message);
      const deliveryRecords = (delivRes && !delivRes.error && Array.isArray(delivRes.data)) ? delivRes.data : [];
      if (delivRes && delivRes.error) console.warn('Delivery records pull notice:', delivRes.error.message);
      const fetchedSettings = (sRes && !sRes.error && Array.isArray(sRes.data) && sRes.data.length > 0) ? sRes.data[0] : null;

      // Re-map column names to app camelCase conventions
      const mappedCustomers = (customers || []).map(c => ({
        id: c.id,
        name: c.name,
        code: c.code,
        address: c.address,
        area: c.area,
        region: c.region,
        mobile: c.mobile,
        bis: c.bis,
        gst: c.gst,
        stateCode: c.state_code,
        activeJobs: c.active_jobs,
        since: c.since,
        owner: c.owner,
        pan: c.pan,
        email: c.email,
        notes: c.notes
      }));

      const mappedBatches = (batches || []).map(b => {
        // Attach any pulled custody pieces if visual_custody is not already rich
        let vc = b.visual_custody || [];
        if (Array.isArray(custodyRecords)) {
          const piecesForBatch = custodyRecords.filter(p => p.job_docket === b.job_docket);
          if (piecesForBatch.length > 0 && vc.length === 0) {
            vc = piecesForBatch.map(p => ({
              pieceIndex: p.piece_index,
              hsnArticle: p.hsn_article,
              grossWt: p.gross_wt,
              netWt: p.net_wt,
              tagCode: p.tag_code,
              stageA: p.stage_a || {},
              stageB: p.stage_b || {},
              stageC: p.stage_c || {},
              stageD: p.stage_d || {},
              status: p.status,
              supervisorOverride: p.supervisor_override
            }));
          }
        }

        return {
          jobDocket: b.job_docket,
          receiptNo: b.receipt_no,
          customer: b.customer,
          customerAddress: b.customer_address,
          bis: b.bis,
          customerGst: b.customer_gst,
          customerStateCode: b.customer_state_code,
          reqNo: b.req_no,
          metal: b.metal,
          articleType: b.article_type,
          productBreakdown: b.product_breakdown,
          pcs: b.pcs,
          purity: b.purity,
          rate: b.rate,
          stream: b.stream,
          tray: b.tray,
          netWt: b.net_wt,
          grossWt: b.gross_wt,
          depositor: b.depositor,
          receiver: b.receiver,
          date: b.date,
          time: b.time,
          status: b.status,
          billNo: b.bill_no,
          stage1Status: b.stage1_status,
          stage2Status: b.stage2_status,
          stage3Status: b.stage3_status,
          stage4Status: b.stage4_status,
          deliveryPhotos: b.delivery_photos || [],
          visualCustody: vc
        };
      });

      const mappedBills = (bills || []).map(bl => ({
        id: bl.id,
        billNo: bl.bill_no,
        jobDocket: bl.job_docket,
        customerName: bl.customer_name,
        customerBis: bl.customer_bis,
        customerGst: bl.customer_gst,
        metal: bl.metal,
        pcs: bl.pcs,
        grossWeight: bl.gross_weight,
        netWeight: bl.net_weight,
        ratePerPiece: bl.rate_per_piece,
        subtotal: bl.subtotal,
        cgst: bl.cgst,
        sgst: bl.sgst,
        totalAmount: bl.total_amount,
        status: bl.status,
        paymentMode: bl.payment_mode,
        date: bl.date,
        time: bl.time
      }));

      const mappedDeliveries = deliveryRecords.map(d => ({
        jobDocket: d.job_docket,
        customer: d.customer_name,
        customerName: d.customer_name,
        verifiedPieces: d.verified_pieces,
        totalPieces: d.total_pieces,
        pcs: d.total_pieces,
        collector: d.recipient_name,
        recipientName: d.recipient_name,
        collectorId: d.recipient_phone,
        recipientPhone: d.recipient_phone,
        gatePassNo: d.gatepass_number,
        gatepassNumber: d.gatepass_number,
        dispatchTime: d.dispatch_time,
        status: d.status,
        dossierUrl: d.dossier_url,
        stageDVerified: d.stage_d_verified
      }));

      state.status = 'connected';
      state.statusMessage = 'Cloud Synced';
      state.lastSyncTime = new Date().toISOString();
      storage.set('supabase_last_sync_time', state.lastSyncTime);

      const pullResult = {
        customers: mappedCustomers,
        intakeBatches: mappedBatches,
        bills: mappedBills,
        deliveries: mappedDeliveries,
        settings: fetchedSettings
      };

      notifyListeners('pull_complete', pullResult);
      return { success: true, data: pullResult };
    } catch (err) {
      state.status = 'error';
      state.statusMessage = 'Pull Error: ' + err.message;
      notifyListeners('pull_error', { error: err.message });
      return { success: false, error: err.message };
    }
  }

  // ==========================================================================
  // DOM / UI INTEGRATION HELPERS
  // ==========================================================================

  // Update UI indicators in the Header and Settings
  function updateUIElements() {
    if (typeof document === 'undefined') return;

    // 1. Supabase Status Badge in Header (Read-Only)
    const statusPill = document.getElementById('supabase-status-pill');
    const statusDot = document.getElementById('supabase-status-dot');
    const statusLabel = document.getElementById('supabase-status-label');

    if (statusPill && statusDot && statusLabel) {
      const STATUS = {
        connected: ['ok', 'Synced', 'Supabase cloud connected'],
        syncing: ['busy', 'Syncing', 'Synchronising with Supabase'],
        connecting: ['busy', 'Connecting', 'Connecting to Supabase cloud'],
        error: ['bad', 'Offline', 'Supabase cloud is unreachable. Changes stay on this device until it reconnects.']
      };
      const st = STATUS[state.status] || ['local', 'Local mode', 'Running in local storage mode'];
      if (typeof statusPill.setAttribute === 'function') statusPill.setAttribute('data-state', st[0]);
      statusLabel.textContent = st[1];
      statusPill.title = st[2];
      statusDot.className = 'sync-dot';
    }

    // 2. Active User Role Indicator in Header
    const roleIndicator = document.getElementById('header-role-indicator');
    const roleDot = document.getElementById('header-role-dot');
    const roleText = document.getElementById('header-role-text');
    const userEmailText = document.getElementById('header-user-email');

    const role = state.currentRole || 'SUPER ADMIN';
    const roleCfg = ROLE_CONFIGS[role] || ROLE_CONFIGS['SUPER ADMIN'];

    if (roleDot) roleDot.className = `w-2.5 h-2.5 rounded-full ${roleCfg.bg}`;
    if (roleText) roleText.textContent = roleDisplayName(role);
    if (userEmailText) {
      userEmailText.textContent = state.currentUser ? (state.currentUser.fullName || state.currentUser.email) : 'Lab operator';
    }
    if (roleIndicator) {
      roleIndicator.title = `Active Role: ${roleDisplayName(role)} • Click to switch profile / sign out`;
    }

    // Active Profile labels in Sidebar and Mobile Drawer
    const sideRoleEl = document.getElementById('sidebar-user-role');
    const mobRoleEl = document.getElementById('mobile-drawer-user-role');
    const roleTitles = {
      'SUPER ADMIN': 'HALLMARK CENTER • Lab Superintendent',
      'ADMIN': 'ADMIN • Operations Manager',
      'ASSAY CENTER RECEIVE': 'ASSAY CENTER RECEIVE • Intake Operator',
      'CENTER IMAGE': 'CENTER IMAGE • Image Verification Operator',
      'RECEIVE BATCH': 'RECEIVE BATCH • Batch Intake Operator',
      'TAG GENERATION': 'TAG GENERATION • Tagging Operator',
      'BILL GENERATION': 'BILL GENERATION • Billing Operator',
      'DELIVERY': 'DELIVERY • Delivery Verification Operator',
      'DELIVERY (ASSAY CENTER)': 'DELIVERY (ASSAY CENTER) • Final Verification Operator',
      'PAYMENT': 'PAYMENT • Cashier & Accounts'
    };
    const roleDisplay = roleTitles[role] || `${role} • Lab Staff`;
    if (sideRoleEl) sideRoleEl.textContent = roleDisplay;
    if (mobRoleEl) mobRoleEl.textContent = roleDisplay;

    const sideNameEl = document.getElementById('sidebar-user-name');
    const mobNameEl = document.getElementById('mobile-drawer-user-name');
    const userName = state.currentUser ? (state.currentUser.fullName || state.currentUser.email) : 'Lab operator';
    if (sideNameEl) sideNameEl.textContent = userName;
    if (mobNameEl) mobNameEl.textContent = userName;

    if (typeof window !== 'undefined' && typeof window.applyRolePermissions === 'function') {
      window.applyRolePermissions(role);
    }

    // 3. Settings Form Inputs (if present) - masked for security so no DOM element exposes credentials
    const settingsUrl = document.getElementById('supabase-config-url');
    const settingsKey = document.getElementById('supabase-config-key');
    const settingsAutoSync = document.getElementById('supabase-config-autosync');
    const settingsStatusBadge = document.getElementById('supabase-settings-status-badge');

    if (settingsUrl) settingsUrl.value = '•••••••••••••••• (Managed in Vercel)';
    if (settingsKey) settingsKey.value = '•••••••••••••••• (Managed in Vercel)';
    if (settingsAutoSync) settingsAutoSync.checked = state.autoSync;
    if (settingsStatusBadge) {
      settingsStatusBadge.textContent = state.statusMessage || state.status.toUpperCase();
      if (state.status === 'connected') settingsStatusBadge.className = 'font-data-mono text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-300';
      else if (state.status === 'error') settingsStatusBadge.className = 'font-data-mono text-xs px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold border border-rose-300';
      else settingsStatusBadge.className = 'font-data-mono text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold border border-slate-300';
    }
  }

  // Subscribe to status & auth events
  function subscribe(callback) {
    if (typeof callback === 'function') {
      state.listeners.push(callback);
    }
    return function unsubscribe() {
      state.listeners = state.listeners.filter(fn => fn !== callback);
    };
  }

  // Attempt to load Vercel Environment Variables via /api/config
  let configLoadPromise = null;
  let cachedVercelConfig = null;

  async function loadVercelEnvConfig(forceRefresh = false) {
    if (!forceRefresh && cachedVercelConfig) return cachedVercelConfig;
    if (!forceRefresh && configLoadPromise) return configLoadPromise;
    // Settings handed over by the sign-in page: use them instead of asking the server again.
    if (!forceRefresh && handedOffConfig) {
      const cfg = handedOffConfig;
      handedOffConfig = null;
      const url = cfg.mainSupabaseUrl || cfg.supabaseUrl || '';
      const key = cfg.mainSupabaseAnonKey || cfg.supabaseAnonKey || '';
      if (url && key) {
        cachedVercelConfig = cfg;
        if (cfg.projects && typeof cfg.projects === 'object') {
          state.projectStatus = Object.assign({}, state.projectStatus, cfg.projects);
        } else {
          state.projectStatus.main = true;
        }
        state.url = url;
        state.anonKey = key;
        if (!state.client) init();
        return cfg;
      }
    }

    configLoadPromise = (async () => {
      try {
        // Proactively purge any sensitive credentials from localStorage
        storage.remove('supabase_url');
        storage.remove('supabase_anon_key');

        if (typeof fetch === 'function' && typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http')) {
          const res = await fetch('/api/config');
          if (res.ok) {
            const cfg = await res.json();
            cachedVercelConfig = cfg;
            const resolvedUrl = cfg.mainSupabaseUrl || cfg.supabaseUrl || '';
            const resolvedKey = cfg.mainSupabaseAnonKey || cfg.supabaseAnonKey || '';
            if (cfg.projects && typeof cfg.projects === 'object') {
              state.projectStatus = Object.assign({}, state.projectStatus, cfg.projects);
            } else if (resolvedUrl && resolvedKey) {
              state.projectStatus.main = true;
            }
            if (resolvedUrl && resolvedKey) {
              const hasChanged = state.url !== resolvedUrl || state.anonKey !== resolvedKey;
              state.url = resolvedUrl;
              state.anonKey = resolvedKey;
              // Kept strictly in runtime memory, never written to localStorage
              if (hasChanged || !state.client) {
                init();
              }
            }
            return cfg;
          }
        }
      } catch (e) {}
      finally {
        configLoadPromise = null;
      }
      return null;
    })();
    return configLoadPromise;
  }

  // ==========================================================================
  // SECURE MULTI-PROJECT WORKFLOW API CLIENT (/api/*)
  // ==========================================================================

  // Generate UUID v4 idempotency key (or prefixed key) to prevent duplicate stage submissions
  function generateIdempotencyKey(prefix) {
    let uuid = '';
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        uuid = crypto.randomUUID();
      } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      }
    } catch (e) {}
    if (!uuid) {
      uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }
    return prefix ? `${prefix}-${uuid}` : uuid;
  }

  // Resolve current Supabase JWT access token (refreshing from client session if needed)
  async function resolveAccessToken() {
    if (state.accessToken) return state.accessToken;
    if (state.client && state.client.auth && typeof state.client.auth.getSession === 'function') {
      try {
        const { data, error } = await state.client.auth.getSession();
        if (!error && data && data.session && data.session.access_token) {
          state.accessToken = data.session.access_token;
          return state.accessToken;
        }
      } catch (e) {}
    }
    return null;
  }

  // Get current session info
  async function getSession() {
    if (!state.client && typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http')) {
      try {
        await loadVercelEnvConfig();
      } catch (e) {}
    }
    if (state.client && state.client.auth && typeof state.client.auth.getSession === 'function') {
      try {
        const res = await state.client.auth.getSession();
        if (res && res.data && res.data.session) {
          if (res.data.session.access_token) {
            state.accessToken = res.data.session.access_token;
          }
          if (res.data.session.user && !state.currentUser) {
            await applyUserSession(res.data.session.user, res.data.session);
          }
        }
        return res;
      } catch (err) {
        return { data: { session: null }, error: err };
      }
    }
    return {
      data: {
        session: state.currentUser ? { user: state.currentUser, access_token: state.accessToken } : null
      },
      error: null
    };
  }

  // Internal authenticated fetch wrapper for /api/* backend endpoints
  async function apiRequest(method, endpoint, body, options = {}) {
    if (typeof fetch !== 'function') {
      return { success: false, offline: true, error: 'Fetch API unavailable in this environment.' };
    }

    const token = await resolveAccessToken();
    const headers = Object.assign({}, options.headers || {});
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const staffPass = getStaffSession();
    if (staffPass) {
      headers['X-Staff-Session'] = staffPass;
    }
    headers['X-Device-Key'] = deviceKey();

    let requestBody = body;
    if (body && typeof body === 'object' && !(typeof FormData !== 'undefined' && body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      const payloadCopy = Object.assign({}, body);
      if (options.requireIdempotency && !payloadCopy.idempotency_key) {
        payloadCopy.idempotency_key = generateIdempotencyKey(options.idempotencyPrefix || '');
      }
      requestBody = JSON.stringify(payloadCopy);
    }

    // A request that hangs (weak internet, a stuck connection) gives up after timeoutMs,
    // so it never holds back the updates that come after it.
    const controller = options.timeoutMs && typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), options.timeoutMs) : null;
    try {
      const res = await fetch(endpoint, {
        method: method,
        headers: headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : requestBody,
        signal: controller ? controller.signal : undefined
      });

      let data = null;
      try {
        data = await res.json();
      } catch (parseErr) {
        data = null;
      }

      if (!res.ok) {
        // Scheduled maintenance (after "Erase all data"): staff are signed out at once
        if (res.status === 403 && data && data.code === 'MAINTENANCE' &&
            typeof window !== 'undefined' && typeof window.signOut === 'function' && !window.__ssrLabClosedOut) {
          window.__ssrLabClosedOut = true;
          try { sessionStorage.setItem('ssr_signout_reason', 'maintenance'); } catch (e) {}
          window.signOut();
        }
        if (res.status === 403 && data && data.code === 'LAB_CLOSED' &&
            typeof window !== 'undefined' && typeof window.signOut === 'function' && !window.__ssrLabClosedOut) {
          // Inside the app: working hours were closed by the super admin.
          window.__ssrLabClosedOut = true;
          try { sessionStorage.setItem('ssr_signout_reason', 'closed'); } catch (e) {}
          window.signOut();
        }
        return {
          success: false,
          status: res.status,
          error: (data && (data.error || data.message)) || `Request failed with HTTP ${res.status}`,
          data: data
        };
      }

      if (data && typeof data === 'object') {
        return Object.assign({ success: data.success !== undefined ? data.success : true }, data);
      }
      return { success: true, data: data };
    } catch (err) {
      const timedOut = Boolean(controller && controller.signal.aborted);
      return {
        success: false,
        offline: true,
        timedOut,
        error: timedOut ? 'The cloud took too long to answer' : (err && err.message ? err.message : 'Network request failed')
      };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // Query GET /api/config (reusing cached config unless forceRefresh=true)
  async function getProjectStatus(forceRefresh = false) {
    const cfg = (!forceRefresh && cachedVercelConfig)
      ? cachedVercelConfig
      : await (forceRefresh ? loadVercelEnvConfig(true) : (configLoadPromise || apiRequest('GET', '/api/config')));
    const res = cfg && cfg.success !== undefined ? cfg : (cfg ? Object.assign({ success: true }, cfg) : null);
    if (res && res.success) {
      if (res.projects && typeof res.projects === 'object') {
        state.projectStatus = Object.assign({}, state.projectStatus, res.projects);
      } else {
        state.projectStatus.main = Boolean(res.configured || (res.mainSupabaseUrl && res.mainSupabaseAnonKey) || (res.supabaseUrl && res.supabaseAnonKey));
      }
      return {
        success: true,
        configured: Boolean(res.configured),
        projects: Object.assign({}, state.projectStatus),
        mainSupabaseUrl: res.mainSupabaseUrl || res.supabaseUrl || '',
        mainSupabaseAnonKey: res.mainSupabaseAnonKey || res.supabaseAnonKey || ''
      };
    }
    return {
      success: false,
      configured: isConfigured(),
      projects: Object.assign({}, state.projectStatus),
      error: res ? res.error : 'Unable to fetch /api/config'
    };
  }

  // Any stage endpoint (the save queue in the app uses this)
  const STAGE_URLS = {
    'assay-receive': '/api/stages/assay-receive',
    'center-image': '/api/stages/center-image',
    'receive-batch': '/api/stages/receive-batch',
    'tag-generation': '/api/stages/tag-generation',
    'bill-generation': '/api/stages/bill-generation',
    'delivery': '/api/stages/delivery',
    'delivery-assay': '/api/stages/delivery-assay'
  };
  async function postStage(endpoint, body) {
    const url = STAGE_URLS[endpoint];
    if (!url) return { success: false, status: 400, error: 'Unknown stage: ' + endpoint };
    return apiRequest('POST', url, body || {});
  }

  // Everything the screens need (since: only what changed after that time)
  async function fetchBootstrapData(since) {
    return apiRequest('GET', '/api/stages/bootstrap' + (since ? '?since=' + encodeURIComponent(since) : ''), null, { timeoutMs: since ? 20000 : 40000 });
  }

  // ==========================================================================
  // MANY DEVICES AT ONCE
  // ==========================================================================

  // This device's own key (kept in the browser). Batch locks belong to a device, so two
  // employees signed in on the same role account still see each other's locks.
  function deviceKey() {
    let key = '';
    try { key = localStorage.getItem('ssr_device_key') || ''; } catch (e) {}
    if (!/^[A-Za-z0-9-]{16,80}$/.test(key)) {
      key = 'dev-' + generateIdempotencyKey('').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
      try { localStorage.setItem('ssr_device_key', key); } catch (e) {}
    }
    return key;
  }

  // Take (or keep) this device's lock on a batch at a stage, or give it back.
  // -> { ok: true } | { ok: false, employeeName } | { ok: true, unknown: true } when it could not be checked
  async function claimBatch(workflowId, stage, release) {
    if (!state.client || typeof state.client.rpc !== 'function' || !workflowId) return { ok: true, unknown: true };
    try {
      // Never wait long for a lock: no answer in 3 seconds counts as "could not check"
      const answer = state.client.rpc('claim_batch', {
        p_workflow_id: workflowId,
        p_stage: stage,
        p_holder: deviceKey(),
        p_seconds: 180,
        p_release: Boolean(release)
      });
      const tooSlow = new Promise(resolve => setTimeout(() => resolve({ data: null, error: { message: 'timeout' } }), 3000));
      const { data, error } = await Promise.race([answer, tooSlow]);
      if (error || !data) return { ok: true, unknown: true };
      return data.ok ? { ok: true } : { ok: false, employeeName: data.employeeName || 'Another employee', expiresAt: data.expiresAt };
    } catch (e) {
      return { ok: true, unknown: true };
    }
  }

  // Live updates: the cloud tells this device the moment a batch, a tray or a lock changes.
  // Two ways, so one always gets through:
  //  - "ssr-live": a message the app's server (and every device) sends after each save
  //  - database changes, for the batch rows, trays and locks
  // handlers: { onBatchChange(info), onLockChange({ workflowId, stage, employeeName, expiresAt, removed }), onStatus(connected) }
  // Returns false while the cloud connection is not ready yet (call again later).
  const LIVE_TOPIC = 'ssr-live';
  let liveChannel = null;
  let liveBroadcast = null;
  function subscribeLiveChanges(handlers) {
    const h = handlers || {};
    if (!state.client || typeof state.client.channel !== 'function') return false;
    try {
      if (liveChannel) state.client.removeChannel(liveChannel);
      if (liveBroadcast) state.client.removeChannel(liveBroadcast);
      let up = { broadcast: false, changes: false };
      const report = () => { if (h.onStatus) h.onStatus(up.broadcast || up.changes, up); };
      liveBroadcast = state.client
        .channel(LIVE_TOPIC, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'changed' }, (msg) => { if (h.onBatchChange) h.onBatchChange((msg && msg.payload) || {}); })
        .on('broadcast', { event: 'lock' }, (msg) => { if (h.onLockChange && msg && msg.payload) h.onLockChange(msg.payload); })
        .subscribe((status) => { up.broadcast = status === 'SUBSCRIBED'; report(); });
      liveChannel = state.client
        .channel('ssr-db-' + deviceKey().slice(-8))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ssr_workflows' }, (msg) => {
          if (h.onBatchChange) h.onBatchChange((msg && (msg.new || msg.old)) || {});
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ssr_tray_spaces' }, () => { if (h.onBatchChange) h.onBatchChange({}); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ssr_vault_trays' }, () => { if (h.onBatchChange) h.onBatchChange({}); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ssr_batch_locks' }, (msg) => {
          if (!h.onLockChange || !msg) return;
          const row = (msg.eventType === 'DELETE' ? msg.old : msg.new) || {};
          h.onLockChange({
            workflowId: row.workflow_id,
            stage: row.stage,
            employeeName: row.employee_name,
            expiresAt: row.expires_at,
            removed: msg.eventType === 'DELETE'
          });
        })
        .subscribe((status) => { up.changes = status === 'SUBSCRIBED'; report(); });
      return true;
    } catch (e) {
      if (h.onStatus) h.onStatus(false, {});
      return false;
    }
  }

  // Tells every other open device that something changed (they then fetch it).
  // Only ids go out, never customer details.
  function announceChange(event, payload) {
    try {
      if (liveBroadcast && typeof liveBroadcast.send === 'function') {
        liveBroadcast.send({ type: 'broadcast', event: event || 'changed', payload: payload || {} });
      }
    } catch (e) {}
  }

  // The whole batch history, kept in this browser's large storage (IndexedDB), so every past
  // batch shows the moment the app opens. One record per signed-in account. Cleared on sign-out.
  const HISTORY_DB = 'ssr-history';
  const HISTORY_STORE = 'snapshots';
  let historyDbPromise = null;
  function openHistoryDb() {
    if (historyDbPromise) return historyDbPromise;
    historyDbPromise = new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') return resolve(null);
        const req = indexedDB.open(HISTORY_DB, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(HISTORY_STORE)) req.result.createObjectStore(HISTORY_STORE); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return historyDbPromise;
  }
  function historyTx(mode, work) {
    return openHistoryDb().then((db) => new Promise((resolve) => {
      if (!db) return resolve(null);
      try {
        const tx = db.transaction(HISTORY_STORE, mode);
        const out = work(tx.objectStore(HISTORY_STORE));
        tx.oncomplete = () => resolve(out && 'result' in out ? out.result : true);
        tx.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch (e) { resolve(null); }
    }));
  }
  const historyStore = {
    get: (key) => historyTx('readonly', (s) => s.get(key)),
    put: (key, value) => historyTx('readwrite', (s) => { s.put(value, key); }),
    clearAll: () => historyTx('readwrite', (s) => { s.clear(); })
  };
  // Removes every saved copy of the batches from this browser (sign-out, erase all data)
  function clearSavedHistory() {
    try {
      if (typeof localStorage !== 'undefined') {
        Object.keys(localStorage).forEach(k => { if (k && k.startsWith('ssr_live_cloud_cache_')) localStorage.removeItem(k); });
      }
    } catch (_) {}
    return historyStore.clearAll();
  }

  // Saves that could not reach the cloud yet wait here (in this browser), so nothing is lost
  // when the internet drops, the page is refreshed or the computer restarts.
  const OUTBOX_DB = 'ssr-outbox';
  const OUTBOX_STORE = 'jobs';
  const memoryOutbox = new Map();
  function openOutboxDb() {
    return new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') return resolve(null);
        const req = indexedDB.open(OUTBOX_DB, 1);
        req.onupgradeneeded = () => { req.result.createObjectStore(OUTBOX_STORE, { keyPath: 'id' }); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  async function outboxDo(mode, fn) {
    const db = await openOutboxDb();
    if (!db) return fn(null);
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(OUTBOX_STORE, mode);
        const out = fn(tx.objectStore(OUTBOX_STORE));
        tx.oncomplete = () => { db.close(); resolve(out && out.result !== undefined ? out.result : out); };
        tx.onerror = () => { db.close(); resolve(null); };
      } catch (e) { resolve(fn(null)); }
    });
  }
  const outbox = {
    async put(job) {
      memoryOutbox.set(job.id, job);
      await outboxDo('readwrite', (s) => s && s.put(job));
      return job;
    },
    async remove(id) {
      memoryOutbox.delete(id);
      await outboxDo('readwrite', (s) => s && s.delete(id));
    },
    async list() {
      const stored = await outboxDo('readonly', (s) => (s ? s.getAll() : null));
      const all = new Map(memoryOutbox);
      if (Array.isArray(stored)) stored.forEach((j) => { if (j && j.id) all.set(j.id, j); });
      return [...all.values()].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    }
  };



  // Stage 1: ASSAY CENTER RECEIVE (Supabase 01 + Main Workflow Creation)
  async function submitAssayReceive(payload) {
    return apiRequest('POST', '/api/stages/assay-receive', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'assay-receive'
    });
  }

  async function fetchAssayReceiveRecords() {
    return apiRequest('GET', '/api/stages/assay-receive');
  }

  // Stage 2: CENTER IMAGE (Supabase 02)
  async function fetchCenterImageQueue() {
    return apiRequest('GET', '/api/stages/center-image');
  }

  async function submitCenterImageVerification(payload) {
    return apiRequest('POST', '/api/stages/center-image', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'center-image'
    });
  }

  async function uploadCenterImageCapture(payload) {
    return apiRequest('POST', '/api/stages/center-image', Object.assign({ action: 'UPLOAD_CAPTURE' }, payload || {}));
  }

  // Stage 3: RECEIVE BATCH (Main Supabase)
  async function fetchReceiveBatchQueue() {
    return apiRequest('GET', '/api/stages/receive-batch');
  }

  // Is this job number used by another batch already? -> { used, jobNumber, customer }
  async function checkJobNumber(payload) {
    const answer = apiRequest('POST', '/api/stages/receive-batch', Object.assign({ action: 'CHECK_JOB_NUMBER' }, payload || {}));
    const tooSlow = new Promise(resolve => setTimeout(() => resolve({ success: false, offline: true }), 6000));
    return Promise.race([answer, tooSlow]);
  }

  async function submitReceiveBatch(payload) {
    return apiRequest('POST', '/api/stages/receive-batch', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'receive-batch'
    });
  }

  // Stage 4: TAG GENERATION (Main Supabase)
  async function fetchTagGenerationQueue() {
    return apiRequest('GET', '/api/stages/tag-generation');
  }

  async function submitTagGeneration(payload) {
    return apiRequest('POST', '/api/stages/tag-generation', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'tag-generation'
    });
  }

  // Stage 5: BILL GENERATION (Main Supabase)
  async function fetchBillGenerationQueue() {
    return apiRequest('GET', '/api/stages/bill-generation');
  }

  async function submitBillGeneration(payload) {
    return apiRequest('POST', '/api/stages/bill-generation', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'bill-generation'
    });
  }

  // Stage 6: DELIVERY (Supabase 03)
  async function fetchDeliveryQueue() {
    return apiRequest('GET', '/api/stages/delivery');
  }

  async function submitDeliveryVerification(payload) {
    return apiRequest('POST', '/api/stages/delivery', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'delivery'
    });
  }

  // Stage 7: DELIVERY (ASSAY CENTER) (Supabase 04)
  async function fetchDeliveryAssayQueue() {
    return apiRequest('GET', '/api/stages/delivery-assay');
  }

  async function submitDeliveryAssayVerification(payload) {
    return apiRequest('POST', '/api/stages/delivery-assay', payload || {}, {
      requireIdempotency: true,
      idempotencyPrefix: 'delivery-assay'
    });
  }

  // Secure Signed Image URL Retrieval (cross-project without exposing secret keys)
  async function getSignedImageUrl(project, path, workflowId) {
    return apiRequest('POST', '/api/images/signed-url', {
      project: project,
      path: path,
      workflowId: workflowId
    });
  }

  // Central Administrative Workflow Monitor & Outbox Retry
  async function fetchWorkflowMonitor(params) {
    let url = '/api/admin/workflows';
    if (params && typeof params === 'object') {
      const qs = new URLSearchParams();
      Object.keys(params).forEach(k => {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
          qs.set(k, String(params[k]));
        }
      });
      const str = qs.toString();
      if (str) url += `?${str}`;
    }
    return apiRequest('GET', url);
  }

  async function retrySyncOutbox(outboxId) {
    return apiRequest('POST', '/api/admin/workflows', {
      action: 'retry',
      outboxId: outboxId
    });
  }

  // Auto-initialize if running in browser
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      loadVercelEnvConfig();
      init();
    }, 100);
  }

  // Public Interface
  return {
    state,
    config: state,
    LAB_ROLES,
    ROLE_CONFIGS,
    init,
    isConfigured,
    getClient,
    saveConfig,
    loadVercelEnvConfig,
    testConnection,
    signIn,
    signInWithOAuth,
    signUp,
    signOut,
    getSession,
    handOffSession,
    getPhotoUrl,
    resolvePhotosIn,
    roleDisplayName,
    isStoredPhoto,
    parsePhotoSource,
    requestSignInCode,
    verifySignInCode,
    getEmployeeId,
    getEmployeeName,
    getStaffSession,
    isEmployeeSuperAdmin,
    setEmployeeId,
    cancelSignIn,
    lookupEmployee,
    listEmployeeNames,
    assignIntakeNumbers,
    uploadAssayReceiveImage,
    listEmployees,
    addEmployee,
    updateEmployee,
    listRemovals,
    requestRemoval,
    decideRemoval,
    removeEmployee,
    getLabHours,
    getCodeChannels,
    setCodeChannel,
    setLabHours,
    eraseAllData,
    getLabStatus,
    isValidEmployeeId,
    getAccessToken: () => state.accessToken,
    getCurrentUser: () => state.currentUser,
    getCurrentRole: () => state.currentRole,
    getRole: () => state.currentRole,
    getProjectStatus,
    fetchBootstrapData,
    historyStore,
    clearSavedHistory,
    deviceKey,
    postStage,
    saveVaultTray,
    removeVaultTray,
    listPrintStationsAdmin,
    printStationAdmin,
    removePrintStation,
    listPrintStations,
    listFireSheetJobs,
    saveFireSheet,
    sendToPrintStation,
    printJobStatus,
    printQueue,
    cancelPrintJob,
    claimBatch,
    subscribeLiveChanges,
    announceChange,
    outbox,
    generateIdempotencyKey,
    fetchAssayReceiveRecords,
    submitAssayReceive,
    fetchCenterImageQueue,
    submitCenterImageVerification,
    uploadCenterImageCapture,
    fetchReceiveBatchQueue,
    checkJobNumber,
    submitReceiveBatch,
    fetchTagGenerationQueue,
    submitTagGeneration,
    fetchBillGenerationQueue,
    submitBillGeneration,
    fetchDeliveryQueue,
    submitDeliveryVerification,
    fetchDeliveryAssayQueue,
    submitDeliveryAssayVerification,
    getSignedImageUrl,
    fetchWorkflowMonitor,
    retrySyncOutbox,
    uploadJewelleryPhoto,
    syncCustomer,
    syncBatch,
    syncBill,
    syncDelivery,
    syncSettings,
    pushAllData,
    pullAllData,
    subscribe,
    updateUIElements,
    dataUrlToBlob
  };
});
