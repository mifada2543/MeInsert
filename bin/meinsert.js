#!/usr/bin/env node
/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { createReadStream, readFileSync, realpathSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { dirname, extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_PORT = 8000;
export const DEFAULT_HOST = '127.0.0.1';
export const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
export const SITE_FILES = new Set([
  'index.html',
  'single.html',
  'batch.html',
  'about.html',
  'privacy.html',
  'Terms.html',
  'manifest.json',
  'sw.js',
  'robots.txt',
  'sitemap.xml',
  'NOTICE.md',
  'NOTICE-en.md',
  'TERMS.md',
  'TERMS-en.md',
  'PRIVACY.md',
  'PRIVACY-en.md',
  '.well-known/security.txt',
]);
export const SITE_PREFIXES = ['assets/'];
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
  '.br': 'application/wasm',
};
const USAGE = `Usage: meinsert [options]

Serve the MeInsert site locally.

Options:
  -p, --port <port>   Port to listen on (1-65535, default ${DEFAULT_PORT})
  -H, --host <host>   Address to bind (default ${DEFAULT_HOST})
      --cert <file>   TLS certificate in PEM format; requires --key
      --key <file>    TLS private key in PEM format; requires --cert
  -h, --help          Show this help
  -v, --version       Show the version

Without --cert/--key the site is served over HTTP. Browsers only treat
localhost as a secure context, so use HTTPS (or a reverse proxy) when
binding to another host.
`;
const realRoots = new Map();

function packageVersion() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function parseCliArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      port: { type: 'string', short: 'p' },
      host: { type: 'string', short: 'H' },
      cert: { type: 'string' },
      key: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
    strict: true,
    allowPositionals: false,
  });
  const portText = values.port ?? String(DEFAULT_PORT);
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Port tidak valid: ${portText} (gunakan 1-65535).`);
  }
  if (Boolean(values.cert) !== Boolean(values.key)) {
    throw new Error('Opsi --cert dan --key harus dipakai berpasangan.');
  }
  return {
    port,
    host: values.host ?? DEFAULT_HOST,
    cert: values.cert ?? null,
    key: values.key ?? null,
    help: Boolean(values.help),
    version: Boolean(values.version),
  };
}

export function isAllowedSitePath(sitePath) {
  return SITE_FILES.has(sitePath) || SITE_PREFIXES.some((prefix) => sitePath.startsWith(prefix));
}

export function parseSecurityHeaders(text) {
  const entries = [];
  let section = null;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) {
      section = line.trim();
      continue;
    }
    if (section !== '/*') continue;
    const index = line.indexOf(':');
    if (index <= 0) continue;
    const name = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    if (!name || !value) continue;
    if (name.toLowerCase() === 'cache-control') continue;
    entries.push([name, value]);
  }
  return entries;
}

export function headersFor(entries, isHttps) {
  const headers = {};
  for (const [name, value] of entries) {
    if (!isHttps && name.toLowerCase() === 'strict-transport-security') continue;
    headers[name] = value;
  }
  return headers;
}

export function contentTypeFor(file) {
  return CONTENT_TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
}

async function realRootOf(root) {
  if (!realRoots.has(root)) realRoots.set(root, await realpath(root));
  return realRoots.get(root);
}

export async function resolveRequestPath(root, requestUrl) {
  let pathname;
  try {
    pathname = new URL(requestUrl || '/', 'http://meinsert.local').pathname;
  } catch {
    return { status: 400 };
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { status: 400 };
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return { status: 400 };
  const segments = decoded.split('/').filter(Boolean);
  if (segments.some((segment) => segment === '..')) return { status: 404 };
  if (!segments.length) segments.push('index.html');
  const sitePath = segments.join('/');
  if (segments.some((segment) => segment.startsWith('.')) && sitePath !== '.well-known/security.txt') {
    return { status: 404 };
  }
  if (!isAllowedSitePath(sitePath)) return { status: 404 };
  const target = join(root, ...segments);
  let resolved;
  try {
    resolved = await realpath(target);
  } catch {
    return { status: 404 };
  }
  const rootPath = await realRootOf(root);
  if (resolved !== rootPath && !resolved.startsWith(rootPath + sep)) return { status: 404 };
  const info = await stat(resolved);
  if (!info.isFile()) return { status: 404 };
  return { file: resolved, size: info.size };
}

async function handleRequest(req, res, { root, securityHeaders }) {
  const send = (status, body, extra = {}) => {
    const text = `${body}\n`;
    res.writeHead(status, {
      ...securityHeaders,
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Length': Buffer.byteLength(text),
      ...extra,
    });
    res.end(req.method === 'HEAD' ? undefined : text);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(405, 'Method not allowed', { Allow: 'GET, HEAD' });
  }
  const found = await resolveRequestPath(root, req.url);
  if (found.status === 400) return send(400, 'Bad request');
  if (found.status) return send(found.status, 'Not found');
  res.writeHead(200, {
    ...securityHeaders,
    'Content-Type': contentTypeFor(found.file),
    'Content-Length': found.size,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(found.file).on('error', () => res.destroy()).pipe(res);
}

export function createAppServer({ root = ROOT, isHttps = false, cert = null, key = null } = {}) {
  const securityHeaders = headersFor(
    parseSecurityHeaders(readFileSync(join(root, '_headers'), 'utf8')),
    isHttps,
  );
  const handler = (req, res) => {
    handleRequest(req, res, { root, securityHeaders }).catch(() => {
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end();
    });
  };
  const server = isHttps ? createHttpsServer({ cert, key }, handler) : createHttpServer(handler);
  server.on('clientError', (_error, socket) => {
    if (!socket.writable) return socket.destroy();
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
  });
  return server;
}

async function main() {
  let options;
  try {
    options = parseCliArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`meinsert: ${error.message}`);
    console.error('Jalankan "meinsert -h" untuk bantuan.');
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    console.log(USAGE);
    return;
  }
  if (options.version) {
    console.log(`meinsert ${packageVersion()}`);
    return;
  }
  const isHttps = Boolean(options.cert);
  if (!isHttps && !LOOPBACK_HOSTS.has(options.host)) {
    console.warn('Peringatan: host bukan localhost dan HTTPS tidak aktif. Browser hanya menganggap localhost sebagai secure context, jadi Web Crypto dan pembacaan gambar bisa gagal.');
  }
  let server;
  try {
    server = createAppServer({
      root: ROOT,
      isHttps,
      cert: isHttps ? readFileSync(options.cert) : null,
      key: isHttps ? readFileSync(options.key) : null,
    });
  } catch (error) {
    console.error(`meinsert: gagal menyiapkan server: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  server.on('error', (error) => {
    console.error(`meinsert: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(options.port, options.host, () => {
    const host = options.host.includes(':') ? `[${options.host}]` : options.host;
    console.log(`MeInsert ${packageVersion()} siap di ${isHttps ? 'https' : 'http'}://${host}:${options.port}/`);
  });
}

function invokedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (invokedDirectly()) await main();
