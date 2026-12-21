/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBrowser } from '../tests/e2e/harness.mjs';
import { createStaticServer } from '../tests/e2e/server.mjs';
const root = fileURLToPath(new URL('..', import.meta.url));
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
const fixturePaths = {
  jpg: 'tests/fixtures/pattern.jpg',
  pdf: 'tests/fixtures/document.pdf',
  docx: 'tests/fixtures/sample.docx',
  xlsx: 'tests/fixtures/sample.xlsx',
  mp3: 'tests/fixtures/tone.mp3',
  mp4: 'tests/fixtures/clip.mp4',
};
function parseArgs(argv) {
  const options = { quick: false, zip: false, modes: ['sequential', 'auto'], out: '', only: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--quick') options.quick = true;
    else if (arg === '--full') options.quick = false;
    else if (arg === '--zip') options.zip = true;
    else if (arg === '--mode') options.modes = [argv[++index]].filter(Boolean);
    else if (arg === '--out') options.out = argv[++index] || '';
    else if (arg === '--only') options.only = argv[++index] || '';
  }
  return options;
}
function scenarioSpecs(quick) {
  const repeat = (type, count, extension) => Array.from({ length: count }, (_, index) => ({
    type,
    name: `${type}-${String(index + 1).padStart(3, '0')}.${extension}`,
  }));
  return [
    { name: 'jpeg', files: repeat('jpg', quick ? 12 : 50, 'jpg') },
    { name: 'pdf', files: repeat('pdf', quick ? 12 : 50, 'pdf') },
    {
      name: 'office',
      files: [
        ...repeat('docx', quick ? 3 : 10, 'docx'),
        ...repeat('xlsx', quick ? 3 : 10, 'xlsx'),
      ],
    },
    { name: 'audio', files: repeat('mp3', quick ? 6 : 20, 'mp3') },
    {
      name: 'mixed',
      files: [
        ...repeat('jpg', quick ? 3 : 6, 'jpg'),
        ...repeat('pdf', quick ? 3 : 5, 'pdf'),
        ...repeat('mp3', quick ? 2 : 5, 'mp3'),
      ],
    },
    { name: 'video', files: repeat('mp4', quick ? 2 : 3, 'mp4') },
  ];
}
function materialize(tempRoot, scenario) {
  const dir = join(tempRoot, scenario.name);
  mkdirSync(dir, { recursive: true });
  return scenario.files.map((entry) => {
    const source = join(root, fixturePaths[entry.type]);
    if (!existsSync(source)) throw new Error(`Fixture not found: ${source}`);
    const target = join(dir, entry.name);
    cpSync(source, target);
    return target;
  });
}
async function fillTitleFields(page) {
  const groups = page.locator('.batch-group');
  const count = await groups.count();
  for (let index = 0; index < count; index += 1) {
    const group = groups.nth(index);
    const title = group.locator('[data-field-id="title"] .field-input');
    if (await title.count() && await title.isEnabled()) {
      await title.fill(`Benchmark ${index + 1}`);
      continue;
    }
    const fallback = group.locator('.field-input:not([disabled])').first();
    if (await fallback.count()) await fallback.fill(`Benchmark ${index + 1}`);
  }
}
async function waitForApply(page, timeout = 300000) {
  const confirm = page.locator('.review-btn-confirm');
  const first = await Promise.race([
    confirm.waitFor({ state: 'visible', timeout: 10000 }).then(() => 'confirm').catch(() => 'none'),
    page.waitForFunction(() => {
      const groups = globalThis.document.querySelector('#batchGroups');
      const status = globalThis.document.querySelector('#batchStatus')?.textContent || '';
      return Boolean(groups?.inert) || /selesai/.test(status);
    }, null, { timeout: 10000 }).then(() => 'running').catch(() => 'none'),
  ]);
  if (first === 'confirm') await confirm.click();
  await page.waitForFunction(() => {
    const groups = globalThis.document.querySelector('#batchGroups');
    const status = globalThis.document.querySelector('#batchStatus')?.textContent || '';
    return Boolean(groups && !groups.inert && /selesai/.test(status));
  }, null, { timeout });
}
async function runOnce(browser, baseUrl, scenario, files, mode, options) {
  const context = await browser.newContext({ locale: 'id-ID', serviceWorkers: 'block' });
  await context.addInitScript(() => {
    globalThis.window.__benchWorkers = [];
    const NativeWorker = globalThis.window.Worker;
    globalThis.window.Worker = function BenchWorker(url, workerOptions) {
      globalThis.window.__benchWorkers.push({ url: String(url), at: performance.now() });
      return new NativeWorker(url, workerOptions);
    };
    globalThis.window.Worker.prototype = NativeWorker.prototype;
    globalThis.window.__benchPeakHeap = 0;
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('dialog', (dialog) => { dialog.accept().catch(() => {}); });
  const loadStart = Date.now();
  await page.goto(`${baseUrl}/batch.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const loadMs = Date.now() - loadStart;
  await page.waitForFunction(() => Boolean(globalThis.document.querySelector('#batchOptions')), null, { timeout: 30000 });
  await page.evaluate((nextMode) => {
    const select = globalThis.document.querySelector('#batchProcessingMode');
    if (!select) return;
    select.value = nextMode;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, mode);
  const scanStart = Date.now();
  await page.locator('#batchFileInput').setInputFiles(files);
  await page.waitForFunction((count) => {
    const ready = globalThis.document.querySelectorAll('.batch-file.is-ready').length;
    const tiles = [...globalThis.document.querySelectorAll('.batch-add-tile')];
    return ready === count && tiles.length > 0 && tiles.every((tile) => !tile.disabled);
  }, files.length, { timeout: 180000 });
  const scanMs = Date.now() - scanStart;
  await fillTitleFields(page);
  await page.evaluate(() => {
    globalThis.window.__benchPeakHeap = performance.memory?.usedJSHeapSize || 0;
    globalThis.window.__benchPoll = setInterval(() => {
      const used = performance.memory?.usedJSHeapSize || 0;
      if (used > globalThis.window.__benchPeakHeap) globalThis.window.__benchPeakHeap = used;
    }, 20);
  });
  const applyStart = Date.now();
  await page.locator('#batchApplyBtn').click();
  await waitForApply(page);
  const applyMs = Date.now() - applyStart;
  const status = (await page.locator('#batchStatus').textContent()) || '';
  const metrics = await page.evaluate(() => {
    clearInterval(globalThis.window.__benchPoll);
    return {
      peakHeap: globalThis.window.__benchPeakHeap || 0,
      workers: globalThis.window.__benchWorkers.map((entry) => entry.url.split('/').pop()),
      deviceMemory: navigator.deviceMemory || 0,
      hardwareConcurrency: navigator.hardwareConcurrency || 0,
    };
  });
  let zipMs = null;
  let zipBytes = null;
  if (options.zip && await page.locator('#batchZipBtn').isEnabled()) {
    const zipStart = Date.now();
    try {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 120000 }),
        page.locator('#batchZipBtn').click(),
      ]);
      const path = await download.path();
      zipBytes = path ? statSync(path).size : null;
      zipMs = Date.now() - zipStart;
    } catch (error) {
      zipMs = Date.now() - zipStart;
      pageErrors.push(`zip: ${error.message}`);
    }
  }
  const done = Number(/(\d+)\s+selesai/.exec(status)?.[1] || 0);
  const failed = Number(/(\d+)\s+gagal/.exec(status)?.[1] || 0);
  const itemErrors = await page.evaluate(() => [...globalThis.document.querySelectorAll('.batch-file.is-error')].map((row) => ({
    name: row.querySelector('.batch-file-name')?.textContent || '',
    reason: row.querySelector('.batch-file-checkbox')?.title || row.querySelector('.batch-file-meta')?.textContent || '',
  })));
  await context.close();
  const workerCounts = {};
  for (const worker of metrics.workers) {
    workerCounts[worker] = (workerCounts[worker] || 0) + 1;
  }
  return {
    scenario: scenario.name,
    mode,
    files: files.length,
    done,
    failed,
    loadMs,
    scanMs,
    applyMs,
    totalMs: scanMs + applyMs,
    zipMs,
    zipBytes,
    peakHeapMb: Number((metrics.peakHeap / (1024 * 1024)).toFixed(2)),
    workerStarts: metrics.workers.length,
    workerCounts,
    hardwareConcurrency: metrics.hardwareConcurrency,
    deviceMemory: metrics.deviceMemory,
    status: status.trim(),
    itemErrors,
    pageErrors,
  };
}
function printTable(results) {
  const header = ['scenario', 'mode', 'files', 'scan_ms', 'apply_ms', 'total_ms', 'zip_ms', 'peak_heap_mb', 'workers', 'done', 'failed'];
  const rows = results.map((row) => [
    row.scenario,
    row.mode,
    row.files,
    row.scanMs,
    row.applyMs,
    row.totalMs,
    row.zipMs ?? '-',
    row.peakHeapMb,
    row.workerStarts,
    row.done,
    row.failed,
  ]);
  const widths = header.map((label, index) => Math.max(label.length, ...rows.map((row) => String(row[index]).length)));
  const format = (row) => row.map((value, index) => String(value).padEnd(widths[index])).join('  ');
  console.log(format(header));
  console.log(widths.map((width) => '-'.repeat(width)).join('  '));
  for (const row of rows) console.log(format(row));
}
const options = parseArgs(process.argv.slice(2));
const tempRoot = mkdtempSync(join(tmpdir(), 'meinsert-bench-'));
const server = await createStaticServer({ root, contentTypes, traversalStatus: 404 });
let browser;
const results = [];
try {
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  browser = await getBrowser({
    args: ['--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const specs = scenarioSpecs(options.quick).filter((scenario) => !options.only || scenario.name === options.only);
  for (const scenario of specs) {
    const files = materialize(tempRoot, scenario);
    for (const mode of options.modes) {
      const result = await runOnce(browser, baseUrl, scenario, files, mode, options);
      results.push(result);
      console.log(`measured ${result.scenario}/${mode}: scan=${result.scanMs}ms apply=${result.applyMs}ms peakHeap=${result.peakHeapMb}MB workers=${result.workerStarts} done=${result.done} failed=${result.failed}`);
    }
  }
  printTable(results);
  if (options.out) writeFileSync(options.out, `${JSON.stringify({ generatedAt: new Date().toISOString(), quick: options.quick, zip: options.zip, results }, null, 2)}\n`);
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  rmSync(tempRoot, { recursive: true, force: true });
}
