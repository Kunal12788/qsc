// api/admin/erase-all (handler)
// Super admin only: erase ALL work data of the website, in every Supabase project, with
// every photo. Settings and the people who use the app stay.
//
// POST { confirm: 'ERASE ALL DATA', employeeId }
//   1. Main project: ssr_erase_all_data() (migration 14) empties every batch, its history,
//      sheets / lots, tags, bills, deliveries, tray allocations, locks, the sync queue, given
//      numbers and the print queue; receive / request numbers start again from 1.
//   2. Supabase 01–04: their stage records.
//   3. Every photo in the image stores of all five projects.
// Kept: employees, sign-ins and roles, customers, vault trays, print stations and printers,
// TSC settings, working hours and lab settings, the sign-in log.
//
// Photos can be many: the work stops before the time limit and answers { more: true };
// the page then asks again until nothing is left. Asking again is always safe.

const { setCorsHeaders, authenticateAndAuthorize } = require('../../_lib/auth');
const { getProjectConfig } = require('../../_lib/supabase-clients');
const { findActiveEmployee, normalizeEmployeeId } = require('../../_lib/staff-session');
const { MAINTENANCE_MINUTES } = require('../../_lib/lab-hours');

const CONFIRM_WORDS = 'ERASE ALL DATA';
const TIME_BUDGET_MS = 40 * 1000;

// Stage records kept in the four stage projects
const STAGE_TABLES = [
  { project: 'assayReceive', table: 'assay_receive_records' },
  { project: 'centerImage', table: 'center_image_verifications' },
  { project: 'delivery', table: 'delivery_verifications' },
  { project: 'deliveryAssay', table: 'delivery_assay_verifications' }
];
// Photo stores of each project
const BUCKETS = [
  { project: 'main', bucket: 'custody-photos' },
  { project: 'main', bucket: 'article-photos' },
  { project: 'main', bucket: 'dossiers' },
  { project: 'assayReceive', bucket: 'assay-receive-images' },
  { project: 'centerImage', bucket: 'center-image-captures' },
  { project: 'delivery', bucket: 'delivery-images' },
  { project: 'deliveryAssay', bucket: 'delivery-assay-images' }
];

function headers(cfg, extra = {}) {
  return { apikey: cfg.secretKey, Authorization: `Bearer ${cfg.secretKey}`, ...extra };
}
function base(cfg) { return String(cfg.url || '').replace(/\/+$/, ''); }

async function call(url, options) {
  const resp = await fetch(url, options);
  const text = await resp.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (_) { body = text; }
  return { ok: resp.ok, status: resp.status, body };
}

// Every row of a stage table (all have a uuid id that is never empty)
async function emptyTable(cfg, table) {
  const r = await call(`${base(cfg)}/rest/v1/${encodeURIComponent(table)}?id=not.is.null`, {
    method: 'DELETE', headers: headers(cfg, { Prefer: 'return=minimal,count=exact' })
  });
  if (r.ok) return { ok: true };
  if (r.status === 404 || (r.body && /does not exist|could not find/i.test(JSON.stringify(r.body)))) return { ok: true, missing: true };
  return { ok: false, error: (r.body && (r.body.message || r.body.error)) || `HTTP ${r.status}` };
}

