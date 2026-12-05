/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, strToU8, unzipSync, zipSync } from '../../assets/vendor/fflate.mjs';
import office, { read, write } from '../../assets/js/formats/office.js';
import { NS, parseXml } from '../../assets/js/core/office-xml.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { buildChangePlan } from '../../assets/js/core/change-plan.js';
import { collectChanges } from '../../assets/js/editor/editor-changes.js';

function fixture(extra = {}) {
  const parts = {
    '[Content_Types].xml': `<Types xmlns="${NS.ct}"><Default Extension="xml" ContentType="application/xml"/>`
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': `<Relationships xmlns="${NS.rels}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': `<w:document xmlns:w="${NS.w}"><w:body/></w:document>`,
    'docProps/core.xml': `<cp:coreProperties xmlns:cp="${NS.cp}" xmlns:dc="${NS.dc}" xmlns:x="urn:test">`
      + '<dc:title>Title</dc:title><dc:subject/><x:shared flag="A &amp; B">Core</x:shared></cp:coreProperties>',
    'docProps/app.xml': `<Properties xmlns="${NS.ep}" xmlns:x="urn:test"><x:shared>App</x:shared><Company>ACME</Company></Properties>`,
    'docProps/custom.xml': `<Properties xmlns="${NS.custom}" xmlns:vt="${NS.vt}"><property pid="2" name="Code"><vt:lpwstr>ABC</vt:lpwstr></property></Properties>`,
    'xl/_rels/extra.xml.rels': `<Relationships xmlns="${NS.rels}"><Relationship Id="rId2" Type="urn:test" Target="sheet.xml"/></Relationships>`,
    ...extra,
  };
  return new File([zipSync(Object.fromEntries(Object.entries(parts).map(([key, value]) => [key, strToU8(value)])))], 'input.docx');
}
const findRow = (result, part, tag) => result.rawFull.find((row) => row.part === part && row.tag === tag && row.kind !== 'zip-entry');
async function outputParts(result) {
  return unzipSync(new Uint8Array(await result.blob.arrayBuffer()));
}

test('rawFull includes empty metadata, namespaces, custom, relationships, types and byte-free ZIP inventory', async () => {
  const file = fixture();
  const result = await read(file);
  assert.ok(result.rawFull.length > result.raw.length);
  assert.equal(new Set(result.rawFull.map((row) => row.id)).size, result.rawFull.length);
  for (const row of result.rawFull) {
    for (const key of ['id', 'group', 'tag', 'value', 'native', 'path', 'kind', 'attributes', 'editable', 'removable', 'protected', 'reason']) {
      assert.ok(key in row, key);
    }
  }
  const subject = findRow(result, 'docProps/core.xml', 'dc:subject');
  assert.equal(subject.value, '');
  assert.equal(subject.editable, 'field:subject');
  assert.equal(subject.namespace, NS.dc);
  assert.equal(subject.index, 2);
  assert.ok(subject.path.endsWith('/dc:subject[1]'));
  assert.equal(findRow(result, 'docProps/core.xml', 'x:shared').attributes.flag, 'A & B');
  assert.equal(findRow(result, 'docProps/custom.xml', 'property').editable, 'custom:Code');
  assert.equal(findRow(result, 'docProps/custom.xml', 'property').value, 'ABC');
  assert.equal(findRow(result, 'docProps/custom.xml', 'vt:lpwstr').removable, false);
  assert.equal(findRow(result, 'docProps/custom.xml', 'vt:lpwstr').editable, null);
  assert.equal(findRow(result, 'xl/_rels/extra.xml.rels', 'Relationship').attributes.Target, 'sheet.xml');
  assert.equal(findRow(result, '_rels/.rels', 'Relationship').protected, true);
  assert.equal(findRow(result, '[Content_Types].xml', 'Override').removable, false);
  const inventory = result.rawFull.filter((row) => row.kind === 'zip-entry');
  assert.equal(inventory.length, result.info.entryCount);
  assert.ok(inventory.every((row) => row.protected && !row.removable && row.reason && !('data' in row.attributes)));
  assert.deepEqual(Object.keys(inventory[0].attributes), ['name', 'method', 'compressedSize', 'uncompressedSize', 'crc32', 'flags']);
  assert.equal(result.rawFull.find((row) => row.tag === 'FileSize').value, file.size);
  assert.equal(result.rawFull.find((row) => row.tag === 'FileType').value, 'DOCX');
  assert.ok(!result.raw.some((row) => row.tag === 'dc:subject' || row.group === 'ZIP'));
  const snapshot = createSnapshot({ adapter: office, readResult: result });
  assert.ok(!snapshot.raw.some((row) => row.group === 'ZIP' || row.tag === 'Relationship'));
  assert.equal(snapshot.rawFull, undefined);
});

