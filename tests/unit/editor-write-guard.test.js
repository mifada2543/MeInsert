/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { preserveFailedWrite, allowResultDownload, isCommittedResult } from '../../assets/js/core/write-guard.js';
import { createEditorState, setExposureUnlocked } from '../../assets/js/editor/editor-state.js';
import { collectChanges, exposureFieldForWriteTag } from '../../assets/js/editor/editor-changes.js';
import { AppError } from '../../assets/js/core/errors.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { t } from '../../assets/js/i18n/index.js';
import image from '../../assets/js/formats/image.js';
test('failed integrity preserves original file, baseline, edited fields, and removal operations', () => {
  const original = new File(['original'], 'source.txt');
  const baseline = { fields: { title: 'original' } };
  const state = {
    file: original,
    baselineSnapshot: baseline,
    values: { title: 'edited' },
    removedFields: new Set(['author']),
    result: null,
  };
  const result = { blob: new Blob(['changed']), filename: 'output.txt', integrity: { status: 'failed' } };
  assert.equal(preserveFailedWrite(state, result), true);
  assert.equal(state.file, original);
  assert.equal(state.baselineSnapshot, baseline);
  assert.deepEqual(state.values, { title: 'edited' });
  assert.equal(state.removedFields.has('author'), true);
  assert.equal(state.result, result);
});
test('passing results proceed through normal commit path', () => {
  const state = { file: 'original', result: null };
  assert.equal(preserveFailedWrite(state, { integrity: { status: 'ok' } }), false);
  assert.equal(state.result, null);
});
test('download guard denies a failed result without consent', () => {
  const result = { blob: new Blob(['unsafe']), integrity: { status: 'failed' } };
  let prompts = 0;
  assert.equal(allowResultDownload(result, () => { prompts++; return false; }), false);
  assert.equal(prompts, 1);
  assert.equal(allowResultDownload(result, () => true), true);
});
test('download guard allows safe output, rejects empty output', () => {
  assert.equal(allowResultDownload({ blob: new Blob(['safe']), integrity: { status: 'ok' } }, () => { throw Error('unexpected prompt'); }), true);
  assert.equal(allowResultDownload({ integrity: { status: 'ok' } }, () => true), false);
});
test('failed results must not trigger post-save cleanup of pending removals', () => {
  assert.equal(isCommittedResult({ integrity: { status: 'failed' } }), false);
  assert.equal(isCommittedResult({ integrity: { status: 'ok' } }), true);
  assert.equal(isCommittedResult(null), false);
});
function exposureChangeState() {
  const state = createEditorState();
  state.detection = { id: 'image', subtype: 'jpeg', ext: 'jpg' };
  state.adapter = {
    meta: { id: 'image' },
    fields: [
      { id: 'title', section: 'umum', type: 'text' },
      { id: 'iso', section: 'kamera', type: 'text', unlockable: true, readOnly: true,
        normalize: (value) => String(value).trim().toUpperCase() },
    ],
  };
  state.values = { title: 'A', iso: '100' };
  state.originalValues = { ...state.values };
  return state;
}
test('locked exposure fields never enter a change payload', () => {
  const state = exposureChangeState();
  state.values.iso = '400';
  state.removedFields.add('iso');
  const { payload, count } = collectChanges(state);
  assert.equal(Object.hasOwn(payload.set, 'iso'), false);
  assert.equal(payload.remove.includes('iso'), false);
  assert.equal(count, 0);
});
test('real camera parsers reject malformed drafts before review without losing typed values', () => {
  for (const [id, value] of [['iso', 'abc400'], ['iso', '65536'], ['shutter', '1/0'],
    ['fNumber', '-2.8'], ['focalLength', '-50 mm'], ['exposureCompensation', 'oops'],
    ['flash', 'nonsense'], ['whiteBalance', '-1']]) {
    const state = exposureChangeState();
    state.adapter = image;
    state.values = { [id]: value };
    state.originalValues = {};
    setExposureUnlocked(state, true);
    const draft = collectChanges(state);
    assert.equal(draft.count, 1, `${id} stays dirty`);
    assert.equal(Object.hasOwn(draft.payload.set, id), false);
    const validated = collectChanges(state, { validate: true });
    assert.equal(validated.errors.length, 1, `${id}: ${value}`);
    assert.equal(state.values[id], value);
  }
});
test('unlocked exposure fields enter the payload with the field normalizer', () => {
  const state = exposureChangeState();
  setExposureUnlocked(state, true);
  state.values.iso = ' iso 400 ';
  const { payload, count } = collectChanges(state);
  assert.equal(payload.set.iso, 'ISO 400');
  assert.equal(count, 1);
});
test('locking exposure again reverts edits and queued removals', () => {
  const state = exposureChangeState();
  setExposureUnlocked(state, true);
  state.values.iso = '800';
  state.removedFields.add('iso');
  setExposureUnlocked(state, false);
  assert.equal(state.values.iso, '100');
  assert.equal(state.removedFields.has('iso'), false);
  const { payload, count } = collectChanges(state);
  assert.equal(Object.hasOwn(payload.set, 'iso'), false);
  assert.equal(count, 0);
});
const saveStub = globalThis.__meinsertExposureSaveStub = { confirms: [], reviews: [], confirmResult: false };
registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL || '';
    if (parent.endsWith('/assets/js/editor/editor-save.js')) {
      if (specifier === '../ui/confirm.js') return { url: 'meinsert-stub:confirm', shortCircuit: true };
      if (specifier === '../ui/review-dialog.js') return { url: 'meinsert-stub:review', shortCircuit: true };
      if (specifier === '../ui/toast.js') return { url: 'meinsert-stub:toast', shortCircuit: true };
      if (specifier === './editor-view.js') return { url: 'meinsert-stub:view', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'meinsert-stub:confirm') return {
      format: 'module', shortCircuit: true,
      source: 'export const confirmAction = (options) => { globalThis.__meinsertExposureSaveStub.confirms.push(options); return Promise.resolve(globalThis.__meinsertExposureSaveStub.confirmResult); };',
    };
    if (url === 'meinsert-stub:review') return {
      format: 'module', shortCircuit: true,
      source: 'export const openReviewDialog = (options) => { const stub = globalThis.__meinsertExposureSaveStub; stub.reviews.push(options); return Promise.resolve(stub.reviewResult ?? { confirmed: false }); };',
    };
    if (url === 'meinsert-stub:toast') return {
      format: 'module', shortCircuit: true,
      source: 'export const showToast = () => null;',
    };
    if (url === 'meinsert-stub:view') return {
      format: 'module', shortCircuit: true,
      source: 'export const previewUrlFor = () => null; export const refreshCoverPreview = () => {}; export const renderWorkspace = () => {}; export const revokePreview = () => {};',
    };
    return nextLoad(url, context);
  },
});
function saveContext() {
  const state = createEditorState();
  const detection = { id: 'image', ext: 'jpg', subtype: 'jpeg', mime: 'image/jpeg', label: 'Gambar' };
  const adapter = {
    meta: { id: 'image', engine: 'exiftool' },
    fields: [
      { id: 'title', section: 'umum', type: 'text', label: 'Judul' },
      { id: 'iso', section: 'kamera', type: 'text', label: 'ISO', unlockable: true, readOnly: true,
        normalize: (value) => String(value).trim() },
    ],
    fieldsFor() { return this.fields; },
  };
  state.detection = detection;
  state.adapter = adapter;
  state.status = 'ready';
  state.file = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
  state.values = { title: 'A', iso: '400' };
  state.originalValues = { title: 'A', iso: '100' };
  state.readResult = { fields: { title: 'A', iso: '100' }, raw: [], info: {} };
  state.baselineSnapshot = createSnapshot({ adapter, detection, readResult: state.readResult });
  setExposureUnlocked(state, true);
  const els = {
    readStatus: { classList: { toggle() {} } },
    outputBase: { value: '' },
    outputExt: { textContent: '' },
    panel: { querySelector: () => null },
  };
  const ctx = {
    state,
    els,
    client: {
      memoryStats: () => ({ peakMb: 0 }),
      cancel() {},
      write() { throw new Error('unexpected write'); },
    },
  };
  return { ctx, state };
}
test('saving an exposure edit confirms before opening the review dialog', async () => {
  const { saveMetadata } = await import('../../assets/js/editor/editor-save.js');
  const { ctx, state } = saveContext();
  saveStub.confirms.length = 0;
  saveStub.reviews.length = 0;

  saveStub.confirmResult = false;
  await saveMetadata(ctx);
  assert.equal(saveStub.confirms.length, 1);
  assert.deepEqual(Object.keys(saveStub.confirms[0]).sort(), ['cancelLabel', 'confirmLabel', 'message', 'title']);
  assert.equal(saveStub.confirms[0].title, t('ui.exposureSaveTitle'));
  assert.equal(saveStub.confirms[0].cancelLabel, t('ui.cancel'));
  assert.equal(saveStub.reviews.length, 0);
  assert.equal(state.processing, false);
  assert.equal(state.values.iso, '400');

  saveStub.confirmResult = true;
  await saveMetadata(ctx);
  assert.equal(saveStub.confirms.length, 2);
  assert.equal(saveStub.reviews.length, 1);
  assert.equal(saveStub.reviews[0].plans.length, 1);
  assert.equal(state.processing, false);
});
test('custom exposure aliases require unlock and also get the second confirmation', async () => {
  const { saveMetadata } = await import('../../assets/js/editor/editor-save.js');
  const { ctx, state } = saveContext();
  state.values.iso = '100';
  state.customRows = [{ key: 'ExifIFD:ISO', value: '800' }];
  setExposureUnlocked(state, false);
  assert.equal(collectChanges(state).payload.custom.length, 0);
  assert.equal(collectChanges(state, { validate: true }).errors.length, 1);
  setExposureUnlocked(state, true);
  assert.equal(collectChanges(state, { validate: true }).payload.custom.length, 1);
  saveStub.confirms.length = 0;
  saveStub.reviews.length = 0;
  saveStub.confirmResult = true;
  await saveMetadata(ctx);
  assert.equal(saveStub.confirms.length, 1);
  assert.equal(saveStub.reviews.length, 1);
});
test('unqualified and alternate native exposure write names cannot bypass locks', () => {
  for (const key of ['ISO', 'XMP-exif:ISOSpeedRatings', 'ExifIFD:ShutterSpeedValue',
    'EXIF:ApertureValue', 'EXIF:ExposureBiasValue', 'Xmp.exif.WhiteBalance']) {
    const { state } = saveContext();
    state.values.iso = '100';
    state.customRows = [{ key, value: '400' }];
    setExposureUnlocked(state, false);
    assert.equal(collectChanges(state).payload.custom.length, 0, key);
    assert.equal(collectChanges(state, { validate: true }).errors.length, 1, key);
    setExposureUnlocked(state, true);
    assert.equal(collectChanges(state).payload.custom.length, 1, key);
  }
});
test('PrintConv suffixes, nested groups, ISO aliases and flattened XMP Flash names are guarded', () => {
  const aliases = {
    iso: ['ISO', 'ISOSpeedRatings', 'PhotographicSensitivity', 'ISOSpeed',
      'StandardOutputSensitivity', 'RecommendedExposureIndex', 'ISOSpeedLatitudeyyy', 'ISOSpeedLatitudezzz'],
    flash: ['Flash', 'FlashFired', 'FlashMode', 'FlashReturn', 'FlashFunction', 'FlashRedEyeMode'],
    shutter: ['ExposureTime'], fNumber: ['FNumber'], focalLength: ['FocalLength'],
    exposureCompensation: ['ExposureCompensation'], whiteBalance: ['WhiteBalance'],
  };
  for (const [id, names] of Object.entries(aliases)) {
    for (const name of names) {
      for (const key of [name, `${name}#`, `EXIF:ExifIFD:${name}#`, `XMP:XMP-exif:${name}`, `Xmp.exif.${name}#`]) {
        assert.equal(exposureFieldForWriteTag(key), id, key);
        const { state } = saveContext();
        state.values.iso = '100';
        state.customRows = [{ key, value: '1' }];
        setExposureUnlocked(state, false);
        assert.equal(collectChanges(state).payload.custom.length, 0, key);
        assert.ok(collectChanges(state, { validate: true }).errors.length > 0, key);
        setExposureUnlocked(state, true);
        assert.equal(collectChanges(state).payload.custom.length, 1, key);
      }
    }
  }
  for (const key of ['XMP-dc:Title', 'EXIF:FlashEnergy', 'EXIF:ISOSettingUnknown', 'XMP:FlashMadeUp']) {
    assert.equal(exposureFieldForWriteTag(key), null, key);
  }
});
test('invalid normalization preserves drafts, counts them dirty, and blocks saving', async () => {
  const { saveMetadata } = await import('../../assets/js/editor/editor-save.js');
  const { ctx, state } = saveContext();
  const field = state.adapter.fields.find(({ id }) => id === 'iso');
  field.normalize = (value) => {
    if (!/^\d+$/.test(value)) throw new AppError('INVALID_EXPOSURE', 'Invalid ISO');
    return value;
  };
  state.values.iso = '1/';
  for (const validate of [false, true]) {
    const changes = collectChanges(state, { validate });
    assert.equal(changes.count, 1);
    assert.equal(Object.hasOwn(changes.payload.set, 'iso'), false);
    assert.deepEqual(changes.errors, validate ? ['Invalid ISO'] : []);
    assert.equal(state.values.iso, '1/');
  }
  saveStub.confirms.length = 0;
  saveStub.reviews.length = 0;
  await saveMetadata(ctx);
  assert.equal(saveStub.confirms.length, 0);
  assert.equal(saveStub.reviews.length, 0);
  assert.equal(state.values.iso, '1/');
  state.values.iso = '800';
  assert.equal(collectChanges(state, { validate: true }).payload.set.iso, '800');
});
test('exposure removals require confirmation and review even with Quick Save enabled', async () => {
  const { saveMetadata } = await import('../../assets/js/editor/editor-save.js');
  const { ctx, state } = saveContext();
  state.values.iso = '';
  state.removedFields.add('iso');
  const previousStorage = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => 'true' };
  try {
    saveStub.confirms.length = 0;
    saveStub.reviews.length = 0;
    saveStub.confirmResult = true;
    await saveMetadata(ctx);
    assert.equal(saveStub.confirms.length, 1);
    assert.equal(saveStub.reviews.length, 1);
    assert.deepEqual(saveStub.reviews[0].plans[0].payload.remove, ['iso']);
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
  }
});
test('pending save approvals are serialized and reject file switches, processing and relocking', async () => {
  const { saveMetadata } = await import('../../assets/js/editor/editor-save.js');
  for (const mutate of [
    (state) => { state.readToken += 1; },
    (state) => { state.file = new File(['new'], 'new.jpg'); },
    (state) => { state.processing = true; },
    (state) => setExposureUnlocked(state, false),
  ]) {
    const { ctx, state } = saveContext();
    let resolve;
    saveStub.confirmResult = new Promise((done) => { resolve = done; });
    saveStub.confirms.length = 0;
    saveStub.reviews.length = 0;
    const pending = saveMetadata(ctx);
    await saveMetadata(ctx);
    assert.equal(saveStub.confirms.length, 1);
    mutate(state);
    resolve(true);
    await pending;
    assert.equal(saveStub.reviews.length, 0);
  }
  saveStub.confirmResult = true;
});
test('file switches and changed edits during review do not write or overwrite the new status', async () => {
  const { saveMetadata } = await import('../../assets/js/editor/editor-save.js');
  for (const mutate of [
    (state) => { state.readToken += 1; state.status = 'loading'; },
    (state) => { state.values.iso = '800'; },
    (state) => {
      state.adapter.fields[0].normalize = () => { throw new AppError('INVALID_FIELD', 'Invalid title'); };
      state.values.title = 'invalid draft';
    },
    (state) => { state.processing = true; },
  ]) {
    const { ctx, state } = saveContext();
    let resolve;
    let writes = 0;
    ctx.client.write = () => { writes += 1; throw new Error('unexpected write'); };
    saveStub.confirmResult = true;
    saveStub.reviewResult = new Promise((done) => { resolve = done; });
    saveStub.reviews.length = 0;
    const pending = saveMetadata(ctx);
    await Promise.resolve();
    assert.equal(saveStub.reviews.length, 1);
    mutate(state);
    resolve({ confirmed: true });
    await pending;
    assert.equal(writes, 0);
    assert.equal(state.saveError, null);
    assert.equal(ctx.els.readStatus.textContent, undefined);
  }
  saveStub.reviewResult = null;
});
