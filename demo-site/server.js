// Minimal static file server for the demo target.
// Plain Node, no deps. The whole point is to be boring and deterministic.
// Supports gzip for text resources so Lighthouse does not penalize the static demo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT ?? 4173);
const HOST = process.env.HOST ?? '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg']);

function resolveFile(urlPath) {
  let clean = decodeURIComponent(urlPath.split('?')[0] ?? '/');
  if (clean.endsWith('/')) clean += 'index.html';
  if (!path.extname(clean)) clean += '.html';

  const safe = path.normalize(clean).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(ROOT, safe);
  if (!full.startsWith(ROOT)) return null;
  return full;
}

function acceptsGzip(req) {
  const header = String(req.headers['accept-encoding'] ?? '');
  return header.split(',').some((part) => part.trim().toLowerCase().startsWith('gzip'));
}

const server = http.createServer((req, res) => {
  const filePath = resolveFile(req.url ?? '/');
  if (!filePath) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found</title></head><body><h1>404</h1></body></html>',
      );
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Accept-Encoding',
    };

    if (COMPRESSIBLE.has(ext) && acceptsGzip(req)) {
      const gz = zlib.gzipSync(data, { level: 6 });
      headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = gz.byteLength;
      res.writeHead(200, headers);
      res.end(gz);
      return;
    }

    headers['Content-Length'] = data.byteLength;
    res.writeHead(200, headers);
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.info(`listening on http://${HOST}:${PORT}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
