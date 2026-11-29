/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { EXPERIMENTS_CHANGED, EXPERIMENTS_KEY, experimentsEnabled } from '../core/experiments.js';
import { setReloadUnsafe } from '../core/reload-guard.js';
import { mediaKind } from '../core/media-kind.js';
import { estimateForCut } from '../core/memory-estimate.js';
import { t } from '../i18n/index.js';
import { downloadBlob, el } from './dom.js';
import { labeledInput, openMetadataDialog, toolButton } from './presets.js';

export function mountAudioExtract(state, panel) {
  if (!panel) return;
  const mount = (kind, title) => {
    const eligible = () => experimentsEnabled() && mediaKind(state.detection) === kind
      && ['mp4', 'mkv', 'mp3', 'flac', 'ogg'].includes(state.detection?.id);
    const button = toolButton(title, () => {
      if (eligible() && state.status === 'ready' && !state.processing) openAudioExport(state.file, kind, title);
    }, 'speaker');
    button.id = kind === 'video' ? 'extractOriginalAudio' : 'transcodeAudio';
    const refresh = () => { button.hidden = !eligible(); };
    refresh();
    panel.append(button);
    window.addEventListener('meinsert:fileReady', refresh);
    window.addEventListener(EXPERIMENTS_CHANGED, refresh);
    window.addEventListener('storage', (event) => {
      if (event.key === EXPERIMENTS_KEY || event.key === null) refresh();
    });
  };
  mount('video', 'extract.title');
  mount('audio', 'extract.transcodeTitle');
}

function openAudioExport(file, kind, title) {
  const { dialog, body, status, buttons } = openMetadataDialog(title, {
    symbol: 'speaker',
    description: kind === 'video' ? 'extract.description' : 'extract.audioDescription',
  });
  const memory = estimateForCut({ fileSize: file.size });
  if (memory.level === 'block') {
    status.textContent = t('extract.memory', { size: memory.estimatedLabel });
    return;
  }
  if (memory.level === 'warn') body.append(el('p', { className: 'metadata-tools-note' },
    t('extract.memoryWarning', { size: memory.estimatedLabel })));
  const trackSelect = el('select', { disabled: true });
  const targetSelect = el('select', { disabled: true, 'aria-describedby': 'audio-export-hint' });
  const hint = el('p', { id: 'audio-export-hint', className: 'metadata-tools-note' });
  const progress = el('progress', { max: 100, hidden: true, 'aria-label': t('extract.progressLabel') });
  body.append(el('div', { className: 'metadata-tools-section' },
    el('div', { className: 'metadata-tools-fields' },
      labeledInput('extract.track', trackSelect), labeledInput('extract.output', targetSelect)),
    hint, progress));
  let tracks = [];
  let worker;
  let busy = false;
  const selected = () => tracks.find(({ id }) => id === Number(trackSelect.value));
  const target = () => selected()?.targets.find(({ id }) => id === targetSelect.value);
  const sourceIsLossless = () => {
    const codec = selected()?.codec;
    return codec === 'flac' || codec === 'truehd' || Boolean(codec?.startsWith('pcm-'));
  };
  const targetLabel = (entry) => {
    const codec = entry.codec.toUpperCase();
    const params = { codec, ext: entry.extension.toUpperCase() };
    if (entry.id === 'original') return t('extract.original', params);
    if (entry.id === 'mp3') return t('extract.compatibilityCodec', params);
    if (entry.id === 'aac') return t('extract.aacCodec', params);
    if (entry.id === 'flac' && !sourceIsLossless()) return t('extract.flacNotRecommended', params);
    return t('extract.experimentalCodec', params);
  };
  const refresh = () => {
    const entry = target();
    trackSelect.disabled = busy || !tracks.length;
    targetSelect.disabled = busy || !selected()?.targets.length;
    start.disabled = busy || !entry;
    start.querySelector('.audio-export-action').textContent = t(entry?.id === 'original' ? 'extract.downloadOriginal' : 'extract.downloadTranscode');
    hint.classList.toggle('is-warning', entry?.id === 'flac' && !sourceIsLossless());
    const key = !entry ? (selected()?.targets.length ? 'chooseAlternative' : 'noSupportedTrack')
      : entry.id === 'original' ? 'originalHint'
      : entry.id === 'flac' && !sourceIsLossless() ? 'qualityHint' : 'transcodeHint';
    hint.hidden = !tracks.length;
    hint.textContent = entry?.downmix ? t('extract.stereoDownmix') : t(`extract.${key}`);
    progress.hidden = !busy;
    setReloadUnsafe('audio-export', busy);
  };
  const start = el('button', {
    type: 'button', className: 'button primary', disabled: true,
    on: { click: () => {
      const entry = target();
      if (!entry || busy) return;
      busy = true;
      progress.value = 0;
      status.textContent = t(entry.id === 'original' ? 'extract.copying' : 'extract.encoding');
      refresh();
      worker.postMessage({ type: 'extract', trackId: Number(trackSelect.value), targetId: entry.id });
    } },
  }, el('span', { className: 'audio-export-action' }, t('extract.downloadTranscode')));
  const populateTargets = () => {
    const targets = selected()?.targets ?? [];
    const choose = targets.length && targets[0].id !== 'original';
    targetSelect.replaceChildren(...(choose
      ? [el('option', { value: '', disabled: true }, t('extract.chooseOutput'))] : []),
    ...targets.map((entry) => el('option', { value: entry.id }, targetLabel(entry))));
    if (choose) targetSelect.value = '';
    refresh();
  };
  trackSelect.addEventListener('change', populateTargets);
  targetSelect.addEventListener('change', refresh);
  buttons.append(start);
  hint.hidden = true;
  status.textContent = t('extract.inspecting');
  try {
    worker = new Worker(new URL('../workers/audio-extract-worker.js', import.meta.url), { type: 'module' });
  } catch {
    status.textContent = t('extract.engine');
    return;
  }
  dialog.addEventListener('close', () => {
    worker.terminate();
    setReloadUnsafe('audio-export', false);
  }, { once: true });
  worker.addEventListener('error', () => {
    tracks = [];
    busy = false;
    refresh();
    status.textContent = t('extract.engine');
    worker.terminate();
  }, { once: true });
  worker.addEventListener('message', ({ data }) => {
    if (!dialog.open) return;
    switch (data.type) {
      case 'tracks':
        tracks = data.tracks;
        for (const track of tracks) {
          const label = t('extract.trackLabel', { number: track.number, codec: track.codec?.toUpperCase() ?? '?' });
          trackSelect.append(el('option', { value: track.id, disabled: !track.targets.length }, label));
        }
        trackSelect.value = String(tracks.find((track) => track.targets.length)?.id ?? '');
        populateTargets();
        status.textContent = trackSelect.value ? '' : t('extract.noSupportedTrack');
        break;
      case 'progress':
        progress.value = data.percent;
        break;
      case 'verifying':
        status.textContent = t('extract.verifying');
        break;
      case 'done':
        downloadBlob(new Blob([data.buffer], { type: data.mime }),
          `${file.name.replace(/\.[^.]+$/, '')}-audio.${data.extension}`);
        busy = false;
        refresh();
        status.textContent = t('extract.done');
        break;
      case 'failed':
        busy = false;
        refresh();
        status.textContent = t({
          inspect: 'extract.inspectFailed',
          memory: 'extract.transcodeMemory',
        }[data.stage] ?? 'extract.copyFailed');
        break;
    }
  });
  worker.postMessage({ type: 'inspect', file });
}
