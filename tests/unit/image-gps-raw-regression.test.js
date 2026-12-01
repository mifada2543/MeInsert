/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTagMap, mapTags, read, write } from '../../assets/js/formats/image.js';
import { writeTags, readTags } from '../../assets/js/engines/exiftool.js';
import { t } from '../../assets/js/i18n/index.js';
import { collectChanges } from '../../assets/js/editor/editor-changes.js';

function fixture(ext = 'jpg') {
  return new File([readFileSync(`tests/fixtures/pattern.${ext}`)], `pattern.${ext}`);
}
const jpeg = { extension: 'jpg', subtype: 'jpeg', mime: 'image/jpeg' };
const png = { extension: 'png', subtype: 'png', mime: 'image/png' };

test('negative altitude uses EXIF GPSAltitudeRef, and zero uses sea-level-above reference', () => {
  const negative = buildTagMap({ set: { gpsAltitude: '-15.5' } }, 'jpeg');
  assert.equal(negative['GPS:GPSAltitude'], '15.5');
  assert.equal(negative['GPS:GPSAltitudeRef'], 'Below Sea Level');
  const zero = buildTagMap({ set: { gpsAltitude: '0' } }, 'jpeg');
  assert.equal(zero['GPS:GPSAltitudeRef'], 'Above Sea Level');
  const removal = buildTagMap({ remove: ['gpsAltitude'] }, 'jpeg');
  assert.equal(removal['GPS:GPSAltitude'], '');
  assert.equal(removal['GPS:GPSAltitudeRef'], '');
});
test('negative altitude survives real JPEG and PNG ExifTool round trip', async () => {
  for (const [ext, options] of [['jpg', jpeg], ['png', png]]) {
    const out = await write(fixture(ext), {
      set: { gpsLatitude: '-6.2088', gpsLongitude: '106.8456', gpsAltitude: '-15.5', gpsDate: '2026-02-03' },
      remove: [],
    }, options);
    assert.deepEqual(out.warnings, [], `${ext}: ${out.warnings.join('; ')}`);
    assert.equal(out.fields.gpsAltitude, '-15.5', ext);
    assert.equal(out.fields.gpsLatitude, '-6.2088', ext);
    assert.equal(out.fields.gpsLongitude, '106.8456', ext);
    assert.equal(out.fields.gpsDate, '2026-02-03', ext);
    const outputFile = new File([out.blob], `output.${ext}`);
    const reread = await read(outputFile, options);
    assert.equal(reread.fields.gpsAltitude, '-15.5');
    const raw = await readTags(outputFile);
    const ref = ext === 'png' ? 'XMP-exif:GPSAltitudeRef' : 'GPS:GPSAltitudeRef';
    assert.equal(raw[ref], 'Below Sea Level', ext);
    if (ext === 'png') {
      assert.equal(raw['GPS:GPSAltitude'], undefined, 'PNG GPS should be XMP-only');
      assert.equal(raw['XMP-exif:GPSDateTime'], '2026:02:03');
    }
  }
});
test('existing below sea level EXIF reference and composite value parse as negative', async () => {
  const bytes = await writeTags(fixture(), { 'GPS:GPSAltitude': '15.5', 'GPS:GPSAltitudeRef': 'Below Sea Level' });
  const tags = await readTags(new File([bytes], 'below.jpg'));
  assert.equal(mapTags(tags, 'jpeg').gpsAltitude, '-15.5');
  assert.equal(mapTags({ 'Composite:GPSAltitude': '15.5 m Below Sea Level' }, 'jpeg').gpsAltitude, '-15.5');
});
test('RAW, HEIC, PNG and WebP request XMP tags only for standard fields', () => {
  const payload = { set: {
    creator: 'Artist', description: 'desc', rights: '© 2026', software: 'MeInsert',
    gpsLatitude: '-6.2088', gpsLongitude: '106.8456', gpsAltitude: '-15.5', gpsDate: '2026-02-03',
  } };
  for (const subtype of ['png', 'webp', 'dng', 'cr2', 'cr3', 'nef', 'arw', 'orf', 'rw2', 'raf', 'heic', 'heif']) {
    const tags = buildTagMap(payload, subtype);
    assert.ok(Object.keys(tags).every((k) => /^XMP[-.]/i.test(k)), subtype);
    assert.equal(tags['XMP-exif:GPSAltitudeRef'], 'Below Sea Level', subtype);
    assert.equal(tags['XMP-exif:GPSDateTime'], '2026:02:03', subtype);
  }
});
test('XMP-only blocks non-XMP custom/raw removal rather than silently rewriting EXIF', () => {
  const cases = [
    { payload: { custom: [{ key: 'EXIF:Artist', value: 'malicious' }] }, key: 'ui.unsupportedTagWrite', v0: 'EXIF:Artist' },
    { payload: { customRemove: ['GPS:GPSLatitude'] }, key: 'ui.unsupportedTagRemove', v0: 'GPS:GPSLatitude' },
    { payload: { rawRemove: ['EXIF:Copyright'] }, key: 'ui.unsupportedTagRemove', v0: 'EXIF:Copyright' },
  ];
  for (const item of cases) {
    assert.throws(() => buildTagMap(item.payload, 'nef'), (error) => error.code === 'UNSUPPORTED_TAG'
      && error.message === t(item.key, { v0: item.v0 }));
  }
});
test('GPS coordinate validation rejects invalid/malformed values before write', () => {
  for (const bad of ['91', '-90.0001', 'Infinity', '12.0N', '12abc', 'NaN', '', '1e4']) {
    assert.throws(() => buildTagMap({ set: { gpsLatitude: bad } }, 'jpeg'), { code: 'INVALID_GPS' }, bad);
  }
  for (const bad of ['181', '-180.01', 'oops']) {
    assert.throws(() => buildTagMap({ set: { gpsLongitude: bad } }, 'heic'), { code: 'INVALID_GPS' }, bad);
  }
  assert.equal(buildTagMap({ set: { gpsLatitude: '-90', gpsLongitude: '180' } }, 'jpeg')['GPS:GPSLatitudeRef'], 'S');
});

