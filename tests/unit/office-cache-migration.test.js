/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { ENGINE_VERSION, CURRENT_VERSION } from '../../assets/js/core/build.js';

const root = new URL('../../', import.meta.url);
const source = await readFile(new URL('sw.js', root), 'utf8');
const scope = 'https://example.test/app/';
const href = (path) => new URL(path, scope).href;
const image = 'assets/js/formats/image.js';
const engine = 'assets/js/engines/exiftool.js';
const loader = 'assets/vendor/exiftool-wasm/index.js';
const mp4 = 'assets/js/formats/mp4.js';
const office = 'assets/js/formats/office.js';
const vorbis = 'assets/js/formats/vorbis-common.js';
const epub = 'assets/js/formats/epub.js';
const svg = 'assets/js/formats/svg.js';
const wasm = 'assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br';
const wasmBytes = await readFile(new URL(wasm, root));
const paths = [image, engine, office, vorbis, epub, svg, wasm,
  'assets/vendor/mediabunny.mjs', 'assets/js/formats/mp4.js',
  'assets/vendor/exiftool-wasm/index.js', 'assets/vendor/brotli-decode.mjs'];

function mockCache(entries = []) {
  const stored = new Map(entries);
  return {
    stored,
    keys: async () => [...stored.keys()].map((url) => ({ url })),
    match: async (request) => stored.get(request.url || request)?.clone(),
    put: async (request, response) => {
      const bytes = await response.arrayBuffer();
      stored.set(request.url || request, new Response(bytes, { status: response.status, headers: response.headers }));
    },
    delete: async (request) => stored.delete(request.url || request),
  };
}

function harness(versions, { failFetch = false } = {}) {
  const cachesByName = new Map();
  for (const version of versions) {
    cachesByName.set(`meinsert-engine-v${version}`, mockCache(paths.map((path) => [href(path),
      new Response(path === wasm ? wasmBytes : `v${version}:${path}`)])));
  }
  const fetched = [];
  const current = mockCache();
  const shell = mockCache([[href(image), new Response('shell:fresh-image')]]);
  cachesByName.set(ENGINE_VERSION, current);
  cachesByName.set(CURRENT_VERSION, shell);
  const worker = runInNewContext(`${source}\n({ migratePreviousEngineCache, cacheFirst, optionalPathSet, SHELL_URLS });`, {
    caches: {
      keys: async () => [...cachesByName.keys()],
      open: async (name) => {
        if (!cachesByName.has(name)) cachesByName.set(name, mockCache());
        return cachesByName.get(name);
      },
    },
    self: { registration: { scope }, location: { origin: new URL(scope).origin }, addEventListener() {} },
    fetch: async (url, options) => {
      fetched.push({ url, options });
      if (failFetch) throw new Error('offline');
      return new Response(`fresh:${url}`);
    },
    crypto: webcrypto,
    URL, Headers, Response, AbortController, ReadableStream, setTimeout, clearTimeout,
  });
  return { worker, current, fetched };
}

for (const version of [11, 10, 9, 8, 7, 6, 5, 4, 3]) {
  test(`v${version} to v12 refreshes changed adapters/bridge cumulatively and reuses WASM/media`, async () => {
    assert.equal(ENGINE_VERSION, 'meinsert-engine-v12');
    const { worker, current, fetched } = harness([version]);
    await worker.migratePreviousEngineCache();
    const changed = [image, engine, loader, mp4];
    if (version < 9) changed.push(office);
    if (version < 7) changed.push(vorbis);
    if (version < 5) changed.push(epub, svg);
    assert.deepEqual(fetched.map(({ url }) => url).sort(), changed.map(href).sort());
    assert.ok(fetched.every(({ options }) => options.cache === 'reload' && options.credentials === 'same-origin'));
    for (const path of paths) {
      const response = await current.match(href(path));
      assert.ok(response, `missing migrated ${path}`);
      assert.equal(response.headers.get('x-meinsert-engine-version'), ENGINE_VERSION);
      if (path === wasm) assert.deepEqual(Buffer.from(await response.arrayBuffer()), wasmBytes);
      else assert.equal(await response.text(), changed.includes(path) ? `fresh:${href(path)}` : `v${version}:${path}`);
    }
  });
}

test('migration chooses v9 before v8 and image adapter stays optional while camera mapping is shell', async () => {
  const { worker, current, fetched } = harness([8, 9]);
  await worker.migratePreviousEngineCache();
  assert.deepEqual(fetched.map(({ url }) => url).sort(), [image, engine, loader, mp4].map(href).sort());
  assert.equal(await (await current.match(href(office))).text(), `v9:${office}`);
  assert.equal(worker.SHELL_URLS.includes(`./${image}`), false);
  assert.ok(worker.SHELL_URLS.includes('./assets/js/core/camera-controls.js'));
  assert.ok(worker.optionalPathSet().has(new URL(href(image)).pathname));
  // The migrated fresh optional copy is what image fetches serve.
  assert.equal(await (await worker.cacheFirst({ url: href(image) })).text(), `fresh:${href(image)}`);
});

test('offline migration never copies stale image or ExifTool bridge as a fallback', async () => {
  const { worker, current } = harness([9], { failFetch: true });
  await worker.migratePreviousEngineCache();
  assert.equal(await current.match(href(image)), undefined);
  assert.equal(await current.match(href(engine)), undefined);
  assert.equal(await current.match(href(loader)), undefined);
  assert.equal(await current.match(href(mp4)), undefined);
  assert.equal(await (await current.match(href(office))).text(), `v9:${office}`);
  assert.deepEqual(Buffer.from(await (await current.match(href(wasm))).arrayBuffer()), wasmBytes);
});

test('migration preserves already refreshed v11 image/bridge/loader without fetching them again', async () => {
  const { worker, current, fetched } = harness([9]);
  for (const path of [image, engine, loader, mp4]) {
    await current.put(href(path), new Response(`already fresh:${path}`, { headers: { 'x-meinsert-engine-version': ENGINE_VERSION } }));
  }
  await worker.migratePreviousEngineCache();
  assert.deepEqual(fetched, []);
  for (const path of [image, engine, loader, mp4]) assert.equal(await (await current.match(href(path))).text(), `already fresh:${path}`);
});

test('a stale version header in the destination cache cannot suppress bridge/image refresh', async () => {
  const { worker, current, fetched } = harness([9]);
  for (const path of [image, engine, loader, mp4]) {
    await current.put(href(path), new Response('stale destination', { headers: { 'x-meinsert-engine-version': 'meinsert-engine-v9' } }));
  }
  await worker.migratePreviousEngineCache();
  assert.deepEqual(fetched.map(({ url }) => url).sort(), [image, engine, loader, mp4].map(href).sort());
  assert.equal(await (await worker.cacheFirst({ url: href(engine) })).text(), `fresh:${href(engine)}`);
});
