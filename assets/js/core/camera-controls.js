/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
export const CAMERA_PRESETS = Object.freeze({
  iso: ['50', '100', '200', '400', '800', '1600', '3200', '6400', '12800', '25600', '51200'],
  shutter: ['1/8000', '1/4000', '1/2000', '1/1000', '1/500', '1/250', '1/125', '1/60', '1/30', '1/15', '1/8', '1/4', '1/2', '1 s', '2 s', '5 s', '10 s', '30 s'],
  fNumber: ['f/1', 'f/1.2', 'f/1.4', 'f/1.8', 'f/2', 'f/2.8', 'f/4', 'f/5.6', 'f/8', 'f/11', 'f/16', 'f/22', 'f/32'],
  focalLength: ['14 mm', '18 mm', '24 mm', '28 mm', '35 mm', '50 mm', '85 mm', '100 mm', '135 mm', '200 mm', '300 mm', '400 mm', '600 mm'],
  exposureCompensation: ['-3 EV', '-2 EV', '-1 EV', '-2/3 EV', '-1/3 EV', '+0 EV', '+1/3 EV', '+2/3 EV', '+1 EV', '+2 EV', '+3 EV'],
});
const EXPOSURE_TAG_NAMES = Object.freeze({
  iso: ['ISO'],
  shutter: ['ExposureTime'],
  fNumber: ['FNumber'],
  focalLength: ['FocalLength'],
  exposureCompensation: ['ExposureCompensation'],
  flash: ['Flash'],
  whiteBalance: ['WhiteBalance'],
});
const XMP_FLASH_TAG_NAMES = Object.freeze(['FlashFired', 'FlashReturn', 'FlashMode', 'FlashFunction', 'FlashRedEyeMode']);
const EXPOSURE_TAG_TO_ID = new Map();
for (const [id, names] of Object.entries(EXPOSURE_TAG_NAMES)) {
  for (const name of names) {
    for (const prefix of ['EXIF', 'ExifIFD', 'XMP-exif']) EXPOSURE_TAG_TO_ID.set(`${prefix}:${name}`.toLowerCase(), id);
  }
}
for (const name of XMP_FLASH_TAG_NAMES) EXPOSURE_TAG_TO_ID.set(`xmp-exif:${name.toLowerCase()}`, 'flash');
export function exposureFieldForTag(tag) {
  return EXPOSURE_TAG_TO_ID.get(String(tag ?? '').trim().replace(/#$/, '').toLowerCase()) || null;
}
export const FLASH_PARTS = Object.freeze([
  { id: 'fired', shift: 0, mask: 1, values: [0, 1] },
  { id: 'mode', shift: 3, mask: 24, values: [0, 1, 2, 3] },
  { id: 'return', shift: 1, mask: 6, values: [0, 1, 2, 3] },
  { id: 'function', shift: 5, mask: 32, values: [0, 1] },
  { id: 'redEye', shift: 6, mask: 64, values: [0, 1] },
]);
export function flashParts(code) {
  if (!Number.isInteger(code) || code < 0 || code > 65535) return null;
  return Object.fromEntries(FLASH_PARTS.map((part) => [part.id, (code & part.mask) >> part.shift]));
}
export function composeFlash(parts, originalCode = 0) {
  if (!flashParts(originalCode)) throw new Error('Invalid original flash code');
  let code = originalCode;
  for (const part of FLASH_PARTS) {
    const value = parts[part.id];
    if (!Number.isInteger(value) || !part.values.includes(value)) throw new Error('Incomplete flash data');
    code = (code & ~part.mask) | (value << part.shift);
  }
  return code;
}
export function numericCameraDraft(id, value, mode = 'seconds', denominator = '') {
  const text = String(value).trim();
  const decimal = id === 'exposureCompensation' ? /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/ : /^(?:\d+(?:\.\d+)?|\.\d+)$/;
  if (!decimal.test(text) || !Number.isFinite(Number(text))) return null;
  const n = Number(text);
  if (id !== 'exposureCompensation' && n <= 0) return null;
  if (id === 'iso' && (!/^\d+$/.test(text) || n > 65535)) return null;
  if (id === 'shutter' && mode === 'fraction') {
    const d = String(denominator).trim();
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(d) || !Number.isFinite(Number(d)) || Number(d) <= 0) return null;
    return `${text}/${d}`;
  }
  const units = { fNumber: ['f/', ''], focalLength: ['', ' mm'], exposureCompensation: ['', ' EV'], shutter: ['', ' s'] };
  const [before, after] = units[id] || ['', ''];
  return `${before}${text}${after}`;
}
