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
  const opusVideo = join(temp, 'with-opus.mkv');
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', input,
    '-map', '0:v', '-map', '0:a:0', '-c:v', 'copy', '-c:a', 'libopus', opusVideo,
  ]);
  const mp3 = join(temp, 'tone.mp3');
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', input, '-map', '0:a:0', '-c:a', 'libmp3lame', mp3,
  ]);
  const multichannel = join(temp, 'surround.flac');
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=96000:cl=5.1',
    '-t', '0.5', '-c:a', 'flac', multichannel,
  ]);
  const assertDecodes = (file) => execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', file, '-f', 'null', '-']);
  const outputTracks = (file) => JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=codec_name,codec_type', '-of', 'json', file,
  ], { encoding: 'utf8' })).streams;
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
  const settings = page.getByRole('switch', { name: 'Experimental Mode' });
  const openSettings = () => page.locator('#settingsBtn').click();
  const closeSettings = () => page.locator('#offlineSettingsDialog').getByRole('button', { name: 'Close' }).click();
  await trigger.waitFor({ state: 'attached' });
  await openSettings();
  assert.equal(await settings.isVisible(), false);
  await closeSettings();
  assert.equal(await trigger.isVisible(), false);
  await page.goto(`${base}/about.html`);
  const version = page.getByRole('button', { name: 'v2.1.1', exact: true });
  for (let tap = 0; tap < 4; tap += 1) await version.click();
  assert.equal(await page.evaluate(() => localStorage.getItem('meinsert:experiments')), null);
  await version.click();
  await page.getByText(/Experimental Mode unlocked/).waitFor();
  await page.goto(`${base}/single.html`);
  await page.locator('#fileInput').setInputFiles(input);
  await trigger.click();
  let dialog = page.getByRole('dialog', { name: 'Extract Audio' });
  const track = dialog.getByLabel('Audio track');
  const format = dialog.getByLabel('Output format');
  const exportAudio = async (original) => {
    const pending = page.waitForEvent('download');
    await dialog.getByRole('button', { name: original ? 'Download original audio' : 'Transcode and download' }).click();
    return pending;
  };
  await track.locator('option').nth(1).waitFor({ state: 'attached' });
  assert.equal(await track.locator('option').count(), 2);
  await track.selectOption({ index: 1 });
  assert.equal(await format.inputValue(), 'original');
  await format.locator('option:checked').filter({ hasText: 'Original · AAC (.M4A)' }).waitFor({ state: 'attached' });
  const download = await exportAudio(true);
  assert.equal(download.suggestedFilename(), 'two-tracks-audio.m4a');
  const downloaded = await download.path();
  const expected = hashes(input, 'a:1');
  assert.ok(expected.length > 0);
  assert.deepEqual(hashes(downloaded, 'a:0'), expected);
  assert.notDeepEqual(hashes(downloaded, 'a:0'), hashes(input, 'a:0'));
  assert.deepEqual(hashes(downloaded, 'v'), []);
  await format.getByText('OPUS (.OGG) · Experimental', { exact: true }).waitFor({ state: 'attached' });
  await format.selectOption('opus');
  const opus = await exportAudio(false);
  assert.equal(opus.suggestedFilename(), 'two-tracks-audio.ogg');
  assert.deepEqual(outputTracks(await opus.path()), [{ codec_name: 'opus', codec_type: 'audio' }]);
  await format.getByText('MP3 (.MP3) · Compatibility', { exact: true }).waitFor({ state: 'attached' });
  await format.selectOption('mp3');
  const compatible = await exportAudio(false);
  assert.equal(compatible.suggestedFilename(), 'two-tracks-audio.mp3');
  const mp3Path = await compatible.path();
  assert.deepEqual(outputTracks(mp3Path), [{ codec_name: 'mp3', codec_type: 'audio' }]);
  assertDecodes(mp3Path);
  await format.selectOption('flac');
  assert.match(await format.locator('option:checked').textContent(), /Not recommended/);
  await dialog.getByText(/Detail already lost stays lost/).waitFor();
  const flac = await exportAudio(false);
  assert.deepEqual(outputTracks(await flac.path()), [{ codec_name: 'flac', codec_type: 'audio' }]);

  assert.equal(await dialog.getByRole('button', { name: 'Close', exact: true }).locator('svg').count(), 1);
  await dialog.locator('.metadata-tools-head h2').click();
  assert.equal(await dialog.isVisible(), true);
  await page.mouse.click(6, 6);
  await dialog.waitFor({ state: 'hidden' });
  await openSettings();
  assert.equal(await settings.isChecked(), true);
  await settings.uncheck();
  await closeSettings();
  assert.equal(await trigger.isVisible(), false);
  await page.reload();
  await page.locator('#fileInput').setInputFiles(opusVideo);
  await openSettings();
  assert.equal(await settings.isChecked(), false);
  await settings.check();
  await closeSettings();
  await trigger.click();
  await dialog.getByLabel('Output format').locator('option:checked').filter({ hasText: 'Original · OPUS (.OGG)' }).waitFor({ state: 'attached' });
  const ogg = await exportAudio(true);
  assert.deepEqual(hashes(await ogg.path(), 'a:0'), hashes(opusVideo, 'a:0'));
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();

  await page.reload();
  await page.setViewportSize({ width: 375, height: 720 });
  await page.locator('#fileInput').setInputFiles(mp3);
  await page.locator('#actionOptionsToggle').click();
  assert.equal(await trigger.isVisible(), false);
  await page.getByRole('button', { name: 'Transcode Audio', exact: true }).click();
  dialog = page.getByRole('dialog', { name: 'Transcode Audio' });
  const audioFormat = dialog.getByLabel('Output format');
  await audioFormat.locator('option:checked').filter({ hasText: 'Original · MP3 (.MP3)' }).waitFor({ state: 'attached' });
  await audioFormat.selectOption('opus');
  const standalone = await exportAudio(false);
  assert.deepEqual(outputTracks(await standalone.path()), [{ codec_name: 'opus', codec_type: 'audio' }]);
  await audioFormat.getByText('AAC-LC (.M4A)', { exact: true }).waitFor({ state: 'attached' });
  await audioFormat.selectOption('aac');
  const aac = await exportAudio(false);
  assert.equal(aac.suggestedFilename(), 'tone-audio.m4a');
  const aacPath = await aac.path();
  const profiles = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=codec_name,codec_type,profile', '-of', 'json', aacPath,
  ], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(profiles).streams, [{ codec_name: 'aac', codec_type: 'audio', profile: 'LC' }]);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  assertDecodes(aacPath);

  await page.reload();
  await page.locator('#fileInput').setInputFiles(multichannel);
  await page.locator('#actionOptionsToggle').click();
  await page.getByRole('button', { name: 'Transcode Audio', exact: true }).click();
  await audioFormat.selectOption('mp3');
  await dialog.getByText(/mixed down to stereo/).waitFor();
  const stereo = await exportAudio(false);
  const channels = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=codec_name,channels,sample_rate', '-of', 'json', await stereo.path(),
  ], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(channels).streams, [{ codec_name: 'mp3', channels: 2, sample_rate: '48000' }]);
  console.log('PASS: original packet hashes, MP3 and AAC-LC decode, MP3 stereo downmix, other audio exports, and experiment controls');
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(temp, { recursive: true, force: true });
}
