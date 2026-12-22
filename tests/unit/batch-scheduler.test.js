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
test('engine-capped jobs are skipped so other engines keep running', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 2, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 3, engine: 'pdf', category: 'light', size: 1000 },
  ];
  const started = [];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 3,
    initialConcurrency: 3,
    perEngineConcurrency: { exiftool: 1, pdf: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 4,
    lookahead: 8,
    adaptive: false,
    onStart: (job) => started.push(job.index),
  });
  const promises = scheduler.start(async (job) => {
    await wait(10);
    return job.index;
  });
  await wait(2);
  assert.deepEqual(started, [0, 3]);
  await drainInOrder(scheduler, promises, jobs);
  assert.deepEqual(started, [0, 3, 1, 2]);
});
test('lookahead of one keeps strict input order', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 2, engine: 'pdf', category: 'light', size: 1000 },
  ];
  const started = [];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 3,
    initialConcurrency: 3,
    perEngineConcurrency: { exiftool: 1, pdf: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 4,
    lookahead: 1,
    adaptive: false,
    onStart: (job) => started.push(job.index),
  });
  const promises = scheduler.start(async (job) => {
    await wait(10);
    return job.index;
  });
  await wait(2);
  assert.deepEqual(started, [0]);
  await drainInOrder(scheduler, promises, jobs);
  assert.deepEqual(started, [0, 1, 2]);
});
test('skipped job is never starved by the result window', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 2, engine: 'pdf', category: 'light', size: 1000 },
    { index: 3, engine: 'pdf', category: 'light', size: 1000 },
    { index: 4, engine: 'pdf', category: 'light', size: 1000 },
  ];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 2,
    initialConcurrency: 2,
    perEngineConcurrency: { exiftool: 1, pdf: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 2,
    lookahead: 8,
    adaptive: false,
  });
  const promises = scheduler.start(async (job) => {
    await wait(job.index === 0 ? 40 : 2);
    return job.index;
  });
  const results = await Promise.race([
    drainInOrder(scheduler, promises, jobs),
    wait(2000).then(() => 'deadlock'),
  ]);
  assert.notEqual(results, 'deadlock');
  assert.deepEqual(results.map((outcome) => outcome.result), [0, 1, 2, 3, 4]);
});
test('non-lowMemory sequential overlaps the next job with finalization', async () => {
  const config = createSchedulerConfig({ mode: 'sequential', lowMemory: false });
  assert.equal(config.resultWindow, 2);
  assert.equal(createSchedulerConfig({ mode: 'sequential', lowMemory: true }).resultWindow, 1);
  const jobs = makeJobs(3);
  const started = [];
  const scheduler = new BatchScheduler(jobs, { ...config, onStart: (job) => started.push(job.index) });
  const promises = scheduler.start(async (job) => {
    await wait(5);
    return job.index;
  });
  await wait(20);
  assert.deepEqual(started, [0, 1]);
  await drainInOrder(scheduler, promises, jobs);
  assert.deepEqual(started, [0, 1, 2]);
});
test('exclusive jobs wait until earlier results are finalized', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'video', size: 1000 },
  ];
  const started = [];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 2,
    initialConcurrency: 2,
    perEngineConcurrency: { exiftool: 2 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 2,
    adaptive: false,
    onStart: (job) => started.push(job.index),
  });
  const promises = scheduler.start(async (job) => {
    await wait(5);
    return job.index;
  });
  await promises[0];
  await wait(10);
  assert.deepEqual(started, [0]);
  scheduler.ack(jobs[0]);
  await wait(2);
  assert.deepEqual(started, [0, 1]);
  await promises[1];
  scheduler.ack(jobs[1]);
  await scheduler.drain();
});
test('adaptive concurrency steps down when aggregate throughput collapses', () => {
  const adaptive = new AdaptiveConcurrency({ initial: 3, max: 4, budgetBytes: 1024 * 1024 });
  adaptive.record({ durationMs: 10, cost: 100, peakCost: 100 });
  adaptive.record({ durationMs: 10, cost: 100, peakCost: 100 });
  assert.equal(adaptive.limit, 4);
  adaptive.record({ durationMs: 100, cost: 100, peakCost: 100 });
  adaptive.record({ durationMs: 100, cost: 100, peakCost: 100 });
  assert.equal(adaptive.limit, 3);
});
test('cancel rejects lookahead-skipped jobs and aborts only active work', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 2, engine: 'pdf', category: 'light', size: 1000 },
    { index: 3, engine: 'pdf', category: 'light', size: 1000 },
  ];
  const started = [];
  const aborted = [];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 2,
    initialConcurrency: 2,
    perEngineConcurrency: { exiftool: 1, pdf: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 2,
    lookahead: 8,
    adaptive: false,
    onStart: (job) => started.push(job.index),
  });
  const promises = scheduler.start((job, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => {
      aborted.push(job.index);
      reject(Object.assign(new Error('aborted'), { code: 'CANCELLED' }));
    }, { once: true });
  }));
  const outcomes = promises.map((promise) => promise.then(
    (result) => ({ ok: true, result }),
    (error) => ({ ok: false, error }),
  ));
  await wait(5);
  assert.deepEqual(started, [0, 2]);
  scheduler.cancel();
  scheduler.cancel();
  const settled = await Promise.all(outcomes);
  await scheduler.drain();
  assert.deepEqual([...aborted].sort((a, b) => a - b), [0, 2]);
  assert.deepEqual(settled.map((outcome) => outcome.error?.code), Array(4).fill('CANCELLED'));
  assert.deepEqual(started, [0, 2]);
});
test('stop rejects lookahead-skipped queued jobs while an active sibling finishes', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 2, engine: 'pdf', category: 'light', size: 1000 },
    { index: 3, engine: 'pdf', category: 'light', size: 1000 },
  ];
  const started = [];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 2,
    initialConcurrency: 2,
    perEngineConcurrency: { exiftool: 1, pdf: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 2,
    lookahead: 8,
    adaptive: false,
    onStart: (job) => started.push(job.index),
    onSettled: (_job, error) => {
      if (error?.code === 'WORKER_ERROR') scheduler.stop('Dihentikan setelah 1 kegagalan.');
    },
  });
  const promises = scheduler.start(async (job) => {
    if (job.index === 2) {
      await wait(5);
      throw Object.assign(new Error('boom'), { code: 'WORKER_ERROR' });
    }
    await wait(30);
    return job.index;
  });
  const outcomes = promises.map((promise) => promise.then(
    (result) => ({ ok: true, result }),
    (error) => ({ ok: false, error }),
  ));
  const settled = await Promise.all(outcomes);
  await scheduler.drain();
  assert.deepEqual(started, [0, 2]);
  assert.equal(settled[0].ok, true);
  assert.equal(settled[0].result, 0);
  assert.equal(settled[1].error?.code, BATCH_STOPPED);
  assert.equal(settled[2].error?.code, 'WORKER_ERROR');
  assert.equal(settled[3].error?.code, BATCH_STOPPED);
  scheduler.stop('lagi');
});
test('a worker crash does not deadlock lookahead work or change outcome order', async () => {
  const jobs = [
    { index: 0, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 1, engine: 'exiftool', category: 'image', size: 1000 },
    { index: 2, engine: 'pdf', category: 'light', size: 1000 },
    { index: 3, engine: 'pdf', category: 'light', size: 1000 },
    { index: 4, engine: 'exiftool', category: 'image', size: 1000 },
  ];
  const scheduler = new BatchScheduler(jobs, {
    mode: 'auto',
    maxConcurrency: 2,
    initialConcurrency: 2,
    perEngineConcurrency: { exiftool: 1, pdf: 1 },
    budgetBytes: 1024 * 1024 * 1024,
    resultWindow: 2,
    lookahead: 8,
    adaptive: false,
  });
  const promises = scheduler.start(async (job) => {
    if (job.index === 0) {
      await wait(5);
      throw Object.assign(new Error('crash'), { code: 'WORKER_CRASH' });
    }
    await wait(job.index === 2 ? 25 : 5);
    return job.index;
  });
  const results = await Promise.race([
    drainInOrder(scheduler, promises, jobs),
    wait(2000).then(() => 'deadlock'),
  ]);
  assert.notEqual(results, 'deadlock');
  assert.equal(results[0].error?.code, 'WORKER_CRASH');
  assert.deepEqual(results.slice(1).map((outcome) => outcome.result), [1, 2, 3, 4]);
});
