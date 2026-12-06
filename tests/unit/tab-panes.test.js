/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorState, EXPOSURE_FIELD_IDS, setExposureUnlocked } from '../../assets/js/editor/editor-state.js';
import { endChange } from '../../assets/js/core/history.js';
class TestNode {
  constructor(tag = 'div') {
    this.tag = tag;
    this.childNodes = [];
    this.dataset = {};
    this.listeners = {};
    this.style = {};
    this.hidden = false;
    this.classList = { toggle() {}, add() {} };
  }
  get firstChild() { return this.childNodes[0]; }
  append(...nodes) {
    for (const node of nodes) {
      node.parentNode = this;
      this.childNodes.push(node);
    }
  }
  removeChild(node) {
    this.childNodes.splice(this.childNodes.indexOf(node), 1);
    node.parentNode = null;
  }
  setAttribute(key, value) { this[key] = value; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  querySelector(selector) {
    for (const node of this.childNodes) {
      if (selector.startsWith('.') && node.className?.split(' ').includes(selector.slice(1))) return node;
      if (selector.startsWith('#') && node.id === selector.slice(1)) return node;
      const found = node.querySelector(selector);
      if (found) return found;
    }
    return null;
  }
  focus() { this.focused = true; }
  scrollIntoView() { this.scrolled = true; }
}
globalThis.Node = TestNode;
globalThis.document = {
  getElementById: () => null,
  body: new TestNode('body'),
  createElement: (tag) => new TestNode(tag),
  createTextNode: (textContent) => Object.assign(new TestNode('#text'), { textContent }),
};
const { renderWorkspace, renderTabs, createHandlers, undoChange, redoChange, resetChanges } = await import('../../assets/js/editor/editor-view.js');
const { BatchDetailView } = await import('../../assets/js/batch/batch-detail-view.js');
const { BatchGroupsView } = await import('../../assets/js/batch/batch-groups-view.js');
const { BatchSaveFlow } = await import('../../assets/js/batch/batch-save-flow.js');
const { catalogs, translateSource } = await import('../../assets/js/i18n/index.js');
function context() {
  const state = createEditorState();
  state.status = 'ready';
  state.detection = { id: 'test', label: 'Test' };
  state.adapter = {
    meta: { customTags: false },
    fields: [{ id: 'title', section: 'general', label: 'Title' }, { id: 'latitude', section: 'lokasi', label: 'Latitude' }],
    sections: [{ id: 'general', title: 'General' }, { id: 'lokasi', title: 'GPS' }],
  };
  state.values = { title: 'Original', latitude: '1' };
  state.originalValues = { ...state.values };
  state.readResult = { raw: [{ tag: 'Title', value: 'Original' }], rawFull: [{ tag: 'Title', value: 'Original' }, { tag: 'Hidden', value: 'Full' }] };
  const els = Object.fromEntries(['panel', 'rawCount', 'editorBadge', 'dirtyState', 'dirtyDot', 'saveBtn', 'saveLabel', 'resetBtn', 'outputBase', 'outputExt'].map((key) => [key, new TestNode()]));
  els.tabs = ['metadata', 'gps', 'raw', 'imageData'].map((tab) => Object.assign(new TestNode('button'), { dataset: { tab }, id: `tab-${tab}` }));
  const ctx = { state, els, dock: { schedule() {} } };
  ctx.handlers = createHandlers(ctx);
  return ctx;
}
test('tab switching keeps pane nodes, input selection, raw query and scroll positions intact', () => {
  const ctx = context();
  renderWorkspace(ctx);
  const { metadata, gps, raw } = ctx.els.editorPanes;
  const input = metadata.querySelector('.field-input');
  input.selectionStart = 3;
  const search = raw.querySelector('.search-wrap').childNodes[1];
  search.value = 'Original';
  search.listeners.input();
  raw.querySelector('.raw-table-wrap').scrollTop = 150;
  for (const tab of ['raw', 'gps', 'metadata', 'raw']) {
    ctx.state.activeTab = tab;
    renderTabs(ctx);
    assert.equal(ctx.els.editorPanes[tab].hidden, false);
    assert.equal(ctx.els.tabs.find((button) => button.dataset.tab === tab).tabIndex, 0);
  }
  renderWorkspace(ctx);
  assert.equal(metadata.querySelector('.field-input'), input);
  assert.equal(input.selectionStart, 3);
  assert.equal(ctx.els.editorPanes.gps, gps);
  assert.equal(raw.querySelector('.search-wrap').childNodes[1], search);
  assert.equal(search.value, 'Original');
  assert.equal(raw.querySelector('.raw-table-wrap').scrollTop, 150);
  assert.equal(ctx.els.rawCount.textContent, '2');
});
function imageContext() {
  const ctx = context();
  ctx.state.detection = { id: 'image', subtype: 'jpeg', label: 'Image' };
  ctx.state.adapter = {
    meta: { id: 'image', customTags: false },
    fields: [{ id: 'make', section: 'kamera', label: 'Make' },
      ...EXPOSURE_FIELD_IDS.map((id) => ({ id, section: 'kamera', label: id, unlockable: true, readOnly: true }))],
    sections: [{ id: 'kamera', title: 'Camera' }],
  };
  ctx.state.values = { make: 'Camera', ...Object.fromEntries(EXPOSURE_FIELD_IDS.map((id) => [id, '100'])) };
  ctx.state.originalValues = { ...ctx.state.values };
  ctx.state.readResult = { raw: [{ tag: 'EXIF:ISO', value: '100' }] };
  return ctx;
}
test('image data follows raw, owns all seven exposure fields and leaves older camera fields in metadata', () => {
  const ctx = imageContext();
  renderWorkspace(ctx);
  const { metadata, imageData } = ctx.els.editorPanes;
  assert.deepEqual(ctx.els.tabs.filter((tab) => !tab.hidden).map((tab) => tab.dataset.tab), ['metadata', 'raw', 'imageData']);
  assert.ok(metadata.querySelector('#field-make'));
  assert.equal(imageData.querySelector('#field-make'), null);
  for (const id of EXPOSURE_FIELD_IDS) {
    assert.ok(imageData.querySelector(`#field-${id}`), id);
    assert.equal(metadata.querySelector(`#field-${id}`), null, id);
  }
  assert.ok(imageData.querySelector('.exposure-unlock'));
  assert.equal(metadata.querySelector('.exposure-unlock'), null);
  ctx.state.activeTab = 'imageData';
  renderTabs(ctx);
  assert.equal(imageData.hidden, false);
  assert.equal(metadata.hidden, true);
  assert.equal(ctx.els.panel['aria-labelledby'], 'tab-imageData');
  assert.equal(ctx.els.tabs[3]['aria-selected'], 'true');
  assert.equal(ctx.els.tabs[3].tabIndex, 0);
});
test('non-images hide image data and recover selection to metadata', () => {
  const ctx = context();
  ctx.state.activeTab = 'imageData';
  renderWorkspace(ctx);
  assert.equal(ctx.state.activeTab, 'metadata');
  assert.equal(ctx.els.tabs[3].hidden, true);
  assert.equal(ctx.els.editorPanes.imageData.hidden, true);
  assert.equal(ctx.els.panel['aria-labelledby'], 'tab-metadata');
});
test('image exposure changes preserve metadata and raw Edit routes to image data without mutating source rows', () => {
  const ctx = imageContext();
  const originalRaw = JSON.stringify(ctx.state.readResult.raw);
  renderWorkspace(ctx);
  const makeInput = ctx.els.editorPanes.metadata.querySelector('#field-make');
  setExposureUnlocked(ctx.state, true);
  renderWorkspace(ctx);
  assert.equal(ctx.els.editorPanes.metadata.querySelector('#field-make'), makeInput);
  const isoInput = ctx.els.editorPanes.imageData.querySelector('#field-iso');
  ctx.handlers.onFieldChange('iso', '400');
  renderWorkspace(ctx);
  assert.equal(ctx.els.editorPanes.imageData.querySelector('#field-iso'), isoInput);
  ctx.state.activeTab = 'raw';
  renderTabs(ctx);
  const previousCss = globalThis.CSS;
  globalThis.CSS = { escape: (value) => value };
  try { ctx.els.editorPanes.raw.querySelector('.raw-edit').listeners.click(); }
  finally {
    if (previousCss === undefined) delete globalThis.CSS;
    else globalThis.CSS = previousCss;
  }
  assert.equal(ctx.state.activeTab, 'imageData');
  assert.equal(ctx.els.editorPanes.imageData.hidden, false);
  assert.equal(isoInput.focused, true);
  assert.equal(isoInput.scrolled, true);
  assert.equal(JSON.stringify(ctx.state.readResult.raw), originalRaw);
  ctx.state.result = { filename: 'photo.jpg' };
  renderWorkspace(ctx);
  assert.ok(ctx.els.editorPanes.metadata.querySelector('.result-card'));
  assert.equal(ctx.els.editorPanes.imageData.querySelector('.result-card'), null);
});
test('local field edits do not rebuild; undo, redo, reset and external patches invalidate only changed panes', () => {
  const ctx = context();
  renderWorkspace(ctx);
  const metadata = ctx.els.editorPanes.metadata;
  const gpsInput = ctx.els.editorPanes.gps.querySelector('.field-input');
  const rawToolbar = ctx.els.editorPanes.raw.firstChild;
  const input = metadata.querySelector('.field-input');
  input.value = 'Changed';
  input.listeners.input({ target: input });
  endChange(ctx.state.history);
  renderWorkspace(ctx);
  assert.equal(metadata.querySelector('.field-input'), input);
  assert.equal(undoChange(ctx), true);
  assert.equal(metadata.querySelector('.field-input').value, 'Original');
  assert.equal(redoChange(ctx), true);
  assert.equal(metadata.querySelector('.field-input').value, 'Changed');
  ctx.state.values.title = '';
  ctx.state.removedFields.add('title');
  renderWorkspace(ctx);
  assert.equal(metadata.querySelector('.field-input').value, '');
  assert.equal(ctx.els.editorPanes.gps.querySelector('.field-input'), gpsInput);
  assert.equal(ctx.els.editorPanes.raw.firstChild, rawToolbar);
  ctx.state.customOpen = true;
  resetChanges(ctx);
  assert.equal(ctx.state.customOpen, false);
  assert.equal(metadata.querySelector('.field-input').value, 'Original');
});
test('loading and errors preserve pane containers and new read results invalidate their contents', () => {
  const ctx = context();
  renderWorkspace(ctx);
  const pane = ctx.els.editorPanes.metadata;
  const input = pane.querySelector('.field-input');
  ctx.state.customOpen = true;
  ctx.state.status = 'loading';
  ctx.state.readToken += 1;
  renderWorkspace(ctx);
  assert.equal(ctx.state.customOpen, false);
  assert.equal(pane.hidden, true);
  assert.equal(ctx.els.editorStatus.firstChild.className, 'panel-loading');
  ctx.state.status = 'error';
  ctx.state.readError = { message: 'Failed' };
  renderWorkspace(ctx);
  assert.equal(ctx.els.editorStatus.firstChild.className, 'error-card');
  ctx.state.status = 'ready';
  ctx.state.readResult = { raw: [] };
  renderWorkspace(ctx);
  assert.equal(ctx.els.editorPanes.metadata, pane);
  assert.notEqual(pane.querySelector('.field-input'), input);
  assert.equal(ctx.els.editorStatus.hidden, true);
});
test('result cards and dismissible save errors remain in the metadata pane across tab switches', () => {
  const ctx = context();
  ctx.state.result = { filename: 'output.test' };
  ctx.state.saveError = { message: 'Save failed', isMemoryLimit: true };
  renderWorkspace(ctx);
  const pane = ctx.els.editorPanes.metadata;
  const result = pane.querySelector('.result-card');
  const error = pane.querySelector('.error-card');
  ctx.state.activeTab = 'raw';
  renderTabs(ctx);
  ctx.state.activeTab = 'metadata';
  renderTabs(ctx);
  assert.equal(pane.querySelector('.result-card'), result);
  assert.equal(pane.querySelector('.error-card'), error);
  error.querySelector('.error-actions').firstChild.listeners.click();
  assert.equal(ctx.state.saveError, null);
  assert.equal(pane.querySelector('.error-card'), null);
  assert.ok(pane.querySelector('.result-card'));
});
test('custom tag handlers persist the open state until a reset', () => {
  const ctx = context();
  assert.equal(ctx.state.customOpen, false);
  ctx.handlers.onAddCustom();
  assert.equal(ctx.state.customOpen, true);
  const row = ctx.state.customRows[0];
  ctx.state.customOpen = false;
  ctx.handlers.onCustomChange(row.uid, 'key', 'Mood');
  assert.equal(ctx.state.customOpen, true);
  resetChanges(ctx);
  assert.equal(ctx.state.customOpen, false);
});
test('batch tab changes never rebuild the header, preview or pane contents', () => {
  const view = new BatchDetailView();
  const summary = new TestNode();
  const raw = new TestNode();
  view.detailPanes = { summary, raw };
  view.els = {
    batchDetailPanel: new TestNode(),
    batchTabSummary: Object.assign(new TestNode(), { id: 'summary', dataset: { tab: 'summary' } }),
    batchTabRaw: Object.assign(new TestNode(), { id: 'raw', dataset: { tab: 'raw' } }),
  };
  view.renderDetail = () => assert.fail('tab switch must not render detail');
  view.setDetailTab('raw');
  assert.equal(summary.hidden, true);
  assert.equal(raw.hidden, false);
  assert.equal(view.els.batchTabRaw['aria-selected'], 'true');
  assert.equal(view.els.batchTabRaw.tabIndex, 0);
  assert.equal(view.els.batchDetailPanel['aria-labelledby'], 'raw');
  view.setDetailTab('summary');
  assert.equal(summary.hidden, false);
  assert.equal(raw.hidden, true);
});
test('batch camera summary displays present values, including zero, without editing controls', () => {
  const view = new BatchDetailView();
  view.detailPanes = { summary: new TestNode() };
  const fields = { iso: '200', shutter: '1/125 s', fNumber: 'f/4', focalLength: '50 mm', exposureCompensation: 0, flash: 'Off', whiteBalance: 'Auto' };
  const item = { file: { size: 1 }, readResult: { fields }, detection: { label: 'JPEG' } };
  view.renderSummaryDetail(item);
  const camera = view.detailPanes.summary.querySelector('.batch-camera-info');
  assert.ok(camera);
  const grid = camera.querySelector('.batch-info-grid');
  assert.deepEqual(grid.childNodes.filter((node) => node.tag === 'dd').map((node) => node.textContent), Object.values(fields).map(String));
  const descendants = (node) => [node, ...node.childNodes.flatMap(descendants)];
  assert.equal(descendants(camera).some((node) => ['input', 'button', 'select', 'textarea'].includes(node.tag)), false);
  view.renderSummaryDetail({ ...item, readResult: { fields: { iso: '', shutter: null } } });
  assert.equal(view.detailPanes.summary.querySelector('.batch-camera-info'), null);
});
test('batch group form excludes unlockable fields without mutating field definitions', () => {
  const view = new BatchGroupsView();
  const fields = [{ id: 'title' }, { id: 'iso', unlockable: true }, { id: 'shutter', unlockable: true }];
  const rendered = [];
  view.renderBatchField = (_group, field) => { rendered.push(field.id); return new TestNode(); };
  view.renderGroupForm({ key: 'image', label: 'JPEG', fields });
  assert.deepEqual(rendered, ['title']);
  assert.equal(fields.length, 3);
});
test('batch payload rejects camera SETs from group, cross and per-item drafts but retains removals', () => {
  const ids = ['iso', 'shutter', 'fNumber', 'focalLength', 'exposureCompensation', 'flash', 'whiteBalance'];
  const fields = [{ id: 'title' }, ...ids.map((id) => ({ id, unlockable: true, readOnly: true }))];
  const group = {
    fields, values: { title: 'Edited', ...Object.fromEntries(ids.map((id) => [id, '999'])) },
    remove: new Set(['flash']), itemPatches: { photo: { iso: '800', shutter: null, title: 'Per file' } },
  };
  const view = new BatchSaveFlow();
  view.groupMap = new Map([['image', group]]);
  view.crossPatchFor = () => ({ set: { fNumber: 'f/1.4' }, remove: [] });
  const item = { id: 'photo', groupKey: 'image', removeRaw: new Set(['EXIF:ISO']) };
  const { payload } = view.collectGroupPayload(item);
  assert.deepEqual(payload.set, { title: 'Per file' });
  assert.deepEqual(payload.remove, ['flash', 'shutter']);
  assert.deepEqual(payload.rawRemove, ['EXIF:ISO']);
  assert.equal(group.itemPatches.photo.iso, '800');
});
test('camera field labels and adapter warnings are mapped to bilingual source keys', () => {
  for (const key of ['field.shutter', 'field.fNumber', 'field.focalLength', 'field.exposureCompensation', 'field.whiteBalance', 'ui.exposureManualWarning']) {
    assert.notEqual(catalogs.id[key], catalogs.en[key]);
    assert.notEqual(translateSource(catalogs.id[key]), key);
    assert.ok([catalogs.id[key], catalogs.en[key]].includes(translateSource(catalogs.id[key])));
  }
});
