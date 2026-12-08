// api/stages/bootstrap.js
// Single-round-trip parallel bootstrap endpoint across all 5 Supabase projects.
// Fetches role-authorized workflows, operational records, and pre-signed private image URLs in parallel.

const {
  setCorsHeaders,
  authenticateAndAuthorize
} = require('../../_lib/auth');
const { getProjectClient } = require('../../_lib/supabase-clients');

async function safeQuery(promise) {
  try {
    const res = await promise;
    if (res && !res.error) return res.data || [];
  } catch (_) {}
  return [];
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
        if (!error && data && data.signedUrl) {
          return { path: p, signedUrl: data.signedUrl };
        }
      } catch (_) {}
      return { path: p, signedUrl: null };
    })
  );
  return results.filter(Boolean);
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, OPTIONS');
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

  const [
    workflows,
    customers,
    intakeBatches,
    tags,
    bills,
    deliveryRecords,
    syncFailures,
    assayReceiveRecords,
    centerImageVerifications,
    deliveryVerifications,
    deliveryAssayVerifications
  ] = await Promise.all([
    safeQuery(auth.mainClient.from('ssr_workflows').select('*').order('updated_at', { ascending: false }).limit(150)),
    safeQuery(auth.mainClient.from('customers').select('*').order('name', { ascending: true }).limit(250)),
    safeQuery(auth.mainClient.from('intake_batches').select('*').order('created_at', { ascending: false }).limit(150)),
    safeQuery(auth.mainClient.from('ssr_tags').select('*').order('generated_at', { ascending: false }).limit(150)),
    safeQuery(auth.mainClient.from('bills').select('*').order('created_at', { ascending: false }).limit(150)),
    safeQuery(auth.mainClient.from('delivery_records').select('*').order('created_at', { ascending: false }).limit(150)),
    isAdmin
      ? safeQuery(auth.mainClient.from('ssr_sync_outbox').select('*').in('status', ['PENDING', 'FAILED']).order('created_at', { ascending: false }).limit(50))
      : Promise.resolve([]),
    op01.configured
      ? safeQuery(op01.client.from('assay_receive_records').select('*').order('created_at', { ascending: false }).limit(150))
      : Promise.resolve([]),
    op02.configured
      ? safeQuery(op02.client.from('center_image_verifications').select('*').order('created_at', { ascending: false }).limit(150))
      : Promise.resolve([]),
    op03.configured
      ? safeQuery(op03.client.from('delivery_verifications').select('*').order('created_at', { ascending: false }).limit(150))
      : Promise.resolve([]),
    op04.configured
      ? safeQuery(op04.client.from('delivery_assay_verifications').select('*').order('created_at', { ascending: false }).limit(150))
      : Promise.resolve([])
  ]);

  // Pre-sign Supabase 01 and Supabase 02 image paths in parallel (top 25 records to keep payload fast)
  const signedUrlsByWorkflow = {};
  if (op01.configured && assayReceiveRecords.length > 0) {
    await Promise.all(
      assayReceiveRecords.slice(0, 25).map(async (rec) => {
        const paths = Array.isArray(rec.image_paths) ? rec.image_paths : [];
        if (!paths.length || !rec.workflow_id) return;
        const signed = await signBucketPaths(op01.client, 'assay-receive-images', paths, 3600);
        signedUrlsByWorkflow[rec.workflow_id] = signedUrlsByWorkflow[rec.workflow_id] || {};
        signedUrlsByWorkflow[rec.workflow_id].stageA = signed;
      })
    );
  }

  if (op02.configured && centerImageVerifications.length > 0) {
    await Promise.all(
      centerImageVerifications.slice(0, 25).map(async (rec) => {
        const paths = Array.isArray(rec.captured_image_paths) ? rec.captured_image_paths : [];
        if (!paths.length || !rec.workflow_id) return;
        const signed = await signBucketPaths(op02.client, 'center-image-captures', paths, 3600);
        signedUrlsByWorkflow[rec.workflow_id] = signedUrlsByWorkflow[rec.workflow_id] || {};
        signedUrlsByWorkflow[rec.workflow_id].stageB = signed;
      })
    );
  }

  return res.status(200).json({
    ok: true,
    role,
    fetchedAt: new Date().toISOString(),
    workflows,
    customers,
    intakeBatches,
    tags,
    bills,
    deliveryRecords,
    syncFailures,
    assayReceiveRecords,
    centerImageVerifications,
    deliveryVerifications,
    deliveryAssayVerifications,
    signedUrlsByWorkflow
  });
};
