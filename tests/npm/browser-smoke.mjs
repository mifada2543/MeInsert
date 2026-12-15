#!/usr/bin/env node
/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getBrowser } from '../e2e/harness.mjs';
import {
  freePort,
  installLocal,
  repoRoot,
  resolveTarball,
  startServer,
  stopServer,
} from './lib.mjs';

const args = process.argv.slice(2);
const tarball = await resolveTarball(args.find((arg) => !arg.startsWith('--')));
const keepTemp = args.includes('--keep');
const { version } = JSON.parse(await readFile(join(repoRoot, 'package.json'), 'utf8'));
const install = await installLocal(tarball);
const sampleDir = await mkdtemp(join(tmpdir(), 'meinsert-browser-'));
const sample = join(sampleDir, 'pattern.png');
const downloadDir = join(sampleDir, 'downloads');
const title = `npm tarball audit ${version}`;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
await mkdir(downloadDir, { recursive: true });
await copyFile(join(repoRoot, 'tests', 'fixtures', 'pattern.png'), sample);
const originalHash = sha256(await readFile(sample));
let server = null;
let browser = null;
try {
  const port = await freePort();
  server = await startServer({ binPath: install.binPath, cwd: install.appDir, port });
  const base = `http://127.0.0.1:${port}`;
  const origin = new URL(base).origin;
  browser = await getBrowser();
  const context = await browser.newContext({
    locale: 'id-ID',
    acceptDownloads: true,
    serviceWorkers: 'allow',
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const requests = [];
  const responses = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  context.on('request', (request) => requests.push(request));
  context.on('response', (response) => responses.push(response));
  try {
    await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    assert.match(await page.title(), /MeInsert/i);
    assert.ok(await page.locator('.mode-card').count() > 0, 'home page must render');
    await page.evaluate(() => document.fonts.ready);
    const styleState = await page.evaluate(() => ({
      sheets: [...document.styleSheets].filter((sheet) => sheet.href && new URL(sheet.href).origin === location.origin).length,
      font: getComputedStyle(document.body).fontFamily,
    }));
    assert.ok(styleState.sheets > 0, 'CSS stylesheets must load');
    assert.match(styleState.font, /IBM Plex Sans/i, 'the bundled font stack must be active');

    await page.goto(`${base}/single.html`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForFunction(async () => {
      if (!navigator.serviceWorker) return false;
      const registration = await navigator.serviceWorker.ready;
      return registration.active?.state === 'activated';
    }, null, { timeout: 120_000 });
    const cacheNames = await page.evaluate(() => caches.keys());
    assert.ok(cacheNames.some((name) => name.startsWith('meinsert-v')), 'service worker shell cache must exist');

    await page.locator('#fileInput').setInputFiles(sample);
    await page.locator('#field-title').waitFor({ timeout: 120_000 });
    await page.waitForFunction(() => /tag terbaca|metadata|siap/i
      .test(document.querySelector('#readStatus')?.textContent || ''), null, { timeout: 60_000 });
    await page.locator('#field-title').fill(title);
    await page.locator('#saveBtn').click();
    await page.locator('.review-btn-confirm').click();
    await page.locator('.result-download').waitFor({ timeout: 180_000 });

    const downloadPromise = page.waitForEvent('download', { timeout: 60_000 });
    await page.locator('.result-download').click();
    const download = await downloadPromise;
    const outputPath = join(downloadDir, download.suggestedFilename());
    await download.saveAs(outputPath);
    const output = await readFile(outputPath);
    assert.ok(output.length > 0, 'downloaded result must not be empty');
    assert.notEqual(sha256(output), originalHash, 'downloaded result must differ from the original');
    assert.ok(output.includes(Buffer.from(title, 'utf8')), 'downloaded result must contain the edited title');
    assert.equal(sha256(await readFile(sample)), originalHash, 'the original fixture must not be modified');

    const external = [...new Set(requests.map((request) => request.url()))].filter((url) => {
      try {
        const parsed = new URL(url);
        return !['blob:', 'data:', 'about:', 'chrome:', 'chrome-extension:'].includes(parsed.protocol)
          && parsed.origin !== origin;
      } catch {
        return true;
      }
    });
    assert.deepEqual(external, [], `external requests observed:\n${external.join('\n')}`);
    const mutations = requests.filter((request) => !['GET', 'HEAD'].includes(request.method().toUpperCase()));
    assert.deepEqual(mutations.map((request) => `${request.method()} ${request.url()}`), [],
      'the editor must not upload files or mutate server state');
    assert.deepEqual(requests.filter((request) => (request.postData() || '').length > 0)
      .map((request) => request.url()), [], 'the editor must not send request bodies');
    const wasm = responses.filter((response) => /zeroperl-.*\.wasm\.br$/.test(response.url()));
    assert.ok(wasm.some((response) => response.status() === 200), 'ExifTool WASM must load with HTTP 200');
    assert.ok(wasm.every((response) => /^application\/wasm/.test(response.headers()['content-type'] || '')),
      'WASM must use application/wasm');
    const worker = responses.filter((response) => /assets\/js\/workers\/exiftool\.worker\.js$/.test(response.url()));
    assert.ok(worker.some((response) => response.status() === 200), 'the ExifTool worker module must load');
    assert.deepEqual(pageErrors, [], `page errors:\n${pageErrors.join('\n')}`);
    assert.deepEqual(consoleErrors, [], `console errors:\n${consoleErrors.join('\n')}`);
    console.log('PASS: npm-installed app loads HTML, CSS, font and service worker');
    console.log('PASS: image read/write runs through the worker and Brotli WASM');
    console.log('PASS: download contains the edited title and the original file is unchanged');
    console.log('PASS: no external requests, uploads or request bodies during the browser flow');
  } finally {
    await context.close();
  }
} finally {
  if (browser) await browser.close();
  if (server) await stopServer(server.child).catch(() => {});
  if (!keepTemp) {
    await rm(install.temp, { recursive: true, force: true });
    await rm(sampleDir, { recursive: true, force: true });
  } else {
    console.log(`kept browser install at ${install.temp} and ${sampleDir}`);
  }
}
