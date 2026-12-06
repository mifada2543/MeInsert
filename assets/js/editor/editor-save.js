/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { el, qs } from '../ui/dom.js';
import { showToast } from '../ui/toast.js';
import { openReviewDialog } from '../ui/review-dialog.js';
import { confirmAction } from '../ui/confirm.js';
import { rawSnapshotDiff } from '../core/snapshot-diff.js';
import { createSnapshot } from '../core/metadata-snapshot.js';
import { buildChangePlan } from '../core/change-plan.js';
import { clearHistory } from '../core/history.js';
import { canProceedWithMemory, estimateForCut, estimateForSingle } from '../core/memory-estimate.js';
import { mediaRangeProof } from '../core/media-cut.js';
import { verifyIntegrity } from '../core/integrity.js';
import { preserveFailedWrite, allowResultDownload } from '../core/write-guard.js';
import { asString } from '../core/tag-utils.js';
import { t } from '../i18n/index.js';
import { isQuickSaveEligible, quickSaveEnabled } from '../ui/quick-save.js';
import { cloneRows, cloneSidecar, defaultOutputName, EXPOSURE_FIELD_IDS, makeRows, sanitizeBasename, valuesFromFields } from './editor-state.js';
import { setStatus, setProgress, showProgress } from './editor-shell.js';
import { collectChanges, exposureFieldForWriteTag, syncActionBar } from './editor-changes.js';
import {
  previewUrlFor,
  refreshCoverPreview,
  renderWorkspace,
  revokePreview,
} from './editor-view.js';
export function ensureOutputName(ctx) {
  const { els, state } = ctx;
  const ext = state.detection?.ext || 'bin';
  const base = sanitizeBasename(state.outputBase || defaultOutputName(state.file));
  const name = `${base}.${ext}`;
  state.outputBase = base;
  state.outputName = name;
  els.outputBase.value = base;
  if (els.outputExt) els.outputExt.textContent = `.${ext}`;
  return name;
}
export function applyOutput(ctx, result) {
  const { els, state } = ctx;
  state.navigationHasResult = true;
  const file = new File([result.blob], result.filename, {
    type: result.blob.type || state.file.type || state.detection.mime,
  });
  revokePreview(state);
  state.file = file;
  state.previewUrl = previewUrlFor(file, state.detection);
  state.values = valuesFromFields(state.adapter, result.fields || state.values);
  state.originalValues = { ...state.values };
  state.removedFields.clear();
  state.rawRemove.clear();
  if (state.coverAction === 'set' && state.coverChosen) {
    state.coverOriginal = {
      mimeType: state.coverChosen.mimeType,
      kind: 'coverFront',
      name: state.coverChosen.name || 'cover',
      size: state.coverChosen.data?.byteLength || 0,
    };
    const bytes = state.coverChosen.data;
    state.coverOriginalBytes = bytes?.buffer?.slice
      ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      : bytes;
  } else if (state.coverAction === 'remove') {
    state.coverOriginal = null;
    state.coverOriginalBytes = null;
  }
  state.coverAction = 'keep';
  state.coverChosen = null;
  refreshCoverPreview(state);
  const rows = Array.isArray(result.custom)
    ? result.custom
    : state.customRows.filter((row) => asString(row.key).trim() && asString(row.value).trim());
  state.customRows = makeRows(state, rows.map((row) => ({
    key: row.key,
    value: row.value,
    originalKey: row.originalKey === undefined ? row.key : row.originalKey,
    originalValue: row.originalValue === undefined ? row.value : row.originalValue,
  })));
  state.customBaseline = cloneRows(state.customRows);
  state.removedCustom.clear();
  if (result?.sidecar !== undefined) {
    state.sidecar = cloneSidecar(result.sidecar);
  }
  state.originalSidecar = cloneSidecar(state.sidecar);
  const warnings = [...new Set([state.detection?.warning, ...(result.warnings || [])].filter(Boolean))];
  const documentFields = Array.isArray(result.removableFields);
  state.readResult = {
    ...(state.readResult || {}),
    ...(documentFields ? { removableFields: result.removableFields } : {}),
    fields: result.fields || state.values,
    custom: Array.isArray(result.custom) ? result.custom : state.readResult?.custom,
    raw: (documentFields || result.raw?.length) ? (result.raw || []) : state.readResult?.raw || [],
    ...(Array.isArray(result.rawFull) ? { rawFull: result.rawFull.map((row) =>
      row.group === 'File' && ['FileName', 'SourceFile'].includes(row.tag) ? { ...row, value: file.name } : row) } : {}),
    info: { ...(state.readResult?.info || {}), ...(result.info || {}) },
    warnings,
  };
  state.result = {
    ...result,
    filename: result.filename || state.outputName,
    warnings,
  };
  state.outputName = result.filename || state.outputName;
  if (state.detection) els.outputExt.textContent = `.${state.detection.ext}`;
  clearHistory(state.history);
}
export function recordWriteResult(ctx, result, afterSnapshot) {
  const { state } = ctx;
  if (preserveFailedWrite(state, result)) return false;
  applyOutput(ctx, result);
  state.baselineSnapshot = afterSnapshot;
  return true;
}
const pendingSaves = new WeakSet();
export async function saveMetadata(ctx) {
  // Keep cancellation available during an actual write, but serialize approval dialogs.
  if (ctx.state.processing) return saveMetadataInternal(ctx);
  if (pendingSaves.has(ctx.state)) return;
  pendingSaves.add(ctx.state);
  try {
    return await saveMetadataInternal(ctx);
  } finally {
    pendingSaves.delete(ctx.state);
  }
}
async function saveMetadataInternal(ctx) {
  const { client, els, state } = ctx;
  if (state.adapter?.meta?.readOnly) {
    showToast(t('ui.rawVideoWriteBlocked'), 'info');
    return;
  }
  if (state.processing) {
    if (state.adapter) client.cancel(state.adapter.meta.engine);
    setProgress(els, 0, 'Membatalkan…');
    return;
  }
  if (!state.adapter || state.status !== 'ready') return;
  const { payload, errors, count } = collectChanges(state, { validate: true });
  if (errors.length) {
    if (state.customRows.length) {
      state.customOpen = true;
      state.activeTab = 'metadata';
      renderWorkspace(ctx);
      els.panel.querySelector('.custom-key')?.focus();
    }
    showToast(errors[0], 'error', 7500);
    return;
  }
  if (!count) {
    showToast('Belum ada perubahan. Ubah minimal satu field terlebih dahulu.', 'info', 4200);
    return;
  }
  const writesExposureField = state.adapter.meta.id === 'image' && (
    EXPOSURE_FIELD_IDS.some((id) => Object.hasOwn(payload.set, id) || payload.remove.includes(id))
    || payload.custom.some((row) => exposureFieldForWriteTag(row.key)));
  const readToken = state.readToken;
  const file = state.file;
  const adapter = state.adapter;
  const sameSource = () => readToken === state.readToken && file === state.file && adapter === state.adapter;
  const payloadSignature = JSON.stringify(payload);
  const stillCurrent = () => {
    if (!sameSource() || state.status !== 'ready' || state.processing || state.adapter?.meta?.readOnly) return false;
    const current = collectChanges(state, { validate: true });
    return !current.errors.length && JSON.stringify(current.payload) === payloadSignature;
  };
  if (writesExposureField && !state.adapter?.meta?.readOnly) {
    const confirmed = await confirmAction({
      title: t('ui.exposureSaveTitle'),
      message: t('ui.exposureSaveMessage'),
      confirmLabel: t('ui.exposureSaveConfirm'),
      cancelLabel: t('ui.cancel'),
    });
    if (!confirmed || !stillCurrent()) return;
  }
  let filename = ensureOutputName(ctx);
  state.outputName = filename;
  const baseline = state.baselineSnapshot
    || createSnapshot({ adapter: state.adapter, detection: state.detection, readResult: state.readResult });
  state.baselineSnapshot = baseline;
  const formatId = state.adapter?.meta?.id || state.detection?.id || '';
  const observedPeakMb = client.memoryStats().peakMb;
  const memory = payload.trim
    ? estimateForCut({
      fileSize: state.file?.size || 0,
      intermediate: Boolean(payload.sidecar) || formatId === 'mp3' || formatId === 'mp4',
      observedPeakMb,
    })
    : estimateForSingle({
      fileSize: state.file?.size || 0,
      coverBytes: state.coverChosen?.data?.byteLength || 0,
      observedPeakMb,
    });
  const plan = buildChangePlan({
    adapter: state.adapter,
    detection: state.detection,
    baseline,
    payload,
    outputName: filename,
    source: 'single',
    memory,
  });
  plan.fileName = state.file.name;
  {
    const originalExt = (state.file?.name || '').includes('.') ? (state.file.name.split('.').pop() || '').toLowerCase() : '';
    const detectedExt = (state.detection?.ext || '').toLowerCase();
    const base = state.outputBase || filename.replace(/\.[^.]+$/, '');
    if (originalExt && detectedExt && originalExt !== detectedExt) {
      plan.extensionMismatch = {
        found: true,
        originalExt,
        detectedExt,
        recommendedName: `${base}.${detectedExt}`,
        alternativeName: `${base}.${originalExt}`,
      };
    }
  }
  if (!plan.hasOperations) {
    showToast('Perubahan yang dipilih sama dengan metadata saat ini.', 'info', 4200);
    return;
  }
  const wantsQuickSave = quickSaveEnabled();
  const skipReview = !writesExposureField && wantsQuickSave && isQuickSaveEligible(plan) && memory.level !== 'block';
  let reviewResult = null;
  if (!skipReview) {
    if (wantsQuickSave) showToast(t('ui.reviewNeededForThisChange'), 'info', 5000);
    reviewResult = await openReviewDialog({ plans: [plan], mode: 'single' });
    if (!stillCurrent()) return;
    const confirmed = typeof reviewResult === 'object' && reviewResult !== null ? Boolean(reviewResult.confirmed) : Boolean(reviewResult);
    if (!confirmed) {
      setStatus(els, `${state.detection.label} · perubahan belum disimpan`);
      return;
    }
    const memoryDecision = canProceedWithMemory(memory, {
      memoryOverride: reviewResult?.memoryOverride,
    });
    if (!memoryDecision.allowed) {
      setStatus(els, `${state.detection.label} · pemrosesan diblokir oleh batas memori`, true);
      showToast(t('ui.memoryBlockNotice'), 'error', 7000);
      return;
    }
  }
  if (typeof reviewResult === 'object' && reviewResult !== null && reviewResult?.keepOriginalExt && plan.extensionMismatch?.alternativeName) {
    filename = plan.extensionMismatch.alternativeName;
    state.outputName = filename;
    plan.outputName = filename;
  }
  state.saveError = null;
  state.result = null;
  qs('.result-card', els.panel)?.remove();
  state.processing = true;
  syncActionBar(els, state);
  showProgress(els, true);
  setProgress(els, 4, 'Menyiapkan…');
  setStatus(els, `Memproses ${state.detection.label}…`);
  try {
    const writeOptions = {
      extension: state.detection.ext,
      subtype: state.detection.subtype,
      mime: state.detection.mime,
      outputName: filename,
    };
    if (payload.trim) {
      const trim = payload.trim;
      plan.trimProof = await mediaRangeProof(state.file, trim.start, trim.end);
      if (!sameSource()) return;
      writeOptions.timeoutMs = 600_000;
    }
    const result = await client.write(
      state.adapter.meta.engine,
      state.adapter.meta.id,
      state.file,
      plan.payload,
      writeOptions,
      (progress) => {
        if (!sameSource()) return;
        if (progress.pct !== undefined) {
          setProgress(els, progress.pct, progress.stage || 'Memproses…');
        } else if (progress.stage) {
          els.progressLabel.textContent = progress.stage;
        }
        if (progress.stage) setStatus(els, progress.stage);
      },
    );
    if (!sameSource()) return;
    result.filename = filename;
    const afterSnapshot = createSnapshot({
      adapter: state.adapter,
      detection: state.detection,
      readResult: result,
    });
    result.integrity = verifyIntegrity(plan, afterSnapshot);
    result.rawDiff = rawSnapshotDiff(state.readResult?.raw || [], result.raw);
    recordWriteResult(ctx, result, afterSnapshot);
    state.processing = false;
    state.status = 'ready';
      state.saveError = null;
      if (state.activeTab === 'imageData') state.activeTab = 'metadata';
      renderWorkspace(ctx);
    syncActionBar(els, state);
    showProgress(els, false);
    const integrityStatus = result.integrity?.status;
    setStatus(els, integrityStatus === 'failed'
      ? `${state.detection.label} · hasil ditahan (integritas gagal)`
      : `${state.detection.label} · metadata diperbarui`);
    if (integrityStatus === 'failed') {
      showToast('Integritas gagal: file asli tetap dipakai. Periksa laporan sebelum mengunduh hasil.', 'error', 9000);
    } else if (integrityStatus === 'warning' || result.warnings?.length) {
      showToast('Metadata tersimpan dengan catatan. Periksa laporan integritas.', 'info', 9000);
    } else {
      showToast('Metadata tersimpan dan seluruh metadata lain tetap utuh.', 'success', 6000);
    }
  } catch (error) {
    if (!sameSource()) return;
    state.processing = false;
    showProgress(els, false);
    if (error?.code === 'CANCELLED') {
      setStatus(els, `${state.detection.label} · dibatalkan`);
      showToast('Pemrosesan dibatalkan.', 'info', 3500);
    } else {
        state.saveError = error;
        if (state.activeTab === 'imageData') state.activeTab = 'metadata';
      setStatus(els, error?.message || 'Gagal menyimpan metadata.', true);
      renderWorkspace(ctx);
      const toast = showToast(error?.message || 'Gagal menyimpan metadata.', 'error', 8000);
      if (error?.isMemoryLimit) toast?.element?.classList.add('is-memory');
    }
    syncActionBar(els, state);
  }
}
export function downloadResult(ctx) {
  const { state } = ctx;
  if (!state.result?.blob) return false;
  if (!allowResultDownload(state.result, (message) => window.confirm(message))) return false;
  const url = URL.createObjectURL(state.result.blob);
  const link = el('a', {
    href: url,
    download: state.result.filename || state.outputName || 'file',
  });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
