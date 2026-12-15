// api/_lib/auth.js
// Central authentication, role-based authorization, rate limiting, and input validation helpers.

const { getProjectClient } = require('./supabase-clients');
const { getSecret: getStaffSecret, verifyStaffSession } = require('./staff-session');
const { LAB_CLOSED_MESSAGE, MAINTENANCE_MESSAGE, readLabState, isClosedResult, maintenanceUntil } = require('./lab-hours');

const ALL_ROLES = [
  'SUPER ADMIN',
  'ADMIN',
  'ASSAY CENTER RECEIVE',
  'CENTER IMAGE',
  'RECEIVE BATCH',
  'TAG GENERATION',
  'BILL GENERATION',
  'PAYMENT',
  'DELIVERY',
  'DELIVERY (ASSAY CENTER)'
];

const STAGE_PERMISSIONS = {
  'assay-receive': ['SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE'],
  'center-image': ['SUPER ADMIN', 'ADMIN', 'CENTER IMAGE'],
  'receive-batch': ['SUPER ADMIN', 'ADMIN', 'RECEIVE BATCH'],
  'tag-generation': ['SUPER ADMIN', 'ADMIN', 'TAG GENERATION'],
  'bill-generation': ['SUPER ADMIN', 'ADMIN', 'BILL GENERATION', 'PAYMENT'],
  'delivery': ['SUPER ADMIN', 'ADMIN', 'DELIVERY'],
  'delivery-assay': ['SUPER ADMIN', 'ADMIN', 'DELIVERY (ASSAY CENTER)'],
  'bootstrap': ALL_ROLES,
  'signed-url': ALL_ROLES,
  'staff-otp': ALL_ROLES,
  'manage-employees': ['SUPER ADMIN'],
  // Removing an entry: decided by the employee (admin / super admin), whatever role email
  'entry-removals': ALL_ROLES,
  'admin-monitor': ['SUPER ADMIN', 'ADMIN'],
  'admin-retry-sync': ['SUPER ADMIN', 'ADMIN']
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
  return typeof role === 'string' ? role.trim().toUpperCase() : '';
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
  // is_super_admin comes with migration 18; before it, the employee is read without it
  const employeeQuery = async (empId) => {
    const r = await mainConn.client.from('staff_employees').select('employee_id, active, is_super_admin').eq('employee_id', empId).maybeSingle();
    if (r.error && /is_super_admin/i.test(r.error.message || '')) {
      return mainConn.client.from('staff_employees').select('employee_id, active').eq('employee_id', empId).maybeSingle();
    }
    return r;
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

  // Working hours: when the super admin has closed the lab, only the super admin gets in
  // (this also refuses sign-in codes, which go through here).
  if (resolvedRole !== 'SUPER ADMIN' && isClosedResult(labState)) {
    res.status(403).json({ error: LAB_CLOSED_MESSAGE, code: 'LAB_CLOSED' });
    return { ok: false };
  }
  // Maintenance (after "Erase all data"): only super admins get in until it ends. Who is a
  // super admin is decided by the EMPLOYEE ID (staff_employees.is_super_admin), not by the
  // role email; that is checked below, once the employee is known.
  const maintEnd = maintenanceUntil(labState);
  const refuseMaintenance = () => {
    res.status(403).json({ error: MAINTENANCE_MESSAGE, code: 'MAINTENANCE', until: new Date(maintEnd).toISOString() });
    return { ok: false };
  };
  // Before migration 18 there is no flag: then the super admin role email decides, as before
  const isBossEmployee = (emp) => (emp && emp.is_super_admin !== undefined) ? emp.is_super_admin === true : resolvedRole === 'SUPER ADMIN';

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
  if (options.allowWithoutStaffSession && maintEnd) {
    // Sign-in code steps: the employee ID typed on the sign-in page
    const empId = String(options.employeeId || '').trim().toUpperCase();
    if (!empId) return refuseMaintenance();
    const { data: emp } = await employeeQuery(empId);
    if (!emp || !emp.active || !isBossEmployee(emp)) return refuseMaintenance();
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
    if (maintEnd && !isBossEmployee(emp)) return refuseMaintenance();
    employeeRow = emp;
  }

  return {
    ok: true,
    user,
    profile: profile || { id: user.id, email: user.email, role: resolvedRole, full_name: user.email },
    role: resolvedRole,
    employee: staff ? { id: staff.emp, name: staff.name, superAdmin: isBossEmployee(employeeRow) } : null,
    employeeSuperAdmin: employeeRow ? isBossEmployee(employeeRow) : null,
    sessionId: tokenSessionId,
    mainClient: mainConn.client
  };
}

module.exports = {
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
