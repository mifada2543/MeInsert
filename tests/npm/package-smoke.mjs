#!/usr/bin/env node
/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile, rm, stat } from 'node:fs/promises';
import net from 'node:net';
import { basename, join } from 'node:path';
import {
  freePort,
  installGlobal,
  installLocal,
  readPackageJson,
  repoRoot,
  request,
  resolveTarball,
  runInstalledBin,
  startServer,
  stopServer,
  waitForExit,
  waitForPortFree,
} from './lib.mjs';

const args = process.argv.slice(2);
const tarball = await resolveTarball(args.find((arg) => !arg.startsWith('--')));
const skipGlobal = args.includes('--skip-global');
const keepTemp = args.includes('--keep');
const repoPackage = JSON.parse(await readFile(join(repoRoot, 'package.json'), 'utf8'));
const expectedVersion = repoPackage.version;
const requiredPaths = new Set();
const pages = ['index.html', 'single.html', 'batch.html', 'about.html', 'privacy.html', 'Terms.html'];
const forbiddenPaths = [
  '/package.json',
  '/package-lock.json',
  '/bin/meinsert.js',
  '/_headers',
  '/.gitignore',
  '/.git/config',
  '/README.md',
  '/README-en.md',
  '/CHANGELOG.md',
  '/SECURITY.md',
  '/docs/id/README.md',
  '/tests/npm/package-smoke.mjs',
  '/scripts/build-release.mjs',
  '/node_modules/@mifada2543/meinsert/package.json',
  '/dist/meinsert.tgz',
  '/assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm',
  '/.well-known/not-security.txt',
];
const mimeTypes = new Map([
  ['/index.html', /^text\/html; charset=utf-8$/],
  ['/single.html', /^text\/html; charset=utf-8$/],
  ['/manifest.json', /^application\/json; charset=utf-8$/],
  ['/sw.js', /^text\/javascript; charset=utf-8$/],
  ['/robots.txt', /^text\/plain; charset=utf-8$/],
  ['/sitemap.xml', /^application\/xml; charset=utf-8$/],
  ['/NOTICE.md', /^text\/markdown; charset=utf-8$/],
  ['/assets/css/app.bundle.css', /^text\/css; charset=utf-8$/],
  ['/assets/js/app.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/js/workers/exiftool.worker.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/js/workers/media.worker.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/js/workers/pdf.worker.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/js/workers/office.worker.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/vendor/exiftool-wasm/index.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br', /^application\/wasm$/],
  ['/assets/vendor/mediabunny.mjs', /^text\/javascript; charset=utf-8$/],
  ['/assets/vendor/pdf-lib.esm.js', /^text\/javascript; charset=utf-8$/],
  ['/assets/fonts/ibm-plex-sans-latin.woff2', /^font\/woff2$/],
  ['/assets/img/icon-512.webp', /^image\/webp$/],
  ['/assets/img/og-image.jpg', /^image\/jpeg$/],
]);

function assertStatus(response, expected, label) {
  assert.equal(response.status, expected, `${label}: expected ${expected}, got ${response.status}`);
}

function assertSecurityHeaders(response, label) {
  const csp = response.headers['content-security-policy'];
  assert.ok(csp, `${label}: CSP missing`);
  assert.match(csp, /default-src 'self'/, `${label}: default-src`);
  assert.match(csp, /connect-src 'self'/, `${label}: connect-src`);
  assert.match(csp, /frame-ancestors 'none'/, `${label}: frame-ancestors`);
  assert.doesNotMatch(csp, /cloudflareinsights/, `${label}: local CSP must not allow the host beacon`);
  assert.equal(response.headers['x-content-type-options'], 'nosniff', `${label}: nosniff`);
  assert.equal(response.headers['referrer-policy'], 'no-referrer', `${label}: referrer policy`);
  assert.equal(response.headers['x-frame-options'], 'DENY', `${label}: frame options`);
  assert.match(response.headers['permissions-policy'] || '', /camera=\(\)/, `${label}: permissions policy`);
  assert.equal(response.headers['strict-transport-security'], undefined, `${label}: HSTS must be absent over HTTP`);
  assert.equal(response.headers['x-powered-by'], undefined, `${label}: must not advertise a framework`);
  assert.doesNotMatch(response.headers['content-type'] || '', /application\/octet-stream/,
    `${label}: serve an explicit MIME type`);
}

