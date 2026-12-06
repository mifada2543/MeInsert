/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { composeFlash, exposureFieldForTag, flashParts, numericCameraDraft } from '../../assets/js/core/camera-controls.js';
import { exposureFieldForTag as imageExposureFieldForTag } from '../../assets/js/formats/image.js';

test('strict numeric camera drafts reject letters and out-of-range values', () => {
  assert.equal(numericCameraDraft('iso', '400'), '400');
  assert.equal(numericCameraDraft('iso', 'abc400'), null);
  assert.equal(numericCameraDraft('iso', '65536'), null);
  assert.equal(numericCameraDraft('fNumber', '2.8'), 'f/2.8');
  assert.equal(numericCameraDraft('fNumber', '-2.8'), null);
  assert.equal(numericCameraDraft('shutter', '125', 'fraction', '125'), '125/125');
  assert.equal(numericCameraDraft('shutter', '125', 'fraction', 'abc'), null);
  assert.equal(numericCameraDraft('shutter', '2', 'seconds'), '2 s');
  assert.equal(numericCameraDraft('exposureCompensation', '-0.3'), '-0.3 EV');
  assert.equal(numericCameraDraft('exposureCompensation', 'oops'), null);
});

test('shell camera tag mapping matches the image adapter mapping', () => {
  const tags = ['EXIF:ISO', 'ExifIFD:ExposureTime', 'XMP-exif:FNumber', 'EXIF:FocalLength#',
    'XMP-exif:ExposureCompensation', 'EXIF:Flash', 'XMP-exif:WhiteBalance', 'XMP-exif:FlashFired',
    'XMP-exif:FlashReturn', 'XMP-exif:FlashMode', 'XMP-exif:FlashFunction', 'XMP-exif:FlashRedEyeMode',
    'EXIF:Make', 'IPTC:Keywords', ''];
  for (const tag of tags) assert.equal(exposureFieldForTag(tag), imageExposureFieldForTag(tag), tag);
  assert.equal(exposureFieldForTag('EXIF:ISO'), 'iso');
  assert.equal(exposureFieldForTag('xmp-exif:flashredeyemode'), 'flash');
});

test('flash composition changes named bits and preserves every other bit', () => {
  assert.deepEqual(flashParts(89), { fired: 1, mode: 3, return: 0, function: 0, redEye: 1 });
  assert.equal(composeFlash({ fired: 1, mode: 2, return: 0, function: 0, redEye: 1 }, 89 | 256), 337);
  assert.equal(flashParts(-1), null);
  assert.equal(flashParts(65536), null);
  assert.throws(() => composeFlash({ fired: 2, mode: 0, return: 0, function: 0, redEye: 0 }, 0));
});
