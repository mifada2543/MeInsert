/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  ROOT,
  headersFor,
  createAppServer,
  isLoopbackHost,
  parseCliArgs,
  parseSecurityHeaders,
  resolveRequestPath,
} from '../../bin/meinsert.js';

const CLI = join(ROOT, 'bin', 'meinsert.js');
const run = promisify(execFile);

function request(port, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

function httpsRequest(port, path) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      host: '127.0.0.1',
      port,
      path,
      rejectUnauthorized: false,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function startServer(options = {}) {
  const server = createAppServer({ root: ROOT, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, port: server.address().port };
}

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

function waitForReady(child) {
  return new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`server did not start: ${stderr}`)), 15_000);
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.stdout.on('data', (chunk) => {
      if (!String(chunk).includes('siap di')) return;
      clearTimeout(timer);
      resolve({ stderr: () => stderr });
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited before listening (${code}): ${stderr}`));
    });
  });
}

function waitForExit(child) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not exit')), 10_000);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

test('CLI defaults bind 127.0.0.1:8000', () => {
  assert.deepEqual(parseCliArgs([]), {
    port: 8000,
    host: '127.0.0.1',
    cert: null,
    key: null,
    help: false,
    version: false,
  });
});

test('CLI accepts -p, -H, --cert/--key, -h and -v', () => {
  assert.equal(parseCliArgs(['-p', '9000']).port, 9000);
  assert.equal(parseCliArgs(['--port', '65535']).port, 65535);
  assert.equal(parseCliArgs(['-H', '0.0.0.0']).host, '0.0.0.0');
  assert.equal(parseCliArgs(['--host', 'localhost']).host, 'localhost');
  const tls = parseCliArgs(['--cert', 'fullchain.pem', '--key', 'privkey.pem']);
  assert.equal(tls.cert, 'fullchain.pem');
  assert.equal(tls.key, 'privkey.pem');
  assert.equal(parseCliArgs(['-h']).help, true);
  assert.equal(parseCliArgs(['-v']).version, true);
});

test('CLI rejects an empty or unsafe host instead of binding broadly', () => {
  for (const value of ['', ' ', '127.0.0.1/..', 'foo bar', '[::1]', '0.0.0.0\n', '*']) {
    assert.throws(() => parseCliArgs([`--host=${value}`]), /Host tidak valid/, `host ${JSON.stringify(value)}`);
  }
  assert.equal(parseCliArgs(['--host=127.0.0.2']).host, '127.0.0.2');
  assert.equal(parseCliArgs(['--host=::1']).host, '::1');
});

test('loopback detection covers localhost and the 127/8 range', () => {
  for (const value of ['localhost', 'LOCALHOST', '::1', '127.0.0.1', '127.10.20.30']) {
    assert.equal(isLoopbackHost(value), true, value);
  }
  for (const value of ['0.0.0.0', '::', '192.168.1.10', 'meinsert.local', '']) {
    assert.equal(isLoopbackHost(value), false, value);
  }
});

test('CLI validates the port range', () => {
  for (const value of ['0', '65536', 'abc', '12.5', '']) {
    assert.throws(() => parseCliArgs([`--port=${value}`]), /Port tidak valid/, `port ${JSON.stringify(value)}`);
  }
  assert.throws(() => parseCliArgs(['-p', '-1']));
});

test('CLI requires --cert and --key together', () => {
  assert.throws(() => parseCliArgs(['--cert', 'cert.pem']), /berpasangan/);
  assert.throws(() => parseCliArgs(['--key', 'key.pem']), /berpasangan/);
});

test('CLI rejects unknown options', () => {
  assert.throws(() => parseCliArgs(['--unknown']));
  assert.throws(() => parseCliArgs(['leftover']));
});

test('security headers come from the /* block and HSTS only applies to HTTPS', async () => {
  const entries = parseSecurityHeaders(await readFile(join(ROOT, '_headers'), 'utf8'));
  const insecure = headersFor(entries, false);
  const secure = headersFor(entries, true);
  const local = headersFor(entries, false, { localOnly: true });
  assert.ok(insecure['Content-Security-Policy']);
  assert.ok(insecure['X-Content-Type-Options']);
  assert.equal(insecure['Strict-Transport-Security'], undefined);
  assert.ok(secure['Strict-Transport-Security']);
  assert.equal(insecure['Cache-Control'], undefined);
  assert.match(insecure['Content-Security-Policy'], /static\.cloudflareinsights\.com/);
  assert.doesNotMatch(local['Content-Security-Policy'], /cloudflareinsights/);
  assert.match(local['Content-Security-Policy'], /'wasm-unsafe-eval'/);
});

test('served files follow the site allowlist', async () => {
  const { server, port } = await startServer();
  try {
    const home = await request(port, '/');
    assert.equal(home.status, 200);
    assert.match(home.headers['content-type'], /text\/html/);
    assert.doesNotMatch(home.headers['content-security-policy'], /cloudflareinsights/);
    assert.match(home.headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal((await request(port, '/assets/js/app.js')).status, 200);
    assert.equal((await request(port, '/manifest.json')).status, 200);
    assert.equal((await request(port, '/.well-known/security.txt')).status, 200);
    assert.equal((await request(port, '/sw.js')).status, 200);
    assert.equal((await request(port, '/LICENSE')).status, 200);
    assert.equal((await request(port, '/index.html?cache-bust=1')).status, 200);
    for (const path of ['/package.json', '/package-lock.json', '/bin/meinsert.js', '/.gitignore',
      '/node_modules/mediabunny/package.json', '/tests/unit/cli.test.js', '/scripts/vendor.mjs',
      '/docs/id/README.md', '/README.md', '/CHANGELOG.md', '/_headers', '/assets',
      '/assets/', '/assets-not-allowed/file.txt', '/missing.txt', '/favicon.ico']) {
      assert.equal((await request(port, path)).status, 404, `${path} must be hidden`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('only GET and HEAD are served', async () => {
  const { server, port } = await startServer();
  try {
    const head = await request(port, '/', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body.length, 0);
    assert.ok(Number(head.headers['content-length']) > 0);
    for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
      const response = await request(port, '/', method);
      assert.equal(response.status, 405, method);
      assert.equal(response.headers.allow, 'GET, HEAD');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('traversal, encoded traversal and null bytes are rejected', async () => {
  const { server, port } = await startServer();
  try {
    assert.equal((await request(port, '/../package.json')).status, 404);
    assert.equal((await request(port, '/assets/../package.json')).status, 404);
    assert.equal((await request(port, '/%2e%2e/package.json')).status, 404);
    assert.equal((await request(port, '/assets/%2e%2e/package.json')).status, 404);
    assert.equal((await request(port, '/index.html%00.txt')).status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('symlinks pointing outside the package root are rejected', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'meinsert-cli-'));
  try {
    const root = join(temp, 'site');
    await mkdir(join(root, 'assets'), { recursive: true });
    await writeFile(join(root, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
    await writeFile(join(root, 'assets', 'ok.txt'), 'ok');
    await writeFile(join(temp, 'secret.txt'), 'secret');
    await symlink(join(temp, 'secret.txt'), join(root, 'assets', 'leak.txt'));
    assert.equal((await resolveRequestPath(root, '/assets/ok.txt')).size, 2);
    assert.equal((await resolveRequestPath(root, '/assets/leak.txt')).status, 404);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('a malformed request does not kill the server', async () => {
  const { server, port } = await startServer();
  try {
    const response = await new Promise((resolve, reject) => {
      const socket = net.connect(port, '127.0.0.1');
      let data = '';
      socket.on('data', (chunk) => { data += chunk; });
      socket.on('close', () => resolve(data));
      socket.on('error', reject);
      socket.write('BROKEN REQUEST\r\n\r\n');
    });
    assert.match(response, /400 Bad Request/);
    assert.equal((await request(port, '/')).status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('CLI prints help and version', async () => {
  const help = await run(process.execPath, [CLI, '-h']);
  assert.match(help.stdout, /Usage: meinsert/);
  assert.match(help.stdout, /--cert/);
  const version = await run(process.execPath, [CLI, '-v']);
  assert.match(version.stdout.trim(), /^meinsert \d+\.\d+\.\d+$/);
});

test('CLI exits with an error for an invalid port', async () => {
  await assert.rejects(run(process.execPath, [CLI, '-p', '0']), /Port tidak valid/);
});

test('CLI warns when binding beyond localhost without HTTPS', async () => {
  const port = await freePort();
  const child = spawn(process.execPath, [CLI, '-H', '0.0.0.0', '-p', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const ready = await waitForReady(child);
    assert.match(ready.stderr(), /Peringatan/);
    assert.equal((await request(port, '/')).status, 200);
  } finally {
    child.kill('SIGTERM');
    await waitForExit(child);
  }
});

test('CLI exits cleanly on SIGTERM', async () => {
  const port = await freePort();
  const child = spawn(process.execPath, [CLI, '-p', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  await waitForReady(child);
  assert.equal((await request(port, '/')).status, 200);
  child.kill('SIGTERM');
  const result = await waitForExit(child);
  assert.equal(result.code, 0);
  assert.equal(result.signal, null);
});

test('CLI reports a used port and exits nonzero', async () => {
  const blocker = net.createServer();
  await new Promise((resolve) => blocker.listen(0, '127.0.0.1', resolve));
  const port = blocker.address().port;
  const child = spawn(process.execPath, [CLI, '-p', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  try {
    const result = await waitForExit(child);
    assert.equal(result.code, 1);
    assert.match(stderr, /sudah digunakan/);
  } finally {
    await new Promise((resolve) => blocker.close(resolve));
  }
});

test('encoded separators, double encoding and alternate separators stay rejected', async () => {
  const { server, port } = await startServer();
  try {
    const cases = [
      ['/%5c..%5cpackage.json', 400],
      ['/assets%5c..%5cpackage.json', 400],
      ['/%252e%252e/package.json', 404],
      ['/assets/%2e%2e/%2e%2e/package.json', 404],
      ['/%2e%2e%2fpackage.json', 404],
      ['/assets%2f..%2fpackage.json', 404],
      ['/assets/%2E%2E/package.json', 404],
    ];
    for (const [path, status] of cases) {
      assert.equal((await request(port, path)).status, status, path);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('served files use explicit MIME types and cache policies', async () => {
  const { server, port } = await startServer();
  try {
    const cases = [
      ['/index.html', /^text\/html; charset=utf-8$/],
      ['/assets/js/app.js', /^text\/javascript; charset=utf-8$/],
      ['/assets/css/app.bundle.css', /^text\/css; charset=utf-8$/],
      ['/manifest.json', /^application\/json; charset=utf-8$/],
      ['/sitemap.xml', /^application\/xml; charset=utf-8$/],
      ['/robots.txt', /^text\/plain; charset=utf-8$/],
      ['/assets/img/icon-512.webp', /^image\/webp$/],
      ['/assets/img/og-image.jpg', /^image\/jpeg$/],
      ['/assets/fonts/ibm-plex-sans-latin.woff2', /^font\/woff2$/],
      ['/assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br', /^application\/wasm$/],
      ['/NOTICE.md', /^text\/markdown; charset=utf-8$/],
    ];
    for (const [path, expected] of cases) {
      const response = await request(port, path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers['content-type'], expected, path);
      assert.equal(response.headers['x-content-type-options'], 'nosniff', path);
      assert.equal(response.headers['cache-control'], 'no-cache', path);
    }
    const missing = await request(port, '/missing.txt');
    assert.equal(missing.status, 404);
    assert.equal(missing.headers['cache-control'], 'no-store');
    const method = await request(port, '/', 'POST');
    assert.equal(method.status, 405);
    assert.equal(method.headers['cache-control'], 'no-store');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('TLS mode serves HTTPS with HSTS and the tightened local CSP', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'meinsert-tls-'));
  const cert = join(temp, 'cert.pem');
  const key = join(temp, 'key.pem');
  try {
    try {
      await run('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
        '-subj', '/CN=localhost', '-keyout', key, '-out', cert]);
    } catch {
      t.skip('openssl is not available; HTTPS smoke test skipped');
      return;
    }
    const { server, port } = await startServer({
      isHttps: true,
      cert: await readFile(cert),
      key: await readFile(key),
    });
    try {
      const response = await httpsRequest(port, '/');
      assert.equal(response.status, 200);
      assert.match(response.headers['strict-transport-security'], /max-age=31536000/);
      assert.doesNotMatch(response.headers['content-security-policy'], /cloudflareinsights/);
      assert.equal(response.headers['x-content-type-options'], 'nosniff');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('CLI reports missing or invalid TLS files without exposing key material', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'meinsert-tls-'));
  try {
    const missing = join(temp, 'missing.pem');
    await assert.rejects(
      run(process.execPath, [CLI, '--cert', missing, '--key', missing]),
      (error) => /Sertifikat --cert file tidak ditemukan/.test(error.stderr),
    );
    const cert = join(temp, 'cert.pem');
    const key = join(temp, 'key.pem');
    await writeFile(cert, 'not a certificate\n');
    await writeFile(key, '-----BEGIN PRIVATE KEY-----\nSUPER-SECRET\n-----END PRIVATE KEY-----\n');
    await assert.rejects(
      run(process.execPath, [CLI, '--cert', cert, '--key', key]),
      (error) => /Sertifikat --cert bukan file PEM/.test(error.stderr)
        && !error.stderr.includes('SUPER-SECRET'),
    );
    const fixtureCert = join(ROOT, 'tests', 'fixtures', 'signed-certificate.pem');
    await writeFile(key, 'not a private key\nSUPER-SECRET\n');
    await assert.rejects(
      run(process.execPath, [CLI, '--cert', fixtureCert, '--key', key]),
      (error) => /Private key --key bukan file PEM/.test(error.stderr)
        && !error.stderr.includes('SUPER-SECRET'),
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
