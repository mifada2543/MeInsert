/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

export function packageDir(appDir) {
  return join(appDir, 'node_modules', '@mifada2543', 'meinsert');
}

function npmCommand() {
  return process.platform === 'win32' ? 'npm.cmd' : 'npm';
}

export function npmExec(args, options = {}) {
  const cli = process.env.npm_execpath;
  if (cli) return run(process.execPath, [cli, ...args], options);
  return run(npmCommand(), args, { ...options, shell: process.platform === 'win32' });
}

async function newestTarball(dist) {
  if (!existsSync(dist)) return null;
  const names = (await readdir(dist)).filter((name) => name.endsWith('.tgz'));
  if (!names.length) return null;
  const checked = await Promise.all(names.map(async (name) => ({
    name,
    mtime: (await stat(join(dist, name))).mtimeMs,
  })));
  checked.sort((left, right) => right.mtime - left.mtime);
  return join(dist, checked[0].name);
}

export async function resolveTarball(explicit) {
  if (explicit) return resolve(explicit);
  const dist = join(repoRoot, 'dist');
  const existing = await newestTarball(dist);
  if (existing) return existing;
  await mkdir(dist, { recursive: true });
  await npmExec(['pack', '--pack-destination', dist], { cwd: repoRoot, timeout: 120_000 });
  const created = await newestTarball(dist);
  if (!created) throw new Error('npm pack did not produce a .tgz file');
  return created;
}

function cleanNpmEnv() {
  const env = {
    ...process.env,
    npm_config_audit: 'false',
    npm_config_fund: 'false',
    npm_config_update_notifier: 'false',
  };
  delete env.NODE_PATH;
  delete env.NODE_OPTIONS;
  return env;
}

export async function installLocal(tarball) {
  const temp = await mkdtemp(join(tmpdir(), 'meinsert-npm-'));
  const appDir = join(temp, 'app');
  await mkdir(appDir, { recursive: true });
  await writeFile(join(appDir, 'package.json'), `${JSON.stringify({
    name: 'meinsert-package-audit',
    private: true,
    version: '1.0.0',
  }, null, 2)}\n`);
  await npmExec([
    'install',
    '--no-save',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    tarball,
  ], { cwd: appDir, env: cleanNpmEnv(), timeout: 180_000 });
  const pkgDir = packageDir(appDir);
  const binPath = join(pkgDir, 'bin', 'meinsert.js');
  if (!existsSync(binPath)) throw new Error(`installed package is missing ${binPath}`);
  return { temp, appDir, pkgDir, binPath };
}

export async function installGlobal(tarball) {
  const temp = await mkdtemp(join(tmpdir(), 'meinsert-global-'));
  const prefix = join(temp, 'prefix');
  await mkdir(prefix, { recursive: true });
  await npmExec([
    'install',
    '--global',
    '--prefix',
    prefix,
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    tarball,
  ], { env: cleanNpmEnv(), timeout: 180_000 });
  const candidates = process.platform === 'win32'
    ? [join(prefix, 'meinsert.cmd'), join(prefix, 'bin', 'meinsert.cmd')]
    : [join(prefix, 'bin', 'meinsert'), join(prefix, 'bin', 'meinsert.js')];
  const binPath = candidates.find((candidate) => existsSync(candidate));
  if (!binPath) throw new Error(`global install did not create an executable in ${prefix}`);
  return { temp, prefix, binPath };
}

export async function runInstalledBin(binPath, args, options = {}) {
  // Windows cannot execute a .js file directly; always invoke it through Node.
  if (/\.js$/i.test(binPath)) {
    return run(process.execPath, [binPath, ...args], options);
  }
  if (process.platform === 'win32' && /\.cmd$/i.test(binPath)) {
    return run(binPath, args, { ...options, shell: true });
  }
  return run(binPath, args, options);
}

export async function freePort() {
  const server = net.createServer();
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
  const { port } = server.address();
  await new Promise((resolveClose) => server.close(resolveClose));
  return port;
}

export async function startServer({ binPath, cwd, port, host = '127.0.0.1' }) {
  const child = spawn(process.execPath, [binPath, '-p', String(port), '-H', host], {
    cwd,
    env: cleanNpmEnv(),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const logs = { stdout: '', stderr: '' };
  child.stdout.on('data', (chunk) => { logs.stdout += chunk; });
  child.stderr.on('data', (chunk) => { logs.stderr += chunk; });
  await new Promise((resolveReady, rejectReady) => {
    const timer = setTimeout(() => rejectReady(new Error(`server did not start: ${logs.stderr}`)), 20_000);
    child.stdout.on('data', (chunk) => {
      if (!String(chunk).includes('siap di')) return;
      clearTimeout(timer);
      resolveReady();
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      rejectReady(error);
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      rejectReady(new Error(`server exited before listening (${code}): ${logs.stderr}`));
    });
  });
  return { child, logs };
}

export function waitForExit(child, timeout = 10_000) {
  return new Promise((resolveExit, rejectExit) => {
    if (child.exitCode !== null) {
      resolveExit({ code: child.exitCode, signal: child.signalCode });
      return;
    }
    const timer = setTimeout(() => rejectExit(new Error('child process did not exit')), timeout);
    child.once('exit', (code, signal) => {
      clearTimeout(timer);
      resolveExit({ code, signal });
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      rejectExit(error);
    });
  });
}

export async function stopServer(child) {
  if (child.exitCode !== null) return { code: child.exitCode, signal: child.signalCode };
  child.kill('SIGTERM');
  return waitForExit(child);
}

export function request(port, path, { method = 'GET', headers = {}, timeout = 10_000 } = {}) {
  return new Promise((resolveRequest, rejectRequest) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path,
      method,
      headers,
      timeout,
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolveRequest({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }));
    });
    req.on('timeout', () => req.destroy(new Error(`request timed out: ${path}`)));
    req.on('error', rejectRequest);
    req.end();
  });
}

export async function waitForPortFree(port, timeout = 5_000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const free = await new Promise((resolveProbe) => {
      const socket = net.connect(port, '127.0.0.1');
      const finish = (value) => {
        socket.destroy();
        resolveProbe(value);
      };
      socket.once('connect', () => finish(false));
      socket.once('error', () => finish(true));
      socket.setTimeout(500, () => finish(false));
    });
    if (free) return true;
    if (Date.now() >= deadline) return false;
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
}

export async function readPackageJson(pkgDir) {
  return JSON.parse(await readFile(join(pkgDir, 'package.json'), 'utf8'));
}