test('locator removes only the exact source node and keeps same-named nodes in other parts', async () => {
  const file = fixture();
  const before = await read(file);
  const locator = findRow(before, 'docProps/core.xml', 'x:shared');
  const result = await write(file, { rawRemove: [locator, { ...locator }] });
  assert.equal(findRow(result, 'docProps/core.xml', 'x:shared'), undefined);
  assert.equal(findRow(result, 'docProps/app.xml', 'x:shared').value, 'App');
  const parts = await outputParts(result);
  assert.deepEqual(parts['word/document.xml'], unzipSync(new Uint8Array(await file.arrayBuffer()))['word/document.xml']);
});

test('multiple locators remove nodes in descending index order including native custom properties', async () => {
  const file = fixture();
  const before = await read(file);
  const result = await write(file, { rawRemove: [
    findRow(before, 'docProps/core.xml', 'dc:title'),
    findRow(before, 'docProps/core.xml', 'x:shared'),
    findRow(before, 'docProps/custom.xml', 'property'),
  ] });
  assert.equal(result.fields.title, '');
  assert.ok(!result.custom.some((row) => row.key === 'Code'));
  assert.equal(findRow(result, 'docProps/core.xml', 'x:shared'), undefined);
});

test('stale, forged and structural locators are rejected with warnings without changing bytes', async () => {
  const file = fixture();
  const before = await read(file);
  const locator = findRow(before, 'docProps/core.xml', 'x:shared');
  const changed = fixture({ 'docProps/core.xml': `<cp:coreProperties xmlns:cp="${NS.cp}" xmlns:x="urn:test"><x:shared>New</x:shared></cp:coreProperties>` });
  const stale = await write(changed, { rawRemove: [locator] });
  assert.ok(stale.warnings.some((warning) => warning.includes('sumber terkini')));
  assert.deepEqual(new Uint8Array(await stale.blob.arrayBuffer()), new Uint8Array(await changed.arrayBuffer()));
  const rejected = await write(file, { rawRemove: [
    { ...locator, namespace: 'urn:forged' },
    findRow(before, '_rels/.rels', 'Relationship'),
    findRow(before, '[Content_Types].xml', 'Override'),
    before.rawFull.find((row) => row.id === 'zip:word/document.xml'),
  ] });
  assert.ok(rejected.warnings.some((warning) => warning.includes('dilindungi')));
  assert.deepEqual(new Uint8Array(await rejected.blob.arrayBuffer()), new Uint8Array(await file.arrayBuffer()));
});

test('legacy string removals still work but cannot delete package entries or metadata roots', async () => {
  const file = fixture({
    '_xmlsignatures/sig1.xml': '<Signature/>', 'word/vbaProject.bin': 'VBA',
    'ppt/slides/slide1.xml': '<slide/>', 'META-INF/manifest.xml': '<manifest/>',
  });
  const result = await write(file, { rawRemove: [
    'x:shared', 'Company', '_rels/.rels', '[Content_Types].xml', 'word/document.xml',
    'docProps/custom.xml', '_xmlsignatures/sig1.xml', 'word/vbaProject.bin',
    'ppt/slides/slide1.xml', 'META-INF/manifest.xml', 'cp:coreProperties',
  ] });
  assert.equal(result.fields.company, '');
  assert.ok(!result.raw.some((row) => row.tag === 'x:shared'));
  assert.equal(result.custom[0].key, 'Code');
  const original = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const after = await outputParts(result);
  for (const name of Object.keys(original).filter((name) => !name.startsWith('docProps/'))) {
    assert.deepEqual(after[name], original[name], name);
  }
  assert.ok(strFromU8(after['docProps/core.xml']).includes('coreProperties'));
});

test('review and editor preserve locator objects and deduplicate by identity without altering string payloads', async () => {
  const result = await read(fixture());
  const locator = findRow(result, 'docProps/core.xml', 'x:shared');
  const adapter = { meta: { id: 'office' }, fields: [] };
  const baseline = createSnapshot({ adapter, readResult: result });
  const plan = buildChangePlan({ adapter, baseline, payload: { rawRemove: [locator, { ...locator }, 'Company', 'company'] } });
  assert.deepEqual(plan.payload.rawRemove, [locator, 'Company']);
  assert.ok(plan.operations.every((op) => op.kind === 'raw' && op.action === 'remove'));
  const empty = buildChangePlan({ adapter, payload: { rawRemove: [findRow(result, 'docProps/core.xml', 'dc:subject')] } });
  assert.equal(empty.operations.length, 1);
  const state = {
    adapter, detection: { subtype: 'docx' }, originalValues: {}, values: {}, removedFields: new Set(),
    customRows: [], removedCustom: new Set(), coverAction: 'keep', sidecar: null, trim: null,
    rawRemove: new Set([locator, { ...locator }, 'Company', 'company']),
  };
  assert.deepEqual(collectChanges(state).payload.rawRemove, [locator, 'Company']);
});