// File paths in a bucket (folders opened one by one), up to `max`
async function listFiles(cfg, bucket, prefix, out, max, deadline) {
  for (let offset = 0; out.length < max && Date.now() < deadline; offset += 1000) {
    const r = await call(`${base(cfg)}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
      method: 'POST', headers: headers(cfg, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } })
    });
    if (!r.ok) {
      const msg = JSON.stringify(r.body || '');
      if (r.status === 404 || /not.?found/i.test(msg)) return { missing: true };
      return { error: (r.body && (r.body.message || r.body.error)) || `HTTP ${r.status}` };
    }
    const items = Array.isArray(r.body) ? r.body : [];
    for (const it of items) {
      if (!it || !it.name) continue;
      const path = prefix ? `${prefix}${it.name}` : it.name;
      if (it.id === null || it.id === undefined) {
        const sub = await listFiles(cfg, bucket, `${path}/`, out, max, deadline);
        if (sub && sub.error) return sub;
      } else {
        out.push(path);
      }
      if (out.length >= max) break;
    }
    if (items.length < 1000) break;
  }
  return {};
}

// Remove every photo in the bucket; stops at the deadline ({ more: true })
async function emptyBucket(cfg, bucket, deadline) {
  let removed = 0;
  for (;;) {
    if (Date.now() > deadline) return { ok: true, removed, more: true };
    const files = [];
    const listed = await listFiles(cfg, bucket, '', files, 1000, deadline);
    if (listed.missing) return { ok: true, removed, missing: true };
    if (listed.error) return { ok: false, removed, error: listed.error };
    if (!files.length) return { ok: true, removed };
    const r = await call(`${base(cfg)}/storage/v1/object/${encodeURIComponent(bucket)}`, {
      method: 'DELETE', headers: headers(cfg, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: files })
    });
    if (!r.ok) return { ok: false, removed, error: (r.body && (r.body.message || r.body.error)) || `HTTP ${r.status}` };
    const gone = Array.isArray(r.body) ? r.body.length : files.length;
    removed += gone;
    if (!gone) return { ok: false, removed, error: 'Photos could not be removed.' };
  }
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'manage-employees', { maxRequests: 30 });
  if (!auth.ok) return;
  const body = req.body || {};

  // Typed on purpose: the words, and the super admin's own employee ID
  if (String(body.confirm || '').trim() !== CONFIRM_WORDS) {
    return res.status(400).json({ error: `Type ${CONFIRM_WORDS} exactly to erase.`, code: 'CONFIRM_WORDS' });
  }
  const typedId = normalizeEmployeeId(String(body.employeeId || ''));
  if (!typedId) return res.status(400).json({ error: 'Type your employee ID.', code: 'EMPLOYEE_REQUIRED' });
  const found = await findActiveEmployee(auth.mainClient, typedId);
  if (!found.ok) return res.status(400).json({ error: 'This employee ID is not on the employee list.', code: 'EMPLOYEE_NOT_FOUND' });
  if (auth.employee && auth.employee.id && normalizeEmployeeId(auth.employee.id) !== normalizeEmployeeId(found.employee.id)) {
    return res.status(403).json({ error: 'Type your own employee ID (the one you signed in with).', code: 'NOT_YOUR_ID' });
  }

  const deadline = Date.now() + TIME_BUDGET_MS;
  const report = { main: null, stages: {}, photos: {} };

  // 0. Maintenance window: everyone except the super admin is signed out and can't sign in
  //    for 5 minutes (first press only; pressing again to finish photos keeps the same end)
  if (!body.continuePhotos) {
    const until = new Date(Date.now() + MAINTENANCE_MINUTES * 60 * 1000).toISOString();
    const by = (auth.employee && auth.employee.id) || found.employee.id;
    const mw = await auth.mainClient.from('lab_access_settings')
      .upsert({ id: 1, maintenance_until: until, updated_by: by, updated_at: new Date().toISOString() }, { onConflict: 'id' })
      .select('maintenance_until').maybeSingle();
    if (mw && mw.error) {
      return res.status(409).json({ error: 'Run database file 15 (maintenance window) in the main Supabase first. Nothing was erased.', code: 'NOT_SET_UP' });
    }
    report.maintenanceUntil = until;
  }

  // 1. Main project first: if it is not ready, nothing else is touched
  const main = await auth.mainClient.rpc('ssr_erase_all_data', {});
  if (main && main.error) {
    const missing = /ssr_erase_all_data|PGRST202|could not find the function/i.test(`${main.error.message || ''} ${main.error.code || ''}`);
    return res.status(missing ? 409 : 502).json({
      error: missing ? 'Run database file 14 (erase all data) in the main Supabase first. Nothing was erased.' : (main.error.message || 'Could not erase the main data. Nothing else was erased.'),
      code: missing ? 'NOT_SET_UP' : 'MAIN_FAILED'
    });
  }
  report.main = (main && main.data && main.data.erased) || {};

  // 2. Stage records in Supabase 01–04
  const problems = [];
  for (const { project, table } of STAGE_TABLES) {
    const cfg = getProjectConfig(project);
    if (!cfg.configured) { report.stages[table] = 'not connected'; continue; }
    const r = await emptyTable(cfg, table);
    report.stages[table] = r.ok ? (r.missing ? 'not set up' : 'erased') : 'failed';
    if (!r.ok) problems.push(`${cfg.label || project}: ${r.error}`);
  }

  // 3. Photos in every project
  let more = false;
  for (const { project, bucket } of BUCKETS) {
    const cfg = getProjectConfig(project);
    if (!cfg.configured) { report.photos[bucket] = { removed: 0, note: 'not connected' }; continue; }
    const r = await emptyBucket(cfg, bucket, deadline);
    report.photos[bucket] = { removed: r.removed || 0, note: r.missing ? 'not set up' : (r.ok ? (r.more ? 'more left' : 'empty') : 'failed') };
    if (!r.ok) problems.push(`${bucket}: ${r.error}`);
    if (r.more) { more = true; break; }
  }

  const by = (auth.employee && auth.employee.id) || found.employee.id;
  console.warn(`[erase-all] all data erased by ${by}${more ? ' (photos continue)' : ''}`);
  return res.status(problems.length ? 207 : 200).json({ ok: !problems.length, more, report, problems });
};

// Shared with admin/removals (removing one entry)
module.exports.helpers = { headers, base, call, listFiles, STAGE_TABLES, BUCKETS };
