/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { ROOT, SITE_FILES, SITE_PREFIXES } from '../bin/meinsert.js';

const DIST = join(ROOT, 'dist');
const MTIME = new Date('2026-01-01T00:00:00Z');
const EXCLUDED = /^assets\/vendor\/exiftool-wasm\/[^/]+\.wasm$/;

async function walk(dir, base) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${base}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await walk(join(dir, entry.name), path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

const { version } = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
const paths = new Set([...SITE_FILES, 'LICENSE', '_headers']);
for (const raw of SITE_PREFIXES) {
  const prefix = raw.replace(/\/+$/, '');
  for (const path of await walk(join(ROOT, prefix), prefix)) {
    if (!EXCLUDED.test(path)) paths.add(path);
  }
}
const entries = {};
for (const path of [...paths].sort()) {
  entries[path] = new Uint8Array(await readFile(join(ROOT, path)));
}
const archive = zipSync(entries, { level: 6, mtime: MTIME });
await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
const name = `meinsert-site-${version}.zip`;
await writeFile(join(DIST, name), archive);
console.log(`${name}: ${Object.keys(entries).length} files, ${archive.byteLength} bytes`);
