/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { exiftoolBuild } from './image-engine-build.js';

export const FORMAT_CAPABILITIES = [
  { id: 'jpg', label: 'JPG', group: 'image', status: 'full', offlineFeature: 'image', chip: true },
  { id: 'png', label: 'PNG', group: 'image', status: 'full', offlineFeature: 'image', chip: true },
  { id: 'webp', label: 'WebP', group: 'image', status: 'full', offlineFeature: 'image', chip: true },
  { id: 'tiff', label: 'TIFF', group: 'image', status: 'full', offlineFeature: 'image', chip: true },
  { id: 'pdf', label: 'PDF', group: 'pdf', status: 'full', offlineFeature: 'pdf', chip: true },
  { id: 'mp3', label: 'MP3', group: 'audio', status: 'full', offlineFeature: 'audio', chip: true },
  { id: 'flac', label: 'FLAC', group: 'audio', status: 'full', offlineFeature: 'audio', chip: true },
  { id: 'ogg', label: 'OGG', group: 'audio', status: 'full', offlineFeature: 'audio', chip: true },
  { id: 'mp4', label: 'MP4', group: 'video', status: 'full', offlineFeature: 'image', chip: true },
  { id: 'mkv', label: 'MKV', group: 'video', status: 'full', offlineFeature: 'audio', chip: true },
  { id: 'epub', label: 'EPUB', group: 'office', status: 'bestEffort', offlineFeature: 'office', chip: true },
  { id: 'svg', label: 'SVG', group: 'image', status: 'bestEffort', offlineFeature: 'office', chip: true },
  { id: 'docx', label: 'DOCX', group: 'office', status: 'full', offlineFeature: 'office', chip: true },
  { id: 'xlsx', label: 'XLSX', group: 'office', status: 'full', offlineFeature: 'office', chip: true },
  { id: 'pptx', label: 'PPTX', group: 'office', status: 'full', offlineFeature: 'office', chip: true },
  { id: 'odt', label: 'ODT', group: 'office', status: 'full', offlineFeature: 'office', chip: false },
  { id: 'ods', label: 'ODS', group: 'office', status: 'full', offlineFeature: 'office', chip: false },
  { id: 'odp', label: 'ODP', group: 'office', status: 'full', offlineFeature: 'office', chip: false },
  { id: 'docm', label: 'DOCM', group: 'office', status: 'bestEffort', offlineFeature: 'office', chip: false },
  { id: 'xlsm', label: 'XLSM', group: 'office', status: 'bestEffort', offlineFeature: 'office', chip: false },
  { id: 'pptm', label: 'PPTM', group: 'office', status: 'bestEffort', offlineFeature: 'office', chip: false },
  { id: 'avif', label: 'AVIF', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'heic', label: 'HEIC', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'dng', label: 'DNG', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'cr2', label: 'CR2', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'cr3', label: 'CR3', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'nef', label: 'NEF', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'arw', label: 'ARW', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'orf', label: 'ORF', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'rw2', label: 'RW2', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'raf', label: 'RAF', group: 'image', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'braw', label: 'BRAW', group: 'video', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'r3d', label: 'R3D', group: 'video', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'arriraw', label: 'ARRIRAW', group: 'video', status: 'bestEffort', offlineFeature: 'image', chip: true },
  { id: 'signed-pdf', label: 'PDF + tanda tangan', group: 'pdf', status: 'bestEffort', offlineFeature: 'pdf', chip: false },
  { id: 'doc-legacy', label: '.doc/.xls/.ppt', group: 'office', status: 'unsupported', offlineFeature: 'office', chip: false },
  { id: 'encrypted', label: 'Office terenkripsi', group: 'office', status: 'unsupported', offlineFeature: 'office', chip: false },
  { id: 'flac-in-ogg', label: 'FLAC-in-Ogg', group: 'audio', status: 'unsupported', offlineFeature: 'audio', chip: false },
  { id: 'speex', label: 'Speex', group: 'audio', status: 'unsupported', offlineFeature: 'audio', chip: false },
];
export const STATUS_KEYS = {
  full: 'ui.statusFullySupported',
  bestEffort: 'ui.statusBestEffort',
  unsupported: 'ui.statusUnsupported',
};
export const CHIP_GROUP_KEYS = Object.freeze({
  image: 'ui.formatGroupImage',
  pdf: 'ui.formatGroupPdf',
  audio: 'ui.formatGroupAudio',
  video: 'ui.formatGroupVideo',
  office: 'ui.formatGroupOffice',
});
export const OFFICE_NOTE_KEY = 'ui.officeFormatsNote';
export const SHARED_SHELL_URLS = Object.freeze([
  './assets/js/workers/rpc.js',
  './assets/js/core/errors.js',
  './assets/js/core/tag-utils.js',
  './assets/js/core/image-utils.js',
  './assets/js/core/integrity-rules.js',
]);
export const OFFLINE_FEATURES = [
  {
    id: 'audio',
    labelKey: 'ui.offlineFeatureAudio',
    bytes: 2_442_910,
    urls: [
      './assets/vendor/mediabunny.mjs',
      './assets/vendor/mediabunny-flac-encoder.mjs',
      './assets/vendor/mediabunny-flac-worker.mjs',
      './assets/vendor/mediabunny-aac-encoder.mjs',
      './assets/vendor/mediabunny-aac-worker.mjs',
      './assets/vendor/mediabunny-mp3-encoder.mjs',
      './assets/vendor/mediabunny-mp3-worker.mjs',
      './assets/js/workers/media.worker.js',
      './assets/js/formats/mp3.js',
      './assets/js/formats/flac.js',
      './assets/js/formats/ogg.js',
      './assets/js/formats/mkv.js',
      './assets/js/formats/vorbis-common.js',
      './assets/js/formats/vorbis-pictures.js',
      './assets/js/core/ogg-comment.js',
      './assets/vendor/browser-id3-writer.mjs',
      './assets/js/core/id3-sylt.js',
      './assets/js/core/id3-passthrough.js',
      './assets/js/core/mp3-cut.js',
    ],
  },
  {
    id: 'image',
    labelKey: 'ui.offlineFeatureImage',
    bytes: 2_806_295 + exiftoolBuild.brotliBytes,
    urls: [
      './assets/vendor/exiftool-wasm/index.js',
      './assets/vendor/brotli-decode.mjs',
      './assets/vendor/fflate.mjs',
      `./assets/vendor/exiftool-wasm/${exiftoolBuild.name}.br`,
      './assets/js/workers/exiftool.worker.js',
      './assets/js/formats/image.js',
      './assets/js/formats/mp4.js',
      './assets/js/engines/exiftool.js',
      './assets/vendor/mediabunny.mjs',
      './assets/vendor/mediabunny-flac-encoder.mjs',
      './assets/vendor/mediabunny-flac-worker.mjs',
      './assets/vendor/mediabunny-aac-encoder.mjs',
      './assets/vendor/mediabunny-aac-worker.mjs',
      './assets/vendor/mediabunny-mp3-encoder.mjs',
      './assets/vendor/mediabunny-mp3-worker.mjs',
      './assets/js/core/id3-passthrough.js',
      './assets/js/core/mp3-cut.js',
    ],
  },
  {
    id: 'pdf',
    labelKey: 'ui.offlineFeaturePdf',
    bytes: 548_950,
    urls: ['./assets/vendor/pdf-lib.esm.js', './assets/js/workers/pdf.worker.js', './assets/js/formats/pdf.js'],
  },
  {
    id: 'office',
    labelKey: 'ui.offlineFeatureOffice',
    bytes: 213_967,
    urls: [
      './assets/vendor/fflate.mjs',
      './assets/js/core/office-zip.js',
      './assets/js/core/zip-directory.js',
      './assets/js/workers/office.worker.js',
      './assets/js/formats/office.js',
      './assets/js/workers/document.worker.js',
      './assets/js/formats/epub.js',
      './assets/js/formats/svg.js',
      './assets/js/core/office-xml.js',
      './assets/js/core/office-package.js',
    ],
  },
];
export function visibleChips() {
  return FORMAT_CAPABILITIES.filter((entry) => entry.chip);
}
export function statusSummary() {
  return Object.keys(STATUS_KEYS).map((status) => ({
    status,
    key: STATUS_KEYS[status],
    count: FORMAT_CAPABILITIES.filter((entry) => entry.status === status).length,
  }));
}
export function features() {
  return OFFLINE_FEATURES.map((feature) => ({ ...feature, urls: [...feature.urls] }));
}
export function featureFor(id) {
  return OFFLINE_FEATURES.find((feature) => feature.id === id) || null;
}