test('ODF user-defined properties expose editable identity and protected mimetype/manifest inventory', async () => {
  const source = new File([zipSync({
    mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
    'content.xml': strToU8(`<office:document-content xmlns:office="${NS.office}"/>`),
    'META-INF/manifest.xml': strToU8(`<manifest:manifest xmlns:manifest="${NS.manifest}"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/></manifest:manifest>`),
    'meta.xml': strToU8(`<office:document-meta xmlns:office="${NS.office}" xmlns:meta="${NS.meta}"><office:meta><meta:user-defined meta:name="Empty"/><meta:user-defined meta:name="Code">ABC</meta:user-defined></office:meta></office:document-meta>`),
  })], 'input.odt');
  const before = await read(source);
  const custom = before.rawFull.filter((row) => row.tag === 'meta:user-defined');
  assert.deepEqual(custom.map((row) => row.editable), ['custom:Empty', 'custom:Code']);
  assert.ok(custom.every((row) => row.removable));
  const result = await write(source, { rawRemove: [custom[1], 'mimetype', 'META-INF/manifest.xml'] });
  assert.deepEqual(result.custom, []);
  assert.equal(result.rawFull.filter((row) => row.tag === 'meta:user-defined').length, 1);
  assert.ok(result.rawFull.filter((row) => ['mimetype', 'META-INF/manifest.xml'].includes(row.part)).every((row) => row.protected && !row.removable));
});

function customFixture(body) {
  return fixture({ 'docProps/custom.xml': `<Properties xmlns="${NS.custom}" xmlns:vt="${NS.vt}">${body}</Properties>` });
}
function odfFixture(meta) {
  return new File([zipSync({
    mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
    'content.xml': strToU8(`<office:document-content xmlns:office="${NS.office}"/>`),
    'META-INF/manifest.xml': strToU8(`<manifest:manifest xmlns:manifest="${NS.manifest}"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/></manifest:manifest>`),
    'meta.xml': strToU8(meta),
  })], 'typed.odt');
}

test('OOXML integer and boolean custom edits validate and retain requested values, native types and attributes', async () => {
  const source = customFixture('<property pid="2" name="Count" fmtid="keep"><vt:i4>42</vt:i4></property>'
    + '<property pid="3" name="Enabled"><vt:bool>true</vt:bool></property>');
  for (const value of ['text', '1.5', '2147483648', '-2147483649', 'Infinity', '']) {
    await assert.rejects(() => write(source, { custom: [{ key: 'Count', value }] }), { code: 'INVALID_CUSTOM_VALUE' });
  }
  await assert.rejects(() => write(source, { custom: [{ key: 'Enabled', value: 'yes' }] }), { code: 'INVALID_CUSTOM_VALUE' });
  const result = await write(source, { custom: [{ key: 'Count', value: '+0043' }, { key: 'Enabled', value: '0' }] });
  const xml = strFromU8((await outputParts(result))['docProps/custom.xml']);
  assert.match(xml, /pid="2" name="Count" fmtid="keep"><vt:i4>\+0043<\/vt:i4>/);
  assert.match(xml, /<vt:bool>0<\/vt:bool>/);
  assert.equal(result.custom.find((row) => row.key === 'Count').value, '+0043');
  assert.equal(result.custom.find((row) => row.key === 'Enabled').value, '0');
});

test('complex and unsupported custom types are display-only, rejected on direct edits, and preserved on unrelated writes', async () => {
  const body = '<property pid="2" name="List"><vt:vector size="1" baseType="lpwstr"><vt:lpwstr>Keep</vt:lpwstr></vt:vector></property>'
    + '<property pid="3" name="Binary"><vt:blob>QUJD</vt:blob></property>'
    + '<property pid="4" name="When"><vt:filetime>2026-01-01T00:00:00Z</vt:filetime></property>';
  const source = customFixture(body);
  const before = await read(source);
  for (const key of ['List', 'Binary', 'When']) {
    assert.ok(!before.custom.some((row) => row.key === key));
    const row = before.rawFull.find((row) => row.part === 'docProps/custom.xml' && row.attributes.name === key);
    assert.equal(row.editable, null);
    assert.equal(row.removable, true);
    assert.ok(row.reason);
    await assert.rejects(() => write(source, { custom: [{ key, value: 'replace' }] }), { code: 'UNSUPPORTED_CUSTOM_TYPE' });
  }
  const result = await write(source, { set: { title: 'New' } });
  assert.equal(strFromU8((await outputParts(result))['docProps/custom.xml']), `<Properties xmlns="${NS.custom}" xmlns:vt="${NS.vt}">${body}</Properties>`);
});

