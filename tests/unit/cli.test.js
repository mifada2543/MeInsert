/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  ROOT,
  headersFor,
  createAppServer,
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
  assert.ok(insecure['Content-Security-Policy']);
  assert.ok(insecure['X-Content-Type-Options']);
  assert.equal(insecure['Strict-Transport-Security'], undefined);
  assert.ok(secure['Strict-Transport-Security']);
  assert.equal(insecure['Cache-Control'], undefined);
});

test('served files follow the site allowlist', async () => {
  const { server, port } = await startServer();
  try {
    assert.equal((await request(port, '/')).status, 200);
    assert.match((await request(port, '/')).headers['content-type'], /text\/html/);
    assert.equal((await request(port, '/assets/js/app.js')).status, 200);
    assert.equal((await request(port, '/manifest.json')).status, 200);
    assert.equal((await request(port, '/.well-known/security.txt')).status, 200);
    assert.equal((await request(port, '/sw.js')).status, 200);
    for (const path of ['/package.json', '/package-lock.json', '/bin/meinsert.js', '/.gitignore',
      '/node_modules/mediabunny/package.json', '/tests/unit/cli.test.js', '/scripts/vendor.mjs', '/README.md']) {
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
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server did not start')), 15_000);
      child.stdout.on('data', (chunk) => {
        if (!String(chunk).includes('siap di')) return;
        clearTimeout(timer);
        resolve();
      });
      child.on('exit', () => {
        clearTimeout(timer);
        reject(new Error(`server exited: ${stderr}`));
      });
    });
    assert.match(stderr, /Peringatan/);
    assert.equal((await request(port, '/')).status, 200);
  } finally {
    child.kill();
  }
});
