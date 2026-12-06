/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderRaw } from '../../assets/js/ui/raw-view.js';
import { renderForm } from '../../assets/js/ui/form-view.js';
import { confirmAction, isConfirmOpen } from '../../assets/js/ui/confirm.js';
import { createEditorState } from '../../assets/js/editor/editor-state.js';
import { t } from '../../assets/js/i18n/index.js';
import imageAdapter from '../../assets/js/formats/image.js';
class TestNode {
  constructor(tag) {
    this.tag = tag;
    this.childNodes = [];
    this.dataset = {};
    this.listeners = {};
    this.hidden = false;
    this.classes = new Set();
    this.style = {};
    this.classList = { toggle: (name, active) => active ? this.classes.add(name) : this.classes.delete(name) };
  }
  get firstChild() { return this.childNodes[0]; }
  append(...nodes) { for (const node of nodes) { node.parentNode = this; this.childNodes.push(node); } }
  removeChild(node) { this.childNodes.splice(this.childNodes.indexOf(node), 1); node.parentNode = null; }
  setAttribute(key, value) { this[key] = key === 'disabled' || key === 'hidden' ? true : value; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  querySelector(selector) { return selector.startsWith('.') ? byClass(this, selector.slice(1)) : null; }
  focus() { globalThis.document.activeElement = this; this.listeners.focus?.(); }
}
globalThis.Node = TestNode;
globalThis.HTMLElement = TestNode;
globalThis.document = {
  getElementById: () => null,
  body: new TestNode('body'),
  addEventListener() {},
  removeEventListener() {},
  createElement: (tag) => new TestNode(tag),
  createTextNode: (textContent) => Object.assign(new TestNode('#text'), { textContent }),
};
function descendants(node, tag) {
  return node.childNodes.flatMap((child) => [
    ...(!tag || child.tag === tag ? [child] : []), ...descendants(child, tag),
  ]);
}
function byClass(node, name) {
  return descendants(node).find((child) => child.className?.split(' ').includes(name));
}
function rows(container) { return descendants(container, 'tbody')[0].childNodes; }
function searchFor(container, query) {
  const search = descendants(container, 'input')[0];
  search.value = query;
  search.listeners.input();
}
function largeRaw() {
  return Array.from({ length: 6000 }, (_, index) => ({ tag: `Tag${index}`, group: 'EXIF', value: `Value${index}` }));
}
test('6000 raw rows build at most 100 rows and navigation reaches the final page', () => {
  const container = new TestNode('div');
  renderRaw(container, { raw: largeRaw() });
  const previous = byClass(container, 'raw-previous');
  const next = byClass(container, 'raw-next');
  assert.equal(rows(container).length, 100);
  assert.equal(descendants(container, 'th').length, 2);
  assert.equal(previous.disabled, true);
  assert.equal(next.disabled, false);
  assert.ok(previous['aria-label']);
  assert.ok(next['aria-label']);
  for (let page = 1; page < 60; page += 1) {
    next.listeners.click();
    assert.equal(rows(container).length, 100);
    assert.equal(rows(container)[0].childNodes[0].childNodes[0].textContent, `Tag${page * 100}`);
  }
  assert.equal(next.disabled, true);
  next.listeners.click();
  assert.equal(rows(container)[99].childNodes[0].childNodes[0].textContent, 'Tag5999');
  previous.listeners.click();
  assert.equal(rows(container)[0].childNodes[0].childNodes[0].textContent, 'Tag5800');
});
test('rawFull searches the final row across names, groups, values, attributes and paths safely', () => {
  const container = new TestNode('div');
  const rawFull = largeRaw();
  rawFull[5999] = {
    tag: '<img src=x onerror=alert(1)>', group: 'UniqueGroup', value: '<script>Needle</script>',
    part: 'docProps/last.xml', path: '/UniquePath/title', native: 'dc:title',
    attributes: { 'xml:lang': 'unique-language', unsafe: '<iframe src=x>' },
  };
  renderRaw(container, { raw: rawFull.slice(0, 5), rawFull });
  assert.equal(rows(container).length, 100);
  assert.equal(descendants(container, 'th').length, 3);
  for (const query of [' needle ', 'UNIQUEGROUP', '<img', 'unique-language', 'uniquepath', 'docProps/last.xml']) {
    searchFor(container, query);
    assert.equal(rows(container).length, 1);
    const last = rows(container)[0];
    assert.equal(last.childNodes[0].childNodes[0].textContent, rawFull[5999].tag);
    assert.equal(last.childNodes[0].childNodes[0].innerHTML, undefined);
    assert.equal(last.childNodes[1].firstChild.textContent, rawFull[5999].value);
    const details = descendants(last, 'details')[0];
    const text = descendants(details, 'pre')[0];
    assert.ok(text.textContent.includes('<iframe src=x>'));
    assert.ok(text.textContent.includes('/UniquePath/title'));
    assert.equal(text.innerHTML, undefined);
  }
  searchFor(container, 'no matches');
  assert.equal(rows(container).length, 0);
  assert.equal(byClass(container, 'raw-next').disabled, true);
  assert.equal(byClass(container, 'raw-previous').disabled, true);
  searchFor(container, '');
  assert.equal(rows(container).length, 100);
  assert.equal(container.childNodes[0].childNodes[1].textContent, t('ui.tags', { v0: 6000 }));
});
test('initial query is applied to all rows and filtering resets the page', () => {
  const container = new TestNode('div');
  renderRaw(container, { raw: largeRaw(), query: ' Value5999 ' });
  assert.equal(rows(container).length, 1);
  assert.equal(rows(container)[0].childNodes[0].childNodes[0].textContent, 'Tag5999');
  assert.equal(container.childNodes[0].childNodes[1].textContent, t('ui.ofTags', { v0: 1, v1: 6000 }));
  searchFor(container, '');
  byClass(container, 'raw-next').listeners.click();
  searchFor(container, 'Value0');
  assert.equal(rows(container).length, 1);
  assert.equal(rows(container)[0].childNodes[0].childNodes[0].textContent, 'Tag0');
  assert.equal(byClass(container, 'raw-previous').disabled, true);
});
test('Office actions edit and toggle pending removal without mutating raw data', () => {
  const container = new TestNode('div');
  const row = { id: 'title', tag: 'Title', value: 'Original', editable: 'field:title', removable: true, protected: false };
  const original = { ...row };
  const edits = [];
  const removals = [];
  renderRaw(container, { rawFull: [row, ...largeRaw()], onEdit: (entry) => edits.push(entry), onRemove: (entry) => removals.push(entry) });
  byClass(container, 'raw-edit').listeners.click();
  assert.equal(edits[0], row);
  byClass(container, 'raw-remove').listeners.click();
  assert.equal(removals[0], row);
  assert.equal(byClass(container, 'raw-pending').hidden, false);
  assert.equal(byClass(container, 'raw-remove')['aria-pressed'], 'true');
  assert.equal(rows(container)[0].classes.has('is-pending-removal'), true);
  byClass(container, 'raw-next').listeners.click();
  byClass(container, 'raw-previous').listeners.click();
  assert.equal(byClass(container, 'raw-pending').hidden, false);
  byClass(container, 'raw-remove').listeners.click();
  assert.equal(removals.length, 2);
  assert.equal(byClass(container, 'raw-pending').hidden, true);
  assert.equal(byClass(container, 'raw-remove')['aria-pressed'], 'false');
  assert.deepEqual(row, original);
});
test('external removal state initializes markers and callbacks can reject a toggle', () => {
  const container = new TestNode('div');
  const row = { id: 'custom', tag: 'Mood', editable: 'custom:Mood', removable: true };
  const removed = new Set([row.id]);
  renderRaw(container, {
    rawFull: [row], isRemoved: (entry) => removed.has(entry.id),
    onRemove: (entry) => { if (removed.has(entry.id)) removed.delete(entry.id); else removed.add(entry.id); },
  });
  assert.equal(byClass(container, 'raw-pending').hidden, false);
  assert.equal(byClass(container, 'raw-edit').disabled, true);
  byClass(container, 'raw-remove').listeners.click();
  assert.equal(removed.has(row.id), false);
  assert.equal(byClass(container, 'raw-pending').hidden, true);
  renderRaw(container, { rawFull: [row], onRemove: () => false });
  byClass(container, 'raw-remove').listeners.click();
  assert.equal(byClass(container, 'raw-pending').hidden, true);
});
test('protected and structural rows have read-only status and no removal control', () => {
  const container = new TestNode('div');
  renderRaw(container, { rawFull: [
    { tag: 'ZipEntry', protected: true, removable: true, reason: 'Protected structure', attributes: { crc32: 123 } },
    { tag: 'FileSize', removable: false },
  ] });
  assert.equal(byClass(container, 'raw-remove'), undefined);
  assert.equal(byClass(container, 'raw-edit'), undefined);
  assert.equal(descendants(container).filter((node) => node.className === 'raw-readonly').length, 2);
  assert.equal(byClass(container, 'raw-reason').textContent, 'Protected structure');
});
test('raw fallback and empty full result retain the existing empty-state behavior', () => {
  const container = new TestNode('div');
  renderRaw(container, { raw: [{ tag: 'Title', value: 'Test', editable: 'field:title', removable: true }] });
  assert.equal(descendants(container, 'tbody')[0].childNodes.length, 1);
  assert.equal(descendants(container, 'th').length, 2);
  assert.equal(byClass(container, 'raw-status'), undefined);
  renderRaw(container, { raw: [{ tag: 'Old', value: 'Old' }], rawFull: [] });
  assert.equal(descendants(container, 'table').length, 0);
  assert.equal(container.childNodes[0].className, 'empty-state');
});
test('exposure rows show an RW badge when editable and a lock badge while locked', () => {
  const container = new TestNode('div');
  const editable = { tag: 'EXIF:ISO', value: '400', rw: true, editable: 'field:iso' };
  const locked = { tag: 'EXIF:ShutterSpeed', value: '1/125', rw: true };
  const original = { ...editable };
  renderRaw(container, { rawFull: [editable, locked] });
  const tableRows = descendants(container, 'tbody')[0].childNodes;
  const editableBadge = tableRows[0].childNodes[2].childNodes[0];
  const lockedBadge = tableRows[1].childNodes[2].childNodes[0];
  assert.equal(editableBadge.className, 'raw-rw');
  assert.equal(editableBadge.textContent, 'RW');
  assert.equal(lockedBadge.className, 'raw-readonly');
  assert.equal(byClass(container, 'raw-rw').textContent, 'RW');
  assert.deepEqual(editable, original);
});
test('non-RW rows keep the existing read-only status behavior', () => {
  const container = new TestNode('div');
  renderRaw(container, { rawFull: [{ tag: 'FileSize', value: '1024' }] });
  assert.equal(byClass(container, 'raw-rw'), undefined);
  assert.equal(byClass(container, 'raw-readonly').className, 'raw-readonly');
});
test('legacy image raw shows exposure lock/RW/edit controls but never removal or unrelated edits', () => {
  const container = new TestNode('div');
  const editable = { tag: 'EXIF:ISO', value: '400', rw: true, editable: 'field:iso', removable: true };
  const edits = [];
  renderRaw(container, { raw: [editable, { tag: 'EXIF:ExposureTime', rw: true },
    { tag: 'Title', editable: 'field:title', removable: true }], onEdit: (row) => edits.push(row) });
  assert.equal(descendants(container, 'th').length, 3);
  assert.equal(byClass(container, 'raw-rw').textContent, 'RW');
  assert.ok(byClass(container, 'raw-readonly'));
  assert.equal(byClass(container, 'raw-remove'), undefined);
  assert.equal(descendants(container).filter((node) => node.className?.includes('raw-edit')).length, 1);
  byClass(container, 'raw-edit').listeners.click();
  assert.equal(edits[0], editable);
});
test('cancelling unlock restores input focus without opening the dialog again', async () => {
  const container = new TestNode('div');
  const field = { id: 'iso', label: 'ISO', section: 'kamera', readOnly: true, unlockable: true };
  const state = { adapter: { meta: {} }, values: { iso: '100' }, originalValues: { iso: '100' },
    removedFields: new Set(), unlockedFields: new Set() };
  let requests = 0;
  let result;
  renderForm(container, { adapter: { fields: [field], meta: { customTags: false } },
    sections: [{ id: 'kamera', title: 'Camera' }], state,
    handlers: { onUnlockRequest() { requests += 1; result = confirmAction(); } } });
  const input = byClass(container, 'field-input');
  input.focus();
  assert.equal(requests, 0);
  assert.equal(Object.hasOwn(input, 'disabled'), false);
  input.listeners.click({ preventDefault() {} });
  assert.equal(isConfirmOpen(), true);
  byClass(globalThis.document.body, 'confirm-btn-cancel').listeners.click({ stopPropagation() {} });
  assert.equal(await result, false);
  assert.equal(requests, 1);
  assert.equal(globalThis.document.activeElement, input);
  assert.equal(isConfirmOpen(), false);
  assert.equal(state.unlockedFields.size, 0);
});
function guidedCameraState(field, value, unlocked = true) {
  return {
    adapter: { meta: { id: 'image', customTags: false }, fields: [field] },
    values: { [field.id]: value },
    originalValues: { [field.id]: value },
    removedFields: new Set(),
    unlockedFields: unlocked ? new Set([field.id]) : new Set(),
  };
}
function guidedHandlers(changes) {
  return {
    onFieldChange(id, value) { changes.push([id, value]); },
    onFieldClear(id) { changes.push([id, '']); },
    onUnlockRequest() {},
  };
}
test('guided numeric camera control keeps inherited values and rejects letter drafts', () => {
  const field = imageAdapter.fieldsFor('jpeg').find((item) => item.id === 'iso');
  const inheritedContainer = new TestNode('div');
  const inheritedChanges = [];
  renderForm(inheritedContainer, { adapter: { fields: [field], meta: { customTags: false } },
    sections: [{ id: 'kamera', title: 'Camera' }], state: guidedCameraState(field, 'abc'),
    handlers: guidedHandlers(inheritedChanges) });
  const inheritedSelect = byClass(inheritedContainer, 'camera-mode-select');
  assert.equal(inheritedSelect.value, 'inherited');
  assert.ok(descendants(inheritedContainer, 'option').some((node) => node.value === 'inherited' && node.textContent?.includes('abc')));

  const container = new TestNode('div');
  const changes = [];
  const state = guidedCameraState(field, '333');
  renderForm(container, { adapter: { fields: [field], meta: { customTags: false } },
    sections: [{ id: 'kamera', title: 'Camera' }], state, handlers: guidedHandlers(changes) });
  const select = byClass(container, 'camera-mode-select');
  const custom = byClass(container, 'camera-custom-number');
  assert.equal(select.value, 'custom');
  assert.equal(custom.value, '333');
  custom.value = 'not-a-number';
  custom.listeners.input({ target: custom });
  assert.deepEqual(changes, [['iso', 'not-a-number']]);
  assert.equal(byClass(container, 'field').classes.has('is-invalid'), true);
  custom.value = '400';
  custom.listeners.input({ target: custom });
  assert.deepEqual(changes, [['iso', 'not-a-number'], ['iso', '400']]);
});
test('flash card edits components while preserving reserved bits and white balance keeps unknown codes', () => {
  const flashField = imageAdapter.fieldsFor('jpeg').find((item) => item.id === 'flash');
  const flashContainer = new TestNode('div');
  const flashChanges = [];
  renderForm(flashContainer, { adapter: { fields: [flashField], meta: { customTags: false } },
    sections: [{ id: 'kamera', title: 'Camera' }], state: guidedCameraState(flashField, flashField.normalize('345')),
    handlers: guidedHandlers(flashChanges) });
  const flashSelects = descendants(flashContainer, 'select');
  assert.equal(flashSelects.length, 5);
  assert.deepEqual(flashSelects.map((node) => node.value), ['1', '3', '0', '0', '1']);
  assert.ok(byClass(flashContainer, 'flash-preserved')?.textContent.includes('0x100'));
  const modeSelect = flashSelects[1];
  modeSelect.value = '2';
  modeSelect.listeners.change({ target: modeSelect });
  assert.deepEqual(flashChanges, [['flash', flashField.normalize('337')]]);

  const wbField = imageAdapter.fieldsFor('jpeg').find((item) => item.id === 'whiteBalance');
  const wbContainer = new TestNode('div');
  const wbChanges = [];
  renderForm(wbContainer, { adapter: { fields: [wbField], meta: { customTags: false } },
    sections: [{ id: 'kamera', title: 'Camera' }], state: guidedCameraState(wbField, 'Kode: 7'),
    handlers: guidedHandlers(wbChanges) });
  const wbSelect = byClass(wbContainer, 'white-balance-select');
  assert.equal(wbSelect.value, 'code:7');
  wbSelect.value = '0';
  wbSelect.listeners.change({ target: wbSelect });
  assert.deepEqual(wbChanges, [['whiteBalance', 'Auto']]);
});
async function editorContext() {
  const { renderWorkspace, createHandlers } = await import('../../assets/js/editor/editor-view.js');
  const state = createEditorState();
  state.status = 'ready';
  state.detection = { id: 'image', subtype: 'jpeg', label: 'Image' };
  state.adapter = { meta: { id: 'image', customTags: false },
    fields: [{ id: 'iso', section: 'kamera', label: 'ISO', readOnly: true, unlockable: true }],
    sections: [{ id: 'kamera', title: 'Camera' }] };
  state.values = { iso: '100' };
  state.originalValues = { ...state.values };
  state.readResult = { raw: [{ tag: 'EXIF:ISO', value: '100' }] };
  const els = Object.fromEntries(['panel', 'rawCount', 'editorBadge', 'dirtyState', 'dirtyDot',
    'saveBtn', 'saveLabel', 'resetBtn', 'outputBase', 'outputExt'].map((key) => [key, new TestNode('div')]));
  els.tabs = ['metadata', 'raw', 'imageData'].map((tab) => Object.assign(new TestNode('button'),
    { dataset: { tab }, id: `tab-${tab}` }));
  const ctx = { state, els, dock: { schedule() {} } };
  ctx.handlers = createHandlers(ctx);
  renderWorkspace(ctx);
  return { ctx, renderWorkspace };
}
test('single editor rejects stale unlock approvals and preserves source raw rows', async () => {
  for (const mutate of [
    (state) => { state.readToken += 1; },
    (state) => { state.file = new File(['new'], 'new.jpg'); },
    (state) => { state.processing = true; },
  ]) {
    const { ctx } = await editorContext();
    const originalRows = JSON.stringify(ctx.state.readResult.raw);
    const checkbox = byClass(ctx.els.panel, 'exposure-unlock-switch');
    const pending = checkbox.listeners.change();
    assert.equal(isConfirmOpen(), true);
    mutate(ctx.state);
    byClass(globalThis.document.body, 'confirm-btn-confirm').listeners.click({ stopPropagation() {} });
    await pending;
    assert.equal(ctx.state.unlockedFields.size, 0);
    assert.equal(JSON.stringify(ctx.state.readResult.raw), originalRows);
  }
});
test('single editor cancellation resets the switch and locked field handlers reject writes', async () => {
  const { ctx } = await editorContext();
  ctx.handlers.onFieldChange('iso', '800');
  ctx.handlers.onFieldClear('iso');
  assert.equal(ctx.state.values.iso, '100');
  assert.equal(ctx.state.removedFields.size, 0);
  const checkbox = byClass(ctx.els.panel, 'exposure-unlock-switch');
  checkbox.checked = true;
  const pending = checkbox.listeners.change();
  byClass(globalThis.document.body, 'confirm-btn-cancel').listeners.click({ stopPropagation() {} });
  await pending;
  assert.equal(Boolean(byClass(ctx.els.panel, 'exposure-unlock-switch').checked), false);
  assert.equal(ctx.state.unlockedFields.size, 0);
  assert.equal(isConfirmOpen(), false);
});
test('invalid exposure keystrokes do not crash action-bar synchronization or replace typed text', async () => {
  const { ctx } = await editorContext();
  ctx.state.unlockedFields.add('iso');
  ctx.state.adapter.fields[0].normalize = () => { throw new Error('Invalid ISO'); };
  assert.doesNotThrow(() => ctx.handlers.onFieldChange('iso', 'not-a-number'));
  assert.equal(ctx.state.values.iso, 'not-a-number');
  assert.equal(ctx.state.dirtyCount, 1);
  assert.equal(ctx.els.saveBtn.disabled, false);
});
