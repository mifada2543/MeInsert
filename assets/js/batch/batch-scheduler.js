/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
const MIB = 1024 * 1024;
export const BATCH_STOPPED = 'BATCH_STOPPED';
export const BATCH_SCHEDULER_DEFAULTS = Object.freeze({
  mode: 'sequential',
  budgetBytes: 256 * MIB,
  copyFactor: 2.3,
  engineOverheadBytes: 32 * MIB,
  largeFileBytes: 64 * MIB,
  maxConcurrency: 4,
  initialConcurrency: 1,
  lookahead: 8,
  perEngineConcurrency: Object.freeze({ exiftool: 2, media: 1, pdf: 2, office: 2, document: 2 }),
});
const MEMORY_CODES = new Set(['OOM', 'OUT_OF_MEMORY', 'ALLOCATION_FAILED', 'RANGE_ERROR', 'MEMORY_LIMIT']);
const MEMORY_MESSAGE = /out of memory|allocation failed|invalid array length|array buffer allocation failed|memory limit|maximum call stack/i;
const PRESSURE_CODES = new Set(['WORKER_CRASH', 'WATCHDOG_TIMEOUT']);
export function isSchedulerMemoryError(error) {
  if (!error) return false;
  if (error instanceof RangeError || error.name === 'RangeError') return true;
  if (MEMORY_CODES.has(String(error.code || '').toUpperCase())) return true;
  return MEMORY_MESSAGE.test(String(error.message || ''));
}
export function schedulerConcurrencyLimit({ hardwareConcurrency = 2, deviceMemory = 0, maxConcurrency = 4 } = {}) {
  const cores = Math.max(1, Math.floor(Number(hardwareConcurrency) || 2));
  let limit = Math.min(Math.max(1, cores - 1), Math.max(1, Math.floor(Number(maxConcurrency) || 1)));
  if (Number(deviceMemory) > 0 && Number(deviceMemory) <= 2) limit = 1;
  return Math.max(1, limit);
}
export function createSchedulerConfig({
  mode = 'sequential',
  lowMemory = false,
  hardwareConcurrency = 2,
  deviceMemory = 0,
  budgetBytes = BATCH_SCHEDULER_DEFAULTS.budgetBytes,
} = {}) {
  const auto = mode === 'auto' && !lowMemory;
  const maxConcurrency = auto
    ? schedulerConcurrencyLimit({
        hardwareConcurrency,
        deviceMemory,
        maxConcurrency: BATCH_SCHEDULER_DEFAULTS.maxConcurrency,
      })
    : 1;
  const perEngine = {};
  for (const [engine, limit] of Object.entries(BATCH_SCHEDULER_DEFAULTS.perEngineConcurrency)) {
    perEngine[engine] = auto ? Math.max(1, Math.min(limit, maxConcurrency)) : 1;
  }
  return {
    mode: auto ? 'auto' : 'sequential',
    budgetBytes: Math.max(MIB, Number(budgetBytes) || BATCH_SCHEDULER_DEFAULTS.budgetBytes),
    copyFactor: BATCH_SCHEDULER_DEFAULTS.copyFactor,
    engineOverheadBytes: BATCH_SCHEDULER_DEFAULTS.engineOverheadBytes,
    largeFileBytes: BATCH_SCHEDULER_DEFAULTS.largeFileBytes,
    maxConcurrency,
    initialConcurrency: auto ? Math.min(BATCH_SCHEDULER_DEFAULTS.initialConcurrency, maxConcurrency) : 1,
    perEngineConcurrency: perEngine,
    // Sequential keeps one job running, but a non-streaming run may start the next
    // job while the previous result is verified/finalized (outputs are held anyway).
    // Low-memory and direct-ZIP runs stay strictly one result in flight.
    resultWindow: auto ? Math.max(1, maxConcurrency) : (lowMemory ? 1 : 2),
    lookahead: auto ? BATCH_SCHEDULER_DEFAULTS.lookahead : 1,
    adaptive: auto,
  };
}
export function jobCost(job, config = BATCH_SCHEDULER_DEFAULTS) {
  if (Number.isFinite(Number(job?.cost)) && Number(job.cost) > 0) return Number(job.cost);
  const size = Math.max(0, Number(job?.size) || 0);
  return size * (Number(config.copyFactor) || 1) + (Number(config.engineOverheadBytes) || 0);
}
export function jobExclusive(job, config = BATCH_SCHEDULER_DEFAULTS) {
  if (job?.exclusive) return true;
  if (job?.category === 'video') return true;
  return Math.max(0, Number(job?.size) || 0) >= (Number(config.largeFileBytes) || 0);
}
function engineOrder(jobs) {
  return jobs.slice();
}
export class AdaptiveConcurrency {
  constructor({ initial = 1, max = 1, min = 1, budgetBytes = BATCH_SCHEDULER_DEFAULTS.budgetBytes } = {}) {
    this.min = Math.max(1, Math.floor(Number(min) || 1));
    this.max = Math.max(this.min, Math.floor(Number(max) || 1));
    this.limit = Math.max(this.min, Math.min(this.max, Math.floor(Number(initial) || 1)));
    this.budgetBytes = Math.max(MIB, Number(budgetBytes) || BATCH_SCHEDULER_DEFAULTS.budgetBytes);
    this.windowCost = 0;
    this.windowMs = 0;
    this.windowCount = 0;
    this.previousThroughput = 0;
  }
  resetWindow() {
    this.windowCost = 0;
    this.windowMs = 0;
    this.windowCount = 0;
  }
  record({ durationMs = 0, cost = 0, error = null, peakCost = 0 } = {}) {
    const pressure = isSchedulerMemoryError(error) || PRESSURE_CODES.has(String(error?.code || '').toUpperCase());
    if (pressure) {
      this.limit = Math.max(this.min, Math.floor(this.limit / 2));
      this.previousThroughput = 0;
      this.resetWindow();
      return this.limit;
    }
    if (error) {
      this.resetWindow();
      return this.limit;
    }
    if (peakCost > this.budgetBytes * 0.8) {
      if (this.limit > this.min) this.limit = Math.max(this.min, Math.floor(this.limit / 2));
      this.previousThroughput = 0;
      this.resetWindow();
      return this.limit;
    }
    this.windowCost += Math.max(0, Number(cost) || 0);
    this.windowMs += Math.max(0, Number(durationMs) || 0);
    this.windowCount += 1;
    if (this.windowCount < 2) return this.limit;
    const throughput = this.windowMs > 0 ? this.windowCost / this.windowMs : 0;
    // durationMs is wall-clock time covered by the window (see BatchScheduler.settle),
    // so throughput is aggregate cost per millisecond across all lanes.
    const stable = this.previousThroughput === 0 || throughput >= this.previousThroughput * 0.9;
    const collapsed = this.previousThroughput > 0 && throughput < this.previousThroughput * 0.7;
    if (throughput > 0 && stable && this.limit < this.max) {
      this.limit += 1;
    } else if (collapsed && this.limit > this.min) {
      this.limit -= 1;
    }
    this.previousThroughput = throughput;
    this.resetWindow();
    return this.limit;
  }
}
export class BatchScheduler {
  constructor(jobs, options = {}) {
    this.config = {
      ...BATCH_SCHEDULER_DEFAULTS,
      ...options,
    };
    this.config.mode = options.mode === 'auto' ? 'auto' : 'sequential';
    this.jobs = (jobs || []).map((job, index) => {
      const entry = job && typeof job === 'object' ? job : { value: job };
      if (!Number.isFinite(Number(entry.index))) entry.index = index;
      return entry;
    });
    this.order = engineOrder(this.jobs, this.config);
    this.queue = this.order.slice();
    this.position = new Map(this.jobs.map((job, index) => [job, index]));
    this.ackedJobs = new Set();
    this.ackFloor = 0;
    this.lookahead = Math.max(1, Math.floor(Number(this.config.lookahead) || 1));
    this.lastTick = 0;
    this.deferred = new Map();
    this.controllers = new Map();
    this.execute = null;
    this.active = 0;
    this.activeCost = 0;
    this.peakCost = 0;
    this.windowPeakCost = 0;
    this.activeByEngine = new Map();
    this.exclusiveActive = false;
    this.completed = 0;
    this.acked = 0;
    this.limit = Math.max(1, Number(this.config.initialConcurrency) || 1);
    this.maxLimit = Math.max(this.limit, Number(this.config.maxConcurrency) || 1);
    this.resultWindow = Math.max(1, Number(this.config.resultWindow) || 1);
    this.cancelled = false;
    this.stopped = false;
    this.stoppedReason = '';
    this.drainWaiters = [];
    this.adaptive = this.config.adaptive
      ? new AdaptiveConcurrency({
          initial: this.limit,
          max: this.maxLimit,
          budgetBytes: this.config.budgetBytes,
        })
      : null;
    for (const job of this.jobs) {
      let resolve;
      let reject;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      this.deferred.set(job, { promise, resolve, reject, settled: false });
    }
  }
  get promises() {
    return this.jobs.map((job) => this.deferred.get(job).promise);
  }
  get activeCount() {
    return this.active;
  }
  get pendingCount() {
    return this.jobs.length - this.completed;
  }
  start(execute) {
    this.execute = execute;
    this.lastTick = Date.now();
    this.pump();
    return this.promises;
  }
  ack(job) {
    const entry = this.deferred.get(job);
    if (!entry?.settled || this.ackedJobs.has(job)) return;
    this.ackedJobs.add(job);
    this.acked += 1;
    while (this.ackFloor < this.jobs.length && this.ackedJobs.has(this.jobs[this.ackFloor])) this.ackFloor += 1;
    this.pump();
  }
  setLimit(limit) {
    const next = Math.max(1, Math.min(this.maxLimit, Math.floor(Number(limit) || 1)));
    if (next === this.limit) return;
    this.limit = next;
    this.pump();
  }
  cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    for (const job of this.queue.splice(0)) this.rejectJob(job, 'CANCELLED', 'Dibatalkan.');
    for (const [job, controller] of this.controllers) {
      controller.abort();
      this.rejectJob(job, 'CANCELLED', 'Dibatalkan.', false);
    }
    this.pump();
  }
  stop(reason = 'Dihentikan.') {
    if (this.stopped || this.cancelled) return;
    this.stopped = true;
    this.stoppedReason = reason;
    for (const job of this.queue.splice(0)) {
      if (this.deferred.get(job).settled) continue;
      this.rejectJob(job, BATCH_STOPPED, reason);
    }
  }
  async drain() {
    if (this.active === 0) return;
    await new Promise((resolve) => this.drainWaiters.push(resolve));
  }
  rejectJob(job, code, reason, countCompleted = true) {
    const entry = this.deferred.get(job);
    if (!entry || entry.settled) return;
    entry.settled = true;
    if (countCompleted) this.completed += 1;
    const error = new Error(reason);
    error.code = code;
    error.reason = reason;
    entry.reject(error);
  }
  pump() {
    if (!this.execute || this.cancelled || this.stopped || this.exclusiveActive) return;
    while (this.queue.length && !this.exclusiveActive) {
      if (!this.startNext()) break;
    }
  }
  // Starts at most one job. Returns false when nothing can start right now.
  // Jobs blocked only by their engine cap are skipped (bounded lookahead) so other
  // engines keep working; the global limit, the memory budget and exclusive jobs
  // act as barriers so large or expensive jobs are never starved or overtaken.
  startNext() {
    const window = Math.min(this.lookahead, this.queue.length);
    for (let i = 0; i < window; i += 1) {
      const job = this.queue[i];
      const unacked = this.completed - this.acked;
      // The job the in-order consumer may be waiting on is never held back by the
      // result window, otherwise a skipped job could deadlock behind later results.
      const needed = this.position.get(job) === this.ackFloor;
      if (!needed && unacked >= this.resultWindow) return false;
      if (jobExclusive(job, this.config)) {
        if (i !== 0 || this.active > 0 || unacked > 0) return false;
        this.queue.shift();
        this.startJob(job, true);
        return true;
      }
      if (this.active >= this.limit) return false;
      if (this.active > 0 && this.activeCost + jobCost(job, this.config) > this.config.budgetBytes) return false;
      const engine = String(job.engine || 'unknown');
      const engineLimit = Math.max(1, Number(this.config.perEngineConcurrency?.[engine]) || 1);
      if ((this.activeByEngine.get(engine) || 0) >= engineLimit) continue;
      this.queue.splice(i, 1);
      this.startJob(job, false);
      return true;
    }
    return false;
  }
  startJob(job, exclusive) {
    const controller = new AbortController();
    const cost = jobCost(job, this.config);
    const engine = String(job.engine || 'unknown');
    this.controllers.set(job, controller);
    this.active += 1;
    if (exclusive) this.exclusiveActive = true;
    this.activeCost += cost;
    this.peakCost = Math.max(this.peakCost, this.activeCost);
    this.windowPeakCost = Math.max(this.windowPeakCost, this.activeCost);
    this.activeByEngine.set(engine, (this.activeByEngine.get(engine) || 0) + 1);
    this.config.onStart?.(job);
    Promise.resolve()
      .then(() => this.execute(job, { signal: controller.signal, exclusive }))
      .then(
        (result) => this.settle(job, null, result),
        (error) => this.settle(job, error, null),
      );
  }
  settle(job, error, result) {
    if (!this.controllers.has(job)) return;
    // Wall-clock time since the previous completion: summed over a window this is
    // the elapsed time of all lanes together, so cost/time is aggregate throughput.
    const now = Date.now();
    const durationMs = Math.max(0, now - this.lastTick);
    this.lastTick = now;
    const cost = jobCost(job, this.config);
    const engine = String(job.engine || 'unknown');
    this.controllers.delete(job);
    this.active -= 1;
    if (jobExclusive(job, this.config)) this.exclusiveActive = false;
    this.activeCost = Math.max(0, this.activeCost - cost);
    const engineCount = (this.activeByEngine.get(engine) || 1) - 1;
    if (engineCount > 0) this.activeByEngine.set(engine, engineCount);
    else this.activeByEngine.delete(engine);
    if (this.adaptive) {
      const next = this.adaptive.record({
        durationMs,
        cost,
        error,
        peakCost: this.windowPeakCost,
      });
      if (this.adaptive.windowCount === 0) this.windowPeakCost = this.activeCost;
      if (next !== this.limit) this.limit = Math.max(1, Math.min(this.maxLimit, next));
    }
    const entry = this.deferred.get(job);
    if (entry && !entry.settled) {
      entry.settled = true;
      this.completed += 1;
      if (error) entry.reject(error);
      else entry.resolve(result);
    }
    try { this.config.onSettled?.(job, error, result); } catch { /* callback best-effort */ }
    if (this.active === 0) {
      const waiters = this.drainWaiters.splice(0);
      for (const resolve of waiters) resolve();
    }
    this.pump();
  }
}
