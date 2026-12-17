// server.js
// Local development & SSR server on port 3000.
// Loads .env / .env.local, parses JSON & multipart/form-data bodies, routes /api/* to Vercel handlers,
// and serves static assets.

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const API_DIR = path.join(ROOT_DIR, 'api');
const MAX_BODY_BYTES = 25 * 1024 * 1024; // 25 MB for captured camera images

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf'
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env'));
loadEnvFile(path.join(ROOT_DIR, '.env.local'));

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseMultipart(buffer, contentType) {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) return {};
  const boundary = match[1] || match[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const result = {};
  const files = [];

  let start = buffer.indexOf(boundaryBuf);
  while (start !== -1) {
    start += boundaryBuf.length;
    if (buffer.slice(start, start + 2).toString() === '--') break;
    if (buffer.slice(start, start + 2).toString() === '\r\n') start += 2;
    const next = buffer.indexOf(boundaryBuf, start);
    if (next === -1) break;

    const part = buffer.slice(start, next - 2); // strip trailing \r\n
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd !== -1) {
      const headerStr = part.slice(0, headerEnd).toString('utf8');
      const bodyBuf = part.slice(headerEnd + 4);
      const nameMatch = headerStr.match(/name="([^"]+)"/i);
      const fileMatch = headerStr.match(/filename="([^"]+)"/i);
      const typeMatch = headerStr.match(/Content-Type:\s*([^\r\n]+)/i);

      if (nameMatch) {
        const fieldName = nameMatch[1];
        if (fileMatch) {
          files.push({
            fieldName,
            fileName: fileMatch[1],
            contentType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
            base64: bodyBuf.toString('base64')
          });
        } else {
          result[fieldName] = bodyBuf.toString('utf8');
        }
      }
    }
    start = next;
  }

  if (files.length > 0) {
    result.images = files;
  }
  return result;
}

async function parseRequestBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return {};
  }
  const raw = await readRawBody(req);
  req.rawBody = raw; // the exact bytes (the WhatsApp webhook checks Meta's signature on them)
  if (!raw || raw.length === 0) return {};

  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('application/json')) {
    return JSON.parse(raw.toString('utf8'));
  }
  if (ct.includes('multipart/form-data')) {
    return parseMultipart(raw, req.headers['content-type']);
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw.toString('utf8')));
  }
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch (_) {
    return { raw: raw.toString('utf8') };
  }
}

function enhanceResponse(res) {
  res.status = function status(code) {
    res.statusCode = code;
    return res;
  };
  res.json = function json(obj) {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=UTF-8');
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  res.send = function send(body) {
    if (typeof body === 'object' && body !== null && !Buffer.isBuffer(body)) {
      return res.json(body);
    }
    res.end(body);
    return res;
  };
  return res;
}

function resolveApiHandler(reqPath) {
  // Strip /api/ prefix and prevent traversal or access to _lib
  const rel = reqPath.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  if (!rel || rel.startsWith('_') || rel.includes('/_') || rel.includes('..')) {
    return null;
  }
  const candidate = path.resolve(API_DIR, `${rel}.js`);
  if (!candidate.startsWith(API_DIR + path.sep)) {
    return null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return { file: candidate, params: {} };
  }
  // Dynamic segment, like Vercel: /api/stages/bootstrap -> api/stages/[stage].js with stage=bootstrap
  const slash = rel.lastIndexOf('/');
  const dir = path.resolve(API_DIR, slash >= 0 ? rel.slice(0, slash) : '.');
  const last = slash >= 0 ? rel.slice(slash + 1) : rel;
  if ((dir === API_DIR || dir.startsWith(API_DIR + path.sep)) && fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
    const dyn = fs.readdirSync(dir).find((n) => /^\[[A-Za-z0-9_]+\]\.js$/.test(n));
    if (dyn) {
      return { file: path.join(dir, dyn), params: { [dyn.slice(1, -4)]: decodeURIComponent(last) } };
    }
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  let reqPath = parsedUrl.pathname;

  if (reqPath.startsWith('/api/')) {
    const route = resolveApiHandler(reqPath);
    const handlerPath = route && route.file;
    enhanceResponse(res);
    if (!handlerPath) {
      return res.status(404).json({ error: 'API route not found' });
    }

    req.query = Object.assign(Object.fromEntries(parsedUrl.searchParams.entries()), route.params);
    try {
      req.body = await parseRequestBody(req);
    } catch (err) {
      return res.status(400).json({ error: `Invalid request body: ${err.message}` });
    }

    try {
      const handler = require(handlerPath);
      await handler(req, res);
    } catch (err) {
      console.error(`[API Error] ${req.method} ${reqPath}:`, err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
    return;
  }

  // Static file routing (matching vercel.json rewrites)
  if (reqPath === '/' || reqPath === '') {
    reqPath = '/index.html';
  } else if (reqPath === '/login') {
    reqPath = '/login.html';
  } else if (reqPath === '/signin') {
    reqPath = '/signin.html';
  }

  const filePath = path.resolve(ROOT_DIR, `.${reqPath}`);
  if (!filePath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=UTF-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*'
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running at http://localhost:${PORT}/`);
    console.log(`API routes mounted from ${API_DIR}`);
  });
}

module.exports = server;
