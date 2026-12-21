/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdaptiveConcurrency,
  BatchScheduler,
  BATCH_STOPPED,
  createSchedulerConfig,
  isSchedulerMemoryError,
  jobCost,
  jobExclusive,
} from '../../assets/js/batch/batch-scheduler.js';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function makeJobs(count, overrides = {}) {
  return Array.from({ length: count }, (_, index) => ({
    index,
    engine: 'exiftool',
    category: 'image',
    size: 1024,
    ...overrides,
  }));
}
async function drainInOrder(scheduler, promises, jobs) {
  const outcomes = promises.map((promise) => promise.then(
    (result) => ({ ok: true, result }),
    (error) => ({ ok: false, error }),
  ));
  const results = [];
  for (let index = 0; index < jobs.length; index += 1) {
    results.push(await outcomes[index]);
    scheduler.ack(jobs[index]);
  }
  await scheduler.drain();
  return results;
}
test('sequential mode keeps input order and concurrency one', async () => {
  const config = createSchedulerConfig({ mode: 'sequential', hardwareConcurrency: 8 });
  assert.equal(config.maxConcurrency, 1);
  const jobs = makeJobs(4);
  const started = [];
  let active = 0;
  let maxActive = 0;
  const scheduler = new BatchScheduler(jobs, {
    ...config,
    onStart: (job) => started.push(job.index),
  });
  const promises = scheduler.start(async (job) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(5);
    active -= 1;
    return job.index;
  });
  const outcomes = await drainInOrder(scheduler, promises, jobs);
  assert.deepEqual(outcomes.map((outcome) => outcome.result), [0, 1, 2, 3]);
  assert.deepEqual(started, [0, 1, 2, 3]);
  assert.equal(maxActive, 1);
});
test('auto mode respects concurrency, engine cap and budget', async () => {
  const jobs = makeJobs(6);
  let active = 0;
  let maxActive = 0;
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 3,
    initialConcurrency: 3,
    perEngineConcurrency: { exiftool: 3 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 3,
    adaptive: false,
  });
  const promises = scheduler.start(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(10);
    active -= 1;
    return true;
  });
  const outcomes = await drainInOrder(scheduler, promises, jobs);
  assert.equal(outcomes.every((outcome) => outcome.ok), true);
  assert.equal(maxActive, 3);
});
test('engine cap and memory budget bound parallel work', async () => {
  const engineJobs = makeJobs(5);
  let active = 0;
  let maxActive = 0;
  const engineScheduler = new BatchScheduler(engineJobs, {
    mode: 'auto',
    maxConcurrency: 4,
    initialConcurrency: 4,
    perEngineConcurrency: { exiftool: 2 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 4,
    adaptive: false,
  });
  const enginePromises = engineScheduler.start(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(10);
    active -= 1;
    return true;
  });
  await drainInOrder(engineScheduler, enginePromises, engineJobs);
  assert.equal(maxActive, 2);
  const budgetJobs = makeJobs(4, { size: 0 });
  active = 0;
  maxActive = 0;
  const budgetScheduler = new BatchScheduler(budgetJobs, {
    mode: 'auto',
    maxConcurrency: 4,
    initialConcurrency: 4,
    perEngineConcurrency: { exiftool: 4 },
    budgetBytes: 100 * 1024 * 1024,
    resultWindow: 4,
    adaptive: false,
  });
  const budgetPromises = budgetScheduler.start(async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await wait(10);
    active -= 1;
    return true;
  });
  await drainInOrder(budgetScheduler, budgetPromises, budgetJobs);
  assert.equal(maxActive, 3);
});
test('video and large files run exclusively', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'video', size: 1000 },
    { index: 2, engine: 'exiftool', category: 'image', size: 1000 },
  ];
  let active = 0;
  let maxActive = 0;
  let exclusiveOverlap = false;
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 3,
    initialConcurrency: 3,
    perEngineConcurrency: { exiftool: 3 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 3,
    adaptive: false,
  });
  const promises = scheduler.start(async (job) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    if (jobExclusive(job, scheduler.config) && active > 1) exclusiveOverlap = true;
    await wait(5);
    if (jobExclusive(job, scheduler.config) && active > 1) exclusiveOverlap = true;
    active -= 1;
    return job.index;
  });
  await drainInOrder(scheduler, promises, jobs);
  assert.equal(maxActive, 1);
  assert.equal(exclusiveOverlap, false);
});
test('stop rejects queued jobs while active jobs finish', async () => {
  const jobs = makeJobs(4);
  const started = [];
  const stopped = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 2,
    initialConcurrency: 2,
    perEngineConcurrency: { exiftool: 2 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 2,
    adaptive: false,
    onSettled: (_job, error) => {
      if (error) stopped.stop('Dihentikan setelah 1 kegagalan.');
    },
  });
  const promises = stopped.start(async (job) => {
    started.push(job.index);
    if (job.index === 1) throw Object.assign(new Error('boom'), { code: 'WORKER_ERROR' });
    await wait(20);
    return job.index;
  });
  const outcomes = promises.map((promise) => promise.then(
    (result) => ({ ok: true, result }),
    (error) => ({ ok: false, error }),
  ));
  await wait(5);
  const settled = await Promise.all(outcomes);
  assert.equal(settled[0].ok, true);
  assert.equal(settled[0].result, 0);
  assert.equal(settled[1].ok, false);
  assert.equal(settled[1].error.code, 'WORKER_ERROR');
  assert.equal(settled[2].ok, false);
  assert.equal(settled[2].error.code, BATCH_STOPPED);
  assert.equal(settled[3].ok, false);
  assert.equal(settled[3].error.code, BATCH_STOPPED);
  assert.deepEqual(started, [0, 1]);
  await stopped.drain();
});
test('cancel aborts active jobs and rejects queued work', async () => {
  const jobs = makeJobs(3);
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 1,
    initialConcurrency: 1,
    perEngineConcurrency: { exiftool: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 1,
    adaptive: false,
  });
  let aborted = false;
  const promises = scheduler.start(async (job, { signal }) => {
    signal.addEventListener('abort', () => { aborted = true; }, { once: true });
    await wait(100);
    return job.index;
  });
  const outcomes = promises.map((promise) => promise.then(
    (result) => ({ ok: true, result }),
    (error) => ({ ok: false, error }),
  ));
  await wait(5);
  scheduler.cancel();
  const settled = await Promise.all(outcomes);
  assert.equal(aborted, true);
  assert.deepEqual(settled.map((outcome) => outcome.error?.code), ['CANCELLED', 'CANCELLED', 'CANCELLED']);
  await scheduler.drain();
});
test('adaptive concurrency grows after stable windows and backs off on pressure', () => {
  const budget = 1024 * 1024;
  const adaptive = new AdaptiveConcurrency({ initial: 1, max: 4, budgetBytes: budget });
  adaptive.record({ durationMs: 10, cost: 100, peakCost: 100 });
  assert.equal(adaptive.limit, 1);
  adaptive.record({ durationMs: 5, cost: 100, peakCost: 100 });
  assert.equal(adaptive.limit, 2);
  adaptive.record({ durationMs: 5, cost: 100, peakCost: Math.floor(budget * 0.9) });
  assert.equal(adaptive.limit, 1);
  adaptive.record({ durationMs: 5, cost: 100, peakCost: 100 });
  adaptive.record({ durationMs: 2, cost: 100, peakCost: 100 });
  assert.equal(adaptive.limit, 2);
  const error = Object.assign(new Error('crash'), { code: 'WORKER_CRASH' });
  adaptive.record({ error, peakCost: 100 });
  assert.equal(adaptive.limit, 1);
  assert.equal(isSchedulerMemoryError(new RangeError('x')), true);
});
test('adaptive concurrency stays backed off while the peak stays high', () => {
  const budget = 1024 * 1024;
  const adaptive = new AdaptiveConcurrency({ initial: 1, max: 4, budgetBytes: budget });
  const highPeak = Math.floor(budget * 0.9);
  adaptive.record({ durationMs: 5, cost: 100, peakCost: highPeak });
  adaptive.record({ durationMs: 5, cost: 100, peakCost: highPeak });
  assert.equal(adaptive.limit, 1);
  assert.equal(adaptive.windowCount, 0);
  adaptive.record({ durationMs: 5, cost: 100, peakCost: 100 });
  adaptive.record({ durationMs: 5, cost: 100, peakCost: 100 });
  assert.equal(adaptive.limit, 2);
});
test('cost includes copy factor and per-engine overhead', () => {
  const config = { copyFactor: 2.3, engineOverheadBytes: 32 * 1024 * 1024, largeFileBytes: 64 * 1024 * 1024 };
  assert.equal(jobCost({ size: 1000 }, config), 1000 * 2.3 + 32 * 1024 * 1024);
  assert.equal(jobExclusive({ category: 'video', size: 1 }, config), true);
  assert.equal(jobExclusive({ category: 'image', size: 64 * 1024 * 1024 }, config), true);
  assert.equal(jobExclusive({ category: 'image', size: 1000 }, config), false);
});
