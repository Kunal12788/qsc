// api/_lib/supabase-clients.js
// Central server-side Supabase client factory for all 5 independent Supabase projects.
// Supports @supabase/supabase-js when installed, with a zero-dependency Node 18+ fetch fallback.

let createSupabaseClient = null;
try {
  ({ createClient: createSupabaseClient } = require('@supabase/supabase-js'));
} catch (_) {
  createSupabaseClient = null;
}

const PROJECTS = {
  main: {
    key: 'main',
    label: 'Main Supabase (Central Authority)',
    urlEnv: 'MAIN_SUPABASE_URL',
    secretEnv: 'MAIN_SUPABASE_SECRET_KEY',
    anonEnv: 'MAIN_SUPABASE_ANON_KEY',
    fallbackUrlEnvs: ['SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL'],
    fallbackSecretEnvs: ['MAIN_SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
    fallbackAnonEnvs: ['SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']
  },
  assayReceive: {
    key: 'assayReceive',
    label: 'Supabase 01 (ASSAY CENTER RECEIVE)',
    urlEnv: 'ASSAY_RECEIVE_SUPABASE_URL',
    secretEnv: 'ASSAY_RECEIVE_SUPABASE_SECRET_KEY',
    fallbackUrlEnvs: [],
    fallbackSecretEnvs: ['ASSAY_RECEIVE_SUPABASE_SERVICE_ROLE_KEY']
  },
  centerImage: {
    key: 'centerImage',
    label: 'Supabase 02 (CENTER IMAGE)',
    urlEnv: 'CENTER_IMAGE_SUPABASE_URL',
    secretEnv: 'CENTER_IMAGE_SUPABASE_SECRET_KEY',
    fallbackUrlEnvs: [],
    fallbackSecretEnvs: ['CENTER_IMAGE_SUPABASE_SERVICE_ROLE_KEY']
  },
  delivery: {
    key: 'delivery',
    label: 'Supabase 03 (DELIVERY)',
    urlEnv: 'DELIVERY_SUPABASE_URL',
    secretEnv: 'DELIVERY_SUPABASE_SECRET_KEY',
    fallbackUrlEnvs: [],
    fallbackSecretEnvs: ['DELIVERY_SUPABASE_SERVICE_ROLE_KEY']
  },
  deliveryAssay: {
    key: 'deliveryAssay',
    label: 'Supabase 04 (DELIVERY ASSAY CENTER)',
    urlEnv: 'DELIVERY_ASSAY_SUPABASE_URL',
    secretEnv: 'DELIVERY_ASSAY_SUPABASE_SECRET_KEY',
    fallbackUrlEnvs: [],
    fallbackSecretEnvs: ['DELIVERY_ASSAY_SUPABASE_SERVICE_ROLE_KEY']
  }
};

function readEnvWithFallbacks(primary, fallbacks = []) {
  const keys = [primary, ...fallbacks].filter(Boolean);
  for (const k of keys) {
    const val = process.env[k];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function getProjectConfig(projectKey) {
  const spec = PROJECTS[projectKey];
  if (!spec) {
    return {
      key: projectKey,
      configured: false,
      url: '',
      secretKey: '',
      anonKey: ''
    };
  }
  const url = readEnvWithFallbacks(spec.urlEnv, spec.fallbackUrlEnvs);
  const secretKey = readEnvWithFallbacks(spec.secretEnv, spec.fallbackSecretEnvs);
  const anonKey = spec.anonEnv ? readEnvWithFallbacks(spec.anonEnv, spec.fallbackAnonEnvs) : '';
  return {
    key: spec.key,
    label: spec.label,
    configured: Boolean(url && secretKey),
    url,
    secretKey,
    anonKey
  };
}

function normalizeError(err, fallbackMessage = 'Supabase request failed') {
  if (!err) return null;
  if (typeof err === 'string') return { message: err };
  return {
    message: err.message || err.msg || err.error_description || fallbackMessage,
    code: err.code || err.statusCode || undefined,
    details: err.details || undefined,
    hint: err.hint || undefined
  };
}

/**
 * Lightweight zero-dependency fetch-based Supabase client for Node 18+
 * Implements the subset of @supabase/supabase-js used by the SSR backend:
 *  - client.from(table).select/insert/update/upsert/delete + filters + order + limit + single/maybeSingle
 *  - client.storage.from(bucket).upload / createSignedUrl / remove
 *  - client.rpc(functionName, args)
 *  - client.auth.getUser(jwt)
 */
function createFetchClient(baseUrl, secretKey) {
  const cleanBase = baseUrl.replace(/\/+$/, '');

  function buildHeaders(extra = {}) {
    return {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
      ...extra
    };
  }

  async function requestJson(url, options = {}) {
    try {
      const resp = await fetch(url, options);
      const text = await resp.text();
      let parsed = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch (_) {
          parsed = text;
        }
      }
      if (!resp.ok) {
        const errObj = typeof parsed === 'object' && parsed !== null
          ? parsed
          : { message: typeof parsed === 'string' && parsed ? parsed : `HTTP ${resp.status}` };
        errObj.statusCode = resp.status;
        return { data: null, error: normalizeError(errObj), count: null };
      }
      let count = null;
      const contentRange = resp.headers.get('content-range');
      if (contentRange && contentRange.includes('/')) {
        const total = contentRange.split('/')[1];
        if (total && total !== '*') {
          const n = Number(total);
          if (!Number.isNaN(n)) count = n;
        }
      }
      return { data: parsed, error: null, count };
    } catch (err) {
      return { data: null, error: normalizeError(err, 'Network error contacting Supabase'), count: null };
    }
  }

  function from(table) {
    const state = {
      method: 'GET',
      selectCols: '*',
      filters: [],
      orders: [],
      limitVal: null,
      rangeVal: null,
      body: null,
      prefer: [],
      singleMode: null, // 'single' | 'maybeSingle'
      headOnly: false,
      countMode: null,
      onConflict: null
    };

    const builder = {
      select(columns = '*', opts = {}) {
        if (state.method === 'GET') {
          state.selectCols = columns;
        } else {
          state.prefer.push('return=representation');
          if (columns && columns !== '*') {
            state.selectCols = columns;
          }
        }
        if (opts && opts.count) {
          state.countMode = opts.count;
          state.prefer.push(`count=${opts.count}`);
        }
        if (opts && opts.head) {
          state.headOnly = true;
        }
        return builder;
      },
      insert(rows, opts = {}) {
        state.method = 'POST';
        state.body = rows;
        if (opts && opts.returning !== 'minimal') {
          state.prefer.push('return=representation');
        }
        return builder;
      },
      update(values) {
        state.method = 'PATCH';
        state.body = values;
        state.prefer.push('return=representation');
        return builder;
      },
      upsert(rows, opts = {}) {
        state.method = 'POST';
        state.body = rows;
        state.prefer.push('resolution=merge-duplicates', 'return=representation');
        if (opts && opts.onConflict) {
          state.onConflict = opts.onConflict;
        }
        return builder;
      },
      delete() {
        state.method = 'DELETE';
        state.prefer.push('return=representation');
        return builder;
      },
      eq(col, val) {
        state.filters.push([col, `eq.${val}`]);
        return builder;
      },
      neq(col, val) {
        state.filters.push([col, `neq.${val}`]);
        return builder;
      },
      gte(col, val) {
        state.filters.push([col, `gte.${val}`]);
        return builder;
      },
      lte(col, val) {
        state.filters.push([col, `lte.${val}`]);
        return builder;
      },
      ilike(col, pattern) {
        state.filters.push([col, `ilike.${pattern}`]);
        return builder;
      },
      in(col, arr) {
        const list = Array.isArray(arr) ? arr.join(',') : '';
        state.filters.push([col, `in.(${list})`]);
        return builder;
      },
      order(col, opts = {}) {
        const dir = opts && opts.ascending === false ? 'desc' : 'asc';
        state.orders.push(`${col}.${dir}`);
        return builder;
      },
      limit(n) {
        state.limitVal = n;
        return builder;
      },
      range(fromIdx, toIdx) {
        state.rangeVal = [fromIdx, toIdx];
        return builder;
      },
      single() {
        state.singleMode = 'single';
        return builder;
      },
      maybeSingle() {
        state.singleMode = 'maybeSingle';
        return builder;
      },
      async execute() {
        const url = new URL(`${cleanBase}/rest/v1/${encodeURIComponent(table)}`);
        if (state.method === 'GET' || state.prefer.includes('return=representation')) {
          url.searchParams.set('select', state.selectCols || '*');
        }
        if (state.onConflict) {
          url.searchParams.set('on_conflict', state.onConflict);
        }
        for (const [col, expr] of state.filters) {
          url.searchParams.append(col, expr);
        }
        if (state.orders.length > 0) {
          url.searchParams.set('order', state.orders.join(','));
        }
        if (state.limitVal !== null && state.limitVal !== undefined) {
          url.searchParams.set('limit', String(state.limitVal));
        }

        const headers = buildHeaders({
          'Content-Type': 'application/json'
        });
        if (state.prefer.length > 0) {
          headers.Prefer = Array.from(new Set(state.prefer)).join(',');
        }
        if (state.rangeVal) {
          headers.Range = `${state.rangeVal[0]}-${state.rangeVal[1]}`;
        }

        const result = await requestJson(url.toString(), {
          method: state.headOnly ? 'HEAD' : state.method,
          headers,
          body: state.body !== null ? JSON.stringify(state.body) : undefined
        });

        if (result.error) return result;

        if (state.singleMode) {
          const rows = Array.isArray(result.data) ? result.data : (result.data ? [result.data] : []);
          if (state.singleMode === 'single') {
            if (rows.length === 0) {
              return { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' }, count: result.count };
            }
            return { data: rows[0], error: null, count: result.count };
          }
          return { data: rows[0] || null, error: null, count: result.count };
        }

        return result;
      },
      then(resolve, reject) {
        return builder.execute().then(resolve, reject);
      }
    };

    return builder;
  }

  const storage = {
    from(bucket) {
      return {
        async upload(objectPath, fileBuffer, options = {}) {
          const cleanPath = String(objectPath || '').replace(/^\/+/, '');
          const encodedPath = cleanPath.split('/').map(encodeURIComponent).join('/');
          const url = `${cleanBase}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;
          const headers = buildHeaders({
            'Content-Type': options.contentType || 'application/octet-stream',
            'x-upsert': options.upsert ? 'true' : 'false'
          });
          const res = await requestJson(url, {
            method: 'POST',
            headers,
            body: fileBuffer
          });
          if (res.error) return { data: null, error: res.error };
          return { data: { path: cleanPath }, error: null };
        },
        async createSignedUrl(objectPath, expiresIn = 300) {
          const cleanPath = String(objectPath || '').replace(/^\/+/, '');
          const encodedPath = cleanPath.split('/').map(encodeURIComponent).join('/');
          const url = `${cleanBase}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodedPath}`;
          const headers = buildHeaders({ 'Content-Type': 'application/json' });
          const res = await requestJson(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({ expiresIn })
          });
          if (res.error) return { data: null, error: res.error };
          const signedPath = res.data && (res.data.signedURL || res.data.signedUrl);
          if (!signedPath) {
            return { data: null, error: { message: 'Signed URL not returned by storage API' } };
          }
          const fullUrl = signedPath.startsWith('http')
            ? signedPath
            : `${cleanBase}/storage/v1${signedPath.startsWith('/') ? '' : '/'}${signedPath}`;
          return { data: { signedUrl: fullUrl }, error: null };
        },
        async createSignedUrls(objectPaths, expiresIn = 300) {
          const cleanPaths = (Array.isArray(objectPaths) ? objectPaths : [])
            .map(p => String(p || '').replace(/^\/+/, ''))
            .filter(Boolean);
          if (!cleanPaths.length) return { data: [], error: null };
          const url = `${cleanBase}/storage/v1/object/sign/${encodeURIComponent(bucket)}`;
          const headers = buildHeaders({ 'Content-Type': 'application/json' });
          const res = await requestJson(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({ expiresIn, paths: cleanPaths })
          });
          if (res.error) return { data: null, error: res.error };
          const rows = Array.isArray(res.data) ? res.data : [];
          const mapped = rows.map((row, idx) => {
            const sp = row && (row.signedURL || row.signedUrl);
            const full = sp
              ? (sp.startsWith('http') ? sp : `${cleanBase}/storage/v1${sp.startsWith('/') ? '' : '/'}${sp}`)
              : null;
            return { path: (row && row.path) || cleanPaths[idx], signedUrl: full, error: row && row.error ? row.error : null };
          });
          return { data: mapped, error: null };
        },
        async remove(paths) {
          const list = Array.isArray(paths) ? paths : [paths];
          const url = `${cleanBase}/storage/v1/object/${encodeURIComponent(bucket)}`;
          const headers = buildHeaders({ 'Content-Type': 'application/json' });
          const res = await requestJson(url, {
            method: 'DELETE',
            headers,
            body: JSON.stringify({ prefixes: list })
          });
          return { data: res.data, error: res.error };
        }
      };
    }
  };

  const auth = {
    async getUser(jwt) {
      if (!jwt) {
        return { data: { user: null }, error: { message: 'Missing JWT token' } };
      }
      const url = `${cleanBase}/auth/v1/user`;
      const res = await requestJson(url, {
        method: 'GET',
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${jwt}`
        }
      });
      if (res.error) {
        return { data: { user: null }, error: res.error };
      }
      return { data: { user: res.data }, error: null };
    }
  };

  async function rpc(functionName, args = {}) {
    const res = await requestJson(`${cleanBase}/rest/v1/rpc/${encodeURIComponent(functionName)}`, {
      method: 'POST',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(args || {})
    });
    return { data: res.data, error: res.error };
  }

  return {
    from,
    rpc,
    storage,
    auth,
    __isFetchFallback: true
  };
}

const clientCache = new Map();

function getProjectClient(projectKey) {
  const cfg = getProjectConfig(projectKey);
  if (!cfg.configured) {
    return {
      configured: false,
      project: projectKey,
      client: null,
      error: `${cfg.label || projectKey} is not configured`
    };
  }

  const cacheKey = `${cfg.key}:${cfg.url}:${cfg.secretKey.slice(0, 8)}`;
  if (clientCache.has(cacheKey)) {
    return {
      configured: true,
      project: projectKey,
      url: cfg.url,
      client: clientCache.get(cacheKey)
    };
  }

  let client;
  if (createSupabaseClient) {
    client = createSupabaseClient(cfg.url, cfg.secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  } else {
    client = createFetchClient(cfg.url, cfg.secretKey);
  }

  clientCache.set(cacheKey, client);
  return {
    configured: true,
    project: projectKey,
    url: cfg.url,
    client
  };
}

function getAllProjectStatus() {
  const main = getProjectConfig('main');
  const assayReceive = getProjectConfig('assayReceive');
  const centerImage = getProjectConfig('centerImage');
  const delivery = getProjectConfig('delivery');
  const deliveryAssay = getProjectConfig('deliveryAssay');

  return {
    main: main.configured,
    assayReceive: assayReceive.configured,
    centerImage: centerImage.configured,
    delivery: delivery.configured,
    deliveryAssay: deliveryAssay.configured
  };
}

module.exports = {
  PROJECTS,
  getProjectConfig,
  getProjectClient,
  getAllProjectStatus,
  createFetchClient
};