async function assertHtmlAssets(port, htmlPath) {
  const page = await request(port, htmlPath);
  assertStatus(page, 200, htmlPath);
  const html = page.body.toString('utf8');
  const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((value) => value && !value.startsWith('#') && !/^(?:mailto:|data:|blob:)/.test(value));
  for (const reference of references) {
    let url;
    try {
      url = new URL(reference, 'http://127.0.0.1');
    } catch {
      continue;
    }
    if (url.origin !== 'http://127.0.0.1') continue;
    const path = `${url.pathname}${url.search}`;
    if (!path || path === htmlPath) continue;
    requiredPaths.add(path);
    const asset = await request(port, path);
    assertStatus(asset, 200, `${htmlPath} -> ${path}`);
  }
}

async function main() {
  const info = await stat(tarball);
  assert.ok(info.size > 1_000_000, `tarball is unexpectedly small: ${info.size} bytes`);
  assert.ok(info.size < 8_000_000, `tarball is unexpectedly large: ${info.size} bytes`);

  const local = await installLocal(tarball);
  let global = null;
  let server = null;
  let blocker = null;
  try {
    const installed = await readPackageJson(local.pkgDir);
    assert.equal(installed.name, '@mifada2543/meinsert');
    assert.equal(installed.version, expectedVersion);
    assert.equal(installed.dependencies, undefined, 'runtime package must not add dependencies');
    for (const rel of ['tests', 'scripts', 'docs', '.github', 'node_modules', 'dist', 'package-lock.json']) {
      assert.equal(existsSync(join(local.pkgDir, rel)), false, `${rel} must not be inside the installed package`);
    }
    const wasmFiles = await readdir(join(local.pkgDir, 'assets', 'vendor', 'exiftool-wasm'));
    assert.ok(wasmFiles.includes('zeroperl-522d094a89cc.wasm.br'), 'Brotli WASM must be packaged');
    assert.ok(!wasmFiles.some((name) => name.endsWith('.wasm')), 'raw WASM fallback must not be packaged');
    const installedFiles = await walk(local.pkgDir);
    assert.ok(installedFiles.length < 300, `unexpected file count in package: ${installedFiles.length}`);
    for (const required of [
      'package.json', 'bin/meinsert.js', '_headers', 'sw.js', 'manifest.json', 'index.html',
      'assets/css/app.bundle.css', 'assets/js/app.js', 'assets/js/workers/exiftool.worker.js',
      'assets/vendor/exiftool-wasm/index.js', 'assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br',
      'assets/vendor/mediabunny.mjs', 'assets/vendor/pdf-lib.esm.js',
      'assets/fonts/ibm-plex-sans-latin.woff2', 'assets/img/icon-512.webp',
    ]) {
      assert.ok(installedFiles.includes(required), `tarball is missing ${required}`);
    }

    const version = await runInstalledBin(local.binPath, ['--version'], { cwd: local.appDir });
    assert.equal(version.stdout.trim(), `meinsert ${expectedVersion}`);
    const help = await runInstalledBin(local.binPath, ['--help'], { cwd: local.appDir });
    assert.match(help.stdout, /Usage: meinsert/);
    assert.match(help.stdout, /--cert/);
    const localBin = join(local.appDir, 'node_modules', '.bin',
      process.platform === 'win32' ? 'meinsert.cmd' : 'meinsert');
    assert.ok(existsSync(localBin), 'local npm install must expose the meinsert executable');
    const linkedVersion = await runInstalledBin(localBin, ['--version'], { cwd: local.appDir });
    assert.equal(linkedVersion.stdout.trim(), `meinsert ${expectedVersion}`);
    console.log(`PASS: tarball and local executable report meinsert ${expectedVersion}`);

    if (!skipGlobal) {
      global = await installGlobal(tarball);
      const globalVersion = await runInstalledBin(global.binPath, ['--version'], { cwd: global.temp });
      assert.equal(globalVersion.stdout.trim(), `meinsert ${expectedVersion}`);
      console.log('PASS: global npm install exposes a working meinsert executable');
    }

    const port = await freePort();
    server = await startServer({ binPath: local.binPath, cwd: local.appDir, port });
    for (const pageName of pages) {
      const response = await request(port, `/${pageName}`);
      requiredPaths.add(`/${pageName}`);
      assertStatus(response, 200, pageName);
      assert.match(response.body.toString('utf8'), /<title>[^<]*MeInsert/i, `${pageName}: title`);
      assertSecurityHeaders(response, pageName);
    }
    for (const pageName of pages) await assertHtmlAssets(port, `/${pageName}`);
    for (const [path, expected] of mimeTypes) {
      const response = await request(port, path);
      assertStatus(response, 200, path);
      assert.match(response.headers['content-type'], expected, path);
      assert.equal(response.headers['cache-control'], 'no-cache', path);
      if (path.endsWith('.wasm.br')) {
        assert.equal(response.headers['content-encoding'], undefined, 'the app decompresses Brotli itself');
        assert.ok(Number(response.headers['content-length']) > 3_000_000, 'WASM payload looks truncated');
      }
    }
    for (const path of requiredPaths) {
      assertStatus(await request(port, path), 200, path);
    }
    for (const path of forbiddenPaths) {
      const response = await request(port, path);
      assertStatus(response, 404, path);
      assert.equal(response.headers['cache-control'], 'no-store', `${path}: error cache policy`);
    }
    for (const path of [
      '/%2e%2e/package.json',
      '/%252e%252e/package.json',
      '/assets/%2e%2e/package.json',
      '/assets%2f..%2fpackage.json',
      '/%2e%2e%2fpackage.json',
    ]) {
      assertStatus(await request(port, path), 404, path);
    }
    for (const path of ['/%5c..%5cpackage.json', '/index.html%00.txt']) {
      assertStatus(await request(port, path), 400, path);
    }
    for (const path of ['/assets', '/assets/', '/missing.txt']) {
      assertStatus(await request(port, path), 404, path);
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      const response = await request(port, '/', { method });
      assertStatus(response, 405, method);
      assert.equal(response.headers.allow, 'GET, HEAD', method);
    }
    const head = await request(port, '/', { method: 'HEAD' });
    assertStatus(head, 200, 'HEAD /');
    assert.equal(head.body.length, 0, 'HEAD must not send a body');
    assert.ok(Number(head.headers['content-length']) > 0, 'HEAD must keep Content-Length');
    const malformed = await rawRequest(port, 'BROKEN REQUEST\r\n\r\n');
    assert.match(malformed, /400 Bad Request/);
    assertStatus(await request(port, '/'), 200, 'server after malformed request');
    console.log(`PASS: installed server serves ${requiredPaths.size} required paths and hides internals over HTTP`);

    blocker = net.createServer();
    await new Promise((resolveListen) => blocker.listen(0, '127.0.0.1', resolveListen));
    const blockedPort = blocker.address().port;
    const conflict = spawn(process.execPath, [local.binPath, '-p', String(blockedPort), '-H', '127.0.0.1'], {
      cwd: local.appDir,
      env: cleanEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let conflictStderr = '';
    conflict.stderr.on('data', (chunk) => { conflictStderr += chunk; });
    try {
      const result = await waitForExit(conflict);
      assert.equal(result.code, 1);
      assert.match(conflictStderr, /sudah digunakan/);
      console.log('PASS: a used port exits nonzero with a clear message');
    } finally {
      if (conflict.exitCode === null) conflict.kill('SIGTERM');
      await new Promise((resolveClose) => blocker.close(resolveClose));
      blocker = null;
    }

    const stopped = await stopServer(server.child);
    server = null;
    if (process.platform !== 'win32') {
      assert.equal(stopped.code, 0, 'SIGTERM must stop the server cleanly');
      assert.equal(await waitForPortFree(port), true, 'server port must be released');
    }
    console.log('PASS: SIGTERM stops the installed server and releases the port');
    console.log(`PASS: npm tarball audit complete (${basename(tarball)}, ${info.size} bytes)`);
  } finally {
    if (server) await stopServer(server.child).catch(() => {});
    if (blocker) await new Promise((resolveClose) => blocker.close(resolveClose));
    if (global && !keepTemp) await rm(global.temp, { recursive: true, force: true });
    if (!keepTemp) await rm(local.temp, { recursive: true, force: true });
    else console.log(`kept temporary install at ${local.temp}${global ? ` and ${global.temp}` : ''}`);
  }
}

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_PATH;
  delete env.NODE_OPTIONS;
  return env;
}

function rawRequest(port, text) {
  return new Promise((resolveRaw, rejectRaw) => {
    const socket = net.connect(port, '127.0.0.1');
    let data = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => { data += chunk; });
    socket.on('close', () => resolveRaw(data));
    socket.on('error', rejectRaw);
    socket.write(text);
  });
}

async function walk(dir, base = '') {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await walk(join(dir, entry.name), path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

await main();
