/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { EXPERIMENTS_CHANGED, EXPERIMENTS_KEY, experimentsEnabled } from '../core/experiments.js';
import { mediaKind } from '../core/media-kind.js';
import { estimateForCut } from '../core/memory-estimate.js';
import { t } from '../i18n/index.js';
import { downloadBlob, el } from './dom.js';
import { labeledInput, openMetadataDialog, toolButton } from './presets.js';

export function mountAudioExtract(state, panel) {
  if (!panel) return;
  const eligible = () => experimentsEnabled()
    && mediaKind(state.detection) === 'video'
    && ['mp4', 'mkv'].includes(state.detection?.id);
  const button = toolButton('extract.title', () => {
    if (eligible() && state.status === 'ready' && !state.processing) openAudioExtract(state.file);
  });
  button.id = 'extractOriginalAudio';
  const refresh = () => { button.hidden = !eligible(); };
  refresh();
  panel.append(button);
  window.addEventListener('meinsert:fileReady', refresh);
  window.addEventListener(EXPERIMENTS_CHANGED, refresh);
  window.addEventListener('storage', (event) => {
    if (event.key === EXPERIMENTS_KEY || event.key === null) refresh();
  });
}

function openAudioExtract(file) {
  const { dialog, body, status, buttons } = openMetadataDialog('extract.title');
  body.append(el('p', {}, t('extract.description')));
  const memory = estimateForCut({ fileSize: file.size });
  if (memory.level === 'block') {
    status.textContent = t('extract.memory', { size: memory.estimatedLabel });
    return;
  }
  if (memory.level === 'warn') body.append(el('p', {}, t('extract.memoryWarning', { size: memory.estimatedLabel })));
  const select = el('select', { disabled: true });
  body.append(labeledInput('extract.track', select));
  const start = toolButton('extract.download', () => {
    start.disabled = true;
    select.disabled = true;
    status.textContent = t('extract.copying');
    worker.postMessage({ type: 'extract', trackId: Number(select.value) });
  });
  start.disabled = true;
  buttons.append(start);
  status.textContent = t('extract.inspecting');
  let worker;
  try {
    worker = new Worker(new URL('../workers/audio-extract-worker.js', import.meta.url), { type: 'module' });
  } catch {
    status.textContent = t('extract.engine');
    return;
  }
  dialog.addEventListener('close', () => worker.terminate(), { once: true });
  worker.addEventListener('error', () => {
    status.textContent = t('extract.engine');
    start.disabled = true;
    select.disabled = true;
    worker.terminate();
  }, { once: true });
  worker.addEventListener('message', ({ data }) => {
    if (!dialog.open) return;
    switch (data.type) {
      case 'tracks':
        for (const track of data.tracks) {
          const label = t('extract.trackLabel', { number: track.number, codec: track.codec });
          select.append(el('option', {
            value: track.id, disabled: !track.supported,
          }, track.supported ? label : `${label} · ${t('extract.unsupported')}`));
        }
        select.value = String(data.tracks.find((track) => track.supported)?.id ?? '');
        start.disabled = !select.value;
        select.disabled = !select.value;
        status.textContent = select.value ? '' : t('extract.noSupportedTrack');
        break;
      case 'progress':
        status.textContent = t('extract.progress', { percent: data.percent });
        break;
      case 'done':
        downloadBlob(new Blob([data.buffer], { type: 'audio/mp4' }), `${file.name.replace(/\.[^.]+$/, '')}-audio.m4a`);
        start.disabled = false;
        select.disabled = false;
        status.textContent = t('extract.done');
        break;
      case 'failed':
        status.textContent = t(data.stage === 'inspect' ? 'extract.inspectFailed' : 'extract.copyFailed');
        start.disabled = !select.value;
        select.disabled = !select.value;
        break;
    }
  });
  worker.postMessage({ type: 'inspect', file });
}
