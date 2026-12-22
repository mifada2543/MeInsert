/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BatchProcessor } from '../../assets/js/batch/batch-processor.js';
import { buildChangePlan } from '../../assets/js/core/change-plan.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { makeJsonReport } from '../../assets/js/batch/batch-report.js';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function makeScanItem(index, overrides = {}) {
  return {
    id: `item-${index}`,
    file: new File([`file-${index}`], `file-${index}.jpg`, { type: 'image/jpeg' }),
    adapter: { meta: { id: 'jpeg', engine: 'exiftool' }, fields: [] },
    detection: { id: 'jpeg', ext: 'jpg', subtype: 'jpeg', mime: 'image/jpeg' },
    category: 'light',
    included: true,
    status: 'queued',
    progress: 0,
    stage: '',
    warnings: [],
    readResult: null,
    removeRaw: new Set(),
    ...overrides,
  };
}
function makeApplyCase(index, overrides = {}) {
  const file = new File([`file-${index}`], `file-${index}.pdf`, { type: 'application/pdf' });
  const adapter = { meta: { id: 'pdf', engine: 'exiftool' }, fields: [{ id: 'title', type: 'text' }] };
  const detection = { id: 'pdf', ext: 'pdf', subtype: 'pdf', mime: 'application/pdf' };
  const readResult = { fields: { title: `Before ${index}` }, raw: [] };
  const baseline = createSnapshot({ adapter, detection, readResult });
  const payload = { set: { title: `After ${index}` } };
  const plan = buildChangePlan({
    adapter,
    detection,
    baseline,
    payload,
    outputName: file.name,
    source: 'batch',
  });
  const item = {
    id: `item-${index}`,
    file,
    adapter,
    detection,
    category: 'light',
    included: true,
    status: 'ready',
    progress: 100,
    stage: '',
    warnings: [],
    readResult,
    baselineSnapshot: baseline,
    removeRaw: new Set(),
    ...overrides,
  };
  return { item, plan: { ...plan, item } };
}
function fakeClient(overrides = {}) {
  return {
    disposed: 0,
    concurrency: [],
    configureEngineConcurrency(engine, limit) {
      this.concurrency.push([engine, limit]);
    },
    async disposeAll() {
      this.disposed += 1;
    },
    cancel() {},
    ...overrides,
  };
}
test('scan keeps engines warm and reports concurrency configuration', async () => {
  const client = fakeClient({
    async read() {
      await wait(5);
      return { warnings: ['catatan'], raw: [] };
    },
  });
  const processor = new BatchProcessor(client);
  const items = [makeScanItem(0), makeScanItem(1)];
  await processor.scan(items, null, { mode: 'sequential' });
  assert.equal(client.disposed, 0);
  assert.deepEqual(client.concurrency, [['exiftool', 1]]);
  assert.deepEqual(items.map((item) => item.status), ['ready', 'ready']);
  assert.deepEqual(items[0].warnings, ['catatan']);
});
test('auto scan ramps concurrency within the configured cap', async () => {
  const client = fakeClient();
  let active = 0;
  let maxActive = 0;
  client.read = async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(10);
    active -= 1;
    return { warnings: [], raw: [] };
  };
  const processor = new BatchProcessor(client);
  const items = [0, 1, 2, 3].map((index) => makeScanItem(index));
  await processor.scan(items, null, { mode: 'auto', hardwareConcurrency: 8 });
  assert.equal(maxActive, 2);
  assert.deepEqual(client.concurrency, [['exiftool', 2]]);
  assert.equal(client.disposed, 0);
  assert.deepEqual(items.map((item) => item.status), ['ready', 'ready', 'ready', 'ready']);
});
test('scan cancel stops active work and releases engines', async () => {
  let rejectRead;
  const client = fakeClient({
    read: () => new Promise((_resolve, reject) => { rejectRead = reject; }),
    cancel() {
      const error = new Error('Dibatalkan.');
      error.code = 'CANCELLED';
      rejectRead?.(error);
    },
  });
  const processor = new BatchProcessor(client);
  const items = [makeScanItem(0), makeScanItem(1)];
  const running = processor.scan(items, null, { mode: 'sequential' });
  await wait(5);
  processor.cancel();
  await running;
  assert.equal(client.disposed, 1);
  assert.equal(items[0].status, 'cancelled');
  assert.equal(items[1].status, 'cancelled');
  assert.equal(items[1].included, false);
});
test('auto apply overlaps writes but finalizes in input order', async () => {
  const client = fakeClient();
  const cases = [0, 1, 2, 3].map((index) => makeApplyCase(index));
  const processor = new BatchProcessor(client);
  let active = 0;
  let maxActive = 0;
  const doneOrder = [];
  processor.writeItem = async (item, payload) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(item.id === 'item-0' ? 25 : 10);
    active -= 1;
    return { blob: item.file, fields: { title: payload.set.title }, raw: [] };
  };
  const result = await processor.applyPlans(cases.map((entry) => entry.plan), [], (item) => {
    if (item.status === 'done') doneOrder.push(item.id);
  }, { mode: 'auto', hardwareConcurrency: 8 });
  assert.equal(result.ok, true);
  assert.equal(maxActive, 2);
  assert.deepEqual(client.concurrency, [['exiftool', 2]]);
  assert.deepEqual(doneOrder, ['item-0', 'item-1', 'item-2', 'item-3']);
  assert.equal(result.processed.length, 4);
  assert.equal(client.disposed, 1);
});
test('maxFailures stops scheduling and cancels queued items', async () => {
  const client = fakeClient();
  const cases = [0, 1, 2, 3].map((index) => makeApplyCase(index));
  const processor = new BatchProcessor(client);
  let writes = 0;
  processor.writeItem = async () => {
    writes += 1;
    throw Object.assign(new Error('rusak'), { code: 'WORKER_ERROR' });
  };
  const result = await processor.applyPlans(cases.map((entry) => entry.plan), [], null, {
    mode: 'auto',
    hardwareConcurrency: 8,
    maxFailures: 1,
  });
  assert.equal(result.ok, true);
  assert.equal(writes, 1);
  assert.equal(cases[0].item.status, 'error');
  assert.equal(cases[1].item.status, 'cancelled');
  assert.match(cases[1].item.skipReason, /Dihentikan/);
  assert.equal(cases[2].item.status, 'cancelled');
  assert.equal(cases[3].item.status, 'cancelled');
  assert.equal(processor.cancelRequested, true);
  assert.equal(client.disposed, 1);
});
test('direct ZIP and low-memory output stay sequential even in auto mode', async () => {
  const client = fakeClient();
  const cases = [0, 1, 2].map((index) => makeApplyCase(index));
  const processor = new BatchProcessor(client);
  let active = 0;
  let maxActive = 0;
  processor.writeItem = async (item, payload) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(10);
    active -= 1;
    return { blob: item.file, fields: { title: payload.set.title }, raw: [] };
  };
  const outputs = [];
  await processor.applyPlans(cases.map((entry) => entry.plan), [], null, {
    mode: 'auto',
    hardwareConcurrency: 8,
    lowMemory: true,
    onOutput: async (item) => { outputs.push(item.id); },
  });
  assert.equal(maxActive, 1);
  assert.deepEqual(client.concurrency, [['exiftool', 1]]);
  assert.deepEqual(outputs, ['item-0', 'item-1', 'item-2']);
});
test('mixed engines finalize processed list and report in input order', async () => {
  const client = fakeClient();
  const cases = Array.from({ length: 6 }, (_, index) => makeApplyCase(index));
  const engines = ['exiftool', 'exiftool', 'pdf', 'pdf', 'office', 'office'];
  cases.forEach((entry, index) => { entry.item.adapter.meta.engine = engines[index]; });
  const processor = new BatchProcessor(client);
  const completionOrder = [];
  processor.writeItem = async (item, payload) => {
    const index = Number(item.id.split('-')[1]);
    await wait((6 - index) * 4);
    completionOrder.push(item.id);
    return { blob: item.file, fields: { title: payload.set.title }, raw: [] };
  };
  const result = await processor.applyPlans(cases.map((entry) => entry.plan), [], null, {
    mode: 'auto',
    hardwareConcurrency: 8,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.processed.map((item) => item.id), cases.map((entry) => entry.item.id));
  assert.deepEqual(cases.map((entry) => entry.item.status), Array(6).fill('done'));
  const report = JSON.parse(makeJsonReport(cases.map((entry) => entry.item)));
  assert.deepEqual(report.files.map((file) => file.name), cases.map((entry) => entry.item.file.name));
  assert.equal(client.disposed, 1);
  assert.ok(completionOrder.length === 6);
});
