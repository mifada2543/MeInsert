/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderRaw } from '../../assets/js/ui/raw-view.js';
import { t } from '../../assets/js/i18n/index.js';
class TestNode {
  constructor(tag) {
    this.tag = tag;
    this.childNodes = [];
    this.dataset = {};
    this.listeners = {};
    this.hidden = false;
    this.classes = new Set();
    this.classList = { toggle: (name, active) => active ? this.classes.add(name) : this.classes.delete(name) };
  }
  get firstChild() { return this.childNodes[0]; }
  append(...nodes) { this.childNodes.push(...nodes); }
  removeChild(node) { this.childNodes.splice(this.childNodes.indexOf(node), 1); }
  setAttribute(key, value) { this[key] = key === 'disabled' || key === 'hidden' ? true : value; }
  addEventListener(type, listener) { this.listeners[type] = listener; }
}
globalThis.Node = TestNode;
globalThis.document = {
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
