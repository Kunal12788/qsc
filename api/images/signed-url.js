// api/images/signed-url.js
// Authenticated signed-URL issuer for private storage buckets across Supabase 01, 03, and 04.
// Validates user role, workflow existence, and workflowId path prefix to prevent cross-customer leaks.

const { getProjectClient } = require('../_lib/supabase-clients');
const {
  setCorsHeaders,
  authenticateAndAuthorize,
  requireFields,
  sanitizeString,
  isValidUuid
} = require('../_lib/auth');

const PROJECT_BUCKETS = {
  assayReceive: {
    clientKey: 'assayReceive',
    bucket: 'assay-receive-images',
    allowedRoles: ['SUPER ADMIN', 'ADMIN', 'ASSAY CENTER RECEIVE', 'CENTER IMAGE', 'RECEIVE BATCH', 'DELIVERY', 'DELIVERY (ASSAY CENTER)']
  },
  centerImage: {
    clientKey: 'centerImage',
    bucket: 'center-image-captures',
    allowedRoles: ['SUPER ADMIN', 'ADMIN', 'CENTER IMAGE', 'RECEIVE BATCH', 'DELIVERY', 'DELIVERY (ASSAY CENTER)']
  },
  delivery: {
    clientKey: 'delivery',
    bucket: 'delivery-images',
    allowedRoles: ['SUPER ADMIN', 'ADMIN', 'DELIVERY', 'DELIVERY (ASSAY CENTER)']
  },
  deliveryAssay: {
    clientKey: 'deliveryAssay',
    bucket: 'delivery-assay-images',
    allowedRoles: ['SUPER ADMIN', 'ADMIN', 'DELIVERY (ASSAY CENTER)']
  }
};

function resolveProjectSpec(raw) {
  const key = sanitizeString(raw, 40);
  if (key === 'assayReceive' || key === 'assay_receive' || key === '01') return PROJECT_BUCKETS.assayReceive;
  if (key === 'centerImage' || key === 'center_image' || key === '02') return PROJECT_BUCKETS.centerImage;
  if (key === 'delivery' || key === '03') return PROJECT_BUCKETS.delivery;
  if (key === 'deliveryAssay' || key === 'delivery_assay' || key === '04') return PROJECT_BUCKETS.deliveryAssay;
  return null;
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await authenticateAndAuthorize(req, res, 'signed-url');
  if (!auth.ok) return;

  const body = req.body || {};
  const missing = requireFields(body, ['project', 'path', 'workflowId']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  if (!isValidUuid(body.workflowId)) {
    return res.status(400).json({ error: 'Invalid workflowId UUID.' });
  }

  const spec = resolveProjectSpec(body.project);
  if (!spec) {
    return res.status(400).json({ error: 'Invalid project. Allowed: assayReceive, delivery, deliveryAssay.' });
  }

  if (!spec.allowedRoles.includes(auth.role)) {
    return res.status(403).json({
      error: `Role "${auth.role}" is not permitted to access images in ${spec.clientKey}.`
    });
  }

  const cleanPath = sanitizeString(body.path, 500).replace(/^\/+/, '');
  // Prevent path traversal and cross-workflow image access
  if (cleanPath.includes('..') || !cleanPath.startsWith(`${body.workflowId}/`)) {
    return res.status(403).json({
      error: 'Image path does not belong to the specified workflow.',
      code: 'WORKFLOW_PATH_MISMATCH'
    });
  }

  // Verify workflow exists in Main Supabase
  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('id, customer_id, workflow_status')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) {
    return res.status(502).json({ error: wfErr.message || 'Failed to validate workflow ownership.' });
  }
  if (!wf) {
    return res.status(404).json({ error: 'Workflow not found.' });
  }

  const opConn = getProjectClient(spec.clientKey);
  if (!opConn.configured || !opConn.client) {
    return res.status(503).json({
      error: `${spec.clientKey} Supabase project is not configured.`,
      code: 'SUPABASE_NOT_CONFIGURED'
    });
  }

  const requestedTtl = Number(body.expiresIn);
  const expiresIn = Number.isFinite(requestedTtl) && requestedTtl > 0
    ? Math.min(Math.floor(requestedTtl), 900)
    : 300;

  const { data, error } = await opConn.client.storage
    .from(spec.bucket)
    .createSignedUrl(cleanPath, expiresIn);

  if (error || !data || !data.signedUrl) {
    return res.status(502).json({
      error: (error && error.message) || 'Failed to generate signed URL.'
    });
  }

  return res.status(200).json({
    ok: true,
    signedUrl: data.signedUrl,
    expiresIn,
    project: spec.clientKey,
    bucket: spec.bucket,
    path: cleanPath
  });
};
