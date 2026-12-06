/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { t, translateSource, translated } from '../i18n/index.js';
import { el, clear, formatBytes } from './dom.js';
import { icon } from './icons.js';
import { openLightbox } from './lightbox.js';
import { asArray, asString } from '../core/tag-utils.js';
import { coverAcceptFor, coverFormatsLabelFor } from '../core/image-utils.js';
import { EXPOSURE_FIELDS } from '../formats/image.js';
import { CAMERA_PRESETS, FLASH_PARTS, composeFlash, flashParts, numericCameraDraft } from '../core/camera-controls.js';
function inputsEqual(a, b, field) {
  if (field.type === 'tags') {
    return JSON.stringify(asArray(a)) === JSON.stringify(asArray(b));
  }
  return asString(a).trim() === asString(b).trim();
}
function fieldIsDirty(field, state) {
  if (state.removedFields.has(field.id)) {
    return asString(state.originalValues[field.id]).trim() !== '';
  }
  return !inputsEqual(state.values[field.id], state.originalValues[field.id], field);
}
function fieldIsReadOnly(field, state) {
  if (state?.adapter?.meta?.readOnly) return true;
  if (field.readOnly && field.unlockable) return !state?.unlockedFields?.has(field.id);
  return Boolean(field.readOnly);
}
function cameraNumericParts(field, value) {
  const text = asString(value).trim();
  if (!text) return { mode: 'preset', number: '', denominator: '' };
  if (field.id === 'shutter') {
    const fraction = text.match(/^(\d+(?:\.\d+)?|\.\d+)\s*\/\s*(\d+(?:\.\d+)?|\.\d+)$/);
    if (fraction) return { mode: 'fraction', number: fraction[1], denominator: fraction[2] };
    const seconds = text.match(/^(\d+(?:\.\d+)?|\.\d+)\s*s$/i);
    return seconds ? { mode: 'seconds', number: seconds[1], denominator: '' } : { mode: 'oddball', number: text, denominator: '' };
  }
  let raw = text;
  if (field.id === 'fNumber') raw = text.replace(/^f\s*\/?\s*/i, '');
  if (field.id === 'focalLength') raw = text.replace(/\s*mm$/i, '');
  if (field.id === 'exposureCompensation') raw = text.replace(/\s*EV$/i, '');
  const decimal = field.id === 'exposureCompensation' ? /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/ : /^(?:\d+(?:\.\d+)?|\.\d+)$/;
  return decimal.test(raw) ? { mode: 'seconds', number: raw, denominator: '' } : { mode: 'oddball', number: text, denominator: '' };
}
function fieldCode(field, value) {
  if (typeof field.parse !== 'function' || !asString(value).trim()) return null;
  try {
    const code = Number(field.parse(value));
    return Number.isInteger(code) ? code : null;
  } catch { return null; }
}
function selectOption(value, label) {
  return el('option', { value, textContent: label });
}
function customPlaceholder(adapterId) {
  switch (adapterId) {
    case 'image':
    case 'mp4':
      return 'XMP-photoshop:Credit';
    case 'pdf':
      return 'Department';
    case 'mp3':
      return 'MOOD';
    case 'flac':
      return 'ORGANIZATION';
    case 'mkv':
      return 'DIRECTOR';
    default:
      return 'NamaTag';
  }
}
function customHint(adapterId) {
  switch (adapterId) {
    case 'image':
    case 'mp4':
      return 'Gunakan nama tag native ExifTool. Contoh: XMP-photoshop:Credit atau EXIF:Artist.';
    case 'pdf':
      return 'Tambahkan key Info dictionary PDF. Key standar (Title, Author, Subject, Keywords, Creator, Producer, tanggal) sudah punya field sendiri.';
    case 'mp3':
      return 'Tambahkan frame TXXX ID3. Key adalah deskripsi frame; nilainya teks bebas.';
    case 'flac':
      return 'Tambahkan Vorbis comment. Key akan diubah menjadi huruf kapital.';
    case 'mkv':
      return 'Tambahkan tag Matroska. Key akan diubah menjadi huruf kapital.';
    default:
      return 'Tambahkan metadata kustom sesuai format file.';
  }
}
function buildField(field, state, handlers) {
  const adapterReadOnly = Boolean(state?.adapter?.meta?.readOnly);
  const readOnly = fieldIsReadOnly(field, state);
  const lockedUnlockable = Boolean(field.unlockable && !adapterReadOnly && !state?.unlockedFields?.has(field.id));
  const wrapper = el('div', {
    className: `field ${field.type === 'textarea' || field.type === 'tags' || field.id === 'flash' || field.id === 'whiteBalance' ? 'is-full' : ''} ${field.unlockable && !adapterReadOnly ? 'is-unlockable' : ''} ${lockedUnlockable ? 'is-locked' : ''}`.trim(),
    dataset: { fieldId: field.id },
  });
  const inputId = `field-${field.id}`;
  const head = el('div', { className: 'field-head' },
    el('label', { for: inputId, textContent: translated(() => (field.label)) }),
    el('span', { className: 'field-native', textContent: field.native || '' }),
    el('span', { className: 'field-dirty', hidden: true, title: translated(() => (t('ui.thisFieldHasChanged'))) }),
    el('button', {
      className: 'field-clear',
      type: 'button',
      hidden: readOnly,
      title: translated(() => (t('ui.clearThisField'))),
      'aria-label': translated(() => (t('ui.clear', { v0: translateSource(field.label) }))),
      on: {
        click: (event) => {
          event.preventDefault();
          handlers.onFieldClear(field.id);
          input.value = '';
          syncField(wrapper, field, state);
        },
      },
    }, icon('x')),
  );
  let input;
  const value = asString(state.values[field.id]);
  if (field.unlockable && !adapterReadOnly) {
    const requestUnlock = () => handlers.onUnlockRequest?.();
    const lockedRequest = (event) => {
      if (!lockedUnlockable) return;
      event?.preventDefault?.();
      requestUnlock();
    };
    if (lockedUnlockable) {
      wrapper.addEventListener('click', (event) => {
        if (!event.target.closest?.('button')) lockedRequest(event);
      });
    }
    const commitValue = (next) => {
      handlers.onFieldChange(field.id, next);
      syncField(wrapper, field, state);
    };
    const presetValues = CAMERA_PRESETS[field.id];
    if (presetValues) {
      const parsed = cameraNumericParts(field, value);
      const initialMode = !value ? 'preset' : parsed.mode === 'oddball' ? 'inherited' : presetValues.includes(value) ? 'preset' : 'custom';
      const customError = el('p', { className: 'field-error camera-custom-error', role: 'alert', hidden: true, textContent: translated(() => (t('ui.cameraNumericInvalid'))) });
      let numeratorInput;
      let denominatorInput;
      let shutterModeSelect;
      let customInput;
      function buildDraft() {
        return field.id === 'shutter'
          ? numericCameraDraft(field.id, numeratorInput.value, shutterModeSelect.value, denominatorInput.value)
          : numericCameraDraft(field.id, customInput.value);
      }
      function handleDraft() {
        if (lockedUnlockable) return;
        const draft = buildDraft();
        customError.hidden = draft !== null;
        wrapper.classList.toggle('is-invalid', draft === null);
        if (draft !== null) commitValue(draft);
        else {
          const rawDraft = field.id === 'shutter'
            ? (denominatorInput.value ? `${numeratorInput.value}/${denominatorInput.value}` : numeratorInput.value)
            : customInput.value;
          if (rawDraft.trim()) commitValue(rawDraft);
        }
      }
      function currentModeValue() {
        const current = asString(state.values[field.id]);
        if (!current) return '';
        const currentParts = cameraNumericParts(field, current);
        if (currentParts.mode === 'oddball') return 'inherited';
        return presetValues.includes(current) ? current : 'custom';
      }
      const modeSelect = el('select', {
        id: inputId,
        name: `metadata-${field.id}`,
        className: 'field-input camera-mode-select',
        'aria-label': translated(() => (field.label)),
        title: lockedUnlockable ? translated(() => (t('ui.exposureReadOnlyNote'))) : undefined,
        on: {
          click: lockedRequest,
          change: (event) => {
            if (lockedUnlockable) {
              modeSelect.value = currentModeValue();
              requestUnlock();
              return;
            }
            const mode = event.target.value;
            customBox.hidden = mode !== 'custom';
            customError.hidden = true;
            wrapper.classList.toggle('is-invalid', false);
            if (mode === 'custom') {
              (field.id === 'shutter' ? numeratorInput : customInput)?.focus?.();
              handleDraft();
            } else if (mode === 'inherited') {
              commitValue(asString(state.originalValues[field.id] ?? value));
            } else {
              commitValue(mode);
            }
          },
        },
      });
      if (initialMode === 'inherited') modeSelect.append(selectOption('inherited', translated(() => (t('ui.cameraValueFromFile', { v0: value })))));
      modeSelect.append(selectOption('', translated(() => (t('ui.cameraNoValue')))));
      for (const preset of presetValues) modeSelect.append(selectOption(preset, preset));
      modeSelect.append(selectOption('custom', translated(() => (t('ui.cameraCustom')))));
      modeSelect.value = initialMode === 'preset' ? value : initialMode;
      let customBox;
      if (field.id === 'shutter') {
        shutterModeSelect = el('select', {
          className: 'field-input camera-shutter-mode',
          'aria-label': translated(() => (t('ui.cameraSeconds'))),
          on: {
            click: lockedRequest,
            change: () => {
              denominatorInput.hidden = shutterModeSelect.value !== 'fraction';
              handleDraft();
            },
          },
        });
        shutterModeSelect.append(
          selectOption('fraction', translated(() => (t('ui.cameraFraction')))),
          selectOption('seconds', translated(() => (t('ui.cameraSeconds')))),
        );
        shutterModeSelect.value = parsed.mode === 'seconds' ? 'seconds' : 'fraction';
        const customAttrs = {
          type: 'text',
          inputmode: 'decimal',
          className: 'field-input camera-custom-number',
          readOnly: lockedUnlockable || undefined,
          autocomplete: 'off',
          spellcheck: 'false',
          on: { input: handleDraft, click: lockedRequest },
        };
        numeratorInput = el('input', { ...customAttrs, placeholder: '1', value: parsed.number, 'aria-label': translated(() => (t('ui.cameraNumerator'))) });
        denominatorInput = el('input', { ...customAttrs, placeholder: '125', value: parsed.denominator, 'aria-label': translated(() => (t('ui.cameraDenominator'))) });
        denominatorInput.hidden = shutterModeSelect.value !== 'fraction';
        customBox = el('div', { className: 'camera-custom-row' }, shutterModeSelect, numeratorInput, denominatorInput);
      } else {
        customInput = el('input', {
          type: 'text',
          inputmode: field.id === 'iso' ? 'numeric' : 'decimal',
          className: 'field-input camera-custom-number',
          value: parsed.mode === 'oddball' ? '' : parsed.number,
          placeholder: field.id === 'fNumber' ? '' : '',
          autocomplete: 'off',
          spellcheck: 'false',
          readOnly: lockedUnlockable || undefined,
          'aria-label': translated(() => (field.label)),
          on: { input: handleDraft, click: lockedRequest },
        });
        customBox = el('div', { className: 'camera-custom-row is-single' }, customInput);
      }
      customBox.hidden = initialMode !== 'custom';
      const control = el('div', { className: 'camera-control' }, modeSelect, customBox, customError);
      input = modeSelect;
      wrapper.append(head, control);
      wrapper.querySelector('.field-clear')?.addEventListener('click', () => {
        modeSelect.value = '';
        customBox.hidden = true;
        customError.hidden = true;
        wrapper.classList.toggle('is-invalid', false);
      });
      if (field.helper) wrapper.append(el('p', { className: 'field-helper', textContent: translated(() => (field.helper)) }));
      syncField(wrapper, field, state);
      return wrapper;
    }
    if (field.id === 'flash') {
      const code = fieldCode(field, value);
      const parts = code === null ? null : flashParts(code);
      const preserved = code === null ? 0 : code & ~127;
      const summary = el('p', {
        className: 'flash-summary',
        textContent: translated(() => (asString(state.values[field.id]).trim() || t('ui.flashNoData'))),
      });
      const flashError = el('p', { className: 'field-error', role: 'alert', hidden: true, textContent: translated(() => (t('ui.flashIncomplete'))) });
      const selects = {};
      function revertFlash() {
        for (const part of FLASH_PARTS) selects[part.id].value = parts ? String(parts[part.id]) : '';
      }
      function commitFlash() {
        if (lockedUnlockable) {
          revertFlash();
          requestUnlock();
          return;
        }
        const nextParts = {};
        let complete = true;
        for (const part of FLASH_PARTS) {
          const raw = selects[part.id].value;
          if (raw === '') complete = false;
          else nextParts[part.id] = Number(raw);
        }
        flashError.hidden = complete;
        wrapper.classList.toggle('is-invalid', !complete);
        if (!complete) return;
        try {
          const nextCode = composeFlash(nextParts, code ?? 0);
          const canonical = typeof field.normalize === 'function' ? field.normalize(String(nextCode)) : String(nextCode);
          summary.textContent = canonical;
          commitValue(canonical);
        } catch {
          flashError.hidden = false;
          wrapper.classList.toggle('is-invalid', true);
        }
      }
      const labels = {
        fired: ['ui.flashDidNotFire', 'ui.flashFired'],
        mode: ['ui.flashModeUnknown', 'ui.flashModeOn', 'ui.flashModeOff', 'ui.flashModeAuto'],
        return: ['ui.flashReturnNone', 'ui.flashReturnReserved', 'ui.flashReturnNotDetected', 'ui.flashReturnDetected'],
        function: ['ui.flashFunctionPresent', 'ui.flashFunctionAbsent'],
        redEye: ['ui.flashRedEyeOff', 'ui.flashRedEyeOn'],
      };
      const headings = {
        fired: 'ui.flashFiredStatus',
        mode: 'ui.flashMode',
        return: 'ui.flashReturn',
        function: 'ui.flashFunction',
        redEye: 'ui.flashRedEye',
      };
      const grid = el('div', { className: 'flash-grid' });
      for (const part of FLASH_PARTS) {
        const select = el('select', {
          id: part.id === 'fired' ? inputId : `${inputId}-${part.id}`,
          className: 'field-input flash-select',
          'aria-label': translated(() => (t(headings[part.id]))),
          title: lockedUnlockable ? translated(() => (t('ui.exposureReadOnlyNote'))) : undefined,
          on: { click: lockedRequest, change: commitFlash },
        });
        if (code === null) select.append(selectOption('', '—'));
        for (const optionValue of part.values) select.append(selectOption(String(optionValue), translated(() => (t(labels[part.id][optionValue])))));
        select.value = parts ? String(parts[part.id]) : '';
        selects[part.id] = select;
        grid.append(el('label', { className: 'flash-control' }, translated(() => (t(headings[part.id]))), select));
      }
      const cardChildren = [summary, grid];
      if (preserved) cardChildren.push(el('p', {
        className: 'flash-preserved',
        textContent: translated(() => (t('ui.flashPreservedBits', { v0: `0x${preserved.toString(16).toUpperCase()}` }))),
      }));
      cardChildren.push(flashError);
      const card = el('div', { className: 'flash-card' }, ...cardChildren);
      input = selects.fired;
      wrapper.append(head, card);
      wrapper.querySelector('.field-clear')?.addEventListener('click', () => {
        revertFlash();
        for (const part of FLASH_PARTS) selects[part.id].value = '';
        summary.textContent = t('ui.flashNoData');
        flashError.hidden = true;
        wrapper.classList.toggle('is-invalid', false);
      });
      if (field.helper) wrapper.append(el('p', { className: 'field-helper', textContent: translated(() => (field.helper)) }));
      syncField(wrapper, field, state);
      return wrapper;
    }
    if (field.id === 'whiteBalance') {
      const code = fieldCode(field, value);
      const initialSelectValue = !value ? '' : code === 0 || code === 1 ? String(code) : code === null ? 'inherited' : `code:${code}`;
      const select = el('select', {
        id: inputId,
        name: `metadata-${field.id}`,
        className: 'field-input white-balance-select',
        'aria-label': translated(() => (field.label)),
        title: lockedUnlockable ? translated(() => (t('ui.exposureReadOnlyNote'))) : undefined,
        on: {
          click: lockedRequest,
          change: (event) => {
            if (lockedUnlockable) {
              select.value = initialSelectValue;
              requestUnlock();
              return;
            }
            const selected = event.target.value;
            if (selected === 'inherited' || selected.startsWith('code:')) {
              commitValue(asString(state.originalValues[field.id] ?? value));
            } else if (selected === '') {
              handlers.onFieldClear(field.id);
              syncField(wrapper, field, state);
            } else {
              commitValue(typeof field.normalize === 'function' ? field.normalize(selected) : selected);
            }
          },
        },
      });
      if (initialSelectValue === 'inherited' || initialSelectValue.startsWith('code:')) {
        select.append(selectOption(initialSelectValue, translated(() => (t('ui.cameraValueFromFile', { v0: value })))));
      }
      if (!value) select.append(selectOption('', translated(() => (t('ui.cameraNoValue')))));
      select.append(
        selectOption('0', translated(() => (t('ui.whiteBalanceAuto')))),
        selectOption('1', translated(() => (t('ui.whiteBalanceManual')))),
      );
      select.value = initialSelectValue;
      const card = el('div', { className: 'white-balance-card' },
        select,
        el('p', { className: 'camera-note', textContent: translated(() => (t('ui.whiteBalanceNote'))) }),
      );
      input = select;
      wrapper.append(head, card);
      wrapper.querySelector('.field-clear')?.addEventListener('click', () => { select.value = ''; });
      if (field.helper) wrapper.append(el('p', { className: 'field-helper', textContent: translated(() => (field.helper)) }));
      syncField(wrapper, field, state);
      return wrapper;
    }
  }
  const common = {
    id: inputId,
    name: `metadata-${field.id}`,
    className: 'field-input',
    autocomplete: 'off',
    spellcheck: field.type === 'text' || field.type === 'textarea' || field.type === 'tags' ? 'true' : 'false',
    value,
    placeholder: translated(() => (field.placeholder || '')),
    on: {
      input: (event) => {
        if (lockedUnlockable) return;
        handlers.onFieldChange(field.id, event.target.value);
        syncField(wrapper, field, state);
      },
    },
  };
  if (lockedUnlockable) {
    const requestUnlock = () => handlers.onUnlockRequest?.();
    common.on.click = (event) => { event.preventDefault(); requestUnlock(); };
    common.on.keydown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        requestUnlock();
      }
    };
    common.title = translated(() => (t('ui.exposureReadOnlyNote')));
  }
  if (readOnly) {
    common.readOnly = true;
    if (!lockedUnlockable) common.disabled = true;
  }
  if (field.maxLength) common.maxLength = field.maxLength;
  if (field.min !== undefined) common.min = field.min;
  if (field.max !== undefined) common.max = field.max;
  if (field.type === 'textarea') {
    input = el('textarea', common);
    input.value = value;
  } else if (field.type === 'date') {
    input = el('input', { ...common, type: 'date' });
    input.value = value;
  } else if (field.type === 'number') {
    input = el('input', { ...common, type: 'number', inputmode: 'numeric' });
    input.value = value;
  } else {
    input = el('input', { ...common, type: 'text' });
    input.value = value;
  }
  wrapper.append(head, input);
  if (field.helper) wrapper.append(el('p', { className: 'field-helper', textContent: translated(() => (field.helper)) }));
  syncField(wrapper, field, state);
  return wrapper;
}
function syncField(wrapper, field, state) {
  const dirty = fieldIsDirty(field, state);
  wrapper.classList.toggle('is-dirty', dirty);
  const dot = wrapper.querySelector('.field-dirty');
  if (dot) dot.hidden = !dirty;
}
export function syncFormState(container, state) {
  for (const field of state.adapter.fields) {
    const wrapper = container.querySelector(`[data-field-id="${CSS.escape(field.id)}"]`);
    if (!wrapper) continue;
    if (wrapper.querySelector('.camera-mode-select') || wrapper.querySelector('.flash-card') || wrapper.querySelector('.white-balance-card')) {
      syncField(wrapper, field, state);
      continue;
    }
    const input = wrapper.querySelector('.field-input');
    if (input) input.value = asString(state.values[field.id]);
    syncField(wrapper, field, state);
  }
}
function renderCustomRows(list, state, handlers, count) {
  clear(list);
  count.textContent = String(state.customRows.length);
  if (!state.customRows.length) {
    list.append(el('div', { className: 'custom-empty', textContent: translated(() => (t('ui.noCustomTagsYetAddThemIfNeeded'))) }));
    return;
  }
  for (const row of state.customRows) {
    const keyInput = el('input', {
      className: 'custom-key',
      name: 'custom-tag-name',
      type: 'text',
      value: row.key || '',
      placeholder: translated(() => (customPlaceholder(state.adapter.meta.id))),
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': translated(() => (t('ui.customTagName'))),
      on: {
        input: (event) => handlers.onCustomChange(row.uid, 'key', event.target.value),
      },
    });
    const valueInput = el('input', {
      type: 'text',
      name: 'custom-tag-value',
      value: row.value || '',
      placeholder: translated(() => (t('ui.value'))),
      autocomplete: 'off',
      'aria-label': translated(() => (t('ui.customTagValue'))),
      on: {
        input: (event) => handlers.onCustomChange(row.uid, 'value', event.target.value),
      },
    });
    const remove = el('button', {
      className: 'custom-delete',
      type: 'button',
      title: translated(() => (t('ui.removeCustomTag'))),
      'aria-label': translated(() => (t('ui.removeTag', { v0: row.key || t('common.custom') }))),
      on: {
        click: () => {
          handlers.onCustomDelete(row.uid);
          renderCustomRows(list, state, handlers, count);
        },
      },
    }, icon('trash'));
    list.append(el('div', {
      className: 'custom-row',
      title: translated(() => (row.originalKey ? t('ui.tagAlreadyExistsInTheFile') : t('ui.newTag'))),
    }, keyInput, valueInput, remove));
  }
}
function coverFileLabel(cover) {
  if (!cover) return '';
  const parts = [];
  if (cover.name) parts.push(cover.name);
  if (cover.size) parts.push(formatBytes(cover.size));
  return parts.join(' · ');
}
export function renderCoverBlock(adapter, state, handlers) {
  const original = state.coverOriginal;
  const action = state.coverAction;
  const chosen = state.coverChosen;
  const previewUrl = state.coverPreviewUrl;
  const hasImage = Boolean(previewUrl);
  const badge = action === 'set'
    ? { text: 'Akan diganti', className: 'is-set' }
    : action === 'remove'
      ? { text: 'Akan dihapus', className: 'is-remove' }
      : original
        ? { text: 'Ada', className: 'is-ok' }
        : { text: 'Kosong', className: '' };
  const detectionId = adapter?.meta?.id;
  let hint = `${coverFormatsLabelFor(detectionId)}, maks. 10 MB.`;
  if (action === 'set' && chosen) {
    hint = `Terpilih: ${coverFileLabel({ name: chosen.name, size: chosen.data?.byteLength })}`;
  } else if (original) {
    hint = `Terpasang: ${coverFileLabel(original)}`;
  }
  const preview = el('div', { className: 'cover-preview', dataset: { coverPreview: '' } },
    hasImage
      ? el('button', {
          className: 'cover-zoom',
          type: 'button',
          title: translated(() => (t('ui.clickToEnlargeThumbnail'))),
          'aria-label': translated(() => (t('ui.enlargeThumbnailPreview'))),
          on: {
            click: () => openLightbox({
              src: previewUrl,
              alt: 'Pratinjau thumbnail',
              caption: hint || 'Pratinjau thumbnail',
              captionMessage: true,
            }),
          },
        },
          el('img', { src: previewUrl, alt: translated(() => (t('ui.thumbnailPreview'))) }),
          el('span', { className: 'cover-zoom-badge', 'aria-hidden': 'true' }, icon('expand')))
      : el('div', { className: 'cover-placeholder' },
          icon('image'),
          el('span', { textContent: translated(() => (original && !previewUrl ? t('ui.coverExistsPreviewUnavailable') : t('ui.noThumbnailYet'))) }),
        ),
  );
  const input = el('input', {
    type: 'file',
    accept: coverAcceptFor(detectionId),
    hidden: true,
    'aria-hidden': 'true',
    tabindex: '-1',
    on: {
      change: (event) => {
        const file = event.target.files?.[0];
        if (file) handlers.onCoverChooseFile(file);
      },
    },
  });
  const choose = el('button', {
    className: 'button ghost',
    type: 'button',
    on: { click: () => input.click() },
  }, icon('plus'), translated(() => (t('ui.chooseImage'))));
  const remove = el('button', {
    className: 'button ghost danger',
    type: 'button',
    hidden: !(action !== 'remove' && (original || chosen || action === 'set')),
    on: { click: () => handlers.onCoverRemove() },
  }, icon('trash'), translated(() => (t('ui.removeThumbnail'))));
  const undo = el('button', {
    className: 'button ghost',
    type: 'button',
    hidden: action === 'keep',
    on: { click: () => handlers.onCoverUndo() },
  }, translated(() => (t('ui.cancel2'))));
  return el('section', { className: 'cover-block' },
    el('div', { className: 'cover-head' },
      el('div', {},
        el('h2', { textContent: translated(() => (t('ui.thumbnailCover'))) }),
        el('p', { textContent: translated(() => (t('ui.theCoverImageIsEmbeddedInTheFileMP3'))) }),
      ),
      el('span', { className: `cover-badge ${badge.className}`.trim(), textContent: translated(() => (badge.text)) }),
    ),
    el('div', { className: 'cover-body' },
      preview,
      el('div', { className: 'cover-actions' },
        choose,
        remove,
        undo,
        el('p', { className: 'cover-hint', textContent: translated(() => (hint)) }),
        input,
      ),
    ),
  );
}
export function renderForm(container, { adapter, sections, state, handlers, coverInCard = false, extras = true }) {
  clear(container);
  let index = 0;
  for (const section of sections) {
    const sectionFields = adapter.fields.filter((field) => field.section === section.id);
    if (!sectionFields.length) continue;
    index += 1;
    const adapterReadOnly = Boolean(adapter?.meta?.readOnly);
    const unlockable = sectionFields.filter((field) => field.unlockable && !adapterReadOnly);
    const exposureBlock = unlockable.length ? el('div', { className: 'exposure-unlock' },
      el('p', { className: 'exposure-unlock-warning', textContent: translated(() => (t('ui.exposureWarningInline'))) }),
      el('label', {},
        el('input', {
          className: 'exposure-unlock-switch',
          type: 'checkbox',
          checked: EXPOSURE_FIELDS.every((field) => Boolean(state?.unlockedFields?.has(field.id))),
          on: { change: () => handlers.onUnlockRequest?.() },
        }),
        translated(() => (t('ui.exposureUnlockToggle'))),
      ),
    ) : null;
    const block = el('section', { className: 'form-section' },
      el('div', { className: 'section-head' },
        el('div', {},
          el('h2', { textContent: translated(() => (section.title)) }),
          section.description ? el('p', { textContent: translated(() => (section.description)) }) : null,
        ),
        el('span', { className: 'section-index', textContent: translated(() => (String(index).padStart(2, '0'))) }),
      ),
      exposureBlock,
      el('div', { className: 'field-grid' }, ...sectionFields.map((field) => buildField(field, state, handlers))),
    );
    container.append(block);
  }
  if (extras && adapter.meta?.customTags !== false) {
    if (adapter.meta?.cover && handlers.onCoverChooseFile && !coverInCard) {
      container.append(renderCoverBlock(adapter, state, handlers));
    }
    const list = el('div', { className: 'custom-list' });
    const count = el('span', { className: 'custom-count' });
    const details = el('details', {
      className: 'custom-block',
      open: state.customOpen === true,
      on: { toggle: (event) => { state.customOpen = event.currentTarget.open; } },
    });
    const addButton = el('button', {
      className: 'button ghost small',
      type: 'button',
      on: {
        click: () => {
          state.customOpen = true;
          details.open = true;
          handlers.onAddCustom();
          renderCustomRows(list, state, handlers, count);
        },
      },
    }, icon('plus'), translated(() => (t('ui.addTag'))));
    details.append(
      el('summary', { className: 'custom-head' },
        el('h2', { textContent: translated(() => (t('ui.customTags'))) }),
        count,
        el('span', { className: 'custom-chevron', 'aria-hidden': 'true' }, icon('chevron')),
      ),
      el('div', { className: 'custom-actions' },
        el('p', { textContent: translated(() => (customHint(adapter.meta.id))) }),
        addButton,
      ),
      list,
    );
    container.append(details);
    renderCustomRows(list, state, handlers, count);
  }
}
