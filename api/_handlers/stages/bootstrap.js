// api/stages/bootstrap.js
// Everything a device needs to show the batches, in one request, the same for every device.
//
//   GET /api/stages/bootstrap               every batch, the whole history (full refresh)
//   GET /api/stages/bootstrap?since=<time>  only the batches that changed since then
//
// The batch rows (ssr_workflows) are read first; every other record is then read for exactly
// those batches. So a device never gets half an intake (an intake whose batch row is not
// saved yet is left out until it is). If something can't be read, the answer says so
// ("partial") instead of quietly sending nothing, so the device keeps what it has.

const {
  setCorsHeaders,
  authenticateAndAuthorize,
  sanitizeString
} = require('../../_lib/auth');
const { getProjectClient } = require('../../_lib/supabase-clients');
const { getQueryParam } = require('../../_lib/stage-utils');

const PAGE = 1000;        // rows per request (the cloud never sends more than this at once)
const MAX_PAGES = 500;    // safety stop: 500,000 rows
const ID_CHUNK = 120;     // ids per "in (...)" query (keeps the request short)
const AT_ONCE = 8;        // requests per table running at the same time
const SIGN_LIMIT = 40;    // batches whose photos get ready-made links in one answer

// Each table's own key: pages are read in this order, so no row is skipped or sent twice.
const KEY_OF = { intake_batches: 'job_docket' };
const keyOf = (table) => KEY_OF[table] || 'id';

// Reads every row a query matches, page after page -> { rows } or { failed: true }
// makeQuery() must return a fresh, ordered query each time.
async function readAllPages(makeQuery) {
  const rows = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    let q;
    let paged = false;
    let answer;
    try {
      q = makeQuery();
      paged = typeof q.range === 'function';
      const from = page * PAGE;
      if (paged) q = q.range(from, from + PAGE - 1);
      answer = await q;
    } catch (error) {
      return { failed: true, error };
    }
    if (!answer || answer.error) return { failed: true, error: answer && answer.error };
    const data = Array.isArray(answer.data) ? answer.data : [];
    rows.push(...data);
    if (!paged || data.length < PAGE) break;
  }
  return { rows };
}

// Runs jobs a few at a time (not hundreds of requests at once)
async function inBatches(jobs, size) {
  const out = [];
  for (let i = 0; i < jobs.length; i += size) out.push(...await Promise.all(jobs.slice(i, i + size).map((job) => job())));
  return out;
}

// Reads one table for a list of batch ids: chunks of ids, every page of each.
async function readForIds(client, table, ids, column = 'workflow_id') {
  const chunks = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK));
  const answers = await inBatches(chunks.map((part) => () =>
    readAllPages(() => client.from(table).select('*').in(column, part).order(keyOf(table), { ascending: true }))), AT_ONCE);
  const bad = answers.find((a) => a.failed);
  if (bad) return bad;
  return { rows: [].concat(...answers.map((a) => a.rows)) };
}

