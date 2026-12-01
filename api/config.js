// api/config.js
// Vercel Serverless API Route to expose public Main Supabase config & 5-project readiness flags.
// NEVER exposes service-role / secret keys.

const { getProjectConfig, getAllProjectStatus } = require('./_lib/supabase-clients');
const { setCorsHeaders } = require('./_lib/auth');

module.exports = (req, res) => {
  setCorsHeaders(res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const mainCfg = getProjectConfig('main');
  const projects = getAllProjectStatus();

  return res.status(200).json({
    mainSupabaseUrl: mainCfg.url,
    mainSupabaseAnonKey: mainCfg.anonKey,
    // Preserve legacy field names for backward compatibility with existing frontend callers
    supabaseUrl: mainCfg.url,
    supabaseAnonKey: mainCfg.anonKey,
    configured: Boolean(mainCfg.url && mainCfg.anonKey),
    projects
  });
};
