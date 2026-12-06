/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import {
  asArray,
  asString,
  binaryLike,
  pick,
  rawValue,
  sameValue,
  toDateInput,
  toExifDate,
  toIsoDate,
  isXmpOnlyImageSubtype,
} from '../core/tag-utils.js';
import { AppError } from '../core/errors.js';
import { t } from '../i18n/index.js';
export const meta = {
  id: 'image',
  engine: 'exiftool',
  label: 'Gambar',
  description: 'JPG, PNG, WebP, dan TIFF',
  extensions: ['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'heic', 'heif', 'dng', 'cr2', 'cr3', 'nef', 'arw', 'orf', 'rw2', 'raf'],
  mime: 'image/*',
};
export function xmpOnly(subtype) {
  return isXmpOnlyImageSubtype(subtype);
}
function xmpCamera(subtype) {
  return xmpOnly(subtype);
}
/* Field info kamera yang dibaca dari file dan ditampilkan read-only. */
const EXPOSURE_NUMBER_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*\d+(?:\.\d+)?)?$/;
function exposureNumber(value) {
  const text = asString(value).trim();
  if (!EXPOSURE_NUMBER_RE.test(text)) return NaN;
  const [numerator, denominator = '1'] = text.split('/');
  return Number(denominator) ? Number(numerator) / Number(denominator) : NaN;
}
function exposureNumberText(number) {
  return String(Number(number.toFixed(9)));
}
function normalizeIso(value) {
  const text = asString(value).trim().replace(/^ISO\s+/i, '');
  return /^\d+$/.test(text) && Number(text) > 0 ? String(Number(text)) : '';
}
function parseIso(value) {
  const normalized = normalizeIso(value);
  if (!normalized || Number(normalized) > 65535) invalidExposure('iso');
  return normalized;
}
function invalidExposure(id) {
  throw new AppError('INVALID_EXPOSURE', `Nilai kamera "${id}" tidak valid atau tidak didukung.`);
}
function shutterSeconds(value) {
  const text = asString(value).trim();
  if (!text) return NaN;
  const fraction = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fraction) {
    const numerator = Number(fraction[1]);
    const denominator = Number(fraction[2]);
    return denominator ? numerator / denominator : NaN;
  }
  const number = exposureNumber(text.replace(/\s*s(?:ec(?:onds?)?)?\.?$/i, '').trim());
  return Number.isFinite(number) ? number : NaN;
}
function normalizeShutter(value) {
  const text = asString(value).trim();
  const seconds = shutterSeconds(text);
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 1) {
    const reciprocal = 1 / seconds;
    return `1/${Math.abs(reciprocal - Math.round(reciprocal)) < 0.00001 ? Math.round(reciprocal) : exposureNumberText(reciprocal)}`;
  }
  return `${exposureNumberText(seconds)} s`;
}
function parseShutter(value) {
  const seconds = shutterSeconds(value);
  if (!Number.isFinite(seconds) || seconds <= 0) invalidExposure('shutter');
  return String(seconds);
}
function normalizeFNumber(value) {
  const text = asString(value).trim();
  const match = text.match(/^(?:f\s*\/?\s*)?(\d+(?:\.\d+)?)$/i);
  return match && Number(match[1]) > 0 ? `f/${exposureNumberText(Number(match[1]))}` : '';
}
function parseFNumber(value) {
  const text = asString(value).trim().replace(/^f\s*\/?\s*/i, '').trim();
  const number = exposureNumber(text);
  if (!Number.isFinite(number) || number <= 0) invalidExposure('fNumber');
  return exposureNumberText(number);
}
function normalizeFocalLength(value) {
  const text = asString(value).trim();
  const match = text.match(/^(\d+(?:\.\d+)?)\s*(?:mm)?$/i);
  return match && Number(match[1]) > 0 ? `${exposureNumberText(Number(match[1]))} mm` : '';
}
function parseFocalLength(value) {
  const text = asString(value).trim().replace(/\s*mm\s*$/i, '').trim();
  const number = exposureNumber(text);
  if (!Number.isFinite(number) || number <= 0) invalidExposure('focalLength');
  return exposureNumberText(number);
}
function normalizeExposureCompensation(value) {
  const number = exposureNumber(asString(value).replace(/\s*EV$/i, ''));
  if (!Number.isFinite(number)) return '';
  return `${number < 0 ? '-' : '+'}${exposureNumberText(Math.abs(number))} EV`;
}
function parseExposureCompensation(value) {
  const number = exposureNumber(asString(value).replace(/\s*EV$/i, ''));
  if (!Number.isFinite(number)) invalidExposure('exposureCompensation');
  return String(number);
}
const FLASH_LABELS = new Map([
  [0, 'Mati'],
  [1, 'Flash menyala'],
  [5, 'Flash menyala, pantulan tidak terdeteksi'],
  [7, 'Flash menyala, pantulan terdeteksi'],
  [8, 'Wajib menyala, tidak menyala'],
  [9, 'Wajib menyala, flash menyala'],
  [13, 'Wajib menyala, pantulan tidak terdeteksi'],
  [15, 'Wajib menyala, pantulan terdeteksi'],
  [16, 'Dinonaktifkan, tidak menyala'],
  [20, 'Dinonaktifkan, tidak menyala, pantulan tidak terdeteksi'],
  [24, 'Auto, tidak menyala'],
  [25, 'Auto, flash menyala'],
  [29, 'Auto, flash menyala, pantulan tidak terdeteksi'],
  [31, 'Auto, flash menyala, pantulan terdeteksi'],
  [32, 'Tanpa fungsi flash'],
  [48, 'Dinonaktifkan, tanpa fungsi flash'],
  [65, 'Flash menyala, red-eye'],
  [69, 'Flash menyala, red-eye, pantulan tidak terdeteksi'],
  [71, 'Flash menyala, red-eye, pantulan terdeteksi'],
  [73, 'Wajib menyala, red-eye'],
  [77, 'Wajib menyala, red-eye, pantulan tidak terdeteksi'],
  [79, 'Wajib menyala, red-eye, pantulan terdeteksi'],
  [80, 'Dinonaktifkan, red-eye'],
  [88, 'Auto, tidak menyala, red-eye'],
  [89, 'Auto, flash menyala, red-eye'],
  [93, 'Auto, flash menyala, red-eye, pantulan tidak terdeteksi'],
  [95, 'Auto, flash menyala, red-eye, pantulan terdeteksi'],
]);
const FLASH_ENGLISH = new Map([
  ['no flash', 0],
  ['flash did not fire', 0],
  ['flash fired', 1],
  ['flash fired, return not detected', 5],
  ['flash fired, return detected', 7],
  // Exact PrintConv strings from Image::ExifTool::Exif::flash.
  ...[
    [0, 'No Flash'], [1, 'Fired'], [5, 'Fired, Return not detected'], [7, 'Fired, Return detected'],
    [8, 'On, Did not fire'], [9, 'On, Fired'], [13, 'On, Return not detected'], [15, 'On, Return detected'],
    [16, 'Off, Did not fire'], [20, 'Off, Did not fire, Return not detected'],
    [24, 'Auto, Did not fire'], [25, 'Auto, Fired'], [29, 'Auto, Fired, Return not detected'], [31, 'Auto, Fired, Return detected'],
    [32, 'No flash function'], [48, 'Off, No flash function'],
    [65, 'Fired, Red-eye reduction'], [69, 'Fired, Red-eye reduction, Return not detected'], [71, 'Fired, Red-eye reduction, Return detected'],
    [73, 'On, Red-eye reduction'], [77, 'On, Red-eye reduction, Return not detected'], [79, 'On, Red-eye reduction, Return detected'],
    [80, 'Off, Red-eye reduction'], [88, 'Auto, Did not fire, Red-eye reduction'], [89, 'Auto, Fired, Red-eye reduction'],
    [93, 'Auto, Fired, Red-eye reduction, Return not detected'], [95, 'Auto, Fired, Red-eye reduction, Return detected'],
    [65, 'Flash fired, red-eye reduction'],
  ].map(([code, label]) => [label.toLowerCase(), code]),
]);
const FLASH_LABEL_TO_CODE = new Map([...FLASH_LABELS].map(([code, label]) => [label.toLowerCase(), code]));
function flashCode(value) {
  const text = asString(value).trim();
  const lower = text.toLowerCase();
  if (FLASH_LABEL_TO_CODE.has(lower)) return FLASH_LABEL_TO_CODE.get(lower);
  if (FLASH_ENGLISH.has(lower)) return FLASH_ENGLISH.get(lower);
  if (/^\d+$/.test(text)) return Number(text);
  const match = text.match(/^(?:Kode:\s*(\d+)|Unknown \((0x[0-9a-f]+|\d+)\))$/i);
  return match ? Number(match[1] ?? match[2]) : null;
}
function normalizeFlash(value) {
  const code = flashCode(value);
  if (code === null) return asString(value).trim();
  return FLASH_LABELS.get(code) || `Kode: ${code}`;
}
function parseFlash(value) {
  const code = flashCode(value);
  if (!Number.isInteger(code) || code < 0 || code > 65535) invalidExposure('flash');
  return String(code);
}
const WHITE_BALANCE_LABELS = new Map([[0, 'Auto'], [1, 'Manual']]);
function normalizeWhiteBalance(value) {
  const text = asString(value).trim();
  const lower = text.toLowerCase();
  if (lower === 'auto') return 'Auto';
  if (lower === 'manual') return 'Manual';
  if (/^\d+$/.test(text)) {
    const code = Number(text);
    return WHITE_BALANCE_LABELS.get(code) || `Kode: ${code}`;
  }
  const match = text.match(/^(?:Kode:\s*(\d+)|Unknown \((\d+)\))$/i);
  return match ? `Kode: ${Number(match[1] ?? match[2])}` : text;
}
function parseWhiteBalance(value) {
  const text = asString(value).trim();
  const lower = text.toLowerCase();
  if (lower === 'auto') return '0';
  if (lower === 'manual') return '1';
  const match = text.match(/^(?:Kode:\s*)?(\d+)$/i);
  if (!match || Number(match[1]) > 65535) invalidExposure('whiteBalance');
  return String(Number(match[1]));
}
const EXPOSURE_DEFINITIONS = [
  { id: 'iso', label: 'ISO', exifTag: 'EXIF:ISO', xmpTag: 'XMP-exif:ISO', normalize: normalizeIso, parse: parseIso },
  { id: 'shutter', label: 'Kecepatan rana', exifTag: 'EXIF:ExposureTime', xmpTag: 'XMP-exif:ExposureTime', normalize: normalizeShutter, parse: parseShutter },
  { id: 'fNumber', label: 'Bukaan lensa', exifTag: 'EXIF:FNumber', xmpTag: 'XMP-exif:FNumber', normalize: normalizeFNumber, parse: parseFNumber },
  { id: 'focalLength', label: 'Panjang fokus', exifTag: 'EXIF:FocalLength', xmpTag: 'XMP-exif:FocalLength', normalize: normalizeFocalLength, parse: parseFocalLength },
  { id: 'exposureCompensation', label: 'Kompensasi eksposur', exifTag: 'EXIF:ExposureCompensation', xmpTag: 'XMP-exif:ExposureCompensation', normalize: normalizeExposureCompensation, parse: parseExposureCompensation },
  { id: 'flash', label: 'Flash', exifTag: 'EXIF:Flash', xmpTag: 'XMP-exif:Flash', normalize: normalizeFlash, parse: parseFlash },
  { id: 'whiteBalance', label: 'Keseimbangan warna', exifTag: 'EXIF:WhiteBalance', xmpTag: 'XMP-exif:WhiteBalance', normalize: normalizeWhiteBalance, parse: parseWhiteBalance },
];
const EXPOSURE_IDS = EXPOSURE_DEFINITIONS.map(({ id }) => id);
const EXPOSURE_NORMALIZE = Object.fromEntries(EXPOSURE_DEFINITIONS.map(({ id, normalize }) => [id, normalize]));
const EXPOSURE_PARSE = Object.fromEntries(EXPOSURE_DEFINITIONS.map(({ id, parse }) => [id, parse]));
const EXPOSURE_READ_ALIASES = Object.fromEntries(EXPOSURE_DEFINITIONS.map(({ id, exifTag, xmpTag }) => [
  id,
  [exifTag, `ExifIFD:${exifTag.slice(exifTag.indexOf(':') + 1)}`, xmpTag],
]));
const EXPOSURE_TAG_TO_ID = new Map();
const XMP_FLASH_PARTS = ['FlashFired', 'FlashReturn', 'FlashMode', 'FlashFunction', 'FlashRedEyeMode'];
function xmpFlashCode(tags) {
  if (!XMP_FLASH_PARTS.some((name) => Object.hasOwn(tags, `XMP-exif:${name}`))) return undefined;
  const part = (name, labels = {}) => {
    const value = tags[`XMP-exif:${name}`];
    if (value == null) return 0;
    if (typeof value === 'boolean') return Number(value);
    const text = asString(value).toLowerCase();
    if (text === 'true' || text === 'yes') return 1;
    if (text === 'false' || text === 'no') return 0;
    const unknown = text.match(/^unknown \((\d+)\)$/);
    return labels[text] ?? (unknown ? Number(unknown[1]) : exposureNumber(value));
  };
  const values = [part('FlashFired'), part('FlashReturn', { 'no return detection': 0, 'return not detected': 2, 'return detected': 3 }),
    part('FlashMode', { unknown: 0, on: 1, off: 2, auto: 3 }), part('FlashFunction'), part('FlashRedEyeMode')];
  if (values.some((value) => !Number.isInteger(value))) return undefined;
  return values[0] | (values[1] << 1) | (values[2] << 3) | (values[3] << 5) | (values[4] << 6);
}
for (const name of XMP_FLASH_PARTS) EXPOSURE_TAG_TO_ID.set(`xmp-exif:${name.toLowerCase()}`, 'flash');
for (const definition of EXPOSURE_DEFINITIONS) {
  for (const tag of EXPOSURE_READ_ALIASES[definition.id]) {
    EXPOSURE_TAG_TO_ID.set(tag.toLowerCase(), definition.id);
  }
}
export function exposureFieldForTag(tag) {
  return EXPOSURE_TAG_TO_ID.get(asString(tag).trim().replace(/#$/, '').toLowerCase()) || null;
}
function exposureFieldsFor(subtype) {
  const xmp = xmpCamera(subtype);
  return EXPOSURE_DEFINITIONS.map(({ id, label, exifTag, xmpTag, normalize, parse }) => ({
    id,
    section: 'kamera',
    label,
    type: 'text',
    native: xmp ? xmpTag : exifTag,
    readOnly: true,
    unlockable: true,
    normalize,
    parse,
  }));
}
export const EXPOSURE_FIELDS = exposureFieldsFor('jpeg');
export function sectionsFor(subtype) {
  const base = [
    {
      id: 'umum',
      title: 'Metadata umum',
      description: xmpOnly(subtype)
      ? t('ui.imageXmpOnlyDescription')
      : 'Ditulis sebagai XMP dan EXIF agar terbaca di banyak aplikasi.',
    },
  ];
  base.push({
    id: 'kamera',
    title: 'Info kamera',
    description: xmpCamera(subtype)
      ? 'Field XMP opsional (tanpa EXIF biner). Kosongkan jika tidak ingin mengubahnya.'
      : 'Field EXIF opsional. Kosongkan jika tidak ingin mengubahnya.',
  });
  base.push({
    id: 'lokasi',
    title: 'Metadata GPS',
    description: xmpOnly(subtype)
      ? t('ui.gpsXmpDescription')
      : t('ui.gpsExifDescription'),
  });
  return base;
}
export function fieldsFor(subtype) {
  const common = [
    { id: 'title', section: 'umum', label: 'Judul', type: 'text', native: 'XMP-dc:Title', placeholder: 'Contoh: Sunset di Pantai Kuta', maxLength: 256 },
    { id: 'creator', section: 'umum', label: 'Pembuat / kreator', type: 'text', native: 'XMP-dc:Creator + EXIF:Artist', placeholder: 'Nama fotografer atau pembuat', maxLength: 200 },
    { id: 'description', section: 'umum', label: 'Deskripsi', type: 'textarea', native: 'XMP-dc:Description + EXIF:ImageDescription', placeholder: 'Ceritakan isi gambar…', maxLength: 2000 },
    { id: 'keywords', section: 'umum', label: 'Kata kunci', type: 'tags', native: 'XMP-dc:Subject', placeholder: 'pantai, sunset, bali', helper: 'Pisahkan dengan koma.', maxLength: 1000 },
    { id: 'rights', section: 'umum', label: 'Hak cipta', type: 'text', native: 'XMP-dc:Rights + EXIF:Copyright', placeholder: '© 2026 Nama Anda', maxLength: 300 },
    { id: 'date', section: 'umum', label: 'Tanggal dibuat', type: 'date', native: 'XMP-xmp:CreateDate' },
    { id: 'software', section: 'umum', label: 'Perangkat lunak', type: 'text', native: 'XMP-xmp:CreatorTool + EXIF:Software', placeholder: 'MeInsert', maxLength: 200 },
    { id: 'gpsLatitude', section: 'lokasi', label: 'Lintang', type: 'text', native: xmpOnly(subtype) ? 'XMP-exif:GPSLatitude' : 'GPS:GPSLatitude + GPS:GPSLatitudeRef', placeholder: 'Contoh: -6.2088', helper: 'Desimal derajat; negatif untuk selatan.', maxLength: 32 },
    { id: 'gpsLongitude', section: 'lokasi', label: 'Bujur', type: 'text', native: xmpOnly(subtype) ? 'XMP-exif:GPSLongitude' : 'GPS:GPSLongitude + GPS:GPSLongitudeRef', placeholder: 'Contoh: 106.8456', helper: 'Desimal derajat; negatif untuk barat.', maxLength: 32 },
    { id: 'gpsAltitude', section: 'lokasi', label: 'Ketinggian', type: 'text', native: xmpOnly(subtype) ? 'XMP-exif:GPSAltitude + XMP-exif:GPSAltitudeRef' : 'GPS:GPSAltitude + GPS:GPSAltitudeRef', placeholder: 'Contoh: -15.5 (di bawah laut)', maxLength: 32 },
    { id: 'gpsDate', section: 'lokasi', label: 'Tanggal GPS', type: 'date', native: xmpOnly(subtype) ? 'XMP-exif:GPSDateTime' : 'GPS:GPSDateStamp' },
    { id: 'credit', section: 'umum', label: 'Kredit', type: 'text', native: 'XMP-photoshop:Credit', placeholder: 'Nama kredit', maxLength: 200 },
    { id: 'source', section: 'umum', label: 'Sumber', type: 'text', native: 'XMP-iptcCore:Source + XMP-photoshop:Source', placeholder: 'Sumber gambar', maxLength: 200 },
    { id: 'captionWriter', section: 'umum', label: 'Penulis caption', type: 'text', native: 'XMP-photoshop:CaptionWriter', placeholder: 'Nama penulis caption', maxLength: 200 },
    { id: 'jobTitle', section: 'umum', label: 'Jabatan penulis', type: 'text', native: 'XMP-iptcCore:AuthorsPosition + XMP-photoshop:AuthorsPosition', placeholder: 'Contoh: Fotografer', maxLength: 200 },
    { id: 'copyrightOwner', section: 'umum', label: 'Pemilik hak cipta', type: 'text', native: 'XMP-iptcExt:CopyrightOwner + XMP-plus:CopyrightOwnerName', placeholder: 'Nama pemilik', maxLength: 200 },
    { id: 'rating', section: 'umum', label: 'Peringkat', type: 'text', native: 'Xmp.xmp.Rating + XMP-xmp:Rating', placeholder: '0–5', maxLength: 8 },
    { id: 'label', section: 'umum', label: 'Label', type: 'text', native: 'Xmp.xmp.Label + XMP-xmp:Label', placeholder: 'Contoh: Pilihan', maxLength: 100 },
    { id: 'identifier', section: 'umum', label: 'Identifikator', type: 'text', native: 'XMP-dc:Identifier', placeholder: 'ID unik', maxLength: 200 },
    { id: 'location', section: 'umum', label: 'Lokasi', type: 'text', native: 'XMP-iptcCore:Location', placeholder: 'Contoh: Jakarta', maxLength: 200 },
  ];
  const camera = xmpCamera(subtype)
    ? [
        { id: 'make', section: 'kamera', label: 'Merek kamera', type: 'text', native: 'XMP-tiff:Make', placeholder: 'Canon', maxLength: 100 },
        { id: 'model', section: 'kamera', label: 'Model kamera', type: 'text', native: 'XMP-tiff:Model', placeholder: 'EOS R6', maxLength: 100 },
        { id: 'lens', section: 'kamera', label: 'Lensa', type: 'text', native: 'XMP-aux:Lens', placeholder: 'RF 24-70mm F2.8 L IS USM', maxLength: 150 },
        { id: 'dateTaken', section: 'kamera', label: 'Tanggal pengambilan', type: 'date', native: 'XMP-exif:DateTimeOriginal' },
      ]
    : [
        { id: 'make', section: 'kamera', label: 'Merek kamera', type: 'text', native: 'EXIF:Make', placeholder: 'Canon', maxLength: 100 },
        { id: 'model', section: 'kamera', label: 'Model kamera', type: 'text', native: 'EXIF:Model', placeholder: 'EOS R6', maxLength: 100 },
        { id: 'lens', section: 'kamera', label: 'Lensa', type: 'text', native: 'EXIF:LensModel', placeholder: 'RF 24-70mm F2.8 L IS USM', maxLength: 150 },
        { id: 'dateTaken', section: 'kamera', label: 'Tanggal pengambilan', type: 'date', native: 'EXIF:DateTimeOriginal' },
      ];
  camera.push(...exposureFieldsFor(subtype));
  if (xmpOnly(subtype)) return [...common, ...camera];
  const withComment = [
    ...common,
    { id: 'comment', section: 'umum', label: 'Komentar', type: 'textarea', native: 'EXIF:UserComment', placeholder: 'Catatan tambahan…', maxLength: 2000 },
  ];
  return [...withComment, ...camera];
}
export const sections = sectionsFor('jpeg');
export const fields = fieldsFor('jpeg');
const READ_MAP = {
  title: ['XMP-dc:Title'],
  creator: ['XMP-dc:Creator', 'EXIF:Artist', 'IPTC:By-line', 'IFD0:Artist'],
  description: ['XMP-dc:Description', 'EXIF:ImageDescription', 'IPTC:Caption-Abstract', 'IFD0:ImageDescription'],
  keywords: ['XMP-dc:Subject', 'IPTC:Keywords'],
  rights: ['XMP-dc:Rights', 'EXIF:Copyright', 'IPTC:CopyrightNotice', 'IFD0:Copyright'],
  date: ['XMP-xmp:CreateDate', 'EXIF:CreateDate', 'IFD0:DateTime'],
  software: ['XMP-xmp:CreatorTool', 'EXIF:Software', 'IFD0:Software'],
  comment: ['EXIF:UserComment', 'ExifIFD:UserComment'],
  make: ['EXIF:Make', 'IFD0:Make', 'XMP-tiff:Make'],
  model: ['EXIF:Model', 'IFD0:Model', 'XMP-tiff:Model'],
  lens: ['EXIF:LensModel', 'ExifIFD:LensModel', 'XMP-aux:Lens'],
  dateTaken: ['EXIF:DateTimeOriginal', 'ExifIFD:DateTimeOriginal', 'XMP-exif:DateTimeOriginal', 'XMP-photoshop:DateCreated', 'IPTC:DateCreated'],
  gpsLatitude: ['GPS:GPSLatitude', 'EXIF:GPSLatitude', 'ExifIFD:GPSLatitude', 'XMP-exif:GPSLatitude', 'Composite:GPSLatitude'],
  gpsLongitude: ['GPS:GPSLongitude', 'EXIF:GPSLongitude', 'ExifIFD:GPSLongitude', 'XMP-exif:GPSLongitude', 'Composite:GPSLongitude'],
  gpsAltitude: ['GPS:GPSAltitude', 'EXIF:GPSAltitude', 'XMP-exif:GPSAltitude', 'Composite:GPSAltitude'],
  gpsDate: ['GPS:GPSDateStamp', 'EXIF:GPSDateStamp', 'XMP-exif:GPSDateTime'],
  credit: ['XMP-photoshop:Credit', 'IPTC:Credit'],
  source: ['XMP-iptcCore:Source', 'XMP-photoshop:Source', 'IPTC:Source'],
  captionWriter: ['XMP-photoshop:CaptionWriter', 'IPTC:CaptionWriter', 'IPTC:Writer'],
  jobTitle: ['XMP-iptcCore:AuthorsPosition', 'XMP-photoshop:AuthorsPosition', 'IPTC:AuthorsPosition'],
  copyrightOwner: ['XMP-iptcExt:CopyrightOwner', 'XMP-plus:CopyrightOwnerName', 'IPTC:CopyrightOwner'],
  rating: ['Xmp.xmp.Rating', 'XMP-xmp:Rating'],
  label: ['Xmp.xmp.Label', 'XMP-xmp:Label'],
  identifier: ['XMP-dc:Identifier', 'IPTC:ObjectName'],
  location: ['XMP-iptcCore:Location', 'IPTC:Location'],
  ...EXPOSURE_READ_ALIASES,
};
const READ_FIELDS = Object.entries(READ_MAP);
const GPS_LAT_REF = ['GPS:GPSLatitudeRef', 'EXIF:GPSLatitudeRef', 'ExifIFD:GPSLatitudeRef', 'Composite:GPSLatitudeRef'];
const GPS_LON_REF = ['GPS:GPSLongitudeRef', 'EXIF:GPSLongitudeRef', 'ExifIFD:GPSLongitudeRef', 'Composite:GPSLongitudeRef'];
const GPS_ALT_REF = ['GPS:GPSAltitudeRef', 'EXIF:GPSAltitudeRef', 'ExifIFD:GPSAltitudeRef', 'XMP-exif:GPSAltitudeRef'];
function preferReadTag(preferred, keys) {
  return [preferred, ...keys.filter((key) => key !== preferred)];
}
const GPS_XMP_READ = {
  gpsLatitude: preferReadTag('XMP-exif:GPSLatitude', READ_MAP.gpsLatitude),
  gpsLongitude: preferReadTag('XMP-exif:GPSLongitude', READ_MAP.gpsLongitude),
  gpsAltitude: preferReadTag('XMP-exif:GPSAltitude', READ_MAP.gpsAltitude),
  gpsDate: preferReadTag('XMP-exif:GPSDateTime', READ_MAP.gpsDate),
};
const CAMERA_XMP_READ = {
  make: ['XMP-tiff:Make', 'EXIF:Make', 'IFD0:Make'],
  model: ['XMP-tiff:Model', 'EXIF:Model', 'IFD0:Model'],
  lens: ['XMP-aux:Lens', 'EXIF:LensModel', 'ExifIFD:LensModel'],
  dateTaken: preferReadTag('XMP-exif:DateTimeOriginal', READ_MAP.dateTaken),
  ...Object.fromEntries(EXPOSURE_DEFINITIONS.map(({ id, xmpTag }) => [
    id,
    preferReadTag(xmpTag, READ_MAP[id]),
  ])),
};
const CONTAINER_GPS_KEYS = ['Keys:GPSCoordinates', 'ItemList:GPSCoordinates', 'UserData:GPSCoordinates', 'QuickTime:GPSCoordinates'];
const CONTAINER_GPS_KEY_SET = new Set(CONTAINER_GPS_KEYS);
const GPS_NUMBER = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const GPS_DECIMAL = new RegExp(`^(${GPS_NUMBER})\\s*°?$`);
const GPS_INPUT = new RegExp(`^${GPS_NUMBER}$`);
const TAG_NUMBER_RE = /[+-]?(?:\d+(?:\.\d+)?|\.\d+)/;
function gpsDecimal(value, ref, axis) {
  const text = asString(value).trim();
  const suffix = text.match(/(NORTH|SOUTH|EAST|WEST|[NSEW])$/i);
  const coordinate = suffix ? text.slice(0, suffix.index).trim() : text;
  const parts = coordinate.match(/^([+-]?\d+(?:\.\d+)?)\s*(?:deg|°|,)\s*(\d+(?:\.\d+)?)(?:(?:\s*['’′,]\s*|\s+)(\d+(?:\.\d+)?)\s*["”″]?)?\s*['’′]?$/i)
    || coordinate.match(GPS_DECIMAL);
  if (!parts) return '';
  const minutes = Number(parts[2] || 0);
  const seconds = Number(parts[3] || 0);
  if (minutes >= 60 || seconds >= 60) return '';
  const magnitude = Math.abs(Number(parts[1])) + minutes / 60 + seconds / 3600;
  if (!Number.isFinite(magnitude) || magnitude > (axis === 'latitude' ? 90 : 180)) return '';
  const hemisphere = suffix?.[1] || asString(ref).trim().match(/^(?:NORTH|SOUTH|EAST|WEST|[NSEW])$/i)?.[0];
  const direction = hemisphere?.[0].toUpperCase();
  if (direction && !(axis === 'latitude' ? 'NS' : 'EW').includes(direction)) return '';
  const negative = direction ? direction === 'S' || direction === 'W' : parts[1].startsWith('-');
  return String(Number((negative ? -magnitude : magnitude).toFixed(6)));
}

function coordinateFromTags(tags, keys, refs, axis) {
  for (const key of keys) {
    const value = tags[key];
    if (value == null || value === '') continue;
    let ref = '';
    // XMP and Composite coordinates already encode their hemisphere.
    if (!key.startsWith('XMP-') && !key.startsWith('Composite:')) {
      ref = tags[`${key}Ref`];
      if (ref == null || ref === '') ref = pick(tags, refs);
    }
    const parsed = gpsDecimal(value, ref, axis);
    if (parsed !== '') return parsed;
  }
  return '';
}

function containerCoordinates(tags) {
  for (const key of CONTAINER_GPS_KEYS) {
    const text = asString(tags[key]).trim();
    if (!text) continue;
    const iso = text.match(/^([+-]\d{2}(?:\.\d+)?)([+-]\d{3}(?:\.\d+)?)(?:[+-]\d+(?:\.\d+)?)?\/?$/);
    const [lat, lon] = iso ? [iso[1], iso[2]] : text.split(/\s*,\s*/, 2);
    if (!lon) continue;
    const latitude = gpsDecimal(lat, '', 'latitude');
    const longitude = gpsDecimal(lon, '', 'longitude');
    if (latitude !== '' && longitude !== '') return { latitude, longitude };
  }
  return null;
}
function tagNumber(text) {
  return Number(asString(text).match(TAG_NUMBER_RE)?.[0]);
}
function gpsNumber(value) {
  const number = tagNumber(asString(value));
  return Number.isFinite(number) ? String(number) : '';
}
function gpsInput(value, id, max = Infinity) {
  const text = asString(value).trim();
  if (!GPS_INPUT.test(text)) {
    throw new AppError('INVALID_GPS', t('ui.invalidGpsValue', { v0: id }));
  }
  const number = Number(text);
  if (!Number.isFinite(number) || Math.abs(number) > max) {
    throw new AppError('INVALID_GPS', Number.isFinite(max)
      ? t('ui.invalidGpsRange', { v0: id, v1: max })
      : t('ui.invalidGpsValue', { v0: id }));
  }
  return number;
}
function toDms(number) {
  const absolute = Math.abs(number);
  const degrees = Math.floor(absolute);
  const minutesValue = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesValue);
  const seconds = Number(((minutesValue - minutes) * 60).toFixed(5));
  return `${degrees} deg ${minutes}' ${seconds}"`;
}
function altitudeFromTags(value, ref) {
  const text = asString(value);
  const number = tagNumber(text);
  if (!Number.isFinite(number)) return '';
  const reference = asString(ref).trim();
  const label = reference || text;
  const below = reference === '1' || /below\s+sea\s+level/i.test(label);
  const above = reference === '0' || /above\s+sea\s+level/i.test(label);
  return String(below ? -Math.abs(number) : above ? Math.abs(number) : number);
}
function altitudeFromKeys(tags, keys) {
  for (const key of keys) {
    const raw = tags[key];
    if (raw == null || raw === '') continue;
    const ref = key.startsWith('Composite:')
      ? tags['Composite:GPSAltitudeRef']
      : key.startsWith('XMP-')
        ? tags['XMP-exif:GPSAltitudeRef']
        : pick(tags, GPS_ALT_REF);
    const value = altitudeFromTags(raw, ref);
    if (value.trim()) return value;
  }
  return '';
}
function coordinateXmp(number, negative, positive) {
  return `${toDms(number)} ${number < 0 ? negative : positive}`;
}
function toGpsDate(value) {
  const date = toDateInput(value);
  return date ? date.replace(/-/g, ':') : '';
}
const WRITE_ALIASES = {
  'XMP-iptcCore:Source': 'XMP-photoshop:Source',
  'XMP-iptcCore:AuthorsPosition': 'XMP-photoshop:AuthorsPosition',
  'XMP-iptcExt:CopyrightOwner': 'XMP-plus:CopyrightOwnerName',
  'Xmp.xmp.Rating': 'XMP-xmp:Rating',
  'Xmp.xmp.Label': 'XMP-xmp:Label',
};
function withSafeName(file, extension) {
  const ext = extension || 'jpg';
  return new File([file], `input.${ext}`, { type: file.type || meta.mime });
}
function firstUsableTag(tags, keys, normalize, empty = '') {
  for (const key of keys) {
    const raw = tags[key];
    if (raw == null || raw === '') continue;
    const value = normalize(raw, key);
    if (Array.isArray(value) ? value.length : value.trim()) return value;
  }
  return empty;
}
export function mapTags(tags, subtype) {
  const flash = xmpFlashCode(tags);
  if (flash !== undefined) tags = { ...tags, 'XMP-exif:Flash': flash };
  const xmp = xmpOnly(subtype);
  const out = {};
  for (const [id, baseKeys] of READ_FIELDS) {
    if (xmp && id === 'comment') continue;
    const keys = xmp && CAMERA_XMP_READ[id] ? CAMERA_XMP_READ[id]
      : xmp && GPS_XMP_READ[id] ? GPS_XMP_READ[id] : baseKeys;
    if (id === 'date' || id === 'dateTaken' || id === 'gpsDate') out[id] = firstUsableTag(tags, keys, toDateInput);
    else if (id === 'keywords') out[id] = firstUsableTag(tags, keys, asArray, []);
    else if (id === 'gpsLatitude') out[id] = coordinateFromTags(tags, keys, GPS_LAT_REF, 'latitude');
    else if (id === 'gpsLongitude') out[id] = coordinateFromTags(tags, keys, GPS_LON_REF, 'longitude');
    else if (id === 'gpsAltitude') out[id] = altitudeFromKeys(tags, keys);
    else if (id === 'rating') out[id] = firstUsableTag(tags, keys, gpsNumber);
    else if (EXPOSURE_NORMALIZE[id]) out[id] = firstUsableTag(tags, keys, EXPOSURE_NORMALIZE[id]);
    else out[id] = firstUsableTag(tags, keys, asString);
  }
  if (out.gpsLatitude === '' && out.gpsLongitude === '') {
    const pair = containerCoordinates(tags);
    if (pair) {
      out.gpsLatitude = pair.latitude;
      out.gpsLongitude = pair.longitude;
    }
  }
  return out;
}
export function describeFile(tags) {
  return {
    format: asString(tags['File:FileType']),
    width: tags['File:ImageWidth'] || tags['EXIF:ImageWidth'] || '',
    height: tags['File:ImageHeight'] || tags['EXIF:ImageHeight'] || '',
    kind: 'image',
  };
}
const RAW_GROUPS = /^(XMP|EXIF|GPS|IFD0|ExifIFD|IPTC|ICC_Profile|PNG|RIFF|Photoshop)/i;
export function collectRaw(tags) {
  const rows = [];
  for (const [key, value] of Object.entries(tags)) {
    if (!RAW_GROUPS.test(key) && !CONTAINER_GPS_KEY_SET.has(key)) continue;
    if (binaryLike(value)) continue;
    const text = rawValue(value);
    if (!text) continue;
    rows.push({ group: key.split(':')[0] || '', tag: key, value: text });
  }
  return rows.sort((a, b) => a.tag.localeCompare(b.tag));
}
export function buildTagMap(payload, subtype) {
  const set = payload?.set || {};
  const remove = new Set(payload?.remove || []);
  const tags = {};
  const add = (key, value) => {
    if (value !== undefined) tags[key] = value;
  };
  const clear = (keys) => keys.forEach((key) => add(key, ''));
  const xmp = xmpCamera(subtype);
  const map = {
    title: ['XMP-dc:Title'],
    creator: xmp ? ['XMP-dc:Creator'] : ['XMP-dc:Creator', 'EXIF:Artist'],
    description: xmp ? ['XMP-dc:Description'] : ['XMP-dc:Description', 'EXIF:ImageDescription'],
    keywords: ['XMP-dc:Subject'],
    rights: xmp ? ['XMP-dc:Rights'] : ['XMP-dc:Rights', 'EXIF:Copyright'],
    date: ['XMP-xmp:CreateDate'],
    software: xmp ? ['XMP-xmp:CreatorTool'] : ['XMP-xmp:CreatorTool', 'EXIF:Software'],
    comment: ['EXIF:UserComment'],
    make: [xmp ? 'XMP-tiff:Make' : 'EXIF:Make'],
    model: [xmp ? 'XMP-tiff:Model' : 'EXIF:Model'],
    lens: [xmp ? 'XMP-aux:Lens' : 'EXIF:LensModel'],
    dateTaken: [xmp ? 'XMP-exif:DateTimeOriginal' : 'EXIF:DateTimeOriginal'],
    gpsLatitude: xmp ? ['XMP-exif:GPSLatitude'] : ['GPS:GPSLatitude', 'GPS:GPSLatitudeRef'],
    gpsLongitude: xmp ? ['XMP-exif:GPSLongitude'] : ['GPS:GPSLongitude', 'GPS:GPSLongitudeRef'],
    gpsAltitude: xmp ? ['XMP-exif:GPSAltitude', 'XMP-exif:GPSAltitudeRef'] : ['GPS:GPSAltitude', 'GPS:GPSAltitudeRef'],
    gpsDate: xmp ? ['XMP-exif:GPSDateTime'] : ['GPS:GPSDateStamp'],
    credit: ['XMP-photoshop:Credit'],
    source: ['XMP-iptcCore:Source'],
    captionWriter: ['XMP-photoshop:CaptionWriter'],
    jobTitle: ['XMP-iptcCore:AuthorsPosition'],
    copyrightOwner: ['XMP-iptcExt:CopyrightOwner'],
    rating: ['Xmp.xmp.Rating'],
    label: ['Xmp.xmp.Label'],
    identifier: ['XMP-dc:Identifier'],
    location: ['XMP-iptcCore:Location'],
  };
  for (const definition of EXPOSURE_DEFINITIONS) {
    map[definition.id] = [xmp ? definition.xmpTag : definition.exifTag];
  }
  for (const [id, keys] of Object.entries(map)) {
    if (xmp && id === 'comment') continue;
    if (remove.has(id)) {
      if (xmp && id === 'flash') {
        clear(XMP_FLASH_PARTS.map((name) => `XMP-exif:${name}`));
        continue;
      }
      clear(keys);
      continue;
    }
    if (!(id in set)) continue;
    const value = set[id];
    if (id === 'keywords') {
      const arr = asArray(value);
      add(keys[0], arr);
    } else if (id === 'date') {
      add('XMP-xmp:CreateDate', toIsoDate(value));
    } else if (id === 'dateTaken') {
      add(keys[0], toExifDate(value));
    } else if (id === 'gpsLatitude') {
      const latitude = gpsInput(value, 'lintang', 90);
      add(keys[0], xmp ? coordinateXmp(latitude, 'S', 'N') : toDms(latitude));
      if (!xmp) add(keys[1], latitude < 0 ? 'S' : 'N');
    } else if (id === 'gpsLongitude') {
      const longitude = gpsInput(value, 'bujur', 180);
      add(keys[0], xmp ? coordinateXmp(longitude, 'W', 'E') : toDms(longitude));
      if (!xmp) add(keys[1], longitude < 0 ? 'W' : 'E');
    } else if (id === 'gpsAltitude') {
      const altitude = gpsInput(value, 'ketinggian');
      add(keys[0], String(Math.abs(altitude)));
      add(keys[1], altitude < 0 ? 'Below Sea Level' : 'Above Sea Level');
    } else if (id === 'rating') {
      add(keys[0], gpsNumber(value));
    } else if (EXPOSURE_PARSE[id]) {
      const parsed = EXPOSURE_PARSE[id](value);
      if (xmp && id === 'flash') {
        const code = Number(parsed);
        // XMP's five components can represent only the seven EXIF flash bits.
        if (code > 127) invalidExposure('flash');
        const parts = [code & 1, (code >> 1) & 3, (code >> 3) & 3, (code >> 5) & 1, (code >> 6) & 1];
        XMP_FLASH_PARTS.forEach((name, index) => add(`XMP-exif:${name}#`, String(parts[index])));
      } else {
        add(`${keys[0]}${id === 'flash' || id === 'whiteBalance' ? '#' : ''}`, parsed);
      }
    } else if (id === 'gpsDate') {
      add(keys[0], toGpsDate(value));
    } else {
      const text = asString(value);
      for (const key of keys) add(key, text);
    }
  }
  if (subtype === 'jpeg' || subtype === 'tiff') {
    add('IPTC:Keywords', tags['XMP-dc:Subject']);
    add('IPTC:By-line', tags['XMP-dc:Creator']);
    add('IPTC:Caption-Abstract', tags['XMP-dc:Description']);
    add('IPTC:CopyrightNotice', tags['XMP-dc:Rights']);
  }
  for (const item of payload?.custom || []) {
    const key = asString(item?.key).trim();
    if (!key) continue;
    if (xmp && !/^XMP[-.]/i.test(key)) throw new AppError('UNSUPPORTED_TAG', t('ui.unsupportedTagWrite', { v0: key }));
    add(key, asString(item?.value));
  }
  for (const key of payload?.customRemove || []) {
    if (key) {
      const name = asString(key).trim();
      if (xmp && !/^XMP[-.]/i.test(name)) throw new AppError('UNSUPPORTED_TAG', t('ui.unsupportedTagRemove', { v0: name }));
      add(name, '');
    }
  }
  for (const key of payload?.rawRemove || []) {
    if (key) {
      const name = asString(key).trim();
      if (xmp && !/^XMP[-.]/i.test(name)) throw new AppError('UNSUPPORTED_TAG', t('ui.unsupportedTagRemove', { v0: name }));
      add(name, '');
    }
  }
  return tags;
}
export async function read(file, options = {}) {
  const { readTags } = await import('../engines/exiftool.js');
  const safeFile = withSafeName(file, options.extension);
  const tags = await readTags(safeFile);
  return {
    fields: mapTags(tags, options.subtype),
    raw: collectRaw(tags),
    info: describeFile(tags),
    mediaProof: options.subtype === 'tiff' ? await (await import('../core/media-proof.js')).mediaProof(file, 'tiff') : undefined,
    warnings: [],
  };
}
export async function write(file, payload, options = {}, report = () => {}) {
  const tags = buildTagMap(payload, options.subtype);
  const engineTags = {};
  for (const [key, value] of Object.entries(tags)) {
    engineTags[WRITE_ALIASES[key] || key] = value;
  }
  if (!Object.keys(engineTags).length) {
    throw new AppError('NO_CHANGES', 'Tidak ada metadata yang perlu ditulis.');
  }
  const { writeTags, readTags } = await import('../engines/exiftool.js');
  const safeFile = withSafeName(file, options.extension);
  report({ stage: 'Menulis metadata ke gambar…', pct: 35 });
  let bytes;
  try {
    bytes = await writeTags(safeFile, engineTags);
  } catch (error) {
    throw new AppError('WRITE_FAILED', 'Gagal menulis metadata gambar.', error.message || String(error));
  }
  report({ stage: 'Memverifikasi hasil…', pct: 78 });
  const blob = new Blob([bytes], { type: options.mime || file.type || 'application/octet-stream' });
  const outputFile = new File([bytes], `output.${options.extension || 'jpg'}`, { type: blob.type });
  const tagsAfter = await readTags(outputFile);
  const after = mapTags(tagsAfter, options.subtype);
  const warnings = verify(payload, after, options.subtype);
  if (EXPOSURE_IDS.some((id) => Object.hasOwn(payload?.set || {}, id))) {
    warnings.push('Data kamera ditulis manual, bukan data asli kamera.');
  }
  return {
    blob,
    fields: after,
    raw: collectRaw(tagsAfter),
    info: describeFile(tagsAfter),
    mediaProof: options.subtype === 'tiff' ? await (await import('../core/media-proof.js')).mediaProof(outputFile, 'tiff') : undefined,
    warnings,
  };
}
function verify(payload, after, subtype) {
  const warnings = [];
  const xmp = xmpOnly(subtype);
  for (const [id, value] of Object.entries(payload?.set || {})) {
    if (!Object.hasOwn(READ_MAP, id) || (xmp && id === 'comment')) continue;
    if (!(id in after)) continue;
    if (!sameValue(value, after[id])) {
      warnings.push(`Field "${id}" tidak terbaca kembali persis seperti yang diminta.`);
    }
  }
  for (const id of payload?.remove || []) {
    if (!Object.hasOwn(READ_MAP, id) || (xmp && id === 'comment')) continue;
    if (after[id] && asString(after[id]).trim()) {
      warnings.push(`Field "${id}" belum sepenuhnya terhapus.`);
    }
  }
  return warnings;
}
async function dispose() {
  const { disposeExifToolRuntime } = await import('../engines/exiftool.js');
  await disposeExifToolRuntime();
}
export default {
  meta, sections, fields, sectionsFor, fieldsFor, xmpOnly,
  EXPOSURE_FIELDS, exposureFieldForTag, read, write, dispose,
};