async function signBucketPaths(client, bucket, paths, expiresIn = 3600) {
  if (!client || !Array.isArray(paths) || paths.length === 0) return [];
  const storageBucket = client.storage.from(bucket);
  if (typeof storageBucket.createSignedUrls === 'function') {
    try {
      const { data, error } = await storageBucket.createSignedUrls(paths, expiresIn);
      if (!error && Array.isArray(data)) {
        return data.map((row, idx) => ({
          path: (row && row.path) || paths[idx],
          signedUrl: row && row.signedUrl ? row.signedUrl : null
        }));
      }
    } catch (_) {}
  }
  const results = await Promise.all(
    paths.map(async (p) => {
      if (!p) return null;
      try {
        const { data, error } = await storageBucket.createSignedUrl(p, expiresIn);
        if (!error && data && data.signedUrl) return { path: p, signedUrl: data.signedUrl };
      } catch (_) {}
      return { path: p, signedUrl: null };
    })
  );
  return results.filter(Boolean);
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticateAndAuthorize(req, res, 'bootstrap');
  if (!auth.ok) return;

  const role = auth.role;
  const isAdmin = role === 'SUPER ADMIN' || role === 'ADMIN';
  const canAssayReceive = isAdmin || role === 'ASSAY CENTER RECEIVE' || role === 'CENTER IMAGE' || role === 'RECEIVE BATCH';
  const canCenterImage = isAdmin || role === 'CENTER IMAGE' || role === 'RECEIVE BATCH';
  const canDelivery = isAdmin || role === 'DELIVERY' || role === 'DELIVERY (ASSAY CENTER)';
  const canDeliveryAssay = isAdmin || role === 'DELIVERY (ASSAY CENTER)';

  const op01 = canAssayReceive ? getProjectClient('assayReceive') : { configured: false };
  const op02 = canCenterImage ? getProjectClient('centerImage') : { configured: false };
  const op03 = canDelivery ? getProjectClient('delivery') : { configured: false };
  const op04 = canDeliveryAssay ? getProjectClient('deliveryAssay') : { configured: false };

  const serverTime = new Date().toISOString();
  const sinceRaw = sanitizeString(getQueryParam(req, 'since'), 40);
  const since = sinceRaw && !Number.isNaN(Date.parse(sinceRaw)) ? new Date(sinceRaw).toISOString() : '';
  const main = auth.mainClient;

  // 1. The batches themselves. Without these nothing else makes sense: say so.
  //    Every batch (the whole history), newest first; a "what changed" ask gets only those.
  const wfRes = await readAllPages(() => {
    let q = main.from('ssr_workflows').select('*');
    if (since) q = q.gte('updated_at', since);
    return q.order('updated_at', { ascending: false }).order('id', { ascending: true });
  });
  if (wfRes.failed) {
    return res.status(502).json({ error: 'Could not read the batches from the cloud. Try again.', code: 'READ_FAILED' });
  }
  const workflows = wfRes.rows;
  const ids = workflows.map((w) => w.id).filter(Boolean);

  // 2. Every other record, for exactly these batches.
  const partial = [];
  const take = (name, result) => {
    if (result && result.failed) {
      partial.push(name);
      return [];
    }
    return (result && result.rows) || [];
  };
  const none = Promise.resolve({ rows: [] });
  const customersRead = readAllPages(() => (since
    ? main.from('customers').select('*').gte('updated_at', since)
    : main.from('customers').select('*')).order('id', { ascending: true }));

  const [
    intakeRes, tagsRes, billsRes, assayRes, centreRes, deliveryRes, finalRes, customersRes, locksRes, outboxRes, traysRes, spacesRes, sheetsRes, sheetHeadsRes, removedRes
  ] = await Promise.all([
    ids.length ? readForIds(main, 'intake_batches', ids) : none,
    ids.length ? readForIds(main, 'ssr_tags', ids) : none,
    ids.length ? readForIds(main, 'bills', ids) : none,
    ids.length && op01.configured ? readForIds(op01.client, 'assay_receive_records', ids) : none,
    ids.length && op02.configured ? readForIds(op02.client, 'center_image_verifications', ids) : none,
    ids.length && op03.configured ? readForIds(op03.client, 'delivery_verifications', ids) : none,
    ids.length && op04.configured ? readForIds(op04.client, 'delivery_assay_verifications', ids) : none,
    customersRead,
    main.from('ssr_batch_locks').select('workflow_id, stage, employee_name, expires_at').gte('expires_at', serverTime)
      .then((r) => (r.error ? { rows: [] } : { rows: r.data || [] }), () => ({ rows: [] })), // no lock table yet: no locks
    isAdmin
      ? main.from('ssr_sync_outbox').select('*').in('status', ['PENDING', 'FAILED']).order('created_at', { ascending: false }).limit(50)
        .then((r) => (r.error ? { rows: [] } : { rows: r.data || [] }), () => ({ rows: [] }))
      : none,
    // Shared vault trays (migration 08): small tables, always sent whole. null = not set up yet.
    main.from('ssr_vault_trays').select('*').order('sort_order', { ascending: true })
      .then((r) => (r.error ? { rows: null } : { rows: r.data || [] }), () => ({ rows: null })),
    main.from('ssr_tray_spaces').select('tray_id, slot, workflow_id')
      .then((r) => (r.error ? { rows: null } : { rows: r.data || [] }), () => ({ rows: null })),
    // Sheet entry results (migration 13): which job numbers have a fire sheet (a batch goes on to
    // Tag generation only when all its job numbers have one). Small; always sent whole.
    readAllPages(() => main.from('ssr_fire_sheet_jobs').select('id, workflow_id, job_no, metal, mean, passed, purity_value, sheet_id, position').order('id', { ascending: true }))
      .then((r) => (r.failed ? { rows: null } : r)),
    // Their lots: Lot 1, 2, 3 … of each day; a job's lot ID is Lot 1-A, 1-B … by its row on the sheet
    readAllPages(() => main.from('ssr_fire_sheets').select('id, lot_no, sheet_date').order('id', { ascending: true }))
      .then((r) => (r.failed ? { rows: null } : r)),
    // Entries removed (with super admin approval) since the last ask: devices drop them at once
    since
      ? main.from('ssr_removal_requests').select('workflow_id').eq('status', 'APPROVED').gte('decided_at', since)
        .then((r) => (r.error ? { rows: [] } : { rows: r.data || [] }), () => ({ rows: [] }))
      : none
  ]);

  const intakeBatches = take('intakeBatches', intakeRes);
  const tags = take('tags', tagsRes);
  const bills = take('bills', billsRes);
  const assayReceiveRecords = take('assayReceive', assayRes);
  const centerImageVerifications = take('centerImage', centreRes);
  const deliveryVerifications = take('delivery', deliveryRes);
  const deliveryAssayVerifications = take('deliveryAssay', finalRes);
  const customers = take('customers', customersRes);

  // 3. Ready-made photo links for the newest batches (others are fetched when opened)
  const signedUrlsByWorkflow = {};
  const byNewest = new Map(workflows.slice(0, SIGN_LIMIT).map((w, i) => [w.id, i]));
  const signJobs = [];
  if (op01.configured) {
    assayReceiveRecords.filter((r) => byNewest.has(r.workflow_id)).forEach((rec) => {
      const paths = Array.isArray(rec.image_paths) ? rec.image_paths : [];
      if (!paths.length) return;
      signJobs.push(signBucketPaths(op01.client, 'assay-receive-images', paths).then((signed) => {
        signedUrlsByWorkflow[rec.workflow_id] = Object.assign(signedUrlsByWorkflow[rec.workflow_id] || {}, { stageA: signed });
      }));
    });
  }
  if (op02.configured) {
    centerImageVerifications.filter((r) => byNewest.has(r.workflow_id)).forEach((rec) => {
      const paths = Array.isArray(rec.captured_image_paths) ? rec.captured_image_paths : [];
      if (!paths.length) return;
      signJobs.push(signBucketPaths(op02.client, 'center-image-captures', paths).then((signed) => {
        signedUrlsByWorkflow[rec.workflow_id] = Object.assign(signedUrlsByWorkflow[rec.workflow_id] || {}, { stageB: signed });
      }));
    });
  }
  await Promise.all(signJobs.map((p) => p.catch(() => {})));

  return res.status(200).json({
    ok: true,
    role,
    mode: since ? 'delta' : 'full',
    since: since || null,
    serverTime,
    fetchedAt: serverTime,
    // Every batch is always sent now (the whole history)
    complete: true,
    oldestUpdatedAt: workflows.length ? workflows[workflows.length - 1].updated_at : null,
    partial,
    workflows,
    customers,
    intakeBatches,
    tags,
    bills,
    deliveryRecords: [],
    syncFailures: take('outbox', outboxRes),
    assayReceiveRecords,
    centerImageVerifications,
    deliveryVerifications,
    deliveryAssayVerifications,
    locks: take('locks', locksRes),
    trays: traysRes.rows,
    traySpaces: spacesRes.rows,
    fireSheetJobs: sheetsRes.rows ? (() => {
      const heads = new Map(((sheetHeadsRes && sheetHeadsRes.rows) || []).map((h) => [h.id, h]));
      return sheetsRes.rows.map((j) => {
        const h = heads.get(j.sheet_id) || {};
        return { workflowId: j.workflow_id, jobNo: j.job_no, metal: j.metal, mean: Number(j.mean), passed: Boolean(j.passed), purityValue: Number(j.purity_value),
          lotNo: h.lot_no != null ? Number(h.lot_no) : null, sheetDate: h.sheet_date || null, position: j.position != null ? Number(j.position) : null };
      });
    })() : null,
    removedWorkflowIds: ((removedRes && removedRes.rows) || []).map((r) => r.workflow_id).filter(Boolean),
    signedUrlsByWorkflow
  });
};
