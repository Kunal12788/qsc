// api/_lib/dispatch.js
// Vercel's Hobby plan allows at most 12 serverless functions per deployment, and every
// file directly under /api counts as one. So each group of endpoints is served by one
// dynamic-route function (api/<group>/[name].js) that hands the request to the matching
// handler in api/_handlers/<group>/ (folders starting with "_" are not functions).
// URLs stay exactly the same, e.g. /api/stages/bootstrap.

function lastPathSegment(url) {
  const path = String(url || '').split('?')[0].replace(/\/+$/, '');
  return decodeURIComponent(path.slice(path.lastIndexOf('/') + 1));
}

function createDispatcher(paramName, handlers) {
  return async function dispatch(req, res) {
    const fromQuery = req.query && req.query[paramName];
    const name = String(Array.isArray(fromQuery) ? fromQuery[0] : (fromQuery || lastPathSegment(req.url)));
    if (!Object.prototype.hasOwnProperty.call(handlers, name)) {
      res.statusCode = 404;
      if (typeof res.status === 'function' && typeof res.json === 'function') {
        return res.status(404).json({ error: 'API route not found' });
      }
      res.setHeader('Content-Type', 'application/json; charset=UTF-8');
      return res.end(JSON.stringify({ error: 'API route not found' }));
    }
    // The route name isn't a parameter of the handler itself.
    if (req.query && Object.prototype.hasOwnProperty.call(req.query, paramName)) {
      delete req.query[paramName];
    }
    return handlers[name]()(req, res);
  };
}

module.exports = { createDispatcher, lastPathSegment };
