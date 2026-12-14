/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { coverAcceptFor, coverFormatsFor, isSupportedCover } from '../../assets/js/core/image-utils.js';
const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0]);
const bmp = Uint8Array.from([0x42, 0x4d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
test('GIF and BMP are accepted for MP3, FLAC, OGG, and MKV', () => {
  for (const id of ['mp3', 'flac', 'ogg', 'mkv']) {
    assert.equal(isSupportedCover(gif, id), true, `gif ${id}`);
    assert.equal(isSupportedCover(bmp, id), true, `bmp ${id}`);
  }
});
test('GIF and BMP stay rejected for MP4 and images', () => {
  assert.equal(isSupportedCover(gif, 'mp4'), false);
  assert.equal(isSupportedCover(bmp, 'mp4'), false);
  assert.equal(isSupportedCover(gif, 'image'), false);
});
test('base cover formats remain accepted everywhere', () => {
  assert.equal(isSupportedCover(png, 'mp4'), true);
});
test('WebP is rejected for MP4 covr but stays accepted elsewhere', () => {
  assert.equal(isSupportedCover(webp, 'mp4'), false);
  assert.equal(isSupportedCover(webp, 'image'), true);
  assert.equal(isSupportedCover(webp, 'mp3'), true);
});
test('cover picker accepts match the container', () => {
  assert.match(coverAcceptFor('mp3'), /image\/gif/);
  assert.match(coverAcceptFor('mp3'), /image\/bmp/);
  assert.doesNotMatch(coverAcceptFor('mp4'), /image\/gif/);
  assert.doesNotMatch(coverAcceptFor('mp4'), /image\/webp/);
  assert.deepEqual(coverFormatsFor('mp4'), ['image/jpeg', 'image/png']);
});