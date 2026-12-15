// api/_lib/lab-hours.js
// Working hours: one switch (public.lab_access_settings, row id 1) set by the super admin.
// When closed, only the super admin may sign in or use the API; everyone else is refused.
// Maintenance (migration 15): after "Erase all data" a 5-minute window (maintenance_until)
// in which, again, only the super admin may sign in or use the API.
// If the table doesn't exist yet (SQL not run), the lab counts as open, so nobody is locked out.

const LAB_CLOSED_MESSAGE = 'Working hours are closed. You can sign in when the Hallmark Center account opens the lab.';
const MAINTENANCE_MESSAGE = 'Scheduled maintenance is going on. You can sign in again when it ends.';
const MAINTENANCE_MINUTES = 5;

async function readLabState(db) {
  const full = await db
    .from('lab_access_settings')
    .select('closed, updated_at, updated_by, maintenance_until')
    .eq('id', 1)
    .maybeSingle();
  if (!full || !full.error) return full;
  // Before migration 15 there is no maintenance column: read the rest
  return db
    .from('lab_access_settings')
    .select('closed, updated_at, updated_by')
    .eq('id', 1)
    .maybeSingle();
}

function isClosedResult(result) {
  return Boolean(result && !result.error && result.data && result.data.closed === true);
}

// End of the maintenance window (ms) if it is still running, else 0
function maintenanceUntil(result, now = Date.now()) {
  const until = result && !result.error && result.data && result.data.maintenance_until;
  const t = until ? Date.parse(until) : NaN;
  return Number.isFinite(t) && t > now ? t : 0;
}

module.exports = { LAB_CLOSED_MESSAGE, MAINTENANCE_MESSAGE, MAINTENANCE_MINUTES, readLabState, isClosedResult, maintenanceUntil };
