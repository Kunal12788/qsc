// api/admin/employees.js
// Super admin only: the list of employees who may sign in, and the personal email
// each one's sign-in code is sent to.
// GET   -> { employees: [...], recent: [...last 50 sign-ins] }
// POST  { employeeId, fullName, personalEmail }            -> add an employee
// PATCH { employeeId, fullName?, personalEmail?, active? } -> change or switch off/on

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString } = require('../_lib/auth');
const { normalizeEmployeeId, isValidEmployeeId, isValidEmail } = require('../_lib/staff-session');

function cleanName(v) {
  return sanitizeString(v, 120).replace(/\s+/g, ' ').trim();
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, PATCH, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST', 'PATCH'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'manage-employees', { maxRequests: 60 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const by = (auth.employee && auth.employee.id) || auth.user.email || 'super admin';

  if (req.method === 'GET') {
    const [{ data: employees, error }, { data: recent }] = await Promise.all([
      db.from('staff_employees')
        .select('employee_id, full_name, personal_email, active, created_at, updated_at')
        .order('employee_id', { ascending: true }),
      db.from('staff_access_log')
        .select('employee_id, employee_name, account_email, role, signed_in_at')
        .order('signed_in_at', { ascending: false })
        .limit(50)
    ]);
    if (error) return res.status(500).json({ error: 'Could not load employees.', code: 'LOAD_FAILED' });
    return res.status(200).json({ employees: employees || [], recent: recent || [] });
  }

  const body = req.body || {};
  const employeeId = normalizeEmployeeId(body.employeeId);
  if (!isValidEmployeeId(employeeId)) {
    return res.status(400).json({ error: 'Employee ID must be 2 to 32 letters, numbers, dots, dashes or slashes.', code: 'INVALID_EMPLOYEE_ID' });
  }

  if (req.method === 'POST') {
    const fullName = cleanName(body.fullName);
    const personalEmail = String(body.personalEmail || '').trim().toLowerCase();
    if (!fullName) return res.status(400).json({ error: 'Enter the employee’s name.', code: 'INVALID_NAME' });
    if (!isValidEmail(personalEmail)) return res.status(400).json({ error: 'Enter a valid personal email.', code: 'INVALID_EMAIL' });
    const { data, error } = await db.from('staff_employees')
      .insert({ employee_id: employeeId, full_name: fullName, personal_email: personalEmail, created_by: by })
      .select('employee_id, full_name, personal_email, active, created_at, updated_at')
      .single();
    if (error) {
      const dup = /duplicate|unique/i.test(error.message || '');
      return res.status(dup ? 409 : 500).json({
        error: dup ? `Employee ID ${employeeId} already exists.` : 'Could not add the employee.',
        code: dup ? 'DUPLICATE' : 'SAVE_FAILED'
      });
    }
    return res.status(201).json({ employee: data });
  }

  // PATCH
  const changes = { updated_at: new Date().toISOString() };
  if (body.fullName !== undefined) {
    const fullName = cleanName(body.fullName);
    if (!fullName) return res.status(400).json({ error: 'Enter the employee’s name.', code: 'INVALID_NAME' });
    changes.full_name = fullName;
  }
  if (body.personalEmail !== undefined) {
    const personalEmail = String(body.personalEmail || '').trim().toLowerCase();
    if (!isValidEmail(personalEmail)) return res.status(400).json({ error: 'Enter a valid personal email.', code: 'INVALID_EMAIL' });
    changes.personal_email = personalEmail;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') return res.status(400).json({ error: 'active must be true or false.', code: 'INVALID_ACTIVE' });
    if (!body.active && auth.employee && auth.employee.id === employeeId) {
      return res.status(400).json({ error: 'You can’t switch off your own employee ID.', code: 'SELF_DEACTIVATE' });
    }
    changes.active = body.active;
  }
  const { data, error } = await db.from('staff_employees')
    .update(changes)
    .eq('employee_id', employeeId)
    .select('employee_id, full_name, personal_email, active, created_at, updated_at')
    .maybeSingle();
  if (error) return res.status(500).json({ error: 'Could not save the change.', code: 'SAVE_FAILED' });
  if (!data) return res.status(404).json({ error: `Employee ID ${employeeId} not found.`, code: 'NOT_FOUND' });
  return res.status(200).json({ employee: data });
};
