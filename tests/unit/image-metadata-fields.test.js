/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import image, {
  buildTagMap, EXPOSURE_FIELDS, exposureFieldForTag, fieldsFor, mapTags, meta, read, write, xmpOnly,
} from '../../assets/js/formats/image.js';
import { collectChanges } from '../../assets/js/editor/editor-changes.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { buildChangePlan } from '../../assets/js/core/change-plan.js';
import { verifyIntegrity } from '../../assets/js/core/integrity.js';
import { buildCleanPayload } from '../../assets/js/core/privacy-categories.js';
import { crossTarget } from '../../assets/js/core/format-map.js';
const detection = { id: 'image', subtype: 'jpeg', label: 'Gambar', ext: 'jpg', mime: 'image/jpeg' };
const options = { extension: 'jpg', subtype: 'jpeg', mime: 'image/jpeg' };
const exposureIds = [
  'iso', 'shutter', 'fNumber', 'focalLength', 'exposureCompensation', 'flash', 'whiteBalance',
];
const newIds = [
  'gpsLatitude', 'gpsLongitude', 'gpsAltitude', 'gpsDate', 'credit', 'source',
  'captionWriter', 'jobTitle', 'copyrightOwner', 'rating', 'label', 'identifier', 'location',
  ...exposureIds,
];
const fixtureIds = newIds.filter((id) => !exposureIds.includes(id));
const rawSubtypes = ['heic', 'heif', 'dng', 'cr2', 'cr3', 'nef', 'arw', 'orf', 'rw2', 'raf'];
function fixtureFile() {
  return new File([readFileSync('tests/fixtures/gps-iptc.jpg')], 'gps-iptc.jpg', { type: 'image/jpeg' });
}
function stateFrom(before, edits = {}) {
  const values = {};
  const originalValues = {};
  for (const field of image.fieldsFor('jpeg')) {
    const original = String(before.fields[field.id] ?? '');
    originalValues[field.id] = original;
    values[field.id] = Object.hasOwn(edits, field.id) ? edits[field.id] : original;
  }
  return {
    adapter: image,
    detection,
    originalValues,
    values,
    removedFields: new Set(),
    customRows: [],
    removedCustom: new Set(),
    rawRemove: new Set(),
    coverAction: 'keep',
    sidecar: null,
    trim: null,
  };
}
function planFor(before, state, name = 'result.jpg') {
  const baseline = createSnapshot({ adapter: image, detection, readResult: before });
  const { payload, errors } = collectChanges(state);
  assert.deepEqual(errors, []);
  const plan = buildChangePlan({ adapter: image, detection, baseline, payload, outputName: name });
  return { baseline, payload, plan };
}
async function roundTrip(plan, name = 'result.jpg') {
  const written = await write(fixtureFile(), plan.payload, options, () => {});
  const after = await read(new File([await written.blob.arrayBuffer()], name, { type: 'image/jpeg' }), options);
  const result = verifyIntegrity(plan, createSnapshot({ adapter: image, detection, readResult: after }));
  return { written, after, result };
}
test('image adapter advertises HEIC and RAW extensions', () => {
  for (const ext of ['heic', 'heif', 'dng', 'cr2', 'cr3', 'nef', 'arw', 'orf', 'rw2', 'raf']) {
    assert.ok(meta.extensions.includes(ext), `missing extension ${ext}`);
  }
  assert.ok(meta.extensions.includes('jpg'));
  assert.ok(meta.extensions.includes('tiff'));
});
test('xmpOnly covers PNG, WebP, HEIC and RAW while JPEG and TIFF keep EXIF', () => {
  for (const subtype of ['png', 'webp', ...rawSubtypes]) {
    assert.equal(xmpOnly(subtype), true, `expected XMP-only for ${subtype}`);
  }
  assert.equal(xmpOnly('HEIC'), true);
  assert.equal(xmpOnly('jpeg'), false);
  assert.equal(xmpOnly('tiff'), false);
  assert.equal(xmpOnly(undefined), false);
});
test('HEIC and RAW fields include camera XMP, GPS/IPTC fields, and no comment', () => {
  for (const subtype of rawSubtypes) {
    const ids = fieldsFor(subtype).map((field) => field.id);
    assert.equal(ids.includes('comment'), false, `${subtype} must not expose comment`);
    assert.ok(newIds.every((id) => ids.includes(id)), `${subtype} missing new fields`);
    const camera = fieldsFor(subtype).find((field) => field.id === 'make');
    assert.equal(camera.native, 'XMP-tiff:Make');
  }
  const jpeg = fieldsFor('jpeg');
  assert.ok(jpeg.some((field) => field.id === 'comment' && field.native === 'EXIF:UserComment'));
  assert.equal(jpeg.find((field) => field.id === 'make').native, 'EXIF:Make');
  assert.equal(fieldsFor('tiff').some((field) => field.id === 'comment'), true);
  assert.equal(fieldsFor('png').some((field) => field.id === 'comment'), false);
  assert.equal(fieldsFor('webp').some((field) => field.id === 'comment'), false);
});
test('buildTagMap writes GPS as degree/minute/second plus references', () => {
  const tags = buildTagMap({
    set: { gpsLatitude: '-6.2088', gpsLongitude: '106.8456', gpsAltitude: '12.5', gpsDate: '2026-02-03' },
    remove: [],
  }, 'jpeg');
  assert.equal(tags['GPS:GPSLatitude'], '6 deg 12\' 31.68"');
  assert.equal(tags['GPS:GPSLatitudeRef'], 'S');
  assert.equal(tags['GPS:GPSLongitude'], '106 deg 50\' 44.16"');
  assert.equal(tags['GPS:GPSLongitudeRef'], 'E');
  assert.equal(tags['GPS:GPSAltitude'], '12.5');
  assert.equal(tags['GPS:GPSDateStamp'], '2026:02:03');
  const clean = buildTagMap({
    set: { gpsLatitude: '6.3', gpsLongitude: '-106.9' },
    remove: [],
  }, 'heic');
  assert.match(clean['XMP-exif:GPSLatitude'], /N$/);
  assert.match(clean['XMP-exif:GPSLongitude'], /W$/);
  assert.equal(Object.keys(clean).some((key) => key.startsWith('GPS:')), false);
});
test('buildTagMap writes IPTC/XMP fields and RAW writes stay XMP-only', () => {
  const tags = buildTagMap({
    set: {
      credit: 'Kredit baru', source: 'Sumber baru', captionWriter: 'Penulis baru',
      jobTitle: 'Jabatan baru', copyrightOwner: 'Pemilik baru', rating: '5',
      label: 'Baru', identifier: 'id-baru', location: 'Bandung',
    },
    remove: [],
  }, 'cr3');
  assert.equal(tags['XMP-photoshop:Credit'], 'Kredit baru');
  assert.equal(tags['XMP-iptcCore:Source'], 'Sumber baru');
  assert.equal(tags['XMP-photoshop:CaptionWriter'], 'Penulis baru');
  assert.equal(tags['XMP-iptcCore:AuthorsPosition'], 'Jabatan baru');
  assert.equal(tags['XMP-iptcExt:CopyrightOwner'], 'Pemilik baru');
  assert.equal(tags['Xmp.xmp.Rating'], '5');
  assert.equal(tags['Xmp.xmp.Label'], 'Baru');
  assert.equal(tags['XMP-dc:Identifier'], 'id-baru');
  assert.equal(tags['XMP-iptcCore:Location'], 'Bandung');
  assert.equal(Object.keys(tags).some((key) => key.startsWith('EXIF:')), false);
});
test('mapTags reads GPS decimal degrees with and without reference tags', () => {
  const fields = mapTags({
    'GPS:GPSLatitude': "6 deg 12' 34.00\"",
    'GPS:GPSLatitudeRef': 'South',
    'GPS:GPSLongitude': "106 deg 45' 0.00\"",
    'GPS:GPSLongitudeRef': 'East',
    'GPS:GPSAltitude': '12 m',
    'GPS:GPSDateStamp': '2026:01:02',
  }, 'jpeg');
  assert.equal(fields.gpsLatitude, '-6.209444');
  assert.equal(fields.gpsLongitude, '106.75');
  assert.equal(fields.gpsAltitude, '12');
  assert.equal(fields.gpsDate, '2026-01-02');
  const clean = mapTags({
    'GPS:GPSLatitude': '6.2088',
    'GPS:GPSLongitude': '-106.8456',
  }, 'jpeg');
  assert.equal(clean.gpsLatitude, '6.2088');
  assert.equal(clean.gpsLongitude, '-106.8456');
});
test('format map keeps creator/date and exposes the new image field targets', () => {
  assert.equal(crossTarget('image', 'artist'), 'creator');
  assert.equal(crossTarget('image', 'date'), 'date');
  assert.equal(crossTarget('image', 'gpsDate'), 'gpsDate');
  assert.equal(crossTarget('image', 'captionWriter'), 'captionWriter');
  assert.equal(crossTarget('image', 'copyrightOwner'), 'copyrightOwner');
});
test('read → collectChanges → buildChangePlan → write → re-read keeps integrity ok for new fields', async () => {
  const before = await read(fixtureFile(), options);
  for (const id of fixtureIds) assert.ok(String(before.fields[id]).length > 0, `${id} missing from fixture`);
  const edits = {
    gpsLatitude: '-6.3',
    gpsLongitude: '106.9',
    gpsAltitude: '15',
    gpsDate: '2026-02-03',
    credit: 'Kredit baru',
    source: 'Sumber baru',
    captionWriter: 'Penulis baru',
    jobTitle: 'Jabatan baru',
    copyrightOwner: 'Pemilik baru',
    rating: '5',
    label: 'Baru',
    identifier: 'id-baru',
    location: 'Bandung',
  };
  const { payload, plan } = planFor(before, stateFrom(before, edits));
  for (const id of fixtureIds) assert.ok(Object.hasOwn(payload.set, id), `${id} not collected`);
  assert.deepEqual(payload.remove, []);
  const { written, after, result } = await roundTrip(plan);
  assert.deepEqual(written.warnings, []);
  for (const [id, value] of Object.entries(edits)) {
    assert.equal(after.fields[id], value, `${id} did not round-trip`);
  }
  assert.equal(result.status, 'ok', JSON.stringify(result.findings));
  assert.equal(result.findings.length, 0);
});
test('GPS edit merged with a clean-location payload removes GPS once without conflict', async () => {
  const before = await read(fixtureFile(), options);
  const baseline = createSnapshot({ adapter: image, detection, readResult: before });
  const cleaning = buildCleanPayload(baseline, ['location']);
  assert.ok(cleaning.remove.includes('gpsLatitude'));
  assert.ok(cleaning.rawRemove.some((tag) => /^GPS:/.test(tag)));
  const state = stateFrom(before, { gpsLatitude: '-7.1' });
  for (const id of cleaning.remove) {
    state.removedFields.add(id);
    delete state.values[id];
  }
  for (const tag of cleaning.rawRemove) state.rawRemove.add(tag);
  const { payload, plan } = planFor(before, state, 'clean.jpg');
  assert.equal(Object.hasOwn(payload.set, 'gpsLatitude'), false);
  assert.ok(payload.remove.includes('gpsLatitude'));
  const targets = plan.operations.map((op) => `${op.kind}:${op.id || op.tag || op.key}`);
  assert.equal(new Set(targets).size, targets.length);
  const { after, result } = await roundTrip(plan, 'clean.jpg');
  for (const id of cleaning.remove) assert.equal(after.fields[id], '', `${id} still present`);
  assert.equal(result.status, 'ok', JSON.stringify(result.findings));
});
test('camera exposure fields are present, read-only and unlockable', () => {
  const prefixes = { jpeg: 'EXIF:', tiff: 'EXIF:', png: 'XMP-exif:', cr3: 'XMP-exif:' };
  for (const [subtype, prefix] of Object.entries(prefixes)) {
    const list = fieldsFor(subtype);
    for (const id of exposureIds) {
      const field = list.find((item) => item.id === id);
      assert.ok(field, `${subtype} missing ${id}`);
      assert.equal(field.section, 'kamera');
      assert.equal(field.readOnly, true, `${id} must be read-only`);
      assert.equal(field.unlockable, true, `${id} must be unlockable`);
      assert.equal(field.type, 'text');
      assert.ok(field.native.startsWith(prefix), `${subtype}/${id} native=${field.native}`);
      assert.equal(typeof field.normalize, 'function');
      assert.equal(typeof field.parse, 'function');
    }
  }
  assert.deepEqual(EXPOSURE_FIELDS.map((field) => field.id), exposureIds);
});
test('mapTags renders specimen camera tags with the same canonical normalize values', () => {
  const specimen = {
    iso: 'ISO 400',
    shutter: '1/125',
    fNumber: '2.8',
    focalLength: '50 mm',
    exposureCompensation: '-0.7',
    flash: 1,
    whiteBalance: 'Manual',
  };
  const tags = Object.fromEntries(
    EXPOSURE_FIELDS.map((field) => [field.native, specimen[field.id]]),
  );
  const mapped = mapTags(tags, 'jpeg');
  for (const field of EXPOSURE_FIELDS) {
    assert.equal(mapped[field.id], field.normalize(specimen[field.id]), `${field.id} canonical`);
  }
  assert.equal(mapped.iso, '400');
  assert.equal(mapped.shutter, '1/125');
  assert.equal(mapped.fNumber, 'f/2.8');
  assert.equal(mapped.focalLength, '50 mm');
  assert.equal(mapped.exposureCompensation, '-0.7 EV');
  assert.equal(mapped.flash, 'Flash menyala');
  assert.equal(mapped.whiteBalance, 'Manual');
  const other = mapTags({
    'EXIF:ISO': 800,
    'EXIF:ExposureTime': '2',
    'EXIF:Flash': '99',
    'EXIF:WhiteBalance': '7',
    'XMP-exif:Flash': 65,
  }, 'jpeg');
  assert.equal(other.iso, '800');
  assert.equal(other.shutter, '2 s');
  assert.equal(other.flash, 'Kode: 99');
  assert.equal(other.whiteBalance, 'Kode: 7');
  const xmp = mapTags({
    'XMP-exif:ISO': 400,
    'XMP-exif:Flash': 65,
    'XMP-exif:WhiteBalance': 0,
    'XMP-exif:ExposureCompensation': '+0.3 EV',
  }, 'png');
  assert.equal(xmp.iso, '400');
  assert.equal(xmp.flash, 'Flash menyala, red-eye');
  assert.equal(xmp.whiteBalance, 'Auto');
  assert.equal(xmp.exposureCompensation, '+0.3 EV');
});
test('buildTagMap writes exposure tags only for set ids and keeps xmp-only images XMP-only', () => {
  const set = {
    iso: '400',
    shutter: '1/125',
    fNumber: 'f/2.8',
    focalLength: '50 mm',
    exposureCompensation: '+0.3 EV',
    flash: 'Flash menyala, red-eye',
    whiteBalance: 'Auto',
  };
  const jpeg = buildTagMap({ set, remove: [] }, 'jpeg');
  assert.equal(jpeg['EXIF:ISO'], '400');
  assert.equal(jpeg['EXIF:ExposureTime'], '0.008');
  assert.equal(jpeg['EXIF:FNumber'], '2.8');
  assert.equal(jpeg['EXIF:FocalLength'], '50');
  assert.equal(jpeg['EXIF:ExposureCompensation'], '0.3');
  assert.equal(jpeg['EXIF:Flash#'], '65');
  assert.equal(jpeg['EXIF:WhiteBalance#'], '0');
  assert.equal(buildTagMap({ set, remove: [] }, 'tiff')['EXIF:ISO'], '400');
  const xmp = buildTagMap({ set, remove: [] }, 'png');
  assert.equal(xmp['XMP-exif:ISO'], '400');
  assert.equal(xmp['XMP-exif:FlashFired#'], '1');
  assert.equal(xmp['XMP-exif:FlashRedEyeMode#'], '1');
  assert.equal(xmp['XMP-exif:WhiteBalance#'], '0');
  assert.equal(Object.keys(xmp).some((key) => /^(EXIF|ExifIFD|GPS|IFD0):/.test(key)), false);
  const untouched = buildTagMap({ set: {}, remove: [] }, 'jpeg');
  assert.deepEqual(Object.keys(untouched), []);
  const partial = buildTagMap({ set: { iso: '400' }, remove: [] }, 'jpeg');
  assert.deepEqual(Object.keys(partial), ['EXIF:ISO']);
});
test('canonical camera values round-trip without verify warnings', async () => {
  const set = {
    iso: '400',
    shutter: '1/125',
    fNumber: 'f/2.8',
    focalLength: '50 mm',
    exposureCompensation: '+0.3 EV',
    flash: 'Flash menyala, red-eye',
    whiteBalance: 'Auto',
  };
  const pure = mapTags(Object.fromEntries(Object.entries(buildTagMap({ set, remove: [] }, 'jpeg')).map(([key, value]) => [key.replace(/#$/, ''), value])), 'jpeg');
  for (const [id, value] of Object.entries(set)) {
    assert.equal(pure[id], value, `${id} canonical round-trip`);
    assert.equal(EXPOSURE_FIELDS.find((field) => field.id === id).normalize(value), value, `${id} idempotent`);
  }
  const engineSet = {
    iso: '400',
    shutter: '1/125',
    fNumber: 'f/2.8',
    focalLength: '50 mm',
    exposureCompensation: '+0.3 EV',
    flash: 'Flash menyala, red-eye',
    whiteBalance: 'Auto',
  };
  const written = await write(fixtureFile(), { set: engineSet, remove: [] }, options, () => {});
  assert.deepEqual(written.warnings.filter((warning) => !/kamera/i.test(warning)), []);
  const after = await read(
    new File([await written.blob.arrayBuffer()], 'result.jpg', { type: 'image/jpeg' }),
    options,
  );
  for (const [id, value] of Object.entries(engineSet)) assert.equal(after.fields[id], value, `${id} engine round-trip`);
});
test('exposureFieldForTag resolves every camera alias case-insensitively', () => {
  const aliases = {
    iso: ['EXIF:ISO', 'ExifIFD:ISO', 'XMP-exif:ISO'],
    shutter: ['EXIF:ExposureTime', 'ExifIFD:ExposureTime', 'XMP-exif:ExposureTime'],
    fNumber: ['EXIF:FNumber', 'ExifIFD:FNumber', 'XMP-exif:FNumber'],
    focalLength: ['EXIF:FocalLength', 'ExifIFD:FocalLength', 'XMP-exif:FocalLength'],
    exposureCompensation: ['EXIF:ExposureCompensation', 'ExifIFD:ExposureCompensation', 'XMP-exif:ExposureCompensation'],
    flash: ['EXIF:Flash', 'ExifIFD:Flash', 'XMP-exif:Flash'],
    whiteBalance: ['EXIF:WhiteBalance', 'ExifIFD:WhiteBalance', 'XMP-exif:WhiteBalance'],
  };
  for (const [id, names] of Object.entries(aliases)) {
    for (const name of names) {
      assert.equal(exposureFieldForTag(name), id);
      assert.equal(exposureFieldForTag(name.toLowerCase()), id);
      assert.equal(exposureFieldForTag(name.toUpperCase()), id);
      assert.equal(exposureFieldForTag(`  ${name}  `), id);
    }
  }
  assert.equal(exposureFieldForTag('EXIF:Make'), null);
  assert.equal(exposureFieldForTag(''), null);
  assert.equal(exposureFieldForTag(undefined), null);
});
test('write warns when camera exposure data is written manually', async () => {
  const written = await write(fixtureFile(), { set: { iso: '400' }, remove: [] }, options, () => {});
  assert.equal(written.warnings.length, 1);
  assert.match(written.warnings[0], /kamera/i);
  const clean = await write(fixtureFile(), { set: { title: 'Judul baru' }, remove: [] }, options, () => {});
  assert.deepEqual(clean.warnings, []);
});
test('numeric camera input rejects malformed, negative, zero and unsupported values', () => {
  const invalid = {
    iso: ['abc400', '-400', '4.5', '0', '65536', '400x'],
    shutter: ['abc1/125', '-1/125', '1/0', '0', '-2 s', '1/125junk'],
    fNumber: ['f/-2.8', 'abc2.8', 'f/0', '2.8junk'],
    focalLength: ['-50 mm', '0 mm', 'abc50', '50 mm junk'],
    exposureCompensation: ['abc0.3', '0.3 EV junk', '1/0 EV'],
    flash: ['-1', 'Kode: 65536', 'junk65'],
    whiteBalance: ['-1', 'Kode: 65536', 'junk1'],
  };
  for (const [id, values] of Object.entries(invalid)) {
    for (const value of values) {
      assert.throws(() => buildTagMap({ set: { [id]: value } }, 'jpeg'), { code: 'INVALID_EXPOSURE' }, `${id}: ${value}`);
    }
  }
  assert.throws(() => buildTagMap({ set: { flash: 'Kode: 128' } }, 'png'), { code: 'INVALID_EXPOSURE' });
});
test('flash labels follow ExifTool bit definitions and flattened XMP tags identify flash', () => {
  const normalize = EXPOSURE_FIELDS.find((field) => field.id === 'flash').normalize;
  for (const code of [8, 9, 16, 24, 25]) assert.doesNotMatch(normalize(code), /red-eye/);
  assert.match(normalize(8), /Wajib/);
  assert.match(normalize(16), /Dinonaktifkan/);
  assert.match(normalize(24), /Auto/);
  assert.equal(normalize(65), 'Flash menyala, red-eye');
  assert.equal(normalize('Unknown (0x63)'), 'Kode: 99');
  for (const name of ['FlashFired', 'FlashReturn', 'FlashMode', 'FlashFunction', 'FlashRedEyeMode']) {
    assert.equal(exposureFieldForTag(`XMP-exif:${name}`), 'flash');
  }
});
test('all seven fields physically round-trip JPEG, PNG and WebP including flash structure and unknown enums', async () => {
  for (const extension of ['jpg', 'png', 'webp']) {
    const subtype = extension === 'jpg' ? 'jpeg' : extension;
    const opts = { extension, subtype, mime: `image/${subtype}` };
    const file = () => new File([readFileSync(`tests/fixtures/pattern.${extension}`)], `pattern.${extension}`, { type: opts.mime });
    for (const [flash, whiteBalance, shutter, compensation] of [
      ['Flash menyala, red-eye', 'Manual', '1/125', '+0.333333333 EV'],
      ['Auto, flash menyala', 'Auto', '2 s', '-0.125 EV'],
      ['Kode: 99', 'Kode: 7', '1/3', '+0.3 EV'],
      ['Wajib menyala, pantulan tidak terdeteksi', 'Auto', '1/250', '+0 EV'],
      ['Dinonaktifkan, tidak menyala', 'Manual', '1/60', '-0.333333333 EV'],
      ['Auto, flash menyala, red-eye, pantulan terdeteksi', 'Auto', '1/1000', '+0.125 EV'],
    ]) {
      const set = { iso: '400', shutter, fNumber: 'f/2.8', focalLength: '50 mm', exposureCompensation: compensation, flash, whiteBalance };
      const written = await write(file(), { set }, opts);
      assert.deepEqual(written.warnings, ['Data kamera ditulis manual, bukan data asli kamera.'], `${subtype} verify`);
      const after = await read(new File([await written.blob.arrayBuffer()], `result.${extension}`, { type: opts.mime }), opts);
      for (const [id, value] of Object.entries(set)) assert.equal(after.fields[id], value, `${subtype}/${id}`);
      if (subtype !== 'jpeg') {
        const raw = new Map(after.raw.map((row) => [row.tag, row.value]));
        assert.ok(raw.has('XMP-exif:FlashFired'));
        assert.ok(raw.has('XMP-exif:FlashMode'));
        assert.ok(raw.has('XMP-exif:FlashReturn'));
        assert.ok(raw.has('XMP-exif:FlashFunction'));
        assert.ok(raw.has('XMP-exif:FlashRedEyeMode'));
        assert.equal([...raw.keys()].some((tag) => /^(EXIF|ExifIFD):(?:ISO|ExposureTime|FNumber|FocalLength|ExposureCompensation|Flash|WhiteBalance)$/.test(tag)), false);
      }
      const cleared = await write(new File([await written.blob.arrayBuffer()], `result.${extension}`, { type: opts.mime }), { remove: exposureIds }, opts);
      assert.deepEqual(cleared.warnings, []);
      for (const id of exposureIds) assert.equal(cleared.fields[id], '', `${subtype}/${id} removed`);
    }
  }
});
