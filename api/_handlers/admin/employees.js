// api/admin/employees.js
// Super admin only: the employees who may sign in, and where each one's sign-in code is
// sent: their WhatsApp number (when WhatsApp is set up on the server), else their personal email.
// GET    -> { employees: [...], recent: [...last 50 sign-ins] }
// POST   { employeeId, fullName, personalEmail, whatsappNumber? }       -> add
//        (whatsappNumber: '' or null clears it; needs migration 17)
// PATCH  { employeeId, newEmployeeId?, fullName?, personalEmail?, active? } -> change, rename,
//                                                                           suspend (active:false) or allow again
// DELETE { employeeId }                                                  -> remove for good
// Suspending, renaming or removing takes effect on the employee's next request
// (authenticateAndAuthorize checks staff_employees every time). Past sign-in records keep
// the ID that was used at the time.

const { setCorsHeaders, authenticateAndAuthorize, sanitizeString } = require('../../_lib/auth');
const { normalizeEmployeeId, isValidEmployeeId, isValidEmail } = require('../../_lib/staff-session');
const { normalizeWhatsAppNumber, isWhatsAppConfigured } = require('../../_lib/whatsapp');

const OLD_FIELDS = 'employee_id, full_name, personal_email, active, created_at, updated_at';
const FIELDS = OLD_FIELDS + ', whatsapp_number';
const NEEDS_MIGRATION = 'To save WhatsApp numbers, run migration 17 (17_employee_whatsapp_main_supabase.sql) in the main Supabase SQL Editor first.';
function missingColumn(error) {
  return Boolean(error && /whatsapp_number/i.test(error.message || ''));
}
// undefined: not sent; null: clear; '': not a valid number
function readWhatsApp(v) {
  if (v === undefined) return undefined;
  if (v === null || String(v).trim() === '') return null;
  return normalizeWhatsAppNumber(v);
}
const ID_RULE = 'Employee ID can be up to 32 letters or numbers, and - _ . /';

function cleanName(v) {
  return sanitizeString(v, 120).replace(/\s+/g, ' ').trim();
}

