/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, unzipSync, zipSync } from '../assets/vendor/fflate.mjs';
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
const jpegBases = [
  'tests/fixtures/pattern.jpg',
  'tests/fixtures/clean-gps.jpg',
  'tests/fixtures/gps-iptc.jpg',
];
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
  const chunkedRoundRobin = (chunkSize, ...groups) => {
    const out = [];
    const offsets = groups.map(() => 0);
    let remaining = groups.some((group) => group.length > 0);
    while (remaining) {
      remaining = false;
      for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
        const group = groups[groupIndex];
        for (let count = 0; count < chunkSize && offsets[groupIndex] < group.length; count += 1) {
          out.push(group[offsets[groupIndex]]);
          offsets[groupIndex] += 1;
          remaining = true;
        }
      }
    }
    return out;
  };
  const docx = repeat('docx', quick ? 2 : 6, 'docx');
  const xlsx = repeat('xlsx', quick ? 2 : 6, 'xlsx');
  const office = docx.flatMap((item, index) => (xlsx[index] ? [item, xlsx[index]] : [item]));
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
    {
      name: 'lookahead',
      files: chunkedRoundRobin(
        4,
        repeat('jpg', quick ? 6 : 16, 'jpg'),
        repeat('pdf', quick ? 4 : 12, 'pdf'),
        office,
        repeat('mp3', quick ? 3 : 8, 'mp3'),
      ),
    },
    { name: 'video', files: repeat('mp4', quick ? 2 : 3, 'mp4') },
  ];
}
function uniquePayload(label, index, length) {
  let state = ((index + 1) * 2654435761) >>> 0;
  let out = '';
  while (out.length < length) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out += `${label}:${index}:${state.toString(36)};`;
  }
  return out.slice(0, length);
}
function jpegVariant(base, entry, index) {
  const comment = Buffer.from(uniquePayload(entry.name, index, 48 + (index % 6) * 48), 'latin1');
  const length = Buffer.alloc(2);
  length.writeUInt16BE(comment.length + 2);
  return Buffer.concat([base.subarray(0, 2), Buffer.from([0xff, 0xfe]), length, comment, base.subarray(2)]);
}
function pdfVariant(base, entry, index) {
  const comment = Buffer.from(`\n% ${uniquePayload(entry.name, index, 32 + (index % 4) * 32)}\n`, 'latin1');
  return Buffer.concat([base, comment]);
}
function officeVariant(base, entry, index) {
  const entries = unzipSync(base);
  const extra = `meinsert-bench/${entry.name}-${index}.txt`;
  entries[extra] = strToU8(uniquePayload(entry.name, index, 64 + (index % 5) * 32));
  return Buffer.from(zipSync(entries));
}
function mp3Variant(base, entry, index) {
  const tag = Buffer.alloc(128, 0);
  tag.write('TAG', 0, 'latin1');
  tag.write(uniquePayload(entry.name, index, 30), 3, 'latin1');
  tag.write(uniquePayload(`artist-${entry.name}`, index, 30), 33, 'latin1');
  tag.write(uniquePayload(`album-${entry.name}`, index, 30), 63, 'latin1');
  tag.write('2026', 93, 'latin1');
  tag[126] = index % 256;
  return Buffer.concat([base, tag]);
}
function mp4Variant(base, entry, index) {
  const payload = Buffer.from(uniquePayload(entry.name, index, 64 + (index % 4) * 64), 'latin1');
  const box = Buffer.alloc(8);
  box.writeUInt32BE(8 + payload.length, 0);
  box.write('free', 4, 'latin1');
  return Buffer.concat([base, box, payload]);
}
const sourceCache = new Map();
function sourceBytes(relativePath) {
  if (!sourceCache.has(relativePath)) {
    const source = join(root, relativePath);
    if (!existsSync(source)) throw new Error(`Fixture not found: ${source}`);
    sourceCache.set(relativePath, readFileSync(source));
  }
  return sourceCache.get(relativePath);
}
function materialize(tempRoot, scenario) {
  const dir = join(tempRoot, scenario.name);
  mkdirSync(dir, { recursive: true });
  const counters = new Map();
  return scenario.files.map((entry) => {
    const typeIndex = counters.get(entry.type) || 0;
    counters.set(entry.type, typeIndex + 1);
    const basePath = entry.type === 'jpg'
      ? jpegBases[typeIndex % jpegBases.length]
      : fixturePaths[entry.type];
    const base = sourceBytes(basePath);
    const variants = {
      jpg: jpegVariant,
      pdf: pdfVariant,
      docx: officeVariant,
      xlsx: officeVariant,
      mp3: mp3Variant,
      mp4: mp4Variant,
    };
    const bytes = variants[entry.type](base, entry, typeIndex);
    const target = join(dir, entry.name);
    writeFileSync(target, bytes);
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
