/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { el, clear } from '../ui/dom.js';
import { showToast } from '../ui/toast.js';
import { renderFileCard, setCardMinimized, previewKind } from '../ui/file-card.js';
import { renderForm, renderCoverBlock } from '../ui/form-view.js';
import { renderRaw } from '../ui/raw-view.js';
import { canFuzzGps, gpsFuzzPatch } from '../core/gps-fuzz.js';
import { openGpsFuzz } from '../ui/gps-fuzz.js';
import { toolButton } from '../ui/presets.js';
import { renderResultCard } from '../ui/result-view.js';
import { fieldsBySection } from '../core/registry.js';
import { coverFormatsLabelFor, isSupportedCover, mimeOf } from '../core/image-utils.js';
import { setEditorBadge, skeletonPanel, errorCard } from './editor-shell.js';
import { syncActionBar } from './editor-changes.js';
import { normalizeRawTag } from '../core/metadata-snapshot.js';
import { isCommittedResult } from '../core/write-guard.js';
import { confirmAction } from '../ui/confirm.js';
import { exposureFieldForTag } from '../core/camera-controls.js';
import { cloneRows, isExposureUnlocked, setExposureUnlocked } from './editor-state.js';
import { beginChange, endChange, redo, undo } from '../core/history.js';
import { t } from '../i18n/index.js';
function fieldLabel(state, id) {
  const field = state.adapter?.fields?.find((item) => item.id === id);
  return field?.label || id;
}
const NO_BROWSER_PREVIEW = new Set(['heic', 'dng', 'cr2', 'cr3', 'nef', 'arw', 'orf', 'rw2', 'raf', 'braw', 'r3d', 'arriraw']);
const pendingUnlocks = new WeakSet();
export function previewUrlFor(file, detection) {
  if (!file || !detection) return null;
  if (detection.id === 'rawVideo' || NO_BROWSER_PREVIEW.has(detection.subtype)) return null;
  if (detection.id === 'pdf') return URL.createObjectURL(file.slice(0, file.size, 'application/pdf'));
  const previewable = ['image', 'mp3', 'flac', 'ogg', 'mp4', 'mkv'];
  return previewable.includes(detection.id) ? URL.createObjectURL(file) : null;
}
export function revokePreview(state) {
  if (state.previewUrl) {
    URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = null;
  }
}
export function revokeCoverPreview(state) {
  if (state.coverPreviewUrl) {
    URL.revokeObjectURL(state.coverPreviewUrl);
    state.coverPreviewUrl = null;
  }
}
export function coverBytesForPreview(state) {
  if (state.coverAction === 'set' && state.coverChosen?.data) return state.coverChosen.data;
  if (state.coverAction === 'keep' && state.coverOriginalBytes) return state.coverOriginalBytes;
  return null;
}
export function refreshCoverPreview(state) {
  revokeCoverPreview(state);
  const bytes = coverBytesForPreview(state);
  if (!bytes) return;
  const mime = state.coverAction === 'set' ? state.coverChosen?.mimeType : state.coverOriginal?.mimeType;
  state.coverPreviewUrl = URL.createObjectURL(new Blob([bytes], { type: mime || 'image/jpeg' }));
}
export function resetCoverState(state) {
  state.customOpen = false;
  state.coverOriginal = null;
  state.coverOriginalBytes = null;
  state.coverAction = 'keep';
  state.coverChosen = null;
  revokeCoverPreview(state);
}
export function applyReadCover(state, result) {
  state.coverOriginal = result.cover || null;
  state.coverOriginalBytes = result.coverBytes || null;
  state.coverAction = 'keep';
  state.coverChosen = null;
  refreshCoverPreview(state);
}
export function cleanupUrls(state) {
  revokePreview(state);
  resetCoverState(state);
}
export function computeSideSignature(state) {
  if (!state.file || !state.detection) return '';
  const info = state.readResult?.info || {};
  const warnings = [
    state.detection.warning,
    ...(state.readResult?.warnings || []),
  ].filter(Boolean);
  return [
    state.file.name,
    state.file.size,
    state.file.lastModified || '',
    state.detection.id,
    state.detection.subtype,
    state.detection.label,
    state.status,
    state.previewMinimized ? 'min' : 'full',
    state.previewUrl || '',
    state.coverPreviewUrl || '',
    state.coverAction,
    state.coverOriginal?.name || '',
    state.coverChosen?.name || '',
    (state.readResult?.rawFull || state.readResult?.raw)?.length || 0,
    JSON.stringify(info),
    warnings.join(' '),
  ].join('|');
}
export function renderSide(ctx) {
  const { els, state } = ctx;
  if (!state.file || !state.detection) return;
  const signature = computeSideSignature(state);
  if (signature && signature === state.sideSignature) {
    return;
  }
  state.sideSignature = signature;
  renderFileCard(els.fileCard, {
    file: state.file,
    detection: state.detection,
    readResult: state.readResult,
    previewUrl: state.previewUrl,
    status: state.status,
    minimized: state.previewMinimized,
    onToggleMinimize: () => togglePreviewMinimized(ctx),
    cover: {
      previewUrl: state.coverPreviewUrl,
      action: state.coverAction,
      original: state.coverOriginal,
      chosen: state.coverChosen
        ? { name: state.coverChosen.name, size: state.coverChosen.data?.byteLength || 0 }
        : null,
    },
    onCoverChooseFile: ctx.handlers.onCoverChooseFile,
    onCoverRemove: ctx.handlers.onCoverRemove,
    onCoverUndo: ctx.handlers.onCoverUndo,
  });
}
export function togglePreviewMinimized(ctx) {
  const { els, state } = ctx;
  state.previewMinimized = !state.previewMinimized;
  setCardMinimized(els.fileCard, state.previewMinimized);
  ctx.dock.schedule();
}
export function refreshCoverUI(ctx) {
  const { els, state } = ctx;
  const block = els.panel.querySelector('.cover-block');
  if (block) block.replaceWith(renderCoverBlock(state.adapter, state, ctx.handlers));
  rememberPane(ctx, 'metadata');
  renderSide(ctx);
  ctx.dock.schedule();
}
export function renderTabs(ctx) {
  const { els, state } = ctx;
  let activeTab = els.tabs[0];
  const hasGps = Boolean(state.adapter && state.detection
    && fieldsBySection(state.adapter, state.detection.subtype).some((section) => section.id === 'lokasi'));
  if (state.activeTab === 'gps' && !hasGps) state.activeTab = 'metadata';
  const hasImageData = state.adapter?.meta?.id === 'image';
  if (state.activeTab === 'imageData' && !hasImageData) state.activeTab = 'metadata';
  for (const tab of els.tabs) {
    if (tab.dataset.tab === 'gps') tab.hidden = !hasGps;
    if (tab.dataset.tab === 'imageData') tab.hidden = !hasImageData;
    const active = tab.dataset.tab === state.activeTab;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) activeTab = tab;
    const pane = els.editorPanes?.[tab.dataset.tab];
    if (pane) pane.hidden = !active || state.status !== 'ready';
  }
  if (activeTab) els.panel.setAttribute('aria-labelledby', activeTab.id);
  const rawCount = (state.readResult?.rawFull || state.readResult?.raw)?.length || 0;
  els.rawCount.textContent = String(rawCount);
  if (state.status === 'ready' && state.detection) {
    setEditorBadge(els, state.activeTab === 'gps'
      ? `${state.detection.label} · GPS`
      : `${state.detection.label} · ${rawCount} tag`, true);
  }
}
function computePaneSignature(state, tab) {
  const signature = [state.readToken, state.status, state.adapter, state.detection, state.readResult];
  const unlockedSignature = JSON.stringify([...(state.unlockedFields || [])].sort());
  if (tab === 'raw') {
    const raw = state.readResult?.rawFull || state.readResult?.raw;
    return [...signature, raw, raw?.length || 0, JSON.stringify([...state.rawRemove]), unlockedSignature];
  }
  const fields = (state.adapter?.fields || []).filter((field) => tab === 'imageData'
    ? field.unlockable && state.adapter?.meta?.id === 'image'
    : !field.unlockable && (field.section === 'lokasi') === (tab === 'gps'));
  signature.push(JSON.stringify(fields.map(({ id }) => [id, state.values[id], state.originalValues[id], state.removedFields.has(id)])));
  if (tab === 'imageData') signature.push(unlockedSignature);
  if (tab === 'metadata') {
    signature.push(JSON.stringify(state.customRows), JSON.stringify([...state.removedCustom]),
      state.customOpen, state.coverAction, state.coverPreviewUrl, state.coverOriginal, state.coverChosen,
      state.result, state.saveError);
  }
  return signature;
}
function rememberPane(ctx, tab) {
  if (ctx.state.paneSignatures[tab]) ctx.state.paneSignatures[tab] = computePaneSignature(ctx.state, tab);
}
function ensurePanes(ctx) {
  const { els, state } = ctx;
  if (els.editorPanes?.metadata.parentNode === els.panel) return;
  clear(els.panel);
  state.paneSignatures = {};
  els.editorPanes = {};
  els.editorStatus = el('div');
  els.panel.append(els.editorStatus);
  for (const tab of ['metadata', 'gps', 'raw', 'imageData']) {
    const pane = el('div', { dataset: { pane: tab }, hidden: true });
    els.editorPanes[tab] = pane;
    els.panel.append(pane);
  }
}
export function renderReadError(ctx) {
  const { els, state } = ctx;
  ensurePanes(ctx);
  clear(els.editorStatus);
  els.editorStatus.append(errorCard(state.readError, {
    title: 'File tidak bisa dibaca',
    onRetry: ctx.onRetry,
  }));
}
export function renderWorkspace(ctx) {
  const { els, state } = ctx;
  ensurePanes(ctx);
  if (isCommittedResult(state.result) && state.rawRemove.size) {
    const present = new Set((state.readResult?.rawFull || state.readResult?.raw || []).map((row) => normalizeRawTag(row?.tag)));
    const presentIds = new Set((state.readResult?.rawFull || []).map((row) => row.id));
    for (const tag of [...state.rawRemove]) {
      if (typeof tag === 'object' ? !presentIds.has(tag.id) : !present.has(normalizeRawTag(tag))) state.rawRemove.delete(tag);
    }
  }
  renderSide(ctx);
  renderTabs(ctx);
  els.editorStatus.hidden = state.status !== 'loading' && state.status !== 'error';
  if (state.status === 'loading') {
    state.customOpen = false;
    clear(els.editorStatus);
    els.editorStatus.append(skeletonPanel());
    setEditorBadge(els, 'Membaca…');
    return;
  }
  if (state.status === 'error') {
    renderReadError(ctx);
    setEditorBadge(els, 'Gagal', false);
    return;
  }
  if (!state.adapter || !state.readResult) return;
  for (const tab of ['metadata', 'gps', 'raw', 'imageData']) {
    const signature = computePaneSignature(state, tab);
    const previous = state.paneSignatures[tab];
    if (previous && signature.length === previous.length && signature.every((value, index) => Object.is(value, previous[index]))) continue;
    renderPane(ctx, tab, els.editorPanes[tab]);
    state.paneSignatures[tab] = signature;
  }
}
function renderPane(ctx, tab, pane) {
  const { els, state } = ctx;
  clear(pane);
  if (tab === 'gps') {
    const form = el('div', { className: 'form-root' });
    pane.append(form);
    const sections = fieldsBySection(state.adapter, state.detection.subtype)
      .filter((section) => section.id === 'lokasi');
    renderForm(form, {
      adapter: state.adapter,
      sections,
      state,
      handlers: ctx.handlers,
      coverInCard: false,
      extras: false,
    });
    if (canFuzzGps(state.detection, state.readResult)) {
      pane.append(toolButton('gpsFuzz.title', () => openGpsFuzz((radius) => {
        if (state.processing) return false;
        const patch = gpsFuzzPatch(state.readResult, radius);
        endChange(state.history);
        beginChange(state.history, null, t('gpsFuzz.title'));
        for (const [id, value] of Object.entries(patch.fields)) {
          state.values[id] = value ?? '';
          if (value === null) state.removedFields.add(id);
          else state.removedFields.delete(id);
        }
        for (const tag of patch.rawRemove) state.rawRemove.add(tag);
        endChange(state.history);
        renderWorkspace(ctx);
        syncActionBar(els, state);
        return true;
      })));
    }
    return;
  }
  if (tab === 'raw') {
    const sourceRows = state.readResult?.rawFull || state.readResult?.raw || [];
    const rows = sourceRows.map((row) => {
      const copy = { ...row };
      const id = state.adapter.meta.id === 'image' ? exposureFieldForTag(copy.tag) : null;
      if (id) {
        copy.rw = true;
        copy.editable = !state.adapter.meta.readOnly && state.unlockedFields?.has(id) ? `field:${id}` : undefined;
      }
      return copy;
    });
    const rowProps = state.readResult?.rawFull
      ? { rawFull: rows, raw: state.readResult.raw }
      : { raw: rows };
    renderRaw(pane, {
      ...state.readResult,
      ...rowProps,
      isRemoved: (row) => [...state.rawRemove].some((item) => typeof item === 'object' ? item.id === row.id : item === row.tag),
      onEdit: (row) => {
        if (state.processing || !row.editable) return;
        const separator = row.editable.indexOf(':');
        const kind = row.editable.slice(0, separator);
        const key = row.editable.slice(separator + 1);
        state.activeTab = kind === 'field' ? fieldTab(state, key) : 'metadata';
        renderTabs(ctx);
        let input;
        if (kind === 'field') {
          input = els.panel.querySelector(`#field-${CSS.escape(key)}`);
        } else if (kind === 'custom') {
          const index = state.customRows.findIndex((item) => item.key === key);
          const details = els.panel.querySelector('.custom-block');
          if (details) {
            state.customOpen = true;
            details.open = true;
          }
          input = els.panel.querySelectorAll('.custom-row')[index]?.querySelector('[name="custom-tag-value"]');
        }
        input?.focus();
        input?.scrollIntoView({ block: 'center', behavior: 'instant' });
      },
      onRemove: (row) => {
        if (state.processing || row.protected || !row.removable) return false;
        endChange(state.history);
        beginChange(state.history, null, t('ui.changeHistoryField', { v0: row.tag }));
        const previous = [...state.rawRemove].find((item) => typeof item === 'object' ? item.id === row.id : item === row.tag);
        if (previous) state.rawRemove.delete(previous);
        else {
          const { id, part, path, local, namespace, index, group, tag, value } = row;
          state.rawRemove.add({ id, part, path, local, namespace, index, group, tag, value });
        }
        endChange(state.history);
        rememberPane(ctx, 'raw');
        syncActionBar(els, state);
      },
    });
    return;
  }
  if (tab === 'imageData') {
    if (state.adapter?.meta?.id !== 'image') return;
    const fields = state.adapter.fields.filter((field) => field.unlockable);
    const form = el('div', { className: 'form-root' });
    pane.append(form);
    renderForm(form, {
      adapter: { ...state.adapter, fields },
      sections: fieldsBySection(state.adapter, state.detection.subtype)
        .filter((section) => fields.some((field) => field.section === section.id)),
      state,
      handlers: exposureHandlers(ctx),
      extras: false,
    });
    return;
  }
  if (state.result) {
    pane.append(renderResultCard(state.result, { onDownload: ctx.onDownload }));
  }
  if (state.saveError) {
    const card = errorCard(state.saveError, {
      title: 'Gagal menyimpan metadata',
      onClose: () => {
        state.saveError = null;
        renderWorkspace(ctx);
      },
    });
    if (state.saveError?.isMemoryLimit) card.classList.add('is-memory');
    pane.append(card);
  }
  const form = el('div', { className: 'form-root' });
  pane.append(form);
  const sections = fieldsBySection(state.adapter, state.detection.subtype)
    .filter((section) => section.id !== 'lokasi');
  renderForm(form, {
    adapter: { ...state.adapter, fields: state.adapter.fields.filter((field) => !field.unlockable) },
    sections,
    state,
    handlers: ctx.handlers,
    coverInCard: previewKind(state.detection) === 'audio',
  });
}
function fieldTab(state, id) {
  const field = state.adapter.fields.find((item) => item.id === id);
  if (field?.unlockable && state.adapter.meta.id === 'image') return 'imageData';
  return field?.section === 'lokasi' ? 'gps' : 'metadata';
}
function exposureHandlers(ctx) {
  const { els, state } = ctx;
  const onUnlockRequest = async () => {
    if (pendingUnlocks.has(state) || state.processing || state.adapter?.meta?.readOnly) return;
    pendingUnlocks.add(state);
    const readToken = state.readToken;
    const file = state.file;
    const adapter = state.adapter;
    try {
      if (isExposureUnlocked(state)) {
        setExposureUnlocked(state, false);
      } else {
        const confirmed = await confirmAction({
          title: t('ui.exposureUnlockTitle'),
          message: t('ui.exposureUnlockMessage'),
          confirmLabel: t('ui.exposureUnlockConfirm'),
          cancelLabel: t('ui.cancel'),
        });
        if (readToken !== state.readToken || file !== state.file || adapter !== state.adapter
          || state.processing || state.status !== 'ready' || state.adapter?.meta?.readOnly) return;
        if (!confirmed) {
          state.paneSignatures.imageData = null;
          state.paneSignatures.raw = null;
          renderWorkspace(ctx);
          syncActionBar(els, state);
          return;
        }
        setExposureUnlocked(state, true);
      }
      renderWorkspace(ctx);
      syncActionBar(els, state);
    } finally {
      pendingUnlocks.delete(state);
    }
  };
  return { ...ctx.handlers, onUnlockRequest };
}
export function resetChanges(ctx) {
  const { els, state } = ctx;
  if (state.processing) return;
  beginChange(state.history, null, t('ui.changeHistoryCurrent'));
  state.values = { ...state.originalValues };
  state.removedFields.clear();
  state.rawRemove.clear();
  state.customRows = cloneRows(state.customBaseline);
  state.customOpen = false;
  state.removedCustom.clear();
  state.coverAction = 'keep';
  state.coverChosen = null;
  refreshCoverPreview(state);
  state.saveError = null;
  state.result = null;
  renderWorkspace(ctx);
  syncActionBar(els, state);
  showToast('Perubahan dibatalkan.', 'info', 2800);
}
export function undoChange(ctx) {
  const { els, state } = ctx;
  if (state.processing) return false;
  if (!undo(state.history)) return false;
  refreshCoverPreview(state);
  renderWorkspace(ctx);
  syncActionBar(els, state);
  return true;
}
export function redoChange(ctx) {
  const { els, state } = ctx;
  if (state.processing) return false;
  if (!redo(state.history)) return false;
  refreshCoverPreview(state);
  renderWorkspace(ctx);
  syncActionBar(els, state);
  return true;
}
export function createHandlers(ctx) {
  const { els, state } = ctx;
  return {
    onFieldChange(id, value) {
      const field = state.adapter?.fields.find((item) => item.id === id);
      if (state.processing || state.adapter?.meta?.readOnly || field?.readOnly
        && (!field.unlockable || !state.unlockedFields.has(id))) return;
      beginChange(state.history, `field:${id}`, t('ui.changeHistoryField', { v0: fieldLabel(state, id) }));
      state.values[id] = value;
      state.removedFields.delete(id);
      rememberPane(ctx, fieldTab(state, id));
      syncActionBar(els, state);
    },
    onFieldClear(id) {
      const field = state.adapter?.fields.find((item) => item.id === id);
      if (state.processing || state.adapter?.meta?.readOnly || field?.readOnly
        && (!field.unlockable || !state.unlockedFields.has(id))) return;
      beginChange(state.history, null, t('ui.changeHistoryField', { v0: fieldLabel(state, id) }));
      state.values[id] = '';
      state.removedFields.add(id);
      rememberPane(ctx, fieldTab(state, id));
      syncActionBar(els, state);
    },
    onAddCustom() {
      state.customOpen = true;
      beginChange(state.history, null, t('ui.changeHistoryCurrent'));
      state.customRows.push({
        uid: ++state.customUid,
        key: '',
        value: '',
        originalKey: null,
        originalValue: '',
      });
      rememberPane(ctx, 'metadata');
      syncActionBar(els, state);
    },
    onCustomChange(uid, part, value) {
      const row = state.customRows.find((item) => item.uid === uid);
      if (!row) return;
      state.customOpen = true;
      beginChange(state.history, `custom:${uid}:${part}`, t('ui.changeHistoryCustom', {
        v0: part === 'key' ? value : row.key,
      }));
      row[part] = value;
      rememberPane(ctx, 'metadata');
      syncActionBar(els, state);
    },
    onCustomDelete(uid) {
      const index = state.customRows.findIndex((item) => item.uid === uid);
      if (index < 0) return;
      const rowKey = state.customRows[index].key;
      beginChange(state.history, null, t('ui.changeHistoryCustom', { v0: rowKey }));
      const [row] = state.customRows.splice(index, 1);
      if (row.originalKey) state.removedCustom.add(row.originalKey);
      rememberPane(ctx, 'metadata');
      syncActionBar(els, state);
    },
    onCoverChooseFile(file) {
      const readToken = state.readToken;
      (async () => {
        const bytes = await file.arrayBuffer();
        if (readToken !== state.readToken || state.processing) return;
        const u8 = new Uint8Array(bytes);
        if (file.size > 10 * 1024 * 1024 || bytes.byteLength > 10 * 1024 * 1024) {
          showToast('Gambar terlalu besar. Maksimal 10 MB.', 'error', 6000);
          return;
        }
        const detectionId = state.detection?.id;
        if (!isSupportedCover(u8, detectionId)) {
          showToast(`Format gambar tidak didukung. Gunakan ${coverFormatsLabelFor(detectionId)}.`, 'error', 6000);
          return;
        }
        beginChange(state.history, null, t('ui.changeHistoryCover'));
        state.coverChosen = { data: u8, mimeType: file.type || mimeOf(u8), name: file.name };
        state.coverAction = 'set';
        refreshCoverPreview(state);
        refreshCoverUI(ctx);
        syncActionBar(els, state);
      })().catch((error) => showToast(`Gagal membaca gambar: ${error?.message || error}`, 'error', 6000));
    },
    onCoverRemove() {
      beginChange(state.history, null, t('ui.changeHistoryCover'));
      state.coverAction = 'remove';
      state.coverChosen = null;
      refreshCoverPreview(state);
      refreshCoverUI(ctx);
      syncActionBar(els, state);
    },
    onCoverUndo() {
      beginChange(state.history, null, t('ui.changeHistoryCover'));
      state.coverAction = 'keep';
      state.coverChosen = null;
      refreshCoverPreview(state);
      refreshCoverUI(ctx);
      syncActionBar(els, state);
    },
  };
}
