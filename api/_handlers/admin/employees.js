// api/admin/employees.js
// Super admin only: the employees who may sign in, and where each one's sign-in code is
// sent: their WhatsApp number (when WhatsApp is set up on the server), else their personal email.
// GET    -> { employees: [...], recent: [...last 50 sign-ins] }
// POST   { employeeId, fullName, personalEmail, whatsappNumber? }       -> add
//        (whatsappNumber: '' or null clears it; needs migration 17)
//        superAdmin: true marks the employee as super admin (needs migration 18): only they
//        can sign in during scheduled maintenance
// PATCH  { employeeId, newEmployeeId?, fullName?, personalEmail?, active?, superAdmin? } -> change, rename,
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
// Newest first: each later migration adds a column; older databases fall back
const FIELD_SETS = [FIELDS + ', is_super_admin, is_admin', FIELDS + ', is_super_admin', FIELDS, OLD_FIELDS];
const NEEDS_MIGRATION = 'To save WhatsApp numbers, run migration 17 (17_employee_whatsapp_main_supabase.sql) in the main Supabase SQL Editor first.';
const NEEDS_MIGRATION_19 = 'To mark admins, run migration 19 (19_admins_and_entry_removal_main_supabase.sql) in the main Supabase SQL Editor first.';
const NEEDS_MIGRATION_18 = 'To mark super admins by employee ID, run migration 18 (18_employee_super_admin_main_supabase.sql) in the main Supabase SQL Editor first.';
function missingColumn(error) {
  return Boolean(error && /whatsapp_number/i.test(error.message || ''));
}
function missingBossColumn(error) {
  return Boolean(error && /is_super_admin/i.test(error.message || ''));
}
function missingAdminColumn(error) {
  return Boolean(error && /is_admin/i.test(error.message || ''));
}
function anyMissingColumn(error) { return missingColumn(error) || missingBossColumn(error) || missingAdminColumn(error); }
// Run a select with the newest columns the database has
async function withFields(run) {
  let r;
  for (const fields of FIELD_SETS) {
    r = await run(fields);
    if (!anyMissingColumn(r.error)) return r;
  }
  return r;
}
// undefined: not sent; null: clear; '': not a valid number
function readWhatsApp(v) {
  if (v === undefined) return undefined;
  if (v === null || String(v).trim() === '') return null;
  return normalizeWhatsAppNumber(v);
}
const ID_RULE = 'Employee ID can be up to 32 letters or numbers, and - _ . /';
// New employee IDs (and changed ones) are exactly 6 numbers. Older IDs keep working until changed.
const SIX_DIGITS = /^\d{6}$/;
const NEW_ID_RULE = 'The employee ID must be exactly 6 numbers, for example 482913.';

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
      return withFields(fields => db.from('staff_employees').select(fields).order('employee_id', { ascending: true }));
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

  // ---------------------------------------------------------------- block / allow many at once
  if (req.method === 'POST' && String(body.action || '').toUpperCase() === 'SET_ACTIVE') {
    if (typeof body.active !== 'boolean') return res.status(400).json({ error: 'active must be true or false.', code: 'INVALID_ACTIVE' });
    const ids = Array.from(new Set((Array.isArray(body.employeeIds) ? body.employeeIds : []).map(normalizeEmployeeId).filter(isValidEmployeeId))).slice(0, 500);
    if (!ids.length) return res.status(400).json({ error: 'Choose at least one employee.', code: 'INVALID_INPUT' });
    // You can't block yourself (you'd be signed out of the MASTER account)
    const skipped = !body.active && me ? ids.filter((id) => id === me) : [];
    const targets = ids.filter((id) => !skipped.includes(id));
    if (!targets.length) return res.status(400).json({ error: 'You can’t block your own employee ID.', code: 'SELF_SUSPEND' });
    const { data, error } = await db.from('staff_employees')
      .update({ active: body.active, updated_at: new Date().toISOString() })
      .in('employee_id', targets)
      .select('employee_id');
    if (error) return res.status(500).json({ error: 'Could not save the change.', code: 'SAVE_FAILED' });
    const done = (data || []).map((r) => r.employee_id);
    console.log(`[employees] ${body.active ? 'allowed' : 'blocked'} ${done.length} employee(s) by ${by}`);
    return res.status(200).json({ ok: true, active: body.active, done, skipped, notFound: targets.filter((id) => !done.includes(id)) });
  }

  const employeeId = normalizeEmployeeId(body.employeeId != null ? body.employeeId : (req.query && req.query.employeeId));
  if (!isValidEmployeeId(employeeId)) {
    return res.status(400).json({ error: ID_RULE, code: 'INVALID_EMPLOYEE_ID' });
  }

  // ---------------------------------------------------------------- add
  if (req.method === 'POST') {
    if (!SIX_DIGITS.test(employeeId)) return res.status(400).json({ error: NEW_ID_RULE, code: 'INVALID_EMPLOYEE_ID' });
    const fullName = cleanName(body.fullName);
    const personalEmail = String(body.personalEmail || '').trim().toLowerCase();
    if (!fullName) return res.status(400).json({ error: 'Enter the employee’s name.', code: 'INVALID_NAME' });
    if (!isValidEmail(personalEmail)) return res.status(400).json({ error: 'Enter a valid personal email.', code: 'INVALID_EMAIL' });
    const whatsapp = readWhatsApp(body.whatsappNumber);
    if (whatsapp === '') return res.status(400).json({ error: 'Enter a valid WhatsApp number, for example 98300 12345.', code: 'INVALID_WHATSAPP' });
    if (body.superAdmin !== undefined && typeof body.superAdmin !== 'boolean') return res.status(400).json({ error: 'superAdmin must be true or false.', code: 'INVALID_SUPER_ADMIN' });
    const row = { employee_id: employeeId, full_name: fullName, personal_email: personalEmail, created_by: by };
    if (whatsapp) row.whatsapp_number = whatsapp;
    if (body.superAdmin === true) row.is_super_admin = true;
    if (body.admin !== undefined && typeof body.admin !== 'boolean') return res.status(400).json({ error: 'admin must be true or false.', code: 'INVALID_ADMIN' });
    if (body.admin === true) row.is_admin = true;
    const { error } = await db.from('staff_employees').insert(row).select('employee_id').single();
    if (missingAdminColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION_19, code: 'NEEDS_MIGRATION' });
    if (missingBossColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION_18, code: 'NEEDS_MIGRATION' });
    if (missingColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION, code: 'NEEDS_MIGRATION' });
    if (error) {
      const dup = isDuplicate(error);
      return res.status(dup ? 409 : 500).json({
        error: dup ? `Employee ID ${employeeId} is already used.` : 'Could not add the employee.',
        code: dup ? 'DUPLICATE' : 'SAVE_FAILED'
      });
    }
    const { data } = await withFields(fields => db.from('staff_employees').select(fields).eq('employee_id', employeeId).maybeSingle());
    return res.status(201).json({ employee: data || { employee_id: employeeId, full_name: fullName, personal_email: personalEmail, active: true } });
  }

  // A super admin's employee ID, email and WhatsApp number can't be changed from the website
  // (only directly in the database), and a super admin can't be removed or un-marked here.
  const LOCKED = 'A super admin’s employee ID, email and WhatsApp number can only be changed directly in the database, not from the website.';
  let current = null;
  if (req.method === 'DELETE' || req.method === 'PATCH') {
    const cur = await withFields(fields => db.from('staff_employees').select(fields).eq('employee_id', employeeId).maybeSingle());
    current = cur.data || null;
  }
  const lockedBoss = Boolean(current && current.is_super_admin === true);

  // ---------------------------------------------------------------- remove
  if (req.method === 'DELETE') {
    if (lockedBoss) return res.status(403).json({ error: 'A super admin can only be removed directly in the database, not from the website.', code: 'SUPER_ADMIN_LOCKED' });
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
  if (lockedBoss) {
    const sameId = body.newEmployeeId === undefined || normalizeEmployeeId(body.newEmployeeId) === employeeId;
    const sameEmail = body.personalEmail === undefined || String(body.personalEmail || '').trim().toLowerCase() === String(current.personal_email || '').toLowerCase();
    const typedPhone = readWhatsApp(body.whatsappNumber);
    const samePhone = typedPhone === undefined || (typedPhone || null) === (current.whatsapp_number || null);
    if (!sameId || !sameEmail || !samePhone) return res.status(403).json({ error: LOCKED, code: 'SUPER_ADMIN_LOCKED' });
    if (body.superAdmin === false) return res.status(403).json({ error: 'Super admin can only be taken away directly in the database, not from the website.', code: 'SUPER_ADMIN_LOCKED' });
  }
  const changes = { updated_at: new Date().toISOString() };
  if (body.newEmployeeId !== undefined) {
    const newId = normalizeEmployeeId(body.newEmployeeId);
    if (!isValidEmployeeId(newId)) return res.status(400).json({ error: ID_RULE, code: 'INVALID_EMPLOYEE_ID' });
    if (newId !== employeeId) {
      if (!SIX_DIGITS.test(newId)) return res.status(400).json({ error: NEW_ID_RULE, code: 'INVALID_EMPLOYEE_ID' });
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
  if (body.superAdmin !== undefined) {
    if (typeof body.superAdmin !== 'boolean') return res.status(400).json({ error: 'superAdmin must be true or false.', code: 'INVALID_SUPER_ADMIN' });
    if (!body.superAdmin && me && me === employeeId) {
      return res.status(400).json({ error: 'You can’t take super admin away from your own employee ID.', code: 'SELF_DEMOTE' });
    }
    changes.is_super_admin = body.superAdmin;
  }
  // Admin: may ask to remove entries (the super admin approves)
  if (body.admin !== undefined) {
    if (typeof body.admin !== 'boolean') return res.status(400).json({ error: 'admin must be true or false.', code: 'INVALID_ADMIN' });
    changes.is_admin = body.admin;
  }
  const save = async () => {
    let r = await db.from('staff_employees').update(changes).eq('employee_id', employeeId).select('employee_id').maybeSingle();
    // Before migration 19: a change that only clears the admin tick, or doesn't touch it, still saves
    if (missingAdminColumn(r.error) && !changes.is_admin) {
      delete changes.is_admin;
      r = await db.from('staff_employees').update(changes).eq('employee_id', employeeId).select('employee_id').maybeSingle();
    }
    // Before migration 18: a change that only clears the flag, or doesn't touch it, still saves
    if (missingBossColumn(r.error) && !changes.is_super_admin) {
      delete changes.is_super_admin;
      r = await db.from('staff_employees').update(changes).eq('employee_id', employeeId).select('employee_id').maybeSingle();
    }
    // Before migration 17: a change that clears the number, or doesn't touch it, still saves
    if (missingColumn(r.error) && !changes.whatsapp_number) {
      delete changes.whatsapp_number;
      r = await db.from('staff_employees').update(changes).eq('employee_id', employeeId).select('employee_id').maybeSingle();
    }
    if (r.error || !r.data) return r;
    const id = changes.employee_id || employeeId;
    const full = await withFields(fields => db.from('staff_employees').select(fields).eq('employee_id', id).maybeSingle());
    return full.error ? r : full;
  };
  const { data, error } = await save();
  if (missingAdminColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION_19, code: 'NEEDS_MIGRATION' });
  if (missingBossColumn(error)) return res.status(500).json({ error: NEEDS_MIGRATION_18, code: 'NEEDS_MIGRATION' });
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
