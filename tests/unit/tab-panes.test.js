/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditorState } from '../../assets/js/editor/editor-state.js';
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
      const found = node.querySelector(selector);
      if (found) return found;
    }
    return null;
  }
  focus() { this.focused = true; }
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
  els.tabs = ['metadata', 'gps', 'raw'].map((tab) => Object.assign(new TestNode('button'), { dataset: { tab }, id: `tab-${tab}` }));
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
