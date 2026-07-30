'use strict';

/**
 * Static file server for the AssetWise loan kiosk.
 *
 * Deliberately dependency-free: the page is a single HTML file plus a few
 * assets, so pulling in Express/serve would add a install step and a supply
 * chain for no benefit. Node's own http + fs cover it.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 8080;
const HOST = '0.0.0.0'; // Railway routes to the container IP, not localhost
const ROOT = __dirname;

// The app entry is assetwise_combined.html, not index.html, so "/" maps to it
const DEFAULT_FILE = 'assetwise_combined.html';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

// Files that must never be served even though they sit in the repo
const DENY = new Set(['server.js', 'package.json', 'package-lock.json', 'railway.json', 'properties.xlsx']);

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({ 'X-Content-Type-Options': 'nosniff' }, headers || {}));
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, 'Method Not Allowed', { 'Content-Type': 'text/plain', 'Allow': 'GET, HEAD' });
  }

  const pathname = decodeURIComponent(url.parse(req.url).pathname);

  // Railway healthcheck target — answers even if the asset files are missing
  if (pathname === '/healthz') {
    return send(res, 200, 'ok', { 'Content-Type': 'text/plain' });
  }

  let rel = pathname === '/' ? DEFAULT_FILE : pathname.replace(/^\/+/, '');

  // Resolve, then confirm the result is still inside ROOT. Without this,
  // "/../../etc/passwd" style paths would escape the served directory.
  const filePath = path.resolve(ROOT, rel);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
  }
  if (DENY.has(path.basename(filePath))) {
    return send(res, 404, 'Not Found', { 'Content-Type': 'text/plain' });
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      return send(res, 404, 'Not Found', { 'Content-Type': 'text/plain' });
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    // HTML must revalidate so a redeploy is picked up; assets are immutable
    // enough to cache for a day.
    const cache = ext === '.html' ? 'no-cache' : 'public, max-age=86400';

    const headers = {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff'
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      return res.end();
    }

    res.writeHead(200, headers);
    fs.createReadStream(filePath)
      .on('error', () => res.destroy())
      .pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`AssetWise kiosk serving ${ROOT} on http://${HOST}:${PORT}`);
});

// Railway sends SIGTERM on redeploy; exit cleanly instead of being killed
['SIGTERM', 'SIGINT'].forEach(sig => {
  process.on(sig, () => {
    console.log(`${sig} received, closing server`);
    server.close(() => process.exit(0));
  });
});