test('XMP GPS wins over old native GPS when both exist on a RAW image', () => {
  const fields = mapTags({
    'GPS:GPSLatitude': '6 deg 12\' 0"',
    'GPS:GPSLatitudeRef': 'South',
    'XMP-exif:GPSLatitude': '6 deg 12\' 31.68" N',
    'GPS:GPSAltitude': '30 m',
    'GPS:GPSAltitudeRef': 'Below Sea Level',
    'XMP-exif:GPSAltitude': '15.5 m',
    'XMP-exif:GPSAltitudeRef': 'Above Sea Level',
  }, 'dng');
  assert.equal(fields.gpsLatitude, '6.2088');
  assert.equal(fields.gpsAltitude, '15.5');
});

test('collectChanges reports XMP-only custom tag errors before save', () => {
  const state = {
    adapter: { meta: { id: 'image' }, fieldsFor: () => [] },
    detection: { subtype: 'nef' },
    originalValues: {},
    removedFields: new Set(),
    values: {},
    customRows: [{ key: 'EXIF:Artist', value: 'x', originalKey: '', originalValue: '' }],
    removedCustom: new Set(),
    rawRemove: new Set(['GPS:GPSLatitude']),
    coverAction: 'keep',
    sidecar: null,
    trim: null,
  };
  const result = collectChanges(state, { validate: true });
  assert.ok(result.errors.includes(t('ui.unsupportedTagWrite', { v0: 'EXIF:Artist' })));
  assert.ok(result.errors.includes(t('ui.unsupportedTagRemove', { v0: 'GPS:GPSLatitude' })));
});

test('GPS reader handles compact XMP and skips malformed coordinates', () => {
  const fields = mapTags({
    'GPS:GPSLatitude': 'not available',
    'GPS:GPSLatitudeRef': 'North',
    'XMP-exif:GPSLatitude': '6,12.528S',
    'XMP-exif:GPSLongitude': '106,50,44.16E',
  }, 'jpeg');
  assert.equal(fields.gpsLatitude, '-6.2088');
  assert.equal(fields.gpsLongitude, '106.8456');
  assert.equal(mapTags({ 'GPS:GPSLatitude': '0' }, 'jpeg').gpsLatitude, '0');
});

test('GPS reader recognizes container coordinate pairs when individual tags are unavailable', () => {
  for (const coords of ['-06.2088+106.8456+0012.3/', '6 deg 12\' 31.68" S, 106 deg 50\' 44.16" E, 12.3 m Above Sea Level']) {
    const fields = mapTags({ 'UserData:GPSCoordinates': coords }, 'heic');
    assert.equal(fields.gpsLatitude, '-6.2088');
    assert.equal(fields.gpsLongitude, '106.8456');
  }
  assert.equal(mapTags({ 'Keys:GPSCoordinates': '-96.2088+106.8456/' }, 'heic').gpsLatitude, '');
});

test('image reader exposes GPS in a real AVIF with a container location atom', async () => {
  const box = (type, bytes) => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(header.length + bytes.length);
    header.write(type, 4, 'latin1');
    return Buffer.concat([header, bytes]);
  };
  const coords = Buffer.from('-06.2088+106.8456+0012.3/');
  const header = Buffer.alloc(4);
  header.writeUInt16BE(coords.length);
  header.writeUInt16BE(0x15c7, 2);
  const movie = box('moov', box('udta', box('©xyz', Buffer.concat([header, coords]))));
  const photo = new File([readFileSync('tests/fixtures/v2-sample.avif'), movie], 'location.avif');
  const result = await read(photo, { extension: 'avif', subtype: 'avif' });
  assert.equal(result.fields.gpsLatitude, '-6.2088');
  assert.equal(result.fields.gpsLongitude, '106.8456');
  assert.ok(result.raw.some(({ tag }) => tag === 'UserData:GPSCoordinates'));
});

