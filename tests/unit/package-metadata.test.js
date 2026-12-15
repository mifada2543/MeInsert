/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const rootPath = fileURLToPath(root);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const pkg = await readJson('package.json');
const lock = await readJson('package-lock.json');

const REQUIRED_METADATA = ['name', 'version', 'description', 'author', 'license', 'repository', 'homepage', 'bugs', 'keywords', 'bin', 'files', 'engines'];

test('package metadata contains every field needed by npm consumers', () => {
  for (const field of REQUIRED_METADATA) {
    assert.ok(pkg[field], `package.json is missing ${field}`);
  }
  assert.equal(pkg.name, '@mifada2543/meinsert');
  assert.equal(pkg.author, 'mifada2543');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.repository.type, 'git');
  assert.equal(pkg.repository.url, 'git+https://github.com/mifada2543/meinsert.git');
  assert.equal(pkg.homepage, 'https://meinsert.my.id/');
  assert.equal(pkg.bugs.url, 'https://github.com/mifada2543/meinsert/issues');
  assert.ok(pkg.keywords.length >= 8, 'keywords must be useful for discovery');
  assert.ok(pkg.keywords.every((keyword) => /^[a-z0-9-]+$/.test(keyword)), 'keywords must be lowercase npm-style tokens');
  assert.equal(pkg.engines.node, '>=18.3.0');
  assert.equal(pkg.dependencies, undefined, 'the runtime package must not add dependencies');
  assert.equal(pkg.optionalDependencies, undefined, 'the runtime package must not add optional dependencies');
});

test('release workflows never publish to npm automatically', async () => {
  const dir = new URL('.github/workflows/', root);
  const files = (await readdir(dir)).filter((name) => /\.ya?ml$/.test(name));
  assert.ok(files.length > 0, 'no workflow files found');
  for (const file of files) {
    const text = await readFile(new URL(file, dir), 'utf8');
    assert.doesNotMatch(text, /\bnpm\s+publish\b/, `${file} must not publish to npm`);
  }
});

test('package and lockfile versions stay in sync', () => {
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.equal(lock.packages[''].engines.node, pkg.engines.node);
});

test('the declared executable exists, is executable and starts with a shebang', async () => {
  assert.deepEqual(pkg.bin, { meinsert: 'bin/meinsert.js' });
  const file = new URL(pkg.bin.meinsert, root);
  const info = await stat(file);
  assert.ok(info.isFile());
  assert.ok((info.mode & 0o111) !== 0, 'bin/meinsert.js must be executable');
  const text = await readFile(file, 'utf8');
  assert.match(text.split('\n')[0], /^#!\/usr\/bin\/env node$/);
});

test('the npm files allowlist contains the runtime site and no development trees', () => {
  const files = pkg.files;
  for (const entry of ['bin/', 'assets/', '*.html', 'sw.js', 'manifest.json', 'robots.txt', 'sitemap.xml', '_headers', '.well-known/', 'LICENSE']) {
    assert.ok(files.includes(entry), `files must include ${entry}`);
  }
  assert.ok(files.includes('!assets/vendor/exiftool-wasm/*.wasm'), 'the 22 MB raw WASM fallback must stay out of the tarball');
  const forbidden = ['tests/', 'scripts/', 'docs/', 'node_modules/', '.github/', 'package-lock.json', 'patch.patch', 'push.sh', 'dist/'];
  for (const entry of forbidden) {
    assert.ok(!files.includes(entry), `files must not include ${entry}`);
  }
});

test('runtime files required by the CLI and service worker are present', async () => {
  const required = [
    'bin/meinsert.js',
    'index.html',
    'single.html',
    'batch.html',
    'about.html',
    'privacy.html',
    'Terms.html',
    'sw.js',
    'manifest.json',
    '_headers',
    '.well-known/security.txt',
    'assets/css/app.bundle.css',
    'assets/js/app.js',
    'assets/js/workers/exiftool.worker.js',
    'assets/vendor/exiftool-wasm/index.js',
    'assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br',
    'assets/vendor/mediabunny.mjs',
    'assets/vendor/pdf-lib.esm.js',
    'assets/fonts/ibm-plex-sans-latin.woff2',
    'assets/img/icon-512.webp',
  ];
  for (const path of required) {
    const info = await stat(join(rootPath, path));
    assert.ok(info.isFile(), `${path} must exist`);
  }
});
