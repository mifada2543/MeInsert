/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { timeoutForAction } from '../../assets/js/core/worker-client.js';

const MB = 1024 * 1024;

test('worker watchdog timeouts scale with file size and stay bounded', () => {
  assert.equal(timeoutForAction('write'), 300_000);
  assert.equal(timeoutForAction('read'), 90_000);
  assert.equal(timeoutForAction('dispose', 10 * 1024 * MB), 10_000);
  const writeMedium = timeoutForAction('write', 250 * MB);
  const writeLarge = timeoutForAction('write', 800 * MB);
  assert.ok(writeMedium > 300_000 && writeLarge > writeMedium, 'write timeout must grow with size');
  assert.equal(timeoutForAction('write', 10 * 1024 * MB), 900_000, 'write timeout must stay capped');
  const readSmall = timeoutForAction('read', 10 * MB);
  const readLarge = timeoutForAction('read', 400 * MB);
  assert.equal(readSmall, 90_000);
  assert.ok(readLarge > readSmall, 'read timeout must grow with size');
  assert.equal(timeoutForAction('read', 10 * 1024 * MB), 300_000, 'read timeout must stay capped');
});
