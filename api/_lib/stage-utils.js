// api/_lib/stage-utils.js
// Shared helpers for stage endpoints: image upload to private buckets, query parsing, client checks.

const crypto = require('crypto');
const { getProjectClient } = require('./supabase-clients');

function ensureOperationalClient(res, projectKey) {
  const conn = getProjectClient(projectKey);
  if (!conn.configured || !conn.client) {
    res.status(503).json({
      error: `${projectKey} Supabase project is not configured on the server.`,
      code: 'SUPABASE_NOT_CONFIGURED',
      project: projectKey
    });
    return { ok: false, client: null };
  }
  return { ok: true, client: conn.client };
}

function getQueryParam(req, key) {
  if (req.query && req.query[key] !== undefined) {
    return String(req.query[key]);
  }
  try {
    const u = new URL(req.url, 'http://localhost');
    return u.searchParams.get(key) || '';
  } catch (_) {
    return '';
  }
}

function decodeImageInput(item, index) {
  let raw = '';
  let contentType = 'image/jpeg';
  let fileName = `photo_${index + 1}.jpg`;

  if (typeof item === 'string') {
    raw = item;
  } else if (item && typeof item === 'object') {
    raw = item.dataUrl || item.base64 || item.data || '';
    if (item.contentType) contentType = String(item.contentType);
    if (item.fileName) {
      fileName = String(item.fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    }
  }

  if (!raw || typeof raw !== 'string') return null;

  const dataUrlMatch = raw.match(/^data:([^;]+);base64,(.+)$/);
  let base64Body = raw;
  if (dataUrlMatch) {
    contentType = dataUrlMatch[1];
    base64Body = dataUrlMatch[2];
    const ext = contentType.split('/')[1] || 'jpg';
    if (!fileName.includes('.')) {
      fileName = `${fileName}.${ext}`;
    }
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (!buffer || buffer.length === 0) return null;
  if (buffer.length > 10 * 1024 * 1024) {
    throw new Error(`Image "${fileName}" exceeds 10MB limit.`);
  }

  return { buffer, contentType, fileName };
}

/**
 * Upload an array of base64/dataUrl images into a private Supabase Storage bucket
 * under `${workflowId}/${customerId}/...` so cross-customer association is impossible.
 */
async function uploadStageImages(storageClient, bucket, workflowId, customerId, images = []) {
  if (!Array.isArray(images) || images.length === 0) {
    return { paths: [], failed: [] };
  }

  const safeCustomer = String(customerId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_');
  const paths = [];
  const failed = [];

  for (let i = 0; i < images.length; i += 1) {
    const item = images[i];
    // If already an uploaded storage path reference, keep it as-is
    if (item && typeof item === 'object' && item.storagePath && !item.dataUrl && !item.base64) {
      paths.push(String(item.storagePath));
      continue;
    }

    let decoded;
    try {
      decoded = decodeImageInput(item, i);
    } catch (err) {
      failed.push({ index: i, error: err.message });
      continue;
    }
    if (!decoded) {
      failed.push({ index: i, error: 'Invalid or empty image payload' });
      continue;
    }

    const uniqueName = `${Date.now()}_${i}_${crypto.randomBytes(4).toString('hex')}_${decoded.fileName}`;
    const objectPath = `${workflowId}/${safeCustomer}/${uniqueName}`;

    const { data, error } = await storageClient.storage
      .from(bucket)
      .upload(objectPath, decoded.buffer, {
        contentType: decoded.contentType,
        upsert: false
      });

    if (error) {
      failed.push({ index: i, error: error.message || 'Storage upload failed' });
    } else {
      paths.push((data && data.path) || objectPath);
    }
  }

  return { paths, failed };
}

module.exports = {
  ensureOperationalClient,
  getQueryParam,
  uploadStageImages
};