test('ODF creation places multiple custom properties inside office:meta with namespace aliases and missing containers', async () => {
  for (const body of ['<o:meta/>', '', '<o:meta></o:meta>']) {
    const source = odfFixture(`<o:document-meta xmlns:o="${NS.office}" xmlns:m="${NS.meta}">${body}</o:document-meta>`);
    const result = await write(source, { custom: [{ key: 'Code', value: 'A & B' }, { key: 'Other', value: 'Second' }] });
    const doc = parseXml(strFromU8((await outputParts(result))['meta.xml']));
    const nodes = doc.findAll(NS.meta, 'user-defined');
    assert.equal(nodes.length, 2);
    assert.ok(nodes.every((node) => node.parent.uri === NS.office && node.parent.local === 'meta' && node.parent.parent === doc.root));
    assert.ok(result.custom.some((row) => row.key === 'Code' && row.value === 'A & B'));
  }
});

test('ODF typed custom edits validate boolean, float and date while preserving their attributes', async () => {
  const source = odfFixture(`<office:document-meta xmlns:office="${NS.office}" xmlns:meta="${NS.meta}"><office:meta>`
    + '<meta:user-defined meta:name="Enabled" meta:value-type="boolean">true</meta:user-defined>'
    + '<meta:user-defined meta:name="Amount" meta:value-type="float" keep="yes">1.5</meta:user-defined>'
    + '<meta:user-defined meta:name="When" meta:value-type="date">2024-02-29</meta:user-defined>'
    + '<meta:user-defined meta:name="Duration" meta:value-type="time">PT1H</meta:user-defined>'
    + '<meta:user-defined meta:name="Complex" xmlns:x="urn:test"><x:keep>Nested</x:keep></meta:user-defined>'
    + '</office:meta></office:document-meta>');
  for (const [key, value] of [['Enabled', 'yes'], ['Amount', 'NaN'], ['Amount', '1e999'], ['When', '2025-02-29'], ['When', '2026-01-01T25:00:00Z']]) {
    await assert.rejects(() => write(source, { custom: [{ key, value }] }), { code: 'INVALID_CUSTOM_VALUE' });
  }
  await assert.rejects(() => write(source, { custom: [{ key: 'Duration', value: 'PT2H' }] }), { code: 'UNSUPPORTED_CUSTOM_TYPE' });
  const before = await read(source);
  assert.ok(!before.custom.some((row) => row.key === 'Duration'));
  assert.ok(!before.custom.some((row) => row.key === 'Complex' || row.key === 'x:keep'));
  assert.equal(before.rawFull.find((row) => row.attributes['meta:name'] === 'Complex').editable, null);
  await assert.rejects(() => write(source, { custom: [{ key: 'Complex', value: 'flatten' }] }), { code: 'UNSUPPORTED_CUSTOM_TYPE' });
  const result = await write(source, { custom: [
    { key: 'Enabled', value: '1' }, { key: 'Amount', value: '+2.5e1' }, { key: 'When', value: '2028-02-29T12:30:00Z' },
  ] });
  const xml = strFromU8((await outputParts(result))['meta.xml']);
  assert.match(xml, /meta:value-type="boolean">1</);
  assert.match(xml, /meta:value-type="float" keep="yes">\+2.5e1</);
  assert.match(xml, /meta:value-type="date">2028-02-29T12:30:00Z</);
  assert.match(xml, /meta:value-type="time">PT1H</);
  assert.match(xml, /<x:keep>Nested<\/x:keep>/);
});

test('rawFull decodes XML text and attributes once and leaves CDATA literal', async () => {
  const source = fixture({ 'docProps/core.xml': `<cp:coreProperties xmlns:cp="${NS.cp}" xmlns:x="urn:test">`
    + '<x:literal flag="&amp;amp;">&amp;amp;<![CDATA[&amp;]]></x:literal></cp:coreProperties>' });
  const result = await read(source);
  const row = findRow(result, 'docProps/core.xml', 'x:literal');
  assert.deepEqual(result.custom, [{ key: 'Code', value: 'ABC' }], 'only native custom properties belong in the custom editor');
  assert.equal(row.value, '&amp;&amp;');
  assert.equal(row.attributes.flag, '&amp;');
});
