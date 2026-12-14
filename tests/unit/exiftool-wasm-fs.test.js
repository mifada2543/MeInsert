/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { writeMetadata } from '../../assets/vendor/exiftool-wasm/index.js';
import { mediaProof, sameMediaProof } from '../../assets/js/core/media-proof.js';

const root = new URL('../../', import.meta.url);
const fixture = new Uint8Array(await readFile(new URL('tests/fixtures/clip.mp4', root)));
const PAD_BYTES = 48 * 1024 * 1024;

function paddedMp4(bytes, total) {
  const padding = Math.max(0, total - bytes.length - 8);
  const box = new Uint8Array(8 + padding);
  new DataView(box.buffer).setUint32(0, box.length);
  box.set([0x66, 0x72, 0x65, 0x65], 4);
  const out = new Uint8Array(bytes.length + box.length);
  out.set(bytes);
  out.set(box, bytes.length);
  return out;
}

test('ExifTool WASM writes a large MP4 without quadratic buffer growth', { timeout: 120_000 }, async () => {
  const input = new File([paddedMp4(fixture, PAD_BYTES)], 'padded.mp4', { type: 'video/mp4' });
  const started = performance.now();
  const result = await writeMetadata(input, { Title: 'regression' }, { args: ['-m'] });
  const elapsed = performance.now() - started;
  assert.equal(result.success, true, result.error);
  const output = new File([new Uint8Array(result.data)], 'output.mp4', { type: 'video/mp4' });
  assert.ok(output.size >= input.size, 'padded payload must survive the rewrite');
  assert.ok(
    sameMediaProof(await mediaProof(input, 'mp4'), await mediaProof(output, 'mp4')),
    'mdat payload must be preserved',
  );
  assert.ok(elapsed < 20_000, `write took ${Math.round(elapsed)} ms; in-memory file growth may be quadratic again`);
});
