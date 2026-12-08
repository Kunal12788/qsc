// api/_lib/lab-hours.js
// Working hours: one switch (public.lab_access_settings, row id 1) set by the super admin.
// When closed, only the super admin may sign in or use the API; everyone else is refused.
// If the table doesn't exist yet (SQL not run), the lab counts as open, so nobody is locked out.

const LAB_CLOSED_MESSAGE = 'Working hours are closed. You can sign in when the super admin opens the lab.';

function readLabState(db) {
  return db
    .from('lab_access_settings')
    .select('closed, updated_at, updated_by')
    .eq('id', 1)
    .maybeSingle();
}

function isClosedResult(result) {
  return Boolean(result && !result.error && result.data && result.data.closed === true);
}

module.exports = { LAB_CLOSED_MESSAGE, readLabState, isClosedResult };
