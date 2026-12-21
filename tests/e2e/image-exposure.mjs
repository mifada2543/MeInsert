/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBrowser } from './harness.mjs';
import { createStaticServer } from './server.mjs';
import idCatalog from '../../assets/js/i18n/id.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const chrome = [process.env.CHROME_BIN, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  .filter(Boolean).find((candidate) => existsSync(candidate));
if (!chrome) {
  console.log('SKIP image-exposure: Chrome/Chromium tidak ditemukan.');
  process.exit(0);
}

// Tidak ada fixture bawaan yang memuat tag eksposur; buat satu dari pattern.jpg
// lewat engine di dalam halaman (jalur fetch/SW yang sama seperti aplikasi),
// bukan dari Node yang membutuhkan file .wasm hasil dekompresi lokal.
// Tag EXIF:ISO diperlukan agar badge RW di tab Raw bisa diverifikasi.
let fixture;
async function prepareFixture(page) {
  const bytes = await page.evaluate(async () => {
    const { writeTags } = await import('/assets/js/engines/exiftool.js');
    const response = await fetch('/tests/fixtures/pattern.jpg');
    const file = new File([await response.blob()], 'input.jpg', { type: 'image/jpeg' });
    const written = await writeTags(file, {
      'EXIF:ISO': 200,
      'EXIF:ExposureTime': '1/125',
      'EXIF:FNumber': 2.8,
      'EXIF:FocalLength': 50,
      'EXIF:ExposureCompensation': -0.3,
    });
    return Array.from(written);
  });
  fixture = { name: 'image-exposure.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(bytes) };
}

const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'], ['.woff2', 'font/woff2'],
  ['.gz', 'application/gzip'], ['.wasm', 'application/wasm'], ['.jpg', 'image/jpeg'],
]);

const cameraIds = ['iso', 'shutter', 'fNumber', 'focalLength', 'exposureCompensation', 'flash', 'whiteBalance'];
function field(page, id) { return page.locator(`[data-field-id="${id}"]`); }
function modal(page) { return page.locator('.confirm-backdrop'); }
async function answerModal(page, confirm) {
  const backdrop = modal(page);
  await backdrop.waitFor({ state: 'visible', timeout: 15000 });
  await page.locator(confirm ? '.confirm-btn-confirm' : '.confirm-btn-cancel').click();
  await backdrop.waitFor({ state: 'detached', timeout: 15000 });
}

