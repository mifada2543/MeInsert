/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBrowser } from './harness.mjs';
import { createStaticServer } from './server.mjs';
const root = fileURLToPath(new URL('../..', import.meta.url));
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
};
const temp = mkdtempSync(join(tmpdir(), 'meinsert-e2e-scheduler-'));
const files = Array.from({ length: 6 }, (_, index) => {
  const target = join(temp, `image-${index + 1}.jpg`);
  cpSync(join(root, 'tests/fixtures/pattern.jpg'), target);
  return target;
});
const server = await createStaticServer({ root, contentTypes, traversalStatus: 404 });
let browser;
let page;
try {
  const address = server.address();
  browser = await getBrowser();
  const context = await browser.newContext({ locale: 'id-ID', serviceWorkers: 'block' });
  await context.addInitScript(() => {
    window.__schedulerWorkers = [];
    const NativeWorker = window.Worker;
    window.Worker = function SchedulerWorker(url, options) {
      window.__schedulerWorkers.push(String(url));
      return new NativeWorker(url, options);
    };
    window.Worker.prototype = NativeWorker.prototype;
  });
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', (dialog) => { dialog.accept().catch(() => {}); });
  await page.goto(`http://127.0.0.1:${address.port}/batch.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => Boolean(document.querySelector('#batchOptions')), null, { timeout: 30000 });
  assert.equal(await page.locator('#batchProcessingMode').evaluate((select) => select.value), 'sequential');
  await page.evaluate(() => {
    const select = document.querySelector('#batchProcessingMode');
    select.value = 'auto';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.locator('#batchFileInput').setInputFiles(files);
  await page.waitForFunction(() => document.querySelectorAll('.batch-file.is-ready').length === 6
    && [...document.querySelectorAll('.batch-add-tile')].every((tile) => !tile.disabled), null, { timeout: 60000 });
  const title = page.locator('.batch-group [data-field-id="title"] .field-input').first();
  await title.fill('Scheduler E2E');
  await page.locator('#batchApplyBtn').click();
  await page.locator('.review-btn-confirm').click();
  await page.waitForFunction(() => !document.querySelector('#batchGroups').inert
    && /^6 selesai · 0 gagal/.test(document.querySelector('#batchStatus').textContent.trim()), null, { timeout: 120000 });
  const workerCount = await page.evaluate(() => window.__schedulerWorkers.filter((url) => url.includes('exiftool.worker.js')).length);
  assert.ok(workerCount >= 2, `expected at least two exiftool lanes, got ${workerCount}`);
  const storedMode = await page.evaluate(() => ({
    stored: localStorage.getItem('meinsert.batchProcessingMode'),
    value: document.querySelector('#batchProcessingMode').value,
  }));
  assert.deepEqual(storedMode, { stored: 'auto', value: 'auto' });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => Boolean(document.querySelector('#batchOptions')), null, { timeout: 30000 });
  assert.equal(await page.locator('#batchProcessingMode').inputValue(), 'auto');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS: auto mode uses multiple exiftool lanes, persists preference, and completes all files');
} catch (error) {
  if (page) console.error('Current UI:', (await page.locator('body').innerText()).slice(-3000));
  throw error;
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  rmSync(temp, { recursive: true, force: true });
}
