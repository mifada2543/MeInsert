/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import { getBrowser } from './harness.mjs';
import { createStaticServer } from './server.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const entries = unzipSync(readFileSync(join(root, 'tests/fixtures/sample.docx')));
const app = strFromU8(entries['docProps/app.xml']);
const extra = Array.from({ length: 600 }, (_, index) => `<Extra${index}>Value ${index}</Extra${index}>`).join('');
entries['docProps/app.xml'] = strToU8(app.replace(/<\/(?:\w+:)?Properties\s*>/, `${extra}$&`));
const fixture = Buffer.from(zipSync(entries));
const server = await createStaticServer({ root, contentTypes: { '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2' } });
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await getBrowser();
const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const cdp = await context.newCDPSession(page);
async function clickVisible(locator) {
  await locator.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await locator.click();
}
try {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`${base}/single.html`, { waitUntil: 'networkidle' });
  await page.locator('.policy-notice button').click();
  await page.locator('#fileInput').setInputFiles({ name: 'large-metadata.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: fixture });
  await page.locator('#field-title').waitFor();
  assert.equal(await page.locator('.custom-block').evaluate((node) => node.open), false);
  await page.locator('#field-title').fill('Preserved draft');
  await page.locator('#field-title').evaluate((node) => { window.originalTitleInput = node; });
  await clickVisible(page.locator('#tabRaw'));
  await page.locator('.raw-toolbar input').waitFor();
  assert.ok(Number(await page.locator('#rawCount').textContent()) >= 600);
  await page.locator('.raw-toolbar input').fill('Extra599');
  await page.locator('.raw-toolbar input').evaluate((node) => { window.originalRawSearch = node; });
  const metrics = await page.evaluate(async () => {
    const samples = [];
    const longTasks = [];
    const observer = new PerformanceObserver((list) => longTasks.push(...list.getEntries().map((entry) => entry.duration)));
    observer.observe({ type: 'longtask' });
    for (let index = 0; index < 10; index += 1) {
      for (const id of ['tabMetadata', 'tabRaw']) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const start = performance.now();
        document.getElementById(id).click();
        samples.push(performance.now() - start);
      }
    }
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    observer.disconnect();
    return { maximumMs: Math.max(...samples), longTasks, sameSearch: document.querySelector('.raw-toolbar input') === window.originalRawSearch };
  });
  assert.equal(metrics.sameSearch, true, 'switching tabs must retain the raw search node');
  assert.equal(await page.locator('.raw-toolbar input').inputValue(), 'Extra599');
  await clickVisible(page.locator('#tabMetadata'));
  assert.equal(await page.locator('#field-title').evaluate((node) => node === window.originalTitleInput), true);
  assert.equal(await page.locator('#field-title').inputValue(), 'Preserved draft');
  assert.ok(metrics.maximumMs < 100, `warm tab handler exceeded 100 ms: ${JSON.stringify(metrics)}`);
  assert.equal(metrics.longTasks.filter((duration) => duration > 100).length, 0, JSON.stringify(metrics));
  await clickVisible(page.locator('.custom-head'));
  await clickVisible(page.locator('.custom-actions button'));
  assert.equal(await page.locator('.custom-block').evaluate((node) => node.open), true);
  await clickVisible(page.locator('.custom-head'));
  await clickVisible(page.locator('#tabRaw'));
  await clickVisible(page.locator('#tabMetadata'));
  assert.equal(await page.locator('.custom-block').evaluate((node) => node.open), false);
  assert.deepEqual(errors, []);
  console.log(`PASS: mobile tabs retain draft/search/disclosure across 600 tags at 4x CPU throttle (${metrics.maximumMs.toFixed(1)} ms max warm handler)`);
  const audioPage = await context.newPage();
  const audioCdp = await context.newCDPSession(audioPage);
  await audioCdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  audioPage.on('pageerror', (error) => errors.push(error.message));
  await audioPage.goto(`${base}/single.html`, { waitUntil: 'networkidle' });
  await audioPage.locator('#fileInput').setInputFiles(join(root, 'tests/fixtures/tone-long.mp3'));
  await audioPage.locator('#field-title').waitFor();
  await audioPage.locator('.preview-toggle').click();
  await audioPage.locator('audio').evaluate(async (audio) => {
    window.originalAudio = audio;
    window.audioInterruptions = [];
    await audio.play();
  });
  await audioPage.waitForFunction(() => document.querySelector('audio').currentTime > 0.1);
  await audioPage.locator('audio').evaluate((audio) => {
    for (const event of ['pause', 'emptied', 'stalled', 'waiting']) audio.addEventListener(event, () => window.audioInterruptions.push(event));
  });
  for (let index = 0; index < 10; index += 1) {
    await clickVisible(audioPage.locator('#tabRaw'));
    await clickVisible(audioPage.locator('#tabMetadata'));
  }
  const playback = await audioPage.locator('audio').evaluate((audio) => ({ same: audio === window.originalAudio, paused: audio.paused, interruptions: window.audioInterruptions }));
  assert.equal(playback.same, true);
  assert.equal(playback.paused, false);
  assert.deepEqual(playback.interruptions, []);
  assert.deepEqual(errors, []);
  await audioPage.close();
  console.log('PASS: audio preview node and playback remain intact across 20 tab switches');
} finally {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
  await context.close();
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