function isDuplicate(error) {
  return Boolean(error && (error.code === '23505' || /duplicate|unique/i.test(error.message || '')));
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'manage-employees', { maxRequests: 60 });
  if (!auth.ok) return;
  const db = auth.mainClient;
  const me = auth.employee && auth.employee.id;
  const by = me || auth.user.email || 'super admin';

  if (req.method === 'GET') {
    const list = async () => {
      const r = await db.from('staff_employees').select(FIELDS).order('employee_id', { ascending: true });
      return missingColumn(r.error) ? db.from('staff_employees').select(OLD_FIELDS).order('employee_id', { ascending: true }) : r;
    };
    const [{ data: employees, error }, { data: recent }] = await Promise.all([
      list(),
      db.from('staff_access_log')
        .select('employee_id, employee_name, account_email, role, signed_in_at')
        .order('signed_in_at', { ascending: false })
        .limit(50)
    ]);
    if (error) return res.status(500).json({ error: 'Could not load employees.', code: 'LOAD_FAILED' });
    return res.status(200).json({ employees: employees || [], recent: recent || [], whatsapp: isWhatsAppConfigured() });
  }

  const body = req.body || {};
  const employeeId = normalizeEmployeeId(body.employeeId != null ? body.employeeId : (req.query && req.query.employeeId));
  if (!isValidEmployeeId(employeeId)) {
    return res.status(400).json({ error: ID_RULE, code: 'INVALID_EMPLOYEE_ID' });
  }

  // ---------------------------------------------------------------- add
  if (req.method === 'POST') {
    const fullName = cleanName(body.fullName);
    const personalEmail = String(body.personalEmail || '').trim().toLowerCase();
    if (!fullName) return res.status(400).json({ error: 'Enter the employee’s name.', code: 'INVALID_NAME' });
    if (!isValidEmail(personalEmail)) return res.status(400).json({ error: 'Enter a valid personal email.', code: 'INVALID_EMAIL' });
    const whatsapp = readWhatsApp(body.whatsappNumber);
    if (whatsapp === '') return res.status(400).json({ error: 'Enter a valid WhatsApp number, for example 98300 12345.', code: 'INVALID_WHATSAPP' });
    const row = { employee_id: employeeId, full_name: fullName, personal_email: personalEmail, created_by: by };
    if (whatsapp) row.whatsapp_number = whatsapp;
    const { data, error } = await db.from('staff_employees')
      .insert(row)
      .select(whatsapp ? FIELDS : OLD_FIELDS)
      .single();
    if (missingColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION, code: 'NEEDS_MIGRATION' });
    if (error) {
      const dup = isDuplicate(error);
      return res.status(dup ? 409 : 500).json({
        error: dup ? `Employee ID ${employeeId} is already used.` : 'Could not add the employee.',
        code: dup ? 'DUPLICATE' : 'SAVE_FAILED'
      });
    }
    return res.status(201).json({ employee: data });
  }

  // ---------------------------------------------------------------- remove
  if (req.method === 'DELETE') {
    if (me && me === employeeId) {
      return res.status(400).json({ error: 'You can’t remove your own employee ID while signed in with it.', code: 'SELF_REMOVE' });
    }
    const { data, error } = await db.from('staff_employees')
      .delete()
      .eq('employee_id', employeeId)
      .select('employee_id');
    if (error) return res.status(500).json({ error: 'Could not remove the employee.', code: 'DELETE_FAILED' });
    if (!data || !data.length) return res.status(404).json({ error: `Employee ID ${employeeId} not found.`, code: 'NOT_FOUND' });
    return res.status(200).json({ removed: employeeId });
  }

  // ---------------------------------------------------------------- change
  const changes = { updated_at: new Date().toISOString() };
  if (body.newEmployeeId !== undefined) {
    const newId = normalizeEmployeeId(body.newEmployeeId);
    if (!isValidEmployeeId(newId)) return res.status(400).json({ error: ID_RULE, code: 'INVALID_EMPLOYEE_ID' });
    if (newId !== employeeId) {
      if (me && me === employeeId) {
        return res.status(400).json({ error: 'You can’t change your own employee ID while signed in with it.', code: 'SELF_RENAME' });
      }
      changes.employee_id = newId;
    }
  }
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
  const whatsapp = readWhatsApp(body.whatsappNumber);
  if (whatsapp === '') return res.status(400).json({ error: 'Enter a valid WhatsApp number, for example 98300 12345.', code: 'INVALID_WHATSAPP' });
  if (whatsapp !== undefined) changes.whatsapp_number = whatsapp;
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') return res.status(400).json({ error: 'active must be true or false.', code: 'INVALID_ACTIVE' });
    if (!body.active && me && me === employeeId) {
      return res.status(400).json({ error: 'You can’t suspend your own employee ID.', code: 'SELF_SUSPEND' });
    }
    changes.active = body.active;
  }
  const save = async () => {
    const r = await db.from('staff_employees').update(changes).eq('employee_id', employeeId).select(FIELDS).maybeSingle();
    // Before migration 17: a change that clears the number, or doesn't touch it, still saves
    if (missingColumn(r.error) && !changes.whatsapp_number) {
      delete changes.whatsapp_number;
      return db.from('staff_employees').update(changes).eq('employee_id', employeeId).select(OLD_FIELDS).maybeSingle();
    }
    return r;
  };
  const { data, error } = await save();
  if (missingColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION, code: 'NEEDS_MIGRATION' });
  if (error) {
    const dup = isDuplicate(error);
    return res.status(dup ? 409 : 500).json({
      error: dup ? `Employee ID ${changes.employee_id} is already used.` : 'Could not save the change.',
      code: dup ? 'DUPLICATE' : 'SAVE_FAILED'
    });
  }
  if (!data) return res.status(404).json({ error: `Employee ID ${employeeId} not found.`, code: 'NOT_FOUND' });
  return res.status(200).json({ employee: data, renamedFrom: changes.employee_id ? employeeId : undefined });
};
