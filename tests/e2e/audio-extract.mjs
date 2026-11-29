/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBrowser } from './harness.mjs';
import { createStaticServer } from './server.mjs';

const temp = await mkdtemp(join(tmpdir(), 'meinsert-audio-extract-'));
const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createStaticServer({ root, contentTypes: { '.html': 'text/html; charset=utf-8' } });
const base = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  const input = join(temp, 'two-tracks.mp4');
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=1:r=10',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
    '-f', 'lavfi', '-i', 'sine=frequency=880:duration=1',
    '-map', '0:v', '-map', '1:a', '-map', '2:a', '-c:v', 'libx264', '-c:a', 'aac', input,
  ]);
  const hashes = (file, stream) => {
    const probe = execFileSync('ffprobe', [
      '-v', 'error', '-select_streams', stream, '-show_packets', '-show_entries', 'packet=data_hash',
      '-show_data_hash', 'sha256', '-of', 'json', file,
    ], { encoding: 'utf8' });
    return (JSON.parse(probe).packets ?? []).map(({ data_hash: hash }) => hash);
  };
  browser = await getBrowser();
  const context = await browser.newContext({
    locale: 'en-US', acceptDownloads: true, serviceWorkers: 'block',
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await page.goto(`${base}/single.html`);
  const trigger = page.locator('#extractOriginalAudio');
  await trigger.waitFor({ state: 'attached' });
  assert.equal(await trigger.isVisible(), false);
  await page.goto(`${base}/about.html`);
  const version = page.getByRole('button', { name: 'v2.1.0', exact: true });
  for (let tap = 0; tap < 4; tap += 1) await version.click();
  assert.equal(await page.evaluate(() => localStorage.getItem('meinsert:experiments')), null);
  await version.click();
  await page.getByText('Experimental Mode enabled. Open a video in Single to extract audio.').waitFor();
  await page.goto(`${base}/single.html`);
  await page.locator('#fileInput').setInputFiles(input);
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Extract Original Audio' });
  const track = dialog.getByLabel('Audio track');
  await track.locator('option').nth(1).waitFor({ state: 'attached' });
  assert.equal(await track.locator('option').count(), 2);
  await track.selectOption({ index: 1 });
  const downloadEvent = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download M4A' }).click();
  const download = await downloadEvent;
  assert.equal(download.suggestedFilename(), 'two-tracks-audio.m4a');
  const downloaded = await download.path();
  const expected = hashes(input, 'a:1');
  assert.ok(expected.length > 0);
  assert.deepEqual(hashes(downloaded, 'a:0'), expected);
  assert.notDeepEqual(hashes(downloaded, 'a:0'), hashes(input, 'a:0'));
  assert.deepEqual(hashes(downloaded, 'v'), []);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.locator('#settingsBtn').click();
  await page.getByRole('button', { name: 'Turn off Experimental Mode' }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('meinsert:experiments')), null);
  assert.equal(await trigger.isVisible(), false);
  console.log('PASS: original AAC extraction, selected track packet hashes, and experiment controls');
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(temp, { recursive: true, force: true });
}
