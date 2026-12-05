/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from '../../assets/vendor/fflate.mjs';
import office, { read, write } from '../../assets/js/formats/office.js';
import { NS } from '../../assets/js/core/office-xml.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { buildChangePlan } from '../../assets/js/core/change-plan.js';
import { BatchDetailView } from '../../assets/js/batch/batch-detail-view.js';
import { BatchProcessor } from '../../assets/js/batch/batch-processor.js';

class TestNode {
  constructor(tag) {
    this.tag = tag;
    this.childNodes = [];
    this.dataset = {};
    this.listeners = {};
    this.disabled = false;
  }
  get firstChild() { return this.childNodes[0]; }
  append(...nodes) { this.childNodes.push(...nodes); }
  removeChild(node) { this.childNodes.splice(this.childNodes.indexOf(node), 1); }
  setAttribute(key, value) { this[key] = value === '' ? true : value; }
  addEventListener(type, handler) { this.listeners[type] = handler; }
}
globalThis.Node = TestNode;
globalThis.document = {
  getElementById: () => null,
  createElement: (tag) => new TestNode(tag),
  createTextNode: (textContent) => Object.assign(new TestNode('#text'), { textContent }),
};
const { BatchSaveFlow } = await import('../../assets/js/batch/batch-save-flow.js');
function descendants(node, tag) {
  return node.childNodes.flatMap((child) => [child, ...descendants(child, tag)]).filter((child) => child.tag === tag);
}
function fixture() {
  const parts = {
    '[Content_Types].xml': `<Types xmlns="${NS.ct}"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${NS.rels}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': `<w:document xmlns:w="${NS.w}"><w:body/></w:document>`,
    'docProps/custom.xml': `<Properties xmlns="${NS.custom}" xmlns:vt="${NS.vt}">`
      + '<property pid="2" name="First"><vt:lpwstr>One</vt:lpwstr></property>'
      + '<property pid="3" name="Second"><vt:lpwstr>Two</vt:lpwstr></property></Properties>',
  };
  return new File([zipSync(Object.fromEntries(Object.entries(parts).map(([name, xml]) => [name, strToU8(xml)])))], 'input.docx');
}
function viewFor(readResult) {
  const item = { adapter: office, detection: { subtype: 'docx' }, readResult, removeRaw: new Set() };
  const view = new BatchDetailView();
  view.detailPanes = { raw: new TestNode('div') };
  view.syncApply = () => {};
  view.renderRawDetail(item);
  return { view, item, panel: view.detailPanes.raw };
}
function checkboxFor(panel, readResult, row) {
  return descendants(panel, 'tbody')[0].childNodes[readResult.rawFull.indexOf(row)].childNodes[0].firstChild;
}
function change(checkbox, checked) {
  checkbox.checked = checked;
  checkbox.listeners.change();
}

test('batch selects one duplicate Office tag by locator and passes only that node through plan and writer', async () => {
  const file = fixture();
  const before = await read(file);
  const properties = before.rawFull.filter((row) => row.tag === 'property');
  assert.equal(properties.length, 2);
  const { view, item, panel } = viewFor(before);
  const first = checkboxFor(panel, before, properties[0]);
  const second = checkboxFor(panel, before, properties[1]);
  change(first, true);
  assert.equal(item.removeRaw.size, 1);
  assert.equal(second.checked, false);
  assert.equal([...item.removeRaw][0].id, properties[0].id);
  view.renderRawDetail(item);
  assert.equal(checkboxFor(panel, before, properties[0]).checked, true);
  assert.equal(checkboxFor(panel, before, properties[1]).checked, false);
  change(checkboxFor(panel, before, properties[0]), true);
  assert.equal(item.removeRaw.size, 1, 'rerenders do not duplicate locator objects');
  const payload = BatchSaveFlow.prototype.collectGroupPayload.call({ groupMap: new Map(), crossPatchFor: () => ({ set: {}, remove: [] }) }, item).payload;
  assert.equal(BatchSaveFlow.prototype.operationCountFor.call({ collectGroupPayload: () => ({ payload }) }, item), 1);
  const plan = buildChangePlan({ adapter: office, detection: item.detection, baseline: createSnapshot({ adapter: office, readResult: before }), payload });
  assert.equal(plan.payload.rawRemove.length, 1);
  assert.equal(plan.payload.rawRemove[0].id, properties[0].id);
  const result = await write(file, plan.payload);
  assert.deepEqual(result.custom.map((row) => row.key), ['Second']);
  assert.equal(result.rawFull.filter((row) => row.tag === 'property').length, 1);
  const warnings = [];
  new BatchProcessor({}).verifyRawRemoval(item, result, warnings);
  assert.deepEqual(warnings, [], 'remaining same-named node with new CRC/index is not a failed removal');
  change(checkboxFor(panel, before, properties[0]), false);
  assert.equal(item.removeRaw.size, 0);
});

test('protected Office rows stay locked and select-all stores each removable node only once', async () => {
  const before = await read(fixture());
  const { view, item, panel } = viewFor(before);
  const protectedRows = before.rawFull.filter((row) => row.protected || !row.removable);
  assert.ok(protectedRows.length);
  for (const row of protectedRows) {
    assert.equal(view.rawDeletability(item, row).ok, false);
    assert.notEqual(checkboxFor(panel, before, row).tag, 'input');
  }
  const selectAll = descendants(panel, 'button')[0];
  selectAll.listeners.click();
  selectAll.listeners.click();
  const removable = before.rawFull.filter((row) => row.removable && !row.protected);
  assert.equal(item.removeRaw.size, removable.length);
  assert.deepEqual([...item.removeRaw].map((row) => row.id), removable.map((row) => row.id));
  assert.equal(view.rawDeletability(item, { tag: 'Unsafe', protected: true, removable: true }).ok, false);
  assert.equal(view.rawDeletability(item, { tag: 'Unsafe', removable: false }).ok, false);
});

test('legacy string selections still toggle and keep their existing verification behavior', () => {
  const before = { raw: [{ tag: 'TITLE', value: 'Old' }] };
  const { view, item, panel } = viewFor(before);
  item.removeRaw.add('TITLE');
  view.renderRawDetail(item);
  const checkbox = descendants(panel, 'input').find((node) => node.type === 'checkbox');
  assert.equal(checkbox.checked, true);
  change(checkbox, false);
  assert.equal(item.removeRaw.size, 0);
  change(checkbox, true);
  assert.deepEqual([...item.removeRaw], ['TITLE']);
  const processor = new BatchProcessor({});
  const warnings = [];
  processor.verifyRawRemoval(item, { raw: [{ tag: 'title' }] }, warnings);
  assert.equal(warnings.length, 1);
  const removedWarnings = [];
  processor.verifyRawRemoval(item, { raw: [] }, removedWarnings);
  assert.deepEqual(removedWarnings, []);
});

test('locator verification warns for insufficient occurrence reduction, stale identity and missing evidence', async () => {
  const before = await read(fixture());
  const properties = before.rawFull.filter((row) => row.tag === 'property');
  const item = { readResult: before, removeRaw: new Set(properties) };
  const processor = new BatchProcessor({});
  const warn = (result) => {
    const warnings = [];
    processor.verifyRawRemoval(item, result, warnings);
    return warnings;
  };
  assert.equal(warn({ raw: [], rawFull: before.rawFull.filter((row) => row.id !== properties[0].id) }).length, 1);
  assert.deepEqual(warn({ raw: [], rawFull: before.rawFull.filter((row) => row.tag !== 'property') }), []);
  assert.equal(warn({ raw: [] }).length, 1);
  item.removeRaw = new Set([{ ...properties[0], id: 'stale' }]);
  assert.equal(warn({ rawFull: [] }).length, 1);
});

test('locator occurrence verification keeps parts and namespaces separate and deduplicates selected IDs', () => {
  const selected = { id: 'source', part: 'docProps/core.xml', local: 'shared', namespace: 'urn:a', tag: 'x:shared' };
  const otherPart = { ...selected, id: 'other-part', part: 'docProps/app.xml' };
  const otherNamespace = { ...selected, id: 'other-namespace', namespace: 'urn:b' };
  const item = {
    readResult: { rawFull: [selected, otherPart, otherNamespace] },
    removeRaw: new Set([selected, { ...selected }]),
  };
  const processor = new BatchProcessor({});
  const warnings = [];
  processor.verifyRawRemoval(item, { rawFull: [otherPart, otherNamespace] }, warnings);
  assert.deepEqual(warnings, []);
  processor.verifyRawRemoval(item, { rawFull: [selected] }, warnings);
  assert.equal(warnings.length, 1, 'removing other scopes does not prove the selected node was removed');
});
