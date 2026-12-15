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
  'LICENSE',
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
binding to another host. Binding to 0.0.0.0 (or another non-loopback
address) exposes the site to your network; do it only when intended.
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
  if (!/^\d+$/.test(portText)) {
    throw new Error(`Port tidak valid: ${portText} (gunakan 1-65535).`);
  }
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Port tidak valid: ${portText} (gunakan 1-65535).`);
  }
  const host = values.host ?? DEFAULT_HOST;
  if (!host || host.length > 253 || host.trim() !== host || /[\s/\\\0[\]]/.test(host) || host === '*') {
    throw new Error(`Host tidak valid: ${host || '(kosong)'}.`);
  }
  if (Boolean(values.cert) !== Boolean(values.key)) {
    throw new Error('Opsi --cert dan --key harus dipakai berpasangan.');
  }
  return {
    port,
    host,
    cert: values.cert ?? null,
    key: values.key ?? null,
    help: Boolean(values.help),
    version: Boolean(values.version),
  };
}

export function isLoopbackHost(host) {
  const normalized = String(host || '').toLowerCase();
  if (normalized === 'localhost' || normalized === '::1') return true;
  return /^127(?:\.\d{1,3}){3}$/.test(normalized);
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

export function headersFor(entries, isHttps, { localOnly = false } = {}) {
  const headers = {};
  for (const [name, value] of entries) {
    if (!isHttps && name.toLowerCase() === 'strict-transport-security') continue;
    headers[name] = localOnly && name.toLowerCase() === 'content-security-policy'
      ? value.replace(/\s*https:\/\/static\.cloudflareinsights\.com\b/g, '')
      : value;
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
  let info;
  try {
    info = await stat(resolved);
  } catch {
    return { status: 404 };
  }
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
      'Cache-Control': 'no-store',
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

export function createAppServer({
  root = ROOT,
  isHttps = false,
  cert = null,
  key = null,
  localOnly = true,
} = {}) {
  const securityHeaders = headersFor(
    parseSecurityHeaders(readFileSync(join(root, '_headers'), 'utf8')),
    isHttps,
    { localOnly },
  );
  const handler = (req, res) => {
    handleRequest(req, res, { root, securityHeaders }).catch(() => {
      if (!res.headersSent) {
        res.writeHead(500, {
          ...securityHeaders,
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        });
      }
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
  if (!isHttps && !isLoopbackHost(options.host)) {
    console.warn('Peringatan: host bukan localhost dan HTTPS tidak aktif. Situs ini akan dapat diakses dari jaringan. Browser hanya menganggap localhost sebagai secure context, jadi Web Crypto dan pembacaan gambar bisa gagal.');
  }
  let server;
  try {
    server = createAppServer({
      root: ROOT,
      isHttps,
      cert: isHttps ? readPemFile('Sertifikat --cert', options.cert, /-----BEGIN CERTIFICATE-----/) : null,
      key: isHttps ? readPemFile('Private key --key', options.key, /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/) : null,
    });
  } catch (error) {
    console.error(`meinsert: gagal menyiapkan server: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.error(`meinsert: menerima ${signal}, menghentikan server...`);
    const timer = setTimeout(() => {
      server.closeAllConnections?.();
      process.exit(1);
    }, 5000);
    timer.unref();
    server.close(() => {
      clearTimeout(timer);
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`meinsert: port ${options.port} pada ${options.host} sudah digunakan.`);
    } else {
      console.error(`meinsert: ${error.message}`);
    }
    process.exitCode = 1;
  });
  server.listen(options.port, options.host, () => {
    const host = options.host.includes(':') ? `[${options.host}]` : options.host;
    console.log(`MeInsert ${packageVersion()} siap di ${isHttps ? 'https' : 'http'}://${host}:${options.port}/`);
  });
}

function readPemFile(label, file, pattern) {
  let contents;
  try {
    contents = readFileSync(file);
  } catch (error) {
    const reason = error.code === 'ENOENT'
      ? 'file tidak ditemukan'
      : `tidak dapat dibaca (${error.code || 'ERROR'})`;
    throw new Error(`${label} ${reason}: ${file}`);
  }
  if (!pattern.test(contents.toString('utf8'))) {
    throw new Error(`${label} bukan file PEM yang valid: ${file}`);
  }
  return contents;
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
