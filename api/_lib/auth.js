// api/_lib/auth.js
// Central authentication, role-based authorization, rate limiting, and input validation helpers.

const { getProjectClient } = require('./supabase-clients');
const { getSecret: getStaffSecret, verifyStaffSession } = require('./staff-session');
const { LAB_CLOSED_MESSAGE, MAINTENANCE_MESSAGE, readLabState, isClosedResult, maintenanceUntil } = require('./lab-hours');

// Three sign-in role accounts. A role account only decides which pages can be used; what a
// person may change (super admin / admin / normal employee) is decided by their EMPLOYEE ID.
const MASTER = 'MASTER HALLMARK CENTER';   // every page; super admin employee IDs only
const HALLMARK = 'HALLMARK CENTER';        // the hallmarking steps
const ASSAY_PART = 'ASSAY CENTER PART';    // assay centre receive + delivery (assay centre)
const ALL_ROLES = [MASTER, HALLMARK, ASSAY_PART];

// The old role accounts (before migration 21) count as one of the three, so nobody is
// locked out until the migration renames them.
const LEGACY_ROLES = {
  'SUPER ADMIN': HALLMARK,
  'ADMIN': HALLMARK,
  'CENTER IMAGE': HALLMARK,
  'RECEIVE BATCH': HALLMARK,
  'TAG GENERATION': HALLMARK,
  'BILL GENERATION': HALLMARK,
  'PAYMENT': HALLMARK,
  'DELIVERY': HALLMARK,
  'ASSAY CENTER RECEIVE': ASSAY_PART,
  'DELIVERY (ASSAY CENTER)': ASSAY_PART
};

// designation: who must have signed in (by employee ID) on top of the role account
const STAGE_PERMISSIONS = {
  'assay-receive': [MASTER, ASSAY_PART],
  'center-image': [MASTER, HALLMARK],
  'receive-batch': [MASTER, HALLMARK],
  'tag-generation': [MASTER, HALLMARK],
  'bill-generation': [MASTER, HALLMARK],
  'delivery': [MASTER, HALLMARK],
  'delivery-assay': [MASTER, ASSAY_PART],
  'bootstrap': ALL_ROLES,
  'signed-url': ALL_ROLES,
  'staff-otp': ALL_ROLES,
  // Employees, working hours, sign-in codes, erase all data: MASTER + a super admin employee ID
  'manage-employees': [MASTER],
  // Vault trays, print stations and printers: an admin or super admin employee ID
  'manage-equipment': [MASTER, HALLMARK],
  // Customers: everyone reads; adding / editing / removing is checked by employee ID
  'customers': ALL_ROLES,
  // Removing an entry: admins ask; approving is in MASTER only (checked in the handler)
  'entry-removals': ALL_ROLES,
  'approvals': [MASTER],
  // WhatsApp: sign-in code delivery and the inbox (MASTER, super admin)
  'whatsapp': [MASTER],
  'admin-monitor': [MASTER, HALLMARK],
  'admin-retry-sync': [MASTER, HALLMARK]
};
const DESIGNATION_NEEDED = {
  'manage-employees': 'superAdmin',
  'approvals': 'superAdmin',
  'whatsapp': 'superAdmin',
  'manage-equipment': 'admin'
};

// Simple in-memory rate-limiter (per serverless instance / local server)
const rateLimitStore = new Map();

function getClientIp(req) {
  const fwd = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']);
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkRateLimit(key, { windowMs = 60000, maxRequests = 120 } = {}) {
  const now = Date.now();
  let entry = rateLimitStore.get(key);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + windowMs };
    rateLimitStore.set(key, entry);
  }
  entry.count += 1;

  // Periodic cleanup to avoid unbounded growth
  if (rateLimitStore.size > 5000) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (now >= v.resetAt) rateLimitStore.delete(k);
    }
  }

  return {
    allowed: entry.count <= maxRequests,
    remaining: Math.max(0, maxRequests - entry.count),
    resetAt: entry.resetAt
  };
}

function setCorsHeaders(res, methods = 'GET, POST, OPTIONS') {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Idempotency-Key, X-Staff-Session, X-Device-Key');
  res.setHeader('Content-Type', 'application/json; charset=UTF-8');
}

function isValidUuid(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}

function sanitizeString(value, maxLen = 500) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLen);
}