test('image metadata falls back when the preferred tag is blank or unusable', async () => {
  const fields = mapTags({
    'XMP-dc:Creator': ['   '],
    'IFD0:Artist': 'EXIF author',
    'XMP-dc:Subject': ['   '],
    'IPTC:Keywords': ['portrait', 'outdoors'],
    'ExifIFD:DateTimeOriginal': '0000:00:00 00:00:00',
    'XMP-exif:DateTimeOriginal': '2026:11:30 10:30:00',
    'GPS:GPSAltitude': 'unavailable',
    'GPS:GPSAltitudeRef': 'Above Sea Level',
    'XMP-exif:GPSAltitude': '12.5 m',
    'XMP-exif:GPSAltitudeRef': 'Below Sea Level',
    'Xmp.xmp.Rating': 'unrated',
    'XMP-xmp:Rating': '0',
  }, 'jpeg');
  assert.equal(fields.creator, 'EXIF author');
  assert.deepEqual(fields.keywords, ['portrait', 'outdoors']);
  assert.equal(fields.dateTaken, '2026-11-30');
  assert.equal(fields.gpsAltitude, '-12.5');
  assert.equal(fields.rating, '0');
  const bytes = await writeTags(fixture(), { 'EXIF:DateTimeOriginal': '', 'XMP-exif:DateTimeOriginal': '', 'IPTC:DateCreated': '2026:11:29' });
  const result = await read(new File([bytes], 'date.jpg'), jpeg);
  assert.equal(result.fields.dateTaken, '2026-11-29');
});

test('image field aliases retain format-specific priority, repeated values and zero', () => {
  const tags = {
    'XMP-dc:Creator': ['first', 'second'],
    'IFD0:Artist': 'Fallback',
    'XMP-dc:Subject': null,
    'IPTC:Keywords': ['repeat', '', ' repeat ', 'two, words'],
    'GPS:GPSLatitude': '6 deg 12 31.68',
    'GPS:GPSLatitudeRef': 'South',
    'XMP-exif:GPSLatitude': '0',
    'GPS:GPSLongitude': '105,60W',
    'XMP-exif:GPSLongitude': '106E',
    'Keys:GPSCoordinates': '+01.0+010.0/',
    'GPS:GPSAltitude': '',
    'XMP-exif:GPSAltitude': 0,
    'XMP-exif:GPSAltitudeRef': 1,
    'Xmp.xmp.Rating': 0,
    'XMP-xmp:Rating': 4,
  };
  const exif = mapTags(tags, 'jpeg');
  const xmp = mapTags(tags, 'png');
  assert.equal(exif.creator, 'first, second');
  assert.deepEqual(exif.keywords, ['repeat', 'repeat', 'two, words']);
  assert.equal(exif.gpsLatitude, '-6.2088');
  assert.equal(exif.gpsLongitude, '106');
  assert.equal(exif.gpsAltitude, '0');
  assert.equal(exif.rating, '0');
  assert.equal(xmp.gpsLatitude, '0');
  assert.equal(xmp.gpsLongitude, '106');
  assert.equal(Object.hasOwn(xmp, 'comment'), false);
  assert.equal(mapTags({ 'GPS:GPSLatitude': '6N', 'Keys:GPSCoordinates': '+01.0+010.0/' }, 'heic').gpsLongitude, '');
});

test('IPTC mirror writes preserve list values, removal precedence and custom overrides', () => {
  const set = { creator: ['first', 'second'], keywords: ['one', 'one', 'two, words'], description: 'ignored' };
  const payload = { set, remove: ['description'], custom: [{ key: 'XMP-dc:Creator', value: 'override' }] };
  for (const subtype of ['jpeg', 'tiff']) {
    const tags = buildTagMap(payload, subtype);
    assert.equal(tags['XMP-dc:Creator'], 'override');
    assert.equal(tags['EXIF:Artist'], 'first, second');
    assert.equal(tags['IPTC:By-line'], 'first, second');
    assert.deepEqual(tags['IPTC:Keywords'], ['one', 'one', 'two, words']);
    assert.equal(tags['IPTC:Caption-Abstract'], '');
  }
  assert.equal(Object.hasOwn(buildTagMap({ set }, 'png'), 'IPTC:Keywords'), false);
});

test('image reader keeps plus-signed numeric tag values', () => {
  const fields = mapTags({
    'Xmp.xmp.Rating': '+4',
    'XMP-xmp:Rating': '',
    'GPS:GPSAltitude': '+12.5 m',
    'GPS:GPSAltitudeRef': 'Above Sea Level',
    'GPS:GPSLatitude': '+6 deg 12 31.68',
    'GPS:GPSLatitudeRef': 'N',
  }, 'jpeg');
  assert.equal(fields.rating, '4');
  assert.equal(fields.gpsAltitude, '12.5');
  assert.equal(fields.gpsLatitude, '6.2088');
});
