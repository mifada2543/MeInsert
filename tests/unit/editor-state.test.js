/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEditorState, EXPOSURE_FIELD_IDS, isExposureUnlocked, setExposureUnlocked, setTrim,
} from '../../assets/js/editor/editor-state.js';
import { beginChange, endChange, redo, undo } from '../../assets/js/core/history.js';
test('createEditorState starts without a trim', () => {
  const state = createEditorState();
  assert.equal(state.trim, null);
});
test('setTrim stores a copy and clears with null', () => {
  const state = createEditorState();
  const trim = { start: 2, end: 5, mode: 'copy' };
  setTrim(state, trim);
  assert.deepEqual(state.trim, trim);
  assert.notEqual(state.trim, trim);
  trim.start = 99;
  assert.equal(state.trim.start, 2);
  assert.equal(setTrim(state, null), null);
  assert.equal(state.trim, null);
});
test('trim participates in undo and redo as a cloned plain object', () => {
  const state = createEditorState();
  beginChange(state.history, 'trim');
  setTrim(state, { start: 2, end: 5, mode: 'precise' });
  endChange(state.history);
  assert.deepEqual(state.trim, { start: 2, end: 5, mode: 'precise' });
  assert.equal(undo(state.history), true);
  assert.equal(state.trim, null);
  assert.equal(redo(state.history), true);
  assert.deepEqual(state.trim, { start: 2, end: 5, mode: 'precise' });
  assert.notEqual(state.trim, state.history.snapshot().trim);
});
test('createEditorState tracks exposure unlocks outside of undo history', () => {
  const state = createEditorState();
  assert.equal(state.unlockedFields instanceof Set, true);
  assert.equal(state.unlockedFields.size, 0);
  assert.deepEqual([...EXPOSURE_FIELD_IDS], [
    'iso', 'shutter', 'fNumber', 'focalLength', 'exposureCompensation', 'flash', 'whiteBalance',
  ]);
  assert.equal(Object.hasOwn(state.history.snapshot(), 'unlockedFields'), false);
});
test('setExposureUnlocked toggles all seven ids without recording history', () => {
  const state = createEditorState();
  setExposureUnlocked(state, true);
  assert.equal(isExposureUnlocked(state), true);
  for (const id of EXPOSURE_FIELD_IDS) assert.equal(state.unlockedFields.has(id), true);
  setExposureUnlocked(state, false);
  assert.equal(isExposureUnlocked(state), false);
  assert.equal(state.unlockedFields.size, 0);
  assert.equal(Object.hasOwn(state.history.snapshot(), 'unlockedFields'), false);
});
test('locking exposure restores original values and clears pending removals', () => {
  const state = createEditorState();
  state.values = { iso: '400', flash: 'On', exposureCompensation: '' };
  state.originalValues = { iso: '100', flash: '', focalLength: '50' };
  state.removedFields = new Set(['iso', 'flash', 'focalLength']);
  setExposureUnlocked(state, true);
  setExposureUnlocked(state, false);
  assert.equal(state.values.iso, '100');
  assert.equal(state.values.flash, '');
  assert.equal(state.values.focalLength, '50');
  assert.equal(state.removedFields.size, 0);
  assert.equal(state.unlockedFields.size, 0);
});
test('undo/redo cannot resurrect exposure edits after relocking', () => {
  const state = createEditorState();
  state.originalValues = { iso: '100' };
  state.values = { iso: '100' };
  setExposureUnlocked(state, true);
  beginChange(state.history, 'iso');
  state.values.iso = '400';
  endChange(state.history);
  setExposureUnlocked(state, false);
  assert.equal(undo(state.history), true);
  assert.equal(redo(state.history), true);
  setExposureUnlocked(state, true);
  assert.equal(state.values.iso, '100');
  assert.equal(state.removedFields.has('iso'), false);
});
