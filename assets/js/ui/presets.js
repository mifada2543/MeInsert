/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { el, downloadBlob } from './dom.js';
import { icon } from './icons.js';
import { t, translated, translateSource } from '../i18n/index.js';
import { MAX_PRESET_BYTES, presetFromValues, readPresets, savePresets, validatePreset } from '../core/metadata-presets.js';

export function labeledInput(key, input) {
  return el('label', {}, translated(() => t(key)), input);
}

export function toolButton(key, action, symbol) {
  return el('button', { type: 'button', className: 'button ghost small', on: { click: action } },
    symbol && icon(symbol), translated(() => t(key)));
}

export function openMetadataDialog(title, { symbol = 'tag', description } = {}) {
  const heading = el('h2', { id: 'metadata-tools-title', textContent: translated(() => t(title)) });
  const status = el('p', { className: 'metadata-tools-status', role: 'status' });
  const body = el('div', { className: 'metadata-tools-body' });
  const buttons = el('footer', { className: 'result-controls metadata-tools-actions' });
  const close = el('button', {
    type: 'button',
    className: 'icon-button metadata-tools-close',
    'aria-label': translated(() => t('ui.close')),
    on: { click: () => dialog.close() },
  }, icon('x'));
  const header = el('header', { className: 'metadata-tools-head' },
    icon(symbol, 'metadata-tools-symbol'),
    el('div', {}, heading, description && el('p', {}, translated(() => t(description)))),
    close);
  const dialog = el('dialog', { className: 'metadata-tools-dialog', 'aria-labelledby': heading.id },
    el('div', { className: 'metadata-tools-card' }, header, body, status, buttons));
  let beganOutside = false;
  dialog.addEventListener('pointerdown', (event) => { beganOutside = event.target === dialog; });
  dialog.addEventListener('click', (event) => {
    if (beganOutside && event.target === dialog) dialog.close();
    beganOutside = false;
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return { dialog, body, status, buttons };
}

export function openPresets({ getValues, fields, apply, batch = false }) {
  const { dialog, body, status, buttons } = openMetadataDialog('presets.title', { description: 'presets.description' });
  const select = el('select');
  const name = el('input', { type: 'text', maxlength: '80', autocomplete: 'off' });
  const file = el('input', {
    type: 'file', accept: '.json,application/json', hidden: true,
    'aria-label': translated(() => t('presets.import')),
  });
  const importButton = toolButton('presets.import', () => file.click(), 'upload');
  importButton.classList.add('preset-import');
  const preview = el('dl', { className: 'preset-preview' });
  const empty = el('p', { className: 'metadata-tools-note' }, translated(() => t('presets.empty')));
  const guide = el('details', { className: 'preset-guide' },
    el('summary', {}, translated(() => t('presets.guide'))),
    el('ol', {}, ...['guideRead', 'guideApply', batch ? 'guideSaveBatch' : 'guideSave']
      .map((key) => el('li', {}, translated(() => t(`presets.${key}`))))));
  const use = toolButton('presets.apply', () => {
    const preset = current();
    if (!preset) return;
    if (apply(preset)) dialog.close();
    else status.textContent = t('presets.noMatch');
  });
  use.classList.replace('ghost', 'primary');
  const exportButton = toolButton('presets.export', () => {
    const preset = current();
    if (preset) downloadBlob(new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' }), 'meinsert-preset.json');
  }, 'download');
  const remove = toolButton('presets.delete', () => {
    savePresets(readPresets().filter((item) => item.name !== select.value));
    refresh();
  }, 'trash');
  const save = toolButton('presets.save', () => {
    try { store(presetFromValues(name.value, getValues())); }
    catch { status.textContent = t('presets.invalid'); }
  }, 'plus');
  body.append(guide,
    el('section', { className: 'metadata-tools-section' },
      el('div', { className: 'metadata-tools-fields' }, labeledInput('presets.saved', select), importButton, file),
      empty, preview),
    el('section', { className: 'metadata-tools-section preset-create' }, labeledInput('presets.name', name), save));
  buttons.append(remove, exportButton, use);

  const current = () => readPresets().find((item) => item.name === select.value);
  const renderPreview = () => {
    const preset = current();
    const labels = new Map(fields().map(({ id, label }) => [id, label]));
    preview.replaceChildren(...(preset?.fields ?? []).map(({ id, value }) =>
      el('div', {}, el('dt', {}, translated(() => labels.has(id) ? translateSource(labels.get(id)) : id)), el('dd', {}, value))));
    preview.hidden = !preset;
    empty.hidden = Boolean(preset);
    for (const action of [use, exportButton, remove]) action.disabled = !preset;
  };
  const refresh = (chosen = '') => {
    const saved = readPresets();
    select.replaceChildren(...saved.map((item) => el('option', { value: item.name }, item.name)));
    select.disabled = !saved.length;
    if (chosen) select.value = chosen;
    renderPreview();
  };
  const store = (preset) => {
    const persisted = savePresets([preset, ...readPresets().filter((item) => item.name !== preset.name)]);
    refresh(preset.name);
    status.textContent = t(persisted ? 'presets.savedStatus' : 'presets.sessionStatus');
  };
  select.addEventListener('change', renderPreview);
  file.addEventListener('change', async () => {
    const input = file.files?.[0];
    if (!input) return;
    try {
      if (input.size > MAX_PRESET_BYTES) throw new Error('Preset too large');
      const preset = validatePreset(JSON.parse(await input.text()));
      if (dialog.open) store(preset);
    } catch { status.textContent = t('presets.invalid'); }
    finally { file.value = ''; }
  });
  refresh();
}
