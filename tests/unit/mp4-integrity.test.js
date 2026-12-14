/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fields, meta, read, write } from '../../assets/js/formats/mp4.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { buildChangePlan } from '../../assets/js/core/change-plan.js';
import { verifyIntegrity } from '../../assets/js/core/integrity.js';
import { t } from '../../assets/js/i18n/index.js';

const adapter = { meta, fields, read, write };
const detection = { id: 'mp4', subtype: 'mp4', ext: 'mp4', mime: 'video/mp4', label: 'MP4 / M4A' };
const video = await readFile(new URL('../../tests/fixtures/clip.mp4', import.meta.url));

async function saveWithCover(coverName) {
  const coverBytes = new Uint8Array(await readFile(new URL(`../../tests/fixtures/${coverName}`, import.meta.url)));
  const mimeType = coverName.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const file = new File([video], 'clip.mp4', { type: 'video/mp4' });
  const readResult = await read(file, { extension: 'mp4', subtype: 'mp4' });
  const baseline = createSnapshot({ adapter, detection, readResult });
  const payload = {
    set: {
      title: 'integration title',
      artist: 'integration artist',
      album: 'integration album',
      genre: 'integration genre',
      copyright: 'integration copyright',
    },
    cover: { action: 'set', data: coverBytes, mimeType, name: coverName },
  };
  const plan = buildChangePlan({ adapter, detection, baseline, payload, outputName: 'out.mp4' });
  const result = await write(file, plan.payload, { extension: 'mp4', subtype: 'mp4', mime: 'video/mp4', outputName: 'out.mp4' }, () => {});
  const after = createSnapshot({ adapter, detection, readResult: result });
  const integrity = verifyIntegrity(plan, after);
  const reopened = await read(result.blob, { extension: 'mp4', subtype: 'mp4' });
  return { plan, after, integrity, coverBytes, warnings: reopened.warnings };
}

function unexpectedFindings(integrity) {
  return integrity.findings
    .filter((finding) => finding.severity === 'error' || finding.code === 'METADATA_ADDED')
    .map((finding) => `${finding.code}:${finding.target}`);
}

for (const coverName of ['pattern.jpg', 'pattern.webp']) {
  test(`MP4 write keeps planned XMP mirrors and the ${coverName} cover verifiable`, async () => {
    const { plan, after, integrity, coverBytes, warnings } = await saveWithCover(coverName);
    assert.deepEqual(unexpectedFindings(integrity), []);
    assert.notEqual(integrity.status, 'failed');
    const coverOp = plan.operations.find((operation) => operation.kind === 'cover');
    assert.ok(coverOp, 'plan must contain the cover operation');
    assert.equal(after.cover.present, true);
    assert.equal(after.cover.size, coverBytes.length);
    assert.equal(after.cover.hash, coverOp.afterCover.hash);
    if (coverName.endsWith('.webp')) {
      assert.ok(warnings.includes(t('ui.coverStoredButPlayerMayNotShowIt')),
        'a covr type players cannot show must be reported on reopen');
    } else {
      assert.deepEqual(warnings, []);
    }
  });
}

test('MOV write does not report ExifTool metadata handlers as new tags', async () => {
  const movAdapter = { meta, fields, read, write };
  const movDetection = { id: 'mp4', subtype: 'mov', ext: 'mov', mime: 'video/quicktime', label: 'MOV' };
  const file = new File([await readFile(new URL('../../tests/fixtures/clip.mov', import.meta.url))], 'clip.mov', { type: 'video/quicktime' });
  const readResult = await read(file, { extension: 'mov', subtype: 'mov' });
  const baseline = createSnapshot({ adapter: movAdapter, detection: movDetection, readResult });
  const plan = buildChangePlan({
    adapter: movAdapter,
    detection: movDetection,
    baseline,
    payload: { set: { title: 'integration title' } },
    outputName: 'out.mov',
  });
  const result = await write(file, plan.payload, { extension: 'mov', subtype: 'mov', mime: 'video/quicktime' }, () => {});
  const after = createSnapshot({ adapter: movAdapter, detection: movDetection, readResult: result });
  assert.deepEqual(unexpectedFindings(verifyIntegrity(plan, after)), []);
});
