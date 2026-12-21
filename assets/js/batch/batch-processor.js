/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { detectFile } from '../core/detector.js';
import { adapterForDetection } from '../core/registry.js';
import { createSnapshot } from '../core/metadata-snapshot.js';
import { rawSnapshotDiff } from '../core/snapshot-diff.js';
import { hasVerifiedBatchOutput, needsIntegrityReview } from './batch-item.js';
import { verifyIntegrity } from '../core/integrity.js';
import { applyDurationLimits, categoryForDetection, validateSelection } from './batch-limits.js';
import { BatchScheduler, BATCH_STOPPED, createSchedulerConfig } from './batch-scheduler.js';
function mergeWarnings(...groups) {
  return [...new Set(groups.flat().filter(Boolean))];
}
function cancelledError() {
  const error = new Error('Dibatalkan.');
  error.code = 'CANCELLED';
  return error;
}
export class BatchProcessor {
  constructor(client) {
    this.client = client;
    this.cancelRequested = false;
    this.userCancelled = false;
    this.stoppedReason = '';
    this.activeScheduler = null;
    this.activeEngineCounts = new Map();
  }
  cancel() {
    this.cancelRequested = true;
    this.userCancelled = true;
    this.activeScheduler?.cancel();
    for (const engine of [...this.activeEngineCounts.keys()]) {
      try { this.client.cancel(engine); } catch { /* worker sudah berhenti */ }
    }
  }
  schedulerConfig({ mode = 'sequential', lowMemory = false, onOutput = null, hardwareConcurrency, deviceMemory } = {}) {
    return createSchedulerConfig({
      mode,
      lowMemory: Boolean(lowMemory || onOutput),
      hardwareConcurrency: hardwareConcurrency ?? globalThis.navigator?.hardwareConcurrency,
      deviceMemory: deviceMemory ?? globalThis.navigator?.deviceMemory,
    });
  }
  configurePools(jobs, config) {
    if (typeof this.client.configureEngineConcurrency !== 'function') return;
    const engines = new Set(jobs.map((job) => job.engine));
    for (const engine of engines) {
      const limit = config.mode === 'auto' ? (config.perEngineConcurrency?.[engine] || 1) : 1;
      this.client.configureEngineConcurrency(engine, limit);
    }
  }
  trackEngine(engine) {
    this.activeEngineCounts.set(engine, (this.activeEngineCounts.get(engine) || 0) + 1);
  }
  untrackEngine(engine) {
    const count = (this.activeEngineCounts.get(engine) || 1) - 1;
    if (count > 0) this.activeEngineCounts.set(engine, count);
    else this.activeEngineCounts.delete(engine);
  }
  async prepare(file, index) {
    const detection = await detectFile(file);
    if (!detection) return null;
    const adapter = await adapterForDetection(detection);
    return {
      id: `batch-${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`,
      file,
      detection,
      adapter,
      category: categoryForDetection(detection),
      included: true,
      excluded: false,
      skipReason: '',
      status: 'queued',
      progress: 0,
      stage: 'Menunggu…',
      readResult: null,
      baselineSnapshot: null,
      warnings: detection.warning ? [detection.warning] : [],
      error: null,
      integrity: null,
      removeRaw: new Set(),
      operations: null,
      outputFile: null,
      outputName: '',
      includeFailedInZip: false,
    };
  }
  async scan(items, onUpdate, options = {}) {
    const jobs = [];
    if (!this.cancelRequested) {
      this.userCancelled = false;
      this.stoppedReason = '';
    }
    if (this.cancelRequested) {
      for (const item of items) {
        if (item.status === 'queued') {
          item.status = 'cancelled';
          item.skipReason = 'Dibatalkan.';
          item.included = false;
          onUpdate?.(item);
        }
      }
      await this.client.disposeAll();
      return;
    }
    for (const [index, item] of items.entries()) {
      if (!item.included) {
        item.status = 'skipped';
        onUpdate?.(item);
        continue;
      }
      jobs.push({
        index,
        item,
        engine: item.adapter?.meta?.engine || 'unknown',
        category: item.category,
        size: item.file?.size || 0,
      });
    }
    if (!jobs.length) return;
    const config = this.schedulerConfig(options);
    this.configurePools(jobs, config);
    const scheduler = new BatchScheduler(jobs, {
      ...config,
      onStart: (job) => {
        const item = job.item;
        item.status = 'scanning';
        item.progress = 4;
        item.stage = 'Membaca metadata…';
        onUpdate?.(item);
      },
    });
    this.activeScheduler = scheduler;
    try {
      const promises = scheduler.start((job, { signal }) => this.readItem(job.item, (progress) => {
        const item = job.item;
        item.progress = Number.isFinite(Number(progress.pct)) ? Number(progress.pct) : item.progress;
        item.stage = progress.stage || item.stage;
        onUpdate?.(item);
      }, signal));
      const outcomes = promises.map((promise) => promise.then(
        (result) => ({ ok: true, result }),
        (error) => ({ ok: false, error }),
      ));
      for (let index = 0; index < jobs.length; index += 1) {
        const job = jobs[index];
        const item = job.item;
        const outcome = await outcomes[index];
        if (outcome.ok && !this.userCancelled) {
          item.readResult = outcome.result;
          item.warnings = mergeWarnings(item.warnings, outcome.result.warnings);
          item.status = 'ready';
          item.progress = 100;
          item.stage = 'Siap';
          item.error = null;
          applyDurationLimits(item);
          onUpdate?.(item);
        } else if (!outcome.ok && !(this.userCancelled || this.cancelRequested || outcome.error?.code === 'CANCELLED' || outcome.error?.code === BATCH_STOPPED)) {
          item.status = 'error';
          item.error = outcome.error;
          item.included = false;
          item.skipReason = outcome.error?.message || 'File tidak bisa dibaca.';
          onUpdate?.(item);
        } else {
          item.status = 'cancelled';
          item.skipReason = outcome.error?.code === BATCH_STOPPED ? (this.stoppedReason || 'Dihentikan.') : 'Dibatalkan.';
          item.included = false;
          onUpdate?.(item);
        }
        scheduler.ack(job);
      }
      await scheduler.drain();
    } finally {
      this.activeScheduler = null;
      if (this.cancelRequested) await this.client.disposeAll();
    }
  }
  async applyPlans(plans, skipped = [], onUpdate, { lowMemory = false, markPerFile = true, onOutput = null, maxFailures = 0, mode = 'sequential', hardwareConcurrency, deviceMemory } = {}) {
    this.cancelRequested = false;
    this.userCancelled = false;
    this.stoppedReason = '';
    let failures = 0;
    const entries = (plans || []).filter((plan) => plan?.item && plan?.payload);
    const skippedItems = [...new Set(skipped || [])].filter((item) => !entries.some((plan) => plan.item === item));
    const selection = validateSelection([...entries.map((plan) => plan.item), ...skippedItems]);
    if (!selection.ok) {
      return { ok: false, messages: selection.messages };
    }
    const processed = [];
    for (const item of skippedItems) {
      item.status = 'skipped';
      item.skipReason = 'Tidak ada perubahan nyata pada file ini.';
      item.operations = { set: 0, remove: 0, rawRemove: 0, custom: 0 };
      item.integrity = null;
      item.rawDiff = null;
      onUpdate?.(item);
    }
    if (!entries.length) {
      await this.client.disposeAll();
      return { ok: true, processed };
    }
    const jobs = entries.map((plan, index) => {
      const item = plan.item;
      return {
        index,
        plan,
        item,
        engine: item.adapter?.meta?.engine || 'unknown',
        category: item.category,
        size: item.file?.size || 0,
        outputName: plan.outputName || item.outputName || item.file.name,
      };
    });
    const config = this.schedulerConfig({ mode, lowMemory, onOutput, hardwareConcurrency, deviceMemory });
    this.configurePools(jobs, config);
    let scheduler = null;
    const noteFailure = () => {
      failures += 1;
      if (maxFailures > 0 && failures >= maxFailures && !this.stoppedReason && !this.userCancelled) {
        this.stoppedReason = `Dihentikan setelah ${failures} kegagalan.`;
        this.cancelRequested = true;
        scheduler?.stop(this.stoppedReason);
      }
    };
    scheduler = new BatchScheduler(jobs, {
      ...config,
      onStart: (job) => {
        const item = job.item;
        item.status = 'processing';
        item.downloadedPerFile = false;
        item.includeFailedInZip = false;
        item.savedInDirectZip = false;
        item.progress = 2;
        item.stage = 'Menyiapkan output…';
        item.outputName = job.outputName;
        item.error = null;
        item.integrity = null;
        item.rawDiff = null;
        onUpdate?.(item);
      },
      onSettled: (_job, error) => {
        if (error && error.code !== 'CANCELLED' && error.code !== BATCH_STOPPED) noteFailure();
      },
    });
    this.activeScheduler = scheduler;
    try {
      const promises = scheduler.start((job, { signal }) => this.writeItem(
        job.item,
        job.plan.payload,
        job.outputName,
        (progress) => {
          const item = job.item;
          item.progress = Number.isFinite(Number(progress.pct)) ? Number(progress.pct) : item.progress;
          item.stage = progress.stage || item.stage;
          onUpdate?.(item);
        },
        signal,
      ));
      const outcomes = promises.map((promise) => promise.then(
        (result) => ({ ok: true, result }),
        (error) => ({ ok: false, error }),
      ));
      for (let index = 0; index < jobs.length; index += 1) {
        const job = jobs[index];
        const item = job.item;
        const plan = job.plan;
        const outcome = await outcomes[index];
        if (this.userCancelled) {
          item.status = 'cancelled';
          item.skipReason = 'Dibatalkan.';
          item.outputFile = null;
          item.integrity = null;
          onUpdate?.(item);
          scheduler.ack(job);
          continue;
        }
        if (!outcome.ok) {
          const error = outcome.error;
          if (error?.code === 'CANCELLED' || error?.code === BATCH_STOPPED || this.userCancelled) {
            item.status = 'cancelled';
            item.skipReason = error?.code === BATCH_STOPPED ? (this.stoppedReason || 'Dihentikan.') : 'Dibatalkan.';
          } else {
            item.status = 'error';
            item.error = error;
            item.skipReason = error?.message || 'File gagal diproses.';
          }
          item.outputFile = null;
          item.integrity = null;
          onUpdate?.(item);
          scheduler.ack(job);
          continue;
        }
        try {
          const result = outcome.result;
          const warnings = mergeWarnings(item.warnings, result.warnings);
          this.verifyRawRemoval(item, result, warnings);
          let afterSnapshot = null;
          try {
            afterSnapshot = createSnapshot({
              adapter: item.adapter,
              detection: item.detection,
              readResult: result,
            });
          } catch {
            afterSnapshot = null;
          }
          const integrity = verifyIntegrity(plan, afterSnapshot);
          const blob = result.blob;
          item.warnings = warnings;
          item.integrity = integrity;
          item.rawDiff = rawSnapshotDiff(item.readResult?.raw || [], result.raw);
          item.operations = this.operationCounts(plan);
          item.status = 'done';
          item.progress = 100;
          item.stage = needsIntegrityReview(item)
            ? 'Selesai · perlu diperiksa'
            : integrity.status === 'warning' ? 'Selesai · ada catatan' : 'Selesai';
          item.baselineSnapshot = null;
          if (lowMemory && onOutput) {
            try {
              item.downloadedPerFile = false;
              if (hasVerifiedBatchOutput(integrity)) {
                await onOutput(item, blob);
                item.downloadedPerFile = markPerFile;
              }
            } catch {
              item.downloadedPerFile = false;
            }
            item.outputFile = null;
          } else {
            item.outputFile = new File([blob], job.outputName, {
              type: blob.type || item.detection?.mime || item.file?.type || 'application/octet-stream',
              lastModified: Date.now(),
            });
          }
          processed.push(item);
          onUpdate?.(item);
        } catch (error) {
          if (this.userCancelled || error?.code === 'CANCELLED') {
            item.status = 'cancelled';
            item.skipReason = 'Dibatalkan.';
          } else {
            item.status = 'error';
            item.error = error;
            item.skipReason = error?.message || 'File gagal diproses.';
            noteFailure();
          }
          item.outputFile = null;
          item.integrity = null;
          onUpdate?.(item);
        }
        scheduler.ack(job);
      }
      await scheduler.drain();
    } finally {
      this.activeScheduler = null;
      await this.client.disposeAll();
    }
    return { ok: true, processed };
  }
  operationCounts(plan) {
    const payload = plan?.payload || {};
    return {
      set: Object.keys(payload.set || {}).length,
      remove: (payload.remove || []).length,
      rawRemove: (payload.rawRemove || []).length,
      custom: (payload.custom || []).length + (payload.customRemove || []).length,
    };
  }
  async readItem(item, onProgress, signal) {
    const { adapter, detection, file } = item;
    if (!adapter) throw new Error(`Format ${detection?.label || 'ini'} belum didukung.`);
    if (signal?.aborted) throw cancelledError();
    const engine = adapter.meta.engine;
    this.trackEngine(engine);
    const onAbort = () => {
      try { this.client.cancel(engine); } catch { /* worker sudah berhenti */ }
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
      return await this.client.read(
        engine,
        adapter.meta.id,
        file,
        { extension: detection.ext, subtype: detection.subtype, mime: detection.mime },
        onProgress,
      );
    } finally {
      signal?.removeEventListener('abort', onAbort);
      this.untrackEngine(engine);
    }
  }
  async writeItem(item, payload, outputName, onProgress, signal) {
    const { adapter, detection, file } = item;
    if (!adapter) throw new Error(`Format ${detection?.label || 'ini'} belum didukung.`);
    if (signal?.aborted) throw cancelledError();
    const engine = adapter.meta.engine;
    this.trackEngine(engine);
    const onAbort = () => {
      try { this.client.cancel(engine); } catch { /* worker sudah berhenti */ }
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
      const result = await this.client.write(
        engine,
        adapter.meta.id,
        file,
        payload,
        {
          extension: detection.ext,
          subtype: detection.subtype,
          mime: detection.mime,
          outputName,
        },
        onProgress,
      );
      result.filename = outputName;
      return result;
    } finally {
      signal?.removeEventListener('abort', onAbort);
      this.untrackEngine(engine);
    }
  }
  verifyRawRemoval(item, result, warnings) {
    const after = Array.isArray(result?.raw) ? result.raw : [];
    if (!item.removeRaw?.size) return;
    const afterTags = new Set(after.map((row) => String(row.tag).toLowerCase()));
    const locatorGroups = new Map();
    const occurrenceKey = (row) => JSON.stringify([row.part, row.local, row.namespace]);
    for (const selected of item.removeRaw) {
      if (selected && typeof selected === 'object') {
        const key = occurrenceKey(selected);
        if (!locatorGroups.has(key)) locatorGroups.set(key, new Map());
        locatorGroups.get(key).set(selected.id, selected);
      } else if (afterTags.has(String(selected).toLowerCase())) {
        warnings.push(`Tag "${selected}" mungkin belum terhapus.`);
      }
    }
    for (const [key, selected] of locatorGroups) {
      const beforeRows = item.readResult?.rawFull;
      const afterRows = result?.rawFull;
      const beforeCount = beforeRows?.filter((row) => occurrenceKey(row) === key).length;
      const afterCount = afterRows?.filter((row) => occurrenceKey(row) === key).length;
      const sourceIds = new Set(beforeRows?.map((row) => row.id));
      if (beforeCount === undefined || afterCount === undefined
        || [...selected.keys()].some((id) => !sourceIds.has(id))
        || beforeCount - afterCount < selected.size) {
        warnings.push(`Tag "${selected.values().next().value.tag}" mungkin belum terhapus.`);
      }
    }
  }
}
