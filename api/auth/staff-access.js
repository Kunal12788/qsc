// api/auth/staff-access.js
// Records which employee signed in to a (possibly shared) work account.
// Called by the sign-in page right after the emailed one-time code is confirmed.
// Rows go to public.staff_access_log in the main project; the table is append-only.

const {
  setCorsHeaders,
  authenticateAndAuthorize,
  sanitizeString
} = require('../_lib/auth');

const EMPLOYEE_ID_PATTERN = /^[A-Z0-9][A-Z0-9._/-]{1,31}$/;
// The record must belong to a sign-in that just happened, not an old session.
const MAX_SIGN_IN_AGE_MS = 10 * 60 * 1000;

function normalizeEmployeeId(value) {
  return String(value == null ? '' : value).trim().toUpperCase().replace(/\s+/g, '');
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await authenticateAndAuthorize(req, res, 'staff-access', { maxRequests: 30 });
  if (!auth.ok) return;

  const body = req.body || {};
  const employeeId = normalizeEmployeeId(body.employeeId);
  if (!EMPLOYEE_ID_PATTERN.test(employeeId)) {
    return res.status(400).json({
      error: 'Employee ID must be 2 to 32 letters, numbers, dots, dashes or slashes.',
      code: 'INVALID_EMPLOYEE_ID'
    });
  }

  const lastSignIn = auth.user.last_sign_in_at ? Date.parse(auth.user.last_sign_in_at) : NaN;
  if (!Number.isFinite(lastSignIn) || Date.now() - lastSignIn > MAX_SIGN_IN_AGE_MS) {
    return res.status(409).json({
      error: 'This record must be made right after signing in.',
      code: 'STALE_SIGN_IN'
    });
  }

  const fwd = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']);
  const ip = typeof fwd === 'string' && fwd.trim()
    ? fwd.split(',')[0].trim()
    : ((req.socket && req.socket.remoteAddress) || '');

  const row = {
    user_id: auth.user.id,
    account_email: auth.user.email || (auth.profile && auth.profile.email) || '',
    role: auth.role,
    employee_id: employeeId,
    ip_address: sanitizeString(ip, 64),
    user_agent: sanitizeString((req.headers && req.headers['user-agent']) || '', 400),
    signed_in_at: new Date(lastSignIn).toISOString()
  };

  const { data, error } = await auth.mainClient
    .from('staff_access_log')
    .insert(row)
    .select('id, recorded_at')
    .single();

  if (error) {
    console.error('staff-access insert failed:', error.message);
    return res.status(500).json({ error: 'Could not record this sign-in.', code: 'RECORD_FAILED' });
  }

  return res.status(201).json({ ok: true, id: data.id, recordedAt: data.recorded_at });
};
