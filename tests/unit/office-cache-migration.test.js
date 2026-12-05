/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { ENGINE_VERSION } from '../../assets/js/core/build.js';

test('v8 migration refreshes Office while reusing image and media adapters', async () => {
  const source = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');
  const block = source.match(/async function migratePreviousEngineCache\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(block);
  const scope = 'https://example.test/app/';
  const paths = ['assets/js/formats/office.js', 'assets/js/formats/image.js', 'assets/vendor/mediabunny.mjs'];
  const legacy = new Map(paths.map((path) => [new URL(path, scope).href, `old:${path}`]));
  const stored = new Map();
  const fetched = [];
  const current = {
    put: async (request, response) => stored.set(request.url || request, response),
    delete: async (url) => stored.delete(url),
  };
  const migrate = runInNewContext(`(${block})`, {
    caches: {
      keys: async () => ['meinsert-engine-v8'],
      open: async (name) => name === 'meinsert-engine-v8' ? {
        keys: async () => [...legacy.keys()].map((url) => ({ url })),
        match: async (request) => new Response(legacy.get(request.url)),
      } : current,
    },
    self: { registration: { scope } },
    ENGINE_VERSION,
    ENGINE_HEADER: 'x-meinsert-engine-version',
    BROTLI_WASM_PATH: './engine.wasm.br',
    INSTALL_FETCH_TIMEOUT_MS: 1000,
    optionalPathSet: () => new Set(paths.map((path) => new URL(path, scope).pathname)),
    isSameOrigin: (url) => new URL(url).origin === new URL(scope).origin,
    cachedOptionalResponse: async (cache, url) => stored.get(url),
    fetchAndStore: async (cache, url) => {
      fetched.push(url);
      await cache.put(url, new Response(`fresh:${url}`));
    },
    URL, Headers, Response, AbortController, setTimeout, clearTimeout,
  });
  await migrate();
  assert.deepEqual(fetched, [new URL(paths[0], scope).href]);
  for (const path of paths.slice(1)) {
    const response = stored.get(new URL(path, scope).href);
    assert.equal(await response.text(), `old:${path}`);
    assert.equal(response.headers.get('x-meinsert-engine-version'), ENGINE_VERSION);
  }
  assert.match(await stored.get(new URL(paths[0], scope).href).text(), /^fresh:/);
});
