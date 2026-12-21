/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { t } from '../i18n/index.js';
import { handleEngineProgress, scheduleEnginePrefetch } from '../ui/engine-loading.js';
import { noteMessage, noteResult, memorySnapshot } from '../core/memory-meter.js';
const WORKER_URLS = {
  exiftool: new URL('../workers/exiftool.worker.js', import.meta.url),
  media: new URL('../workers/media.worker.js', import.meta.url),
  pdf: new URL('../workers/pdf.worker.js', import.meta.url),
  document: new URL('../workers/document.worker.js', import.meta.url),
  office: new URL('../workers/office.worker.js', import.meta.url),
};
export function timeoutForAction(action, size = 0) {
  const megabytes = Math.ceil((Number(size) || 0) / (1024 * 1024));
  if (action === 'write') return Math.min(900_000, Math.max(300_000, 120_000 + megabytes * 1_000));
  if (action === 'dispose') return 10_000;
  return Math.min(300_000, Math.max(90_000, 45_000 + megabytes * 500));
}
export function retryableReadError(error) {
  const code = error?.code;
  return code === 'WATCHDOG_TIMEOUT' || code === 'WORKER_CRASH';
}
export function retryableWriteError(error) {
  const code = error?.code;
  return code === 'WATCHDOG_TIMEOUT' || code === 'WORKER_CRASH';
}
const MEMORY_MESSAGE = /out of memory|allocation failed|invalid array length|array buffer allocation failed|memory limit|maximum call stack/i;
const MEMORY_CODES = new Set(['OOM', 'OUT_OF_MEMORY', 'ALLOCATION_FAILED', 'RANGE_ERROR', 'MEMORY_LIMIT']);
export function isMemoryError(error) {
  if (!error) return false;
  if (error instanceof RangeError) return true;
  if (error.name === 'RangeError') return true;
  if (MEMORY_CODES.has(String(error.code || '').toUpperCase())) return true;
  return MEMORY_MESSAGE.test(String(error.message || ''));
}
export function friendlyMemoryError(error) {
  if (!isMemoryError(error)) return error;
  const keys = ['ui.memoryLimitFriendly', 'ui.memoryLimitAdvice'];
  const friendly = new Error(`${t(keys[0])} ${t(keys[1])}`);
  friendly.name = error.name || 'RangeError';
  friendly.code = error.code || 'MEMORY_LIMIT';
  friendly.detail = error.detail || error.message || String(error);
  friendly.originalMessage = error.message || String(error);
  friendly.friendlyKeys = keys;
  friendly.isMemoryLimit = true;
  return friendly;
}
function transferableMessage(message) {
  const transfer = [];
  let payload = message?.payload;
  if (!payload || typeof payload !== 'object' || typeof structuredClone !== 'function') {
    return { data: message, transfer };
  }
  try {
    payload = structuredClone(payload);
  } catch {
    return { data: message, transfer };
  }
  const seen = new Set();
  const collect = (value) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (value instanceof ArrayBuffer) {
      transfer.push(value);
      return;
    }
    if (ArrayBuffer.isView(value) && value.buffer instanceof ArrayBuffer) {
      transfer.push(value.buffer);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) collect(item);
      return;
    }
    for (const item of Object.values(value)) collect(item);
  };
  collect(payload);
  return { data: { ...message, payload }, transfer };
}
const liveClients = new Set();
if (typeof globalThis.addEventListener === 'function') {
  globalThis.addEventListener('meinsert:engine-retry', (event) => {
    const engine = event?.detail?.source;
    for (const client of liveClients) {
      const engines = engine ? [engine] : [...client.workers.keys()];
      for (const name of engines) {
        if (client.workers.has(name)) client.cancel(name);
      }
    }
  });
}
if (typeof document !== 'undefined') {
  try { scheduleEnginePrefetch(); } catch { /* prefetch bersifat opsional */ }
}
class EngineWorker {
  constructor(url, engine = '') {
    this.url = url;
    this.engine = engine;
    this.worker = null;
    this.pending = new Map();
    this.sequence = 0;
    this.onActivity = () => {};
  }
  ensure() {
    if (this.worker) return this.worker;
    const worker = new Worker(this.url, { type: 'module', name: `meinsert-${this.url.pathname.split('/').pop()}` });
    worker.onmessage = (event) => {
      const message = event.data || {};
      this.onActivity();
      if (message.type === 'engine-progress') {
        try { handleEngineProgress({ ...message, source: this.engine || 'engine' }); } catch { /* UI terbaik */ }
        return;
      }
      const pending = this.pending.get(message.id);
      if (!pending) return;
      if (message.type === 'progress') {
        pending.onProgress?.(message);
        return;
      }
      this.pending.delete(message.id);
      if (message.type === 'result') {
        noteResult({ action: message.action }, message.result);
        pending.resolve(message.result);
      } else if (message.type === 'error') {
        const error = new Error(message.error?.message || 'Terjadi kesalahan di worker.');
        error.name = message.error?.name || 'Error';
        error.code = message.error?.code || 'WORKER_ERROR';
        error.detail = message.error?.detail || '';
        pending.reject(friendlyMemoryError(error));
      } else {
        pending.reject(new Error('Respons worker tidak dikenali.'));
      }
    };
    worker.onerror = (event) => {
      const error = new Error(event.message || 'Worker berhenti secara tidak terduga.');
      error.code = 'WORKER_CRASH';
      error.detail = event.filename ? `${event.filename}:${event.lineno}` : '';
      const finalError = friendlyMemoryError(error);
      for (const pending of [...this.pending.values()]) pending.reject(finalError);
      this.pending.clear();
      try { worker.terminate(); } catch { /* worker sudah mati */ }
      this.worker = null;
      this.onActivity();
    };
    worker.onmessageerror = () => {
      const error = new Error('Data dari worker tidak bisa dibaca.');
      error.code = 'WORKER_MESSAGE_ERROR';
      for (const pending of [...this.pending.values()]) pending.reject(error);
      this.pending.clear();
    };
    this.worker = worker;
    return worker;
  }
  request(message, onProgress) {
    let worker;
    try {
      worker = this.ensure();
    } catch (error) {
      return Promise.reject(error);
    }
    const id = ++this.sequence;
    const timeoutMs = message?.timeoutMs ?? timeoutForAction(message?.action, message?.file?.size);
    return new Promise((resolve, reject) => {
      const pending = { timer: null };
      const arm = () => {
        clearTimeout(pending.timer);
        pending.timer = setTimeout(() => {
          if (!this.pending.has(id)) return;
          this.pending.delete(id);
          const error = new Error('Mesin metadata tidak menjawab (timeout). Mesin dimulai ulang.');
          error.code = 'WATCHDOG_TIMEOUT';
          error.detail = `action=${message?.action || 'unknown'} timeout=${timeoutMs}ms`;
          try {
            this.worker?.terminate();
          } catch { /* ignore */ }
          this.worker = null;
          this.onActivity();
          reject(error);
        }, timeoutMs);
      };
      const settle = (fn, value) => {
        clearTimeout(pending.timer);
        this.pending.delete(id);
        fn(value);
      };
      pending.onProgress = (msg) => { arm(); onProgress?.(msg); };
      pending.resolve = (value) => settle(resolve, value);
      pending.reject = (err) => settle(reject, err);
      this.pending.set(id, pending);
      arm();
      try {
        noteMessage(message);
        const prepared = transferableMessage(message);
        worker.postMessage({ id, ...prepared.data }, prepared.transfer);
      } catch (error) {
        clearTimeout(pending.timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }
  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    for (const pending of this.pending.values()) {
      if (pending.timer) clearTimeout(pending.timer);
      const error = new Error('Pemrosesan dibatalkan.');
      error.code = 'CANCELLED';
      pending.reject(error);
    }
    this.pending.clear();
  }
}
class EnginePool {
  constructor(url, engine, {
    max = 1,
    maxRequestsPerLane = 52,
    maxBytesPerLane = 128 * 1024 * 1024,
    onActivity = () => {},
  } = {}) {
    this.url = url;
    this.engine = engine;
    this.max = Math.max(1, Math.floor(Number(max) || 1));
    this.maxRequestsPerLane = Math.max(1, Math.floor(Number(maxRequestsPerLane) || 52));
    this.maxBytesPerLane = Math.max(1, Number(maxBytesPerLane) || 128 * 1024 * 1024);
    this.onActivity = onActivity;
    this.lanes = new Set();
    this.idle = [];
    this.queue = [];
    this.closed = false;
  }
  get pendingCount() {
    let count = this.queue.length;
    for (const lane of this.lanes) count += lane.pending.size;
    return count;
  }
  get size() {
    return this.lanes.size;
  }
  createLane() {
    const lane = new EngineWorker(this.url, this.engine);
    lane.onActivity = () => this.onActivity();
    lane.requestCount = 0;
    lane.byteCount = 0;
    this.lanes.add(lane);
    return lane;
  }
  request(message, onProgress) {
    if (this.closed) {
      const error = new Error('Pemrosesan dibatalkan.');
      error.code = 'CANCELLED';
      return Promise.reject(error);
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ message, onProgress, resolve, reject });
      this.dispatch();
    });
  }
  dispatch() {
    if (this.closed) return;
    while (this.queue.length) {
      let lane = this.idle.pop();
      if (!lane && this.lanes.size < this.max) lane = this.createLane();
      if (!lane) break;
      const task = this.queue.shift();
      lane.requestCount += 1;
      lane.byteCount += Number(task.message?.file?.size) || 0;
      let failed = false;
      lane.request(task.message, task.onProgress).then(
        (result) => task.resolve(result),
        (error) => {
          const code = error?.code;
          if (code === 'WORKER_CRASH' || code === 'WATCHDOG_TIMEOUT' || code === 'WORKER_MESSAGE_ERROR') failed = true;
          task.reject(error);
        },
      ).finally(() => {
        const healthy = !this.closed && !failed && Boolean(lane.worker)
          && lane.requestCount < this.maxRequestsPerLane
          && lane.byteCount < this.maxBytesPerLane;
        if (healthy) {
          this.idle.push(lane);
          this.trimIdle();
        } else {
          this.lanes.delete(lane);
          lane.terminate();
        }
        this.onActivity();
        this.dispatch();
      });
    }
  }
  trimIdle() {
    while (this.lanes.size > this.max && this.idle.length) {
      const lane = this.idle.pop();
      this.lanes.delete(lane);
      lane.terminate();
    }
  }
  setMax(max) {
    this.max = Math.max(1, Math.floor(Number(max) || 1));
    this.trimIdle();
    this.dispatch();
  }
  terminate() {
    if (this.closed) return;
    this.closed = true;
    const queued = this.queue.splice(0);
    for (const task of queued) {
      const error = new Error('Pemrosesan dibatalkan.');
      error.code = 'CANCELLED';
      task.reject(error);
    }
    for (const lane of [...this.lanes]) lane.terminate();
    this.lanes.clear();
    this.idle = [];
  }
  async dispose() {
    this.terminate();
  }
}
export class MetadataClient {
  constructor({ idleTimeout = 8 * 60 * 1000 } = {}) {
    this.workers = new Map();
    this.engineLimits = new Map();
    this.idleTimeout = idleTimeout;
    this.idleTimer = null;
    liveClients.add(this);
  }
  memoryStats() {
    return memorySnapshot();
  }
  configureEngineConcurrency(engine, size) {
    const limit = Math.max(1, Math.floor(Number(size) || 1));
    this.engineLimits.set(engine, limit);
    const pool = this.workers.get(engine);
    if (pool) pool.setMax(limit);
  }
  workerFor(engine) {
    const url = WORKER_URLS[engine];
    if (!url) throw new Error(`Mesin ${engine} tidak tersedia.`);
    if (!this.workers.has(engine)) {
      const pool = new EnginePool(url, engine, {
        max: this.engineLimits.get(engine) || 1,
        onActivity: () => {
          if (this.workers.get(engine) === pool) this.noteActivity();
        },
      });
      this.workers.set(engine, pool);
    }
    return this.workers.get(engine);
  }
  noteActivity() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (!this.idleTimeout || this.idleTimeout <= 0) return;
    this.idleTimer = setTimeout(() => {
      for (const worker of this.workers.values()) {
        if (worker.pendingCount > 0) {
          this.idleTimer = setTimeout(() => this.noteActivity(), this.idleTimeout);
          return;
        }
      }
      this.disposeAllSync();
    }, this.idleTimeout);
  }
  async read(engine, format, file, options, onProgress) {
    const attempt = () => this.workerFor(engine).request({ action: 'read', format, file, options }, onProgress);
    try {
      return await attempt();
    } catch (error) {
      if (!retryableReadError(error)) throw error;
      try { onProgress?.({ stage: 'Mesin metadata dimulai ulang…', pct: 1 }); } catch { /* UI best-effort */ }
      return await attempt();
    }
  }
  async write(engine, format, file, payload, options, onProgress) {
    const message = { action: 'write', format, file, payload, options };
    if (options?.timeoutMs !== undefined && options?.timeoutMs !== null) {
      message.timeoutMs = options.timeoutMs;
    }
    const attempt = () => this.workerFor(engine).request(message, onProgress);
    try {
      return await attempt();
    } catch (error) {
      if (!retryableWriteError(error)) throw error;
      try { onProgress?.({ stage: 'Mesin metadata dimulai ulang…', pct: 1 }); } catch { /* UI best-effort */ }
      return await attempt();
    }
  }
  cancel(engine) {
    this.workers.get(engine)?.terminate();
    this.workers.delete(engine);
  }
  async disposeEngine(engine) {
    const entry = this.workers.get(engine);
    if (!entry) return;
    this.workers.delete(engine);
    await entry.dispose();
  }
  async disposeAll() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const engines = [...this.workers.keys()];
    await Promise.all(engines.map((engine) => this.disposeEngine(engine)));
  }
  disposeAllSync() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    for (const worker of this.workers.values()) worker.terminate();
    this.workers.clear();
  }
  dispose() {
    this.disposeAllSync();
    liveClients.delete(this);
  }
}