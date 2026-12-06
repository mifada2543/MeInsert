/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import image from '../../assets/js/formats/image.js';
import { createSnapshot } from '../../assets/js/core/metadata-snapshot.js';
import { buildChangePlan } from '../../assets/js/core/change-plan.js';
import { verifyIntegrity } from '../../assets/js/core/integrity.js';

for (const [subtype, extension] of [['jpeg', 'jpg'], ['png', 'png'], ['webp', 'webp']]) {
  test(`${subtype} exposure edits pass full integrity and preserve unrelated camera values`, async () => {
    const options = { subtype, extension, mime: `image/${subtype}` };
    const detection = { id: 'image', ...options };
    const source = new File([readFileSync(`tests/fixtures/pattern.${extension}`)], `input.${extension}`, { type: options.mime });
    const baseline = await image.read(source, options);
    const initial = { iso: '200', shutter: '1/125', fNumber: 'f/2.8', focalLength: '50 mm',
      exposureCompensation: '-0.3 EV', flash: '1', whiteBalance: 'Manual' };
    const payload = { set: Object.fromEntries(Object.entries(initial).map(([id, value]) => [id,
      image.fieldsFor(subtype).find((field) => field.id === id)?.normalize?.(value) ?? value])) };
    const plan = buildChangePlan({ adapter: image, detection,
      baseline: createSnapshot({ adapter: image, detection, readResult: baseline }), payload });
    const written = await image.write(source, plan.payload, options);
    const result = verifyIntegrity(plan, createSnapshot({ adapter: image, detection, readResult: written }));
    assert.notEqual(result.status, 'failed', JSON.stringify(result.findings));
    for (const [id, value] of Object.entries(payload.set)) assert.equal(written.fields[id], value, id);
    assert.equal(written.fields.creator, baseline.fields.creator, 'original creator preserved');

    const output = new File([written.blob], `output.${extension}`, { type: options.mime });
    const titlePlan = buildChangePlan({ adapter: image, detection,
      baseline: createSnapshot({ adapter: image, detection, readResult: written }), payload: { set: { title: 'Only title changed' } } });
    const titleResult = await image.write(output, titlePlan.payload, options);
    const titleIntegrity = verifyIntegrity(titlePlan, createSnapshot({ adapter: image, detection, readResult: titleResult }));
    assert.notEqual(titleIntegrity.status, 'failed', JSON.stringify(titleIntegrity.findings));
    for (const id of Object.keys(initial)) assert.equal(titleResult.fields[id], written.fields[id], `${id} preserved`);

    const flashValue = image.fieldsFor(subtype).find((field) => field.id === 'flash').normalize('65');
    const flashPlan = buildChangePlan({ adapter: image, detection,
      baseline: createSnapshot({ adapter: image, detection, readResult: titleResult }),
      payload: { set: { flash: flashValue, whiteBalance: 'Auto' } } });
    const flashResult = await image.write(new File([titleResult.blob], `flash.${extension}`), flashPlan.payload, options);
    const flashIntegrity = verifyIntegrity(flashPlan, createSnapshot({ adapter: image, detection, readResult: flashResult }));
    assert.notEqual(flashIntegrity.status, 'failed', JSON.stringify(flashIntegrity.findings));
    assert.equal(flashResult.fields.flash, flashValue);
    assert.equal(flashResult.fields.whiteBalance, 'Auto');
  });
}