const server = await createStaticServer({ root, contentTypes, traversalStatus: 403 });
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;
const browser = await getBrowser({ executablePath: chrome, headless: true, args: ['--disable-dev-shm-usage'] });
const context = await browser.newContext({ locale: 'id-ID', reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.setDefaultTimeout(180_000);
try {
  await page.goto(`${base}/single.html`, { waitUntil: 'domcontentloaded' });
  await prepareFixture(page);
  await page.locator('#fileInput').setInputFiles(fixture);
  await page.locator('#field-iso').waitFor({ state: 'attached', timeout: 60000 });
  assert.equal(await page.locator('#tabImageData').isVisible(), true);
  const imageTabOrder = await page.locator('.tabs [data-tab]').evaluateAll((tabs) => tabs.map((tab) => tab.dataset.tab));
  assert.ok(imageTabOrder.indexOf('imageData') > imageTabOrder.indexOf('raw'), 'Data gambar berada setelah Raw');
  await page.locator('#tabMetadata').click();
  assert.equal(await page.locator('#field-iso').isVisible(), false, 'ISO tidak ada di tampilan Metadata');
  assert.equal(await page.locator('.exposure-unlock-switch').isVisible(), false, 'unlock tidak ada di Metadata');
  await page.locator('#tabImageData').click();
  await page.locator('#field-iso').scrollIntoViewIfNeeded();
  await page.locator('#field-iso').waitFor({ timeout: 15000 });
  await page.locator('.policy-notice__ack').click();

  // 1. Field info kamera tampil dan terkunci secara default.
  for (const id of cameraIds) {
    assert.equal(await field(page, id).count(), 1, `field kamera ${id} tampil`);
  }
  assert.ok(await page.locator('.field.is-unlockable.is-locked').count() >= cameraIds.length,
    'field kamera tampil terkunci');
  for (const id of cameraIds) {
    const wrapper = field(page, id);
    assert.equal(await wrapper.evaluate((node) => node.classList.contains('is-locked')), true,
      `${id} awalnya terkunci`);
  }
  for (const id of cameraIds.slice(0, 5)) {
    const wrapper = field(page, id);
    assert.equal(await wrapper.locator('select.camera-mode-select').count(), 1, `${id} memakai pilihan terarah`);
    assert.equal(await wrapper.locator('select.camera-mode-select').isDisabled(), false, `${id} select bisa diklik untuk unlock`);
    assert.equal(await wrapper.locator('input.camera-custom-number').count(), id === 'shutter' ? 2 : 1,
      `${id} punya input kustom numerik terpisah`);
  }
  assert.equal(await field(page, 'flash').locator('.flash-card').count(), 1, 'flash memakai kartu khusus');
  assert.equal(await field(page, 'flash').locator('.flash-select').count(), 5, 'flash menampilkan lima komponen');
  assert.equal(await field(page, 'whiteBalance').locator('.white-balance-card').count(), 1, 'white balance memakai kartu khusus');
  assert.equal(await page.locator('input.exposure-unlock-switch').isChecked(), false,
    'checkbox unlock tidak aktif');
  const originalIso = await page.locator('#field-iso').inputValue();
  await page.locator('#tabRaw').click();
  assert.equal(await page.locator('#panel .raw-rw').count(), 0, 'tidak ada badge RW sebelum unlock');
  await page.locator('#tabImageData').click();
  console.log('PASS: field kamera tampil read-only tanpa badge RW dan checkbox unlock mati');

  // 2. Batal konfirmasi #1 mempertahankan kunci; konfirmasi #1 membuka field.
  await page.locator('#field-iso').click();
  await answerModal(page, false);
  assert.equal(await field(page, 'iso').evaluate((node) => node.classList.contains('is-locked')), true,
    'Batal mempertahankan field ISO terkunci');
  assert.equal(await page.locator('input.exposure-unlock-switch').isChecked(), false);
  await page.locator('#field-iso').click();
  await answerModal(page, true);
  assert.equal(await field(page, 'iso').evaluate((node) => node.classList.contains('is-locked')), false,
    'konfirmasi membuka field ISO');
  assert.equal(await page.locator('input.exposure-unlock-switch').isChecked(), true,
    'checkbox unlock ikut tercentang');
  await page.locator('#field-iso').selectOption('custom');
  const customIso = field(page, 'iso').locator('.camera-custom-number');
  await customIso.waitFor({ state: 'visible', timeout: 15000 });
  await customIso.fill('abc400');
  assert.equal(await field(page, 'iso').evaluate((node) => node.classList.contains('is-invalid')), true,
    'huruf pada input kustom ISO ditolak di UI');
  await customIso.fill('800');
  const flashSelects = field(page, 'flash').locator('.flash-select');
  await flashSelects.nth(0).selectOption('1');
  await flashSelects.nth(1).selectOption('3');
  await flashSelects.nth(2).selectOption('2');
  await flashSelects.nth(3).selectOption('0');
  await flashSelects.nth(4).selectOption('1');
  assert.equal(await field(page, 'flash').locator('.flash-summary').isVisible(), true);
  assert.notEqual((await field(page, 'flash').locator('.flash-summary').textContent()).trim(), idCatalog['ui.flashNoData']);
  await page.locator('#field-whiteBalance').selectOption('1');
  await page.locator('#tabRaw').click();
  await page.locator('#panel .raw-rw').first().waitFor({ timeout: 15000 });
  assert.ok(await page.locator('#panel .raw-rw').count() > 0, 'badge RW muncul setelah unlock');
  await page.locator('#tabImageData').click();
  console.log('PASS: konfirmasi unlock #1 (batal/konfirmasi) mengatur field, checkbox, dan badge RW');

  await customIso.fill('800');
  await page.locator('input.exposure-unlock-switch').uncheck();
  await page.waitForFunction((original) => document.querySelector('#field-iso')?.value === original, originalIso);
  assert.equal(await page.locator('#field-iso').inputValue(), originalIso,
    'mematikan unlock membuang edit ISO yang belum disimpan');
  await page.locator('#tabRaw').click();
  assert.equal(await page.locator('#panel .raw-rw').count(), 0);
  await page.locator('#tabImageData').click();
  await page.locator('#field-iso').click();
  await answerModal(page, true);

  // 3. Batal konfirmasi #2 menahan review; konfirmasi #2 melanjutkan sampai result-card.
  await page.locator('#field-iso').selectOption('400');
  await page.locator('#field-iso').blur();
  await page.locator('#saveBtn').click();
  await answerModal(page, false);
  assert.equal(await page.locator('.review-card').count(), 0, 'Batal tidak memunculkan review');
  await page.locator('#saveBtn').click();
  await answerModal(page, true);
  await page.locator('.review-card').waitFor({ timeout: 30000 });
  await page.locator('.review-btn-confirm').click();
  await page.locator('.result-card').waitFor({ timeout: 120000 });
  console.log('PASS: konfirmasi simpan #2 (batal/konfirmasi) menghasilkan result-card');

  // 4. Copy dan badge result-card memakai kunci i18n baru.
  const expectedTitle = idCatalog['ui.savedMetadata'];
  assert.equal((await page.locator('.result-card h2').first().innerText()).trim(), expectedTitle);
  const badge = (await page.locator('.result-card .result-integrity-badge').first().textContent() || '').trim();
  const badgeTemplate = idCatalog['ui.integrityFindings'] || '{v0} temuan';
  const count = badge.match(/\d+/);
  assert.ok(count, `badge findings memiliki angka: "${badge}"`);
  assert.equal(badge, badgeTemplate.replace('{v0}', count[0]));
  assert.match(badge, /temuan/i, 'badge findings bersuffiks temuan');
  console.log('PASS: judul dan badge findings MEMAKAI kunci i18n baru');

  // 5. Header diff tidak per huruf; nilai panjang dipotong dengan ekspor tetap ada.
  await page.locator('.result-card details').last().evaluate((node) => { node.open = true; });
  const header = await page.evaluate(() => {
    const cell = document.querySelector('.result-card .raw-diff-table th');
    if (!cell) return null;
    return {
      whiteSpace: getComputedStyle(cell).whiteSpace,
      width: Math.round(cell.getBoundingClientRect().width),
      text: cell.textContent.trim(),
    };
  });
  if (!header) {
    console.log('SKIP: raw diff tidak punya baris untuk fixture ini; pemeriksaan header dilewati');
  } else {
    assert.equal(header.whiteSpace, 'nowrap', `header "${header.text}" tidak boleh per huruf`);
    assert.ok(header.width >= 40, `header "${header.text}" tidak menyempit (lebar ${header.width}px)`);
  }

  // 6. Matikan unlock: badge RW hilang dan nilai kembali ke baseline.
  await page.locator('#tabImageData').click();
  const baselineIso = await page.locator('#field-iso').inputValue();
  await page.locator('input.exposure-unlock-switch').click();
  await page.waitForFunction(() => {
    const input = document.querySelector('input.exposure-unlock-switch');
    return input && !input.checked;
  });
  assert.equal(await page.locator('input.exposure-unlock-switch').isChecked(), false);
  assert.equal(await page.locator('#field-iso').inputValue(), baselineIso,
    'nilai ISO kembali ke baseline setelah unlock dimatikan');
  assert.equal(await field(page, 'iso').evaluate((node) => node.classList.contains('is-locked')), true,
    'field ISO terkunci lagi');
  await page.locator('#tabRaw').click();
  assert.equal(await page.locator('#panel .raw-rw').count(), 0, 'badge RW hilang setelah unlock dimatikan');
  assert.ok(originalIso.length > 0, 'fixture memiliki nilai ISO awal');
  console.log('PASS: mematikan unlock mengembalikan nilai dasar dan menghapus badge RW');

  // Render kartu produksi di pane editor yang sebenarnya: lirik panjang tidak boleh
  // menggelembungkan kartu, menyempitkan header, atau menengahkan tombol unduh.
  await page.locator('#tabMetadata').click();
  await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 15000 });
  const lyrics = 'Verse 1\n' + 'Ini lirik lagu yang panjang tanpa kehilangan metadata. '.repeat(150);
  for (const width of [1080, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(async (long) => {
      const { renderResultCard } = await import('/assets/js/ui/result-view.js');
      const old = document.querySelector('.result-card');
      old.replaceWith(renderResultCard({
        filename: `${'nama-lagu-panjang-'.repeat(12)}.mp3`, blob: new Blob(['audio']),
        integrity: { status: 'ok', findings: [], summary: { checked: 2, expected: 1, preserved: 1 } },
        rawDiff: [{ group: 'ID3', tag: 'USLT', status: 'modified', before: long, after: `${long}\nOutro` }],
      }, { onDownload() { window.exposureLayoutDownloaded = true; } }));
      for (const details of document.querySelectorAll('.result-card details')) {
        details.open = true;
        details.dispatchEvent(new Event('toggle'));
      }
    }, lyrics);
    const card = page.locator('.result-card');
    await card.scrollIntoViewIfNeeded();
    const geometry = await card.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const reports = node.querySelector('.result-reports').getBoundingClientRect();
      const download = node.querySelector('.result-download').getBoundingClientRect();
      return {
        width: box.width, reportsWidth: reports.width, height: box.height,
        downloadTop: download.top - box.top, downloadBottom: download.bottom - box.top,
        reportsTop: reports.top - box.top,
        pageOverflow: document.documentElement.scrollWidth > innerWidth + 1,
        headers: [...node.querySelectorAll('.raw-diff-table thead th')].map((cell) => ({
          text: cell.textContent, width: cell.getBoundingClientRect().width,
          readable: cell.scrollWidth <= cell.clientWidth + 1, whiteSpace: getComputedStyle(cell).whiteSpace,
        })),
      };
    });
    if (geometry.pageOverflow) {
      console.error('Result layout overflow', geometry, await page.evaluate(() =>
        [...document.querySelectorAll('body *')].filter((node) => {
          const rect = node.getBoundingClientRect();
          return rect.width && rect.right > innerWidth + 1;
        }).slice(0, 20).map((node) => ({
          tag: node.tagName, className: node.className,
          width: node.getBoundingClientRect().width, right: node.getBoundingClientRect().right,
        }))));
    }
    assert.equal(geometry.pageOverflow, false, `${width}px: tidak ada overflow halaman`);
    assert.ok(geometry.width < width, `${width}px: kartu mengikuti container editor`);
    assert.ok(geometry.height < 900, `${width}px: lirik tidak menggelembungkan tinggi kartu`);
    assert.ok(geometry.reportsWidth > geometry.width - 40, 'laporan memakai lebar penuh kartu');
    assert.ok(geometry.downloadBottom <= geometry.reportsTop, 'tombol unduh berada di atas laporan');
    if (width > 700) assert.ok(geometry.downloadTop < 30, 'tombol desktop rata atas, tidak di tengah');
    assert.equal(geometry.headers.length, 4);
    for (const head of geometry.headers) {
      assert.equal(head.whiteSpace, 'nowrap');
      assert.ok(head.readable && head.width >= 60, `${width}px: header ${head.text} terbaca`);
    }
    assert.equal(geometry.headers[0].text, idCatalog['rawDiff.tag']);
    const value = card.locator('td.raw-diff-value').first();
    assert.equal(await value.textContent(), `${lyrics.slice(0, 240)}…`);
    assert.equal(await value.getAttribute('title'), lyrics);
    const [exported] = await Promise.all([
      page.waitForEvent('download'),
      card.getByRole('button', { name: idCatalog['rawDiff.export'], exact: true }).click(),
    ]);
    const json = JSON.parse(readFileSync(await exported.path(), 'utf8'));
    assert.equal(json[0].before, lyrics, 'ekspor mempertahankan lirik utuh');
    await card.locator('.result-download').evaluate((button) => button.scrollIntoView({ block: 'center' }));
    await card.locator('.result-download').click();
    assert.equal(await card.locator('.result-download').innerText(), idCatalog['ui.downloadedAlready']);
    // Extra vertical space is screenshot-only: layout assertions above use 900px.
    // Keep sticky preview/action controls outside the captured card on mobile.
    if (width < 700) await page.setViewportSize({ width, height: 1800 });
    await card.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await card.screenshot({ path: join(tmpdir(), `image-exposure-${width}.png`), animations: 'disabled' });
  }
  console.log('PASS: lirik panjang pada kartu editor desktop sempit/mobile; header, ekspor, dan tombol unduh benar');

  await page.setViewportSize({ width: 1080, height: 900 });
  await page.goto(`${base}/batch.html`, { waitUntil: 'domcontentloaded' });
  await page.locator('#batchFileInput').setInputFiles(fixture);
  await page.waitForFunction(() => document.querySelectorAll('.batch-file.is-ready').length === 1,
    null, { timeout: 60000 });
  const group = page.locator('.batch-group[data-group-key^="image:"]');
  for (const id of cameraIds) {
    const inputs = group.locator(`[data-field-id="${id}"] .field-input`);
    for (const input of await inputs.all()) {
      assert.ok(await input.isDisabled() || await input.getAttribute('readonly') !== null,
        `batch group tidak membuka ${id}`);
    }
  }
  assert.equal(await page.locator('.raw-rw, .exposure-unlock').count(), 0, 'batch tidak menawarkan unlock/RW');
  await page.getByRole('button', { name: idCatalog['presets.title'], exact: true }).click();
  const preset = page.locator('.metadata-tools-dialog');
  await preset.waitFor();
  await preset.locator('input[type="file"]').setInputFiles({
    name: 'camera.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, name: 'Camera read-only', fields: [{ id: 'iso', value: '1600' }] })),
  });
  await preset.locator('.preset-preview').waitFor({ state: 'visible' });
  await preset.getByRole('button', { name: idCatalog['presets.apply'], exact: true }).click();
  assert.equal(await preset.isVisible(), true, 'preset ISO tidak menerapkan patch batch');
  assert.equal(await preset.locator('.metadata-tools-status').textContent(), idCatalog['presets.noMatch']);
  assert.equal(await preset.locator('.raw-rw, .exposure-unlock').count(), 0);
  await preset.locator('.metadata-tools-close').click();
  await page.locator('.batch-file-main').first().click();
  const cameraInfo = page.locator('#batchDetailPanel .batch-camera-info');
  await cameraInfo.waitFor();
  assert.match(await cameraInfo.innerText(), /ISO/);
  assert.ok((await cameraInfo.locator('dd').allTextContents()).includes(originalIso));
  assert.equal(await cameraInfo.locator('input, select, textarea, button').count(), 0,
    'info kamera per-file batch hanya teks');
  await page.locator('#batchTabRaw').click();
  assert.equal(await page.locator('#batchDetailPanel .raw-rw, #batchDetailPanel .raw-edit').count(), 0);
  console.log('PASS: kamera batch per-file read-only; tidak ada RW/unlock dan preset ISO tidak diterapkan');
  await page.goto(`${base}/single.html`, { waitUntil: 'domcontentloaded' });
  for (const name of ['document.pdf', 'tone.mp3']) {
    await page.locator('#fileInput').setInputFiles(join(root, 'tests/fixtures', name));
    await page.waitForFunction((extension) => {
      const status = document.querySelector('#readStatus')?.textContent || '';
      return status.toLowerCase().includes(extension) && /tag terbaca/.test(status);
    }, name.split('.').pop(), { timeout: 60000 });
    assert.equal(await page.locator('#tabImageData').isVisible(), false, `${name}: Data gambar tersembunyi`);
  }
  console.log('PASS: tab Data gambar setelah Raw, terpisah dari Metadata, tersembunyi untuk PDF/audio');
  assert.deepEqual(errors, []);
} finally {
  await context.close();
  await browser.close();
  server.close();
}