function requireFields(obj, fields) {
  const missing = [];
  for (const field of fields) {
    const val = obj ? obj[field] : undefined;
    if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
      missing.push(field);
    }
  }
  return missing;
}

function parsePositiveNumber(value, fallback = null) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return n;
}

function parseNonNegativeNumber(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function extractBearerToken(req) {
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (typeof authHeader !== 'string') return '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function normalizeRole(role) {
  const r = typeof role === 'string' ? role.trim().toUpperCase() : '';
  return LEGACY_ROLES[r] || r;
}

function hasRolePermission(role, operationKey) {
  const normalized = normalizeRole(role);
  if (!ALL_ROLES.includes(normalized)) return false;
  const allowed = STAGE_PERMISSIONS[operationKey];
  if (!allowed) return false;
  return allowed.includes(normalized);
}

// Reads the claims of a JWT without checking its signature. Only trusted after getUser()
// has confirmed the token is real (getUser is what proves it).
function jwtClaims(token) {
  try {
    const part = String(token).split('.')[1];
    if (!part) return {};
    const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const claims = JSON.parse(json);
    return claims && typeof claims === 'object' ? claims : {};
  } catch (e) {
    return {};
  }
}

function jwtSubject(token) {
  const sub = jwtClaims(token).sub;
  return typeof sub === 'string' && sub ? sub : null;
}

// The Supabase sign-in session a token belongs to (stays the same when the token refreshes).
function jwtSessionId(token) {
  const sid = jwtClaims(token).session_id;
  return typeof sid === 'string' && sid ? sid : null;
}

async function authenticateAndAuthorize(req, res, operationKey, options = {}) {
  // Limits are per sign-in (one device), not per internet connection: a whole lab shares one
  // connection. The connection itself gets a much higher limit.
  const rateMax = options.maxRequests || 120;
  const ip = getClientIp(req);
  const rawToken = extractBearerToken(req);
  const device = (rawToken && (jwtSessionId(rawToken) || jwtSubject(rawToken))) || '';
  const perDevice = device ? checkRateLimit(`${operationKey}:s:${device}`, { windowMs: 60000, maxRequests: rateMax }) : { allowed: true };
  const perConnection = checkRateLimit(`${operationKey}:ip:${ip}`, { windowMs: 60000, maxRequests: rateMax * (device ? 40 : 1) });
  const rl = !perDevice.allowed ? perDevice : perConnection;
  if (!rl.allowed) {
    res.status(429).json({
      error: 'Too many requests. Please wait before retrying.',
      code: 'RATE_LIMITED',
      resetAt: new Date(rl.resetAt).toISOString()
    });
    return { ok: false };
  }

  const mainConn = getProjectClient('main');
  if (!mainConn.configured || !mainConn.client) {
    res.status(503).json({
      error: 'Main Supabase is not configured on the server.',
      code: 'SUPABASE_NOT_CONFIGURED'
    });
    return { ok: false };
  }

  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Authentication required. Provide Authorization: Bearer <token>.',
      code: 'UNAUTHORIZED'
    });
    return { ok: false };
  }

  // Speed: the token check, the profile and the employee lookups run at the same time.
  // The profile/employee lookups use the user ID *claimed* in the token; their results are
  // only used once getUser has confirmed that ID (otherwise they are looked up again).
  const claimedUserId = jwtSubject(token);
  const wantStaff = !options.allowWithoutStaffSession;
  const rawPass = req.headers && (req.headers['x-staff-session'] || req.headers['X-Staff-Session']);
  const passToken = Array.isArray(rawPass) ? rawPass[0] : rawPass;
  const tokenSessionId = jwtSessionId(token);
  const claimedStaff = wantStaff && claimedUserId && getStaffSecret() ? verifyStaffSession(passToken, claimedUserId, Date.now(), tokenSessionId) : null;
  const profileQuery = (col, val) => mainConn.client
    .from('user_profiles')
    .select('id, email, full_name, role, badge_number, phone')
    .eq(col, val)
    .maybeSingle();
  // is_super_admin comes with migration 18 and is_admin with 19; before them, without
  const employeeQuery = async (empId) => {
    const t = mainConn.client;
    let r = await t.from('staff_employees').select('employee_id, active, is_super_admin, is_admin').eq('employee_id', empId).maybeSingle();
    if (r.error && /is_admin/i.test(r.error.message || '') && !/is_super_admin/i.test(r.error.message || '')) {
      r = await t.from('staff_employees').select('employee_id, active, is_super_admin').eq('employee_id', empId).maybeSingle();
    }
    if (r.error && /is_super_admin/i.test(r.error.message || '')) {
      return t.from('staff_employees').select('employee_id, active').eq('employee_id', empId).maybeSingle();
    }
    return r;
  };
  // Until someone is marked super admin (or before migration 18), the MASTER account itself
  // counts as super admin, so the lab can be set up without being locked out.
  let noBossYet = null;
  const nobodyIsSuperAdmin = async () => {
    if (noBossYet !== null) return noBossYet;
    try {
      const r = await mainConn.client.from('staff_employees').select('employee_id').eq('is_super_admin', true).eq('active', true).limit(1);
      noBossYet = r.error ? true : !(Array.isArray(r.data) && r.data.length);
    } catch (e) { noBossYet = true; }
    return noBossYet;
  };

  const [userRes, earlyProfile, earlyEmployee, labState] = await Promise.all([
    mainConn.client.auth.getUser(token),
    claimedUserId ? profileQuery('id', claimedUserId) : null,
    claimedStaff ? employeeQuery(claimedStaff.emp) : null,
    readLabState(mainConn.client)
  ]);
  const { data: userData, error: authErr } = userRes || {};
  if (authErr || !userData || !userData.user) {
    res.status(401).json({
      error: 'Invalid or expired authentication token.',
      code: 'INVALID_TOKEN'
    });
    return { ok: false };
  }

  const user = userData.user;
  const claimConfirmed = claimedUserId === user.id;
  let profile = null;

  const { data: byId, error: profErr } = (claimConfirmed && earlyProfile) ? earlyProfile : await profileQuery('id', user.id);

  if (!profErr && byId) {
    profile = byId;
  } else if (user.email) {
    const { data: byEmail } = await mainConn.client
      .from('user_profiles')
      .select('id, email, full_name, role, badge_number, phone')
      .eq('email', user.email)
      .maybeSingle();
    if (byEmail) profile = byEmail;
  }

  // The role comes only from the profile, which only the super admin can change.
  // (user_metadata can be edited by the user themselves, so it is never trusted for roles.)
  const resolvedRole = normalizeRole((profile && profile.role) || '');

  if (!resolvedRole || !ALL_ROLES.includes(resolvedRole)) {
    res.status(403).json({
      error: 'User profile has no valid laboratory role assigned.',
      code: 'ROLE_MISSING'
    });
    return { ok: false };
  }

  // Working hours closed, maintenance, and the MASTER account: only super admin EMPLOYEE IDs
  // get in (whatever role account they use). Checked below, once the employee is known.
  const closed = isClosedResult(labState);
  const maintEnd = maintenanceUntil(labState);
  const refuse = (status, body) => { res.status(status).json(body); return { ok: false }; };
  const refuseMaintenance = () => refuse(403, { error: MAINTENANCE_MESSAGE, code: 'MAINTENANCE', until: new Date(maintEnd).toISOString() });
  const refuseClosed = () => refuse(403, { error: LAB_CLOSED_MESSAGE, code: 'LAB_CLOSED' });
  const refuseMaster = () => refuse(403, { error: 'Only a super admin employee ID can sign in to the MASTER HALLMARK CENTER account.', code: 'MASTER_SUPER_ADMIN_ONLY' });
  // Before migration 18 there is no flag: then the MASTER account decides
  const isBossEmployee = (emp) => (emp && emp.is_super_admin !== undefined) ? emp.is_super_admin === true : resolvedRole === MASTER;
  const isAdminEmployee = (emp) => isBossEmployee(emp) || Boolean(emp && emp.is_admin === true);
  // Applies the super-admin-only gates to the employee who is signing in / signed in
  const gate = async (emp) => {
    let boss = isBossEmployee(emp);
    if (!boss && resolvedRole === MASTER && await nobodyIsSuperAdmin()) boss = true;
    if (maintEnd && !boss) return refuseMaintenance();
    if (closed && !boss) return refuseClosed();
    if (resolvedRole === MASTER && !boss) return refuseMaster();
    return null;
  };

  if (operationKey && !hasRolePermission(resolvedRole, operationKey)) {
    res.status(403).json({
      error: `Role "${resolvedRole}" is not authorized for "${operationKey}".`,
      code: 'FORBIDDEN'
    });
    return { ok: false };
  }

  // Shared role accounts: the password alone isn't enough. Every request must also carry the
  // signed pass issued after the employee confirmed the code emailed to them. Only the two
  // sign-in code endpoints run before that pass exists.
  let staff = null;
  let employeeRow = null;
  if (options.allowWithoutStaffSession && (maintEnd || closed || resolvedRole === MASTER)) {
    // Sign-in code steps: the employee ID typed on the sign-in page
    const empId = String(options.employeeId || '').trim().toUpperCase();
    if (!empId) return maintEnd ? refuseMaintenance() : closed ? refuseClosed() : refuseMaster();
    const { data: emp } = await employeeQuery(empId);
    if (!emp || !emp.active) return maintEnd ? refuseMaintenance() : closed ? refuseClosed() : refuseMaster();
    const stop = await gate(emp);
    if (stop) return stop;
    employeeRow = emp;
  }
  if (!options.allowWithoutStaffSession) {
    if (!getStaffSecret()) {
      res.status(503).json({
        error: 'Employee sign-in is not configured on the server (STAFF_SESSION_SECRET).',
        code: 'STAFF_SESSION_NOT_CONFIGURED'
      });
      return { ok: false };
    }
    staff = verifyStaffSession(passToken, user.id, Date.now(), tokenSessionId);
    if (!staff) {
      res.status(401).json({
        error: 'Sign in again with your employee ID and the code from your email.',
        code: 'STAFF_VERIFICATION_REQUIRED'
      });
      return { ok: false };
    }
    // Suspending, removing or renaming an employee takes effect on their very next request.
    const { data: emp, error: empErr } = (claimConfirmed && earlyEmployee && claimedStaff && claimedStaff.emp === staff.emp)
      ? earlyEmployee
      : await employeeQuery(staff.emp);
    if (empErr) {
      res.status(500).json({ error: 'Could not check the employee ID. Try again.', code: 'STAFF_LOOKUP_FAILED' });
      return { ok: false };
    }
    if (!emp || !emp.active) {
      res.status(401).json({
        error: 'Your employee ID has been suspended or changed. Ask the super admin.',
        code: 'STAFF_ACCESS_REVOKED'
      });
      return { ok: false };
    }
    const stop = await gate(emp);
    if (stop) return stop;
    employeeRow = emp;
  }

  // Super admin / admin by employee ID (MASTER counts as super admin until someone is marked)
  let superAdmin = employeeRow ? isBossEmployee(employeeRow) : false;
  if (employeeRow && !superAdmin && resolvedRole === MASTER && await nobodyIsSuperAdmin()) superAdmin = true;
  const admin = superAdmin || (employeeRow ? isAdminEmployee(employeeRow) : false);
  const needed = DESIGNATION_NEEDED[operationKey];
  if (needed && !options.allowWithoutStaffSession) {
    if (needed === 'superAdmin' && !superAdmin) {
      return refuse(403, { error: 'Only a super admin employee ID can do this.', code: 'SUPER_ADMIN_ONLY' });
    }
    if (needed === 'admin' && !admin) {
      return refuse(403, { error: 'Only an admin or super admin employee ID can do this.', code: 'ADMIN_ONLY' });
    }
  }

  return {
    ok: true,
    user,
    profile: profile || { id: user.id, email: user.email, role: resolvedRole, full_name: user.email },
    role: resolvedRole,
    employee: staff ? { id: staff.emp, name: staff.name, superAdmin, admin } : null,
    employeeSuperAdmin: employeeRow ? superAdmin : null,
    employeeAdmin: employeeRow ? admin : null,
    sessionId: tokenSessionId,
    mainClient: mainConn.client
  };
}

module.exports = {
  ROLES: { MASTER, HALLMARK, ASSAY_PART },
  LEGACY_ROLES,
  ALL_ROLES,
  STAGE_PERMISSIONS,
  checkRateLimit,
  setCorsHeaders,
  isValidUuid,
  sanitizeString,
  requireFields,
  parsePositiveNumber,
  parseNonNegativeNumber,
  extractBearerToken,
  normalizeRole,
  hasRolePermission,
  jwtSessionId,
  authenticateAndAuthorize
};
