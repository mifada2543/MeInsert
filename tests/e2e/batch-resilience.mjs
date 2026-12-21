/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBrowser } from './harness.mjs';
import { createStaticServer } from './server.mjs';
import { unzipSync } from '../../assets/vendor/fflate.mjs';
const root = fileURLToPath(new URL('../..', import.meta.url));
const fixture = (name) => join(root, 'tests/fixtures', name);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};
const temp = mkdtempSync(join(tmpdir(), 'meinsert-e2e-resilience-'));
const goodJpeg = fixture('pattern.jpg');
const corruptPdf = join(temp, 'corrupt.pdf');
writeFileSync(corruptPdf, '%PDF-1.4\nthis is not a valid PDF document\n');
const manyJpeg = Array.from({ length: 20 }, (_, index) => {
  const target = join(temp, `cancel-${String(index + 1).padStart(2, '0')}.jpg`);
  cpSync(goodJpeg, target);
  return target;
});
const mixedImageA = join(temp, 'mixed-a.jpg');
const mixedImageB = join(temp, 'mixed-b.jpg');
cpSync(goodJpeg, mixedImageA);
cpSync(goodJpeg, mixedImageB);
const server = await createStaticServer({ root, contentTypes, traversalStatus: 404 });
let browser;
const pageErrors = [];
async function openBatch(context) {
  const page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('dialog', (dialog) => { dialog.accept().catch(() => {}); });
  await page.goto(`http://127.0.0.1:${server.address().port}/batch.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await page.waitForFunction(() => Boolean(document.querySelector('#batchOptions')), null, { timeout: 30000 });
  return page;
}
async function setMode(page, mode) {
  await page.evaluate((nextMode) => {
    const select = document.querySelector('#batchProcessingMode');
    select.value = nextMode;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, mode);
}
async function waitReady(page, expected) {
  await page.waitForFunction((count) => {
    const ready = document.querySelectorAll('.batch-file.is-ready').length;
    const tiles = [...document.querySelectorAll('.batch-add-tile')];
    return ready === count && tiles.length > 0 && tiles.every((tile) => !tile.disabled);
  }, expected, { timeout: 120000 });
}
async function fillGroupTitles(page) {
  const groups = page.locator('.batch-group');
  const count = await groups.count();
  for (let index = 0; index < count; index += 1) {
    const group = groups.nth(index);
    const title = group.locator('[data-field-id="title"] .field-input');
    if (await title.count() && await title.isEnabled()) {
      await title.fill(`Resilience ${index + 1}`);
      continue;
    }
    const fallback = group.locator('.field-input:not([disabled])').first();
    if (await fallback.count()) await fallback.fill(`Resilience ${index + 1}`);
  }
}
async function confirmApply(page) {
  await page.locator('#batchApplyBtn').click();
  await page.locator('.review-btn-confirm').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('.review-btn-confirm').click();
}
async function waitApplyDone(page, timeout = 180000) {
  await page.waitForFunction(() => {
    const groups = document.querySelector('#batchGroups');
    const status = document.querySelector('#batchStatus')?.textContent || '';
    return Boolean(groups && !groups.inert && /selesai/.test(status));
  }, null, { timeout });
  return (await page.locator('#batchStatus').textContent()) || '';
}
async function waitApplyIdle(page, timeout = 120000) {
  await page.waitForFunction(() => {
    const button = document.querySelector('#batchApplyBtn');
    const groups = document.querySelector('#batchGroups');
    return Boolean(button && !button.classList.contains('is-processing')
      && groups && !groups.inert);
  }, null, { timeout });
}
try {
  browser = await getBrowser();

  // Corrupt file must not block a valid sibling.
  {
    const context = await browser.newContext({ locale: 'id-ID', serviceWorkers: 'block' });
    const page = await openBatch(context);
    await page.locator('#batchFileInput').setInputFiles([corruptPdf, goodJpeg]);
    await waitReady(page, 1);
    await page.waitForFunction(() => document.querySelectorAll('.batch-file.is-error').length === 1, null, { timeout: 30000 });
    await fillGroupTitles(page);
    await confirmApply(page);
    const status = await waitApplyDone(page);
    assert.match(status, /1 selesai · 1 gagal/, `unexpected status: ${status}`);
    assert.equal(await page.locator('.batch-file.is-error').count(), 1);
    assert.ok((await page.locator('.batch-file.is-error .batch-file-meta').innerText()).trim(), 'error row shows a reason');
    console.log('PASS: corrupt file fails cleanly while a valid sibling completes');
    await context.close();
  }

  // Cancelling mid-apply aborts active work and drops queued items.
  {
    const context = await browser.newContext({ locale: 'id-ID', serviceWorkers: 'block' });
    const page = await openBatch(context);
    await setMode(page, 'auto');
    await page.locator('#batchFileInput').setInputFiles(manyJpeg);
    await waitReady(page, manyJpeg.length);
    await fillGroupTitles(page);
    await confirmApply(page);
    await page.waitForFunction(() => document.querySelector('#batchApplyBtn')?.textContent.includes('Batalkan'), null, { timeout: 10000 });
    await page.locator('#batchApplyBtn').click();
    await waitApplyIdle(page);
    await page.waitForTimeout(150);
    const rows = await page.locator('.batch-file').evaluateAll((nodes) => nodes.map((row) => row.innerText));
    const cancelled = rows.filter((text) => /dibatalkan/i.test(text)).length;
    const done = await page.locator('.batch-file.is-ready').count();
    assert.ok(cancelled > 0, 'at least one item must be marked cancelled');
    assert.ok(done < manyJpeg.length, 'cancellation should leave work unfinished');
    console.log(`PASS: cancellation interrupted active batch (${cancelled}/${manyJpeg.length} cancelled, ${done} done)`);
    await context.close();
  }

  // Mixed image + video: video stays valid and all items complete in Auto mode.
  {
    const context = await browser.newContext({ locale: 'id-ID', serviceWorkers: 'block' });
    await context.addInitScript(() => {
      window.__resilienceWorkers = [];
      const NativeWorker = window.Worker;
      window.Worker = function ResilienceWorker(url, options) {
        window.__resilienceWorkers.push(String(url));
        return new NativeWorker(url, options);
      };
      window.Worker.prototype = NativeWorker.prototype;
    });
    const page = await openBatch(context);
    await setMode(page, 'auto');
    await page.locator('#batchFileInput').setInputFiles([mixedImageA, fixture('clip.mp4'), mixedImageB]);
    await waitReady(page, 3);
    await fillGroupTitles(page);
    await confirmApply(page);
    const status = await waitApplyDone(page);
    assert.match(status, /^3 selesai · 0 gagal/, `unexpected status: ${status}`);
    const workers = await page.evaluate(() => window.__resilienceWorkers);
    assert.ok(workers.some((url) => url.includes('exiftool.worker.js')), 'image/video engine used');
    const videoRow = page.locator('.batch-file', { hasText: 'clip.mp4' });
    assert.equal(await videoRow.count(), 1, 'video row is present');
    assert.equal(await videoRow.evaluate((row) => row.classList.contains('is-busy')), false, 'video is no longer processing');
    console.log('PASS: mixed image + video batch completes in Auto mode');
    await context.close();
  }

  // A simulated worker crash during write is retried once without duplicate output.
  {
    const context = await browser.newContext({
      locale: 'id-ID',
      serviceWorkers: 'block',
      acceptDownloads: true,
    });
    await context.addInitScript(() => {
      window.__killedWrite = false;
      window.__crashWorkers = [];
      const NativeWorker = window.Worker;
      window.Worker = function CrashWorker(url, options) {
        const native = new NativeWorker(url, options);
        window.__crashWorkers.push(String(url));
        if (String(url).includes('exiftool.worker.js')) {
          const originalPost = native.postMessage.bind(native);
          native.postMessage = function patchedPost(message, transfer) {
            if (message?.action === 'write' && !window.__killedWrite) {
              window.__killedWrite = true;
              queueMicrotask(() => {
                try {
                  native.onerror?.(new ErrorEvent('error', { message: 'simulated worker crash' }));
                } finally {
                  native.terminate();
                }
              });
              return;
            }
            return originalPost(message, transfer);
          };
        }
        return native;
      };
      window.Worker.prototype = NativeWorker.prototype;
    });
    const page = await openBatch(context);
    await setMode(page, 'auto');
    await page.locator('#batchFileInput').setInputFiles([goodJpeg]);
    await waitReady(page, 1);
    await fillGroupTitles(page);
    await confirmApply(page);
    const status = await waitApplyDone(page);
    assert.match(status, /^1 selesai · 0 gagal/, `unexpected status after retry: ${status}`);
    assert.equal(await page.evaluate(() => window.__killedWrite), true, 'write crash was injected');
    const exiftoolWorkers = await page.evaluate(() => window.__crashWorkers
      .filter((url) => url.includes('exiftool.worker.js')).length);
    assert.ok(exiftoolWorkers >= 2, `expected a replacement worker after crash, got ${exiftoolWorkers}`);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    await page.locator('#batchZipBtn:enabled').waitFor({ timeout: 10000 });
    const downloadPromise = page.waitForEvent('download', { timeout: 60000 });
    await page.locator('#batchZipBtn').click();
    const download = await downloadPromise;
    const archive = unzipSync(new Uint8Array(readFileSync(await download.path())));
    const outputs = Object.keys(archive).filter((name) => name.startsWith('outputs/'));
    assert.equal(outputs.length, 1, 'retry must emit exactly one output');
    const report = JSON.parse(Buffer.from(archive['laporan-meinsert.json']).toString('utf8'));
    assert.equal(report.files.length, 1);
    console.log('PASS: worker crash retries once and produces one verified output');
    await context.close();
  }

  assert.deepEqual(pageErrors, [], 'no page errors');
} catch (error) {
  console.error('Resilience failure:', error);
  throw error;
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  rmSync(temp, { recursive: true, force: true });
}
