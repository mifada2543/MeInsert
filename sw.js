/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
const CACHE_VERSION = 'meinsert-v92';
const ENGINE_VERSION = 'meinsert-engine-v12';
const LEGACY_SHELL_VERSION = 'meinsert-v51';
const BROTLI_WASM_PATH = './assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br';
const BROTLI_WASM_BYTES = 3638320;
const BROTLI_WASM_SHA256 = 'f676f8dd0b535972b4b8643b24ebcfc8662e35c6a9e47688519c0d7cac24d78d';
const INSTALL_FETCH_TIMEOUT_MS = 15_000;
const DOCUMENT_URLS = ['./NOTICE.md', './NOTICE-en.md', './TERMS.md', './TERMS-en.md', './PRIVACY.md', './PRIVACY-en.md'];
const SHELL_URLS = [
  ...DOCUMENT_URLS,
  './',
  './index.html',
  './single.html',
  './batch.html',
  './about.html',
  './privacy.html',
  './Terms.html',
  './manifest.json',
  './assets/css/app.bundle.css',
  './assets/js/theme-init.js',
  './assets/js/home.js',
  './assets/js/ui/policy-toc.js',
  './assets/js/app.js',
  './assets/js/i18n/index.js',
  './assets/js/i18n/id.js',
  './assets/js/i18n/en.js',
  './assets/js/editor/editor-state.js',
  './assets/js/editor/editor-shell.js',
  './assets/js/editor/editor-changes.js',
  './assets/js/editor/editor-view.js',
  './assets/js/editor/editor-file.js',
  './assets/js/editor/editor-save.js',
  './assets/js/core/change-plan.js',
  './assets/js/core/detector.js',
  './assets/js/core/errors.js',
  './assets/js/core/format-map.js',
  './assets/js/core/format-capabilities.js',
  './assets/js/core/image-engine-build.js',
  './assets/js/core/camera-controls.js',
  './assets/js/core/history.js',
  './assets/js/core/image-utils.js',
  './assets/js/core/integrity-rules.js',
  './assets/js/core/integrity.js',
  './assets/js/core/media-cut.js',
  './assets/js/core/media-kind.js',
  './assets/js/core/experiments.js',
  './assets/js/ui/audio-extract.js',
  './assets/js/workers/audio-extract-worker.js',
  './assets/js/core/mp3-cut.js',
  './assets/js/core/id3-passthrough.js',
  './assets/js/core/media-proof.js',
  './assets/js/core/memory-estimate.js',
  './assets/js/core/memory-meter.js',
  './assets/js/core/metadata-snapshot.js',
  './assets/js/core/offline-manifest.js',
  './assets/js/core/office-zip.js',
  './assets/js/core/office-xml.js',
  './assets/js/core/office-package.js',
  './assets/js/core/zip-directory.js',
  './assets/js/core/privacy-categories.js',
  './assets/js/core/pwa.js',
  './assets/js/core/build.js',
  './assets/js/core/metadata-presets.js',
  './assets/js/core/gps-fuzz.js',
  './assets/js/core/snapshot-diff.js',
  './assets/js/batch/batch-transform.js',
  './assets/js/ui/batch-tools.js',
  './assets/js/ui/presets.js',
  './assets/js/ui/raw-diff.js',
  './assets/js/ui/gps-fuzz.js',
  './assets/js/workers/batch-regex.worker.js',
  './assets/js/core/reload-guard.js',
  './assets/js/core/registry.js',
  './assets/js/core/tag-utils.js',
  './assets/js/core/timed-text.js',
  './assets/js/core/worker-client.js',
  './assets/js/core/write-guard.js',
  './assets/js/ui/batch-clean.js',
  './assets/js/ui/clean-metadata.js',
  './assets/js/ui/confirm.js',
  './assets/js/ui/change-history.js',
  './assets/js/ui/dom.js',
  './assets/js/ui/mobile-menu.js',
  './assets/js/ui/editing-navigation.js',
  './assets/js/ui/action-bar.js',
  './assets/js/ui/batch-action-bar.js',
  './assets/js/ui/engine-loading.js',
  './assets/js/ui/file-card.js',
  './assets/js/ui/office-preview.js',
  './assets/js/ui/format-chips.js',
  './assets/js/ui/form-view.js',
  './assets/js/ui/icons.js',
  './assets/js/ui/lightbox.js',
  './assets/js/ui/media-session.js',
  './assets/js/ui/quick-save.js',
  './assets/js/ui/policy-notice.js',
  './assets/js/ui/offline-settings.js',
  './assets/js/ui/timed-text-editor.js',
  './assets/js/ui/media-cut-editor.js',
  './assets/js/ui/raw-view.js',
  './assets/js/ui/result-view.js',
  './assets/js/ui/review-dialog.js',
  './assets/js/ui/scroll-reveal.js',
  './assets/js/ui/theme.js',
  './assets/js/ui/toast.js',
  './assets/js/formats/office.js',
  './assets/js/formats/epub.js',
  './assets/js/formats/svg.js',
  './assets/js/workers/document.worker.js',
  './assets/js/formats/raw-video.js',
  './assets/js/workers/exiftool.worker.js',
  './assets/js/workers/media.worker.js',
  './assets/js/workers/office.worker.js',
  './assets/js/workers/pdf.worker.js',
  './assets/js/workers/rpc.js',
  './assets/js/batch/batch-folder-drop.js',
  './assets/js/batch/batch-limits.js',
  './assets/js/batch/batch-scheduler.js',
  './assets/js/batch/batch-processor.js',
  './assets/js/batch/batch-report.js',
  './assets/js/batch/batch-view.js',
  './assets/js/batch/batch-item.js',
  './assets/js/batch/batch-groups-view.js',
  './assets/js/batch/batch-history.js',
  './assets/js/batch/batch-save-flow.js',
  './assets/js/batch/batch-detail-view.js',
  './assets/js/batch/batch-preview.js',
  './assets/js/batch/batch-zip.js',
  './assets/fonts/ibm-plex-mono-400-latin.woff2',
  './assets/fonts/ibm-plex-mono-500-latin.woff2',
  './assets/fonts/ibm-plex-sans-condensed-500-latin.woff2',
  './assets/fonts/ibm-plex-sans-condensed-600-latin.woff2',
  './assets/fonts/ibm-plex-sans-condensed-700-latin.woff2',
  './assets/fonts/ibm-plex-sans-latin.woff2',
  './assets/img/apple-touch-icon.png',
  './assets/img/favicon-64.png',
  './assets/img/logo-96.webp',
  './assets/img/icon-192.webp',
  './assets/img/icon-512.webp',
  './assets/img/icon-maskable-512.webp',
];
const KNOWN_OPTIONAL_URLS = Object.freeze([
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
  './assets/vendor/exiftool-wasm/index.js',
  './assets/vendor/brotli-decode.mjs',
  './assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm.br',
  './assets/js/workers/exiftool.worker.js',
  './assets/js/formats/image.js',
  './assets/js/formats/mp4.js',
  './assets/js/engines/exiftool.js',
  './assets/vendor/pdf-lib.esm.js',
  './assets/js/workers/pdf.worker.js',
  './assets/js/formats/pdf.js',
  './assets/vendor/fflate.mjs',
  './assets/js/core/office-zip.js',
  './assets/js/core/zip-directory.js',
  './assets/js/workers/office.worker.js',
  './assets/js/formats/office.js',
  './assets/js/formats/epub.js',
  './assets/js/formats/svg.js',
  './assets/js/workers/document.worker.js',
  './assets/js/core/office-xml.js',
  './assets/js/core/office-package.js',
]);
let cachedShellPaths = null;
function shellPathSet() {
  if (!cachedShellPaths) {
    cachedShellPaths = new Set(SHELL_URLS.map((path) => {
      try { return new URL(path, self.registration.scope).pathname; } catch { return null; }
    }).filter(Boolean));
  }
  return cachedShellPaths;
}
function isShellRequest(request) {
  try { return shellPathSet().has(new URL(request.url).pathname); } catch { return false; }
}
function isSameOrigin(url) {
  try { return new URL(url).origin === self.location.origin; } catch { return false; }
}
async function migrateLegacyCache() {
  const keys = await caches.keys();
  if (!keys.includes(LEGACY_SHELL_VERSION)) return;
  const legacy = await caches.open(LEGACY_SHELL_VERSION);
  const engine = await caches.open(ENGINE_VERSION);
  const shell = shellPathSet();
  const requests = await legacy.keys();
  await Promise.all(requests.map(async (request) => {
    let pathname = null;
    try { pathname = new URL(request.url).pathname; } catch { return; }
    if (shell.has(pathname)) return;
    if (!optionalPathSet().has(pathname) || pathname.includes('/exiftool-wasm/')
        || pathname.endsWith('/engines/exiftool.js')) return;
    try {
      const response = await legacy.match(request);
      if (response) await engine.put(request, response.clone());
    } catch {  }
  }));
}
async function precacheShellUrl(cache, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), INSTALL_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      cache: 'reload', credentials: 'same-origin', signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Precache gagal untuk ${url}`);
    await cache.put(url, response);
  } finally {
    clearTimeout(timer);
  }
}
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    const results = await Promise.allSettled(SHELL_URLS.map((url) => precacheShellUrl(cache, url)));
    const failed = results
      .map((result, index) => (result.status === 'rejected' ? SHELL_URLS[index] : null))
      .filter(Boolean);
    if (failed.length) {
      console.warn('MeInsert: sebagian aset gagal di-precache:', failed);
    }
    await self.skipWaiting();
  })());
});
async function migratePreviousEngineCache() {
  const keys = await caches.keys();
  const previous = ['meinsert-engine-v11', 'meinsert-engine-v10', 'meinsert-engine-v9', 'meinsert-engine-v8', 'meinsert-engine-v7', 'meinsert-engine-v6', 'meinsert-engine-v5', 'meinsert-engine-v4', 'meinsert-engine-v3'].find((key) => keys.includes(key));
  if (!previous) return;
  const legacyV3 = previous === 'meinsert-engine-v3';
  const legacy = await caches.open(previous);
  const legacyRequests = await legacy.keys();
  if (!legacyRequests.length) return;
  const current = await caches.open(ENGINE_VERSION);
  const allowed = optionalPathSet();
  const scope = self.registration.scope;
  const brotliHref = new URL(BROTLI_WASM_PATH, scope).href;
  const changedPaths = ['./assets/js/formats/image.js', './assets/js/formats/mp4.js', './assets/js/engines/exiftool.js', './assets/vendor/exiftool-wasm/index.js'];
  if (!['meinsert-engine-v11', 'meinsert-engine-v10', 'meinsert-engine-v9'].includes(previous)) changedPaths.push('./assets/js/formats/office.js');
  if (!['meinsert-engine-v11', 'meinsert-engine-v10', 'meinsert-engine-v9', 'meinsert-engine-v8', 'meinsert-engine-v7'].includes(previous)) changedPaths.push('./assets/js/formats/vorbis-common.js');
  if (legacyV3 || previous === 'meinsert-engine-v4') {
    changedPaths.push('./assets/js/formats/epub.js', './assets/js/formats/svg.js');
  }
  const changedAssets = new Set(changedPaths.map((path) => new URL(path, scope).href));
  const refresh = [];
  await Promise.all(legacyRequests.map(async (request) => {
    const url = new URL(request.url);
    if (!isSameOrigin(url.href) || url.search) return;
    if (url.href === brotliHref) {
      try {
        const cached = await legacy.match(request);
        if (!cached?.ok || !globalThis.crypto?.subtle?.digest) return;
        const bytes = await cached.arrayBuffer();
        if (bytes.byteLength !== BROTLI_WASM_BYTES) return;
        const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
        const hex = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
        if (hex !== BROTLI_WASM_SHA256) return;
        const headers = new Headers(cached.headers);
        headers.set(ENGINE_HEADER, ENGINE_VERSION);
        await current.put(brotliHref, new Response(bytes, { status: cached.status, headers }));
      } catch {  }
      return;
    }
    if (!allowed.has(url.pathname)) return;
    if (changedAssets.has(url.href)) {
      if (!(await cachedOptionalResponse(current, url.href))) refresh.push(url.href);
      return;
    }
    if (legacyV3 && (url.pathname.includes('/exiftool-wasm/')
        || url.pathname.endsWith('/engines/exiftool.js'))) return;
    try {
      const cached = await legacy.match(request);
      if (!cached?.ok) return;
      const headers = new Headers(cached.headers);
      headers.set(ENGINE_HEADER, ENGINE_VERSION);
      await current.put(request, new Response(cached.body, { status: cached.status, headers }));
    } catch {  }
  }));
  const required = [
    BROTLI_WASM_PATH,
    './assets/vendor/exiftool-wasm/index.js',
    './assets/vendor/brotli-decode.mjs',
    './assets/js/engines/exiftool.js',
  ];
  const missing = [...new Set(refresh)];
  for (const path of legacyV3 ? required : []) {
    const href = new URL(path, scope).href;
    if (!(await cachedOptionalResponse(current, href))) missing.push(href);
  }
  if (missing.length) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), INSTALL_FETCH_TIMEOUT_MS);
    try {
      await Promise.allSettled([...new Set(missing)].map((href) => fetchAndStore(current, href, controller.signal)));
    } finally {
      clearTimeout(timer);
    }
  }
  const wasm = new URL('./assets/vendor/exiftool-wasm/zeroperl-522d094a89cc.wasm', scope).href;
  await current.delete(`${wasm}.gz`);
  await current.delete(wasm);
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await migrateLegacyCache();
    await migratePreviousEngineCache();
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('meinsert-') && key !== CACHE_VERSION && key !== ENGINE_VERSION)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
function isCacheableAsset(pathname) {
  return /\.(css|js|mjs|wasm|br|woff2|png|jpg|jpeg|webp|tif|tiff|json|svg|ico)$/i.test(pathname);
}
async function networkFirst(event) {
  const { request } = event;
  const cachePromise = caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await cachePromise;
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cache = await cachePromise;
    const cached = await cache.match(request, { ignoreSearch: true })
      || await cache.match('./index.html')
      || await cache.match('./');
    if (cached) return cached;
    return new Response('MeInsert tidak tersedia offline / MeInsert is unavailable offline.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
}
async function cacheFirst(request) {
  const cache = await caches.open(isShellRequest(request) ? CACHE_VERSION : ENGINE_VERSION);
  const { pathname, search } = new URL(request.url);
  const optional = !isShellRequest(request) && optionalPathSet().has(pathname) && !search;
  if (optional) {
    const absolute = request.url;
    const existing = await cachedOptionalResponse(cache, absolute);
    if (existing) return existing;
    await fetchAndStore(cache, absolute);
    return cache.match(absolute);
  }
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const policyDocument = DOCUMENT_URLS.some((path) => new URL(path, self.registration.scope).pathname === url.pathname);
  if (policyDocument) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (/\.md$/i.test(url.pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event));
    return;
  }
  if (isCacheableAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
function replyTo(event, message) {
  if (event.ports?.[0]) event.ports[0].postMessage(message);
  else event.source?.postMessage(message);
}
const KNOWN_MESSAGE_TYPES = new Set([
  'SKIP_WAITING', 'GET_VERSION', 'CACHE_OPTIONAL', 'CLEAR_OPTIONAL', 'OPTIONAL_STATUS', 'CANCEL_OPTIONAL',
]);
const ENGINE_HEADER = 'x-meinsert-engine-version';
const JOB_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_OPTIONAL_URLS = 128;
const MAX_OPTIONAL_BYTES = 96 * 1024 * 1024;
let cachedOptionalPaths = null;
function optionalPathSet() {
  if (!cachedOptionalPaths) {
    cachedOptionalPaths = new Set(KNOWN_OPTIONAL_URLS.map((path) => {
      try { return new URL(path, self.registration.scope).pathname; } catch { return null; }
    }).filter(Boolean));
  }
  return cachedOptionalPaths;
}
function validJobId(value) {
  return typeof value === 'string' && JOB_ID_PATTERN.test(value);
}
function validVersion(value) {
  return value === undefined || value === ENGINE_VERSION;
}
function failJob(event, error, jobId = '') {
  replyTo(event, { type: 'OPTIONAL_ERROR', jobId, error, version: ENGINE_VERSION });
}
const pendingFetches = new Map();
const activeJobs = new Map();
async function cachedOptionalResponse(cache, absolute) {
  try {
    const response = await cache.match(absolute);
    if (response && response.ok && (!response.headers.has(ENGINE_HEADER) || response.headers.get(ENGINE_HEADER) === ENGINE_VERSION)) return response;
  } catch {  }
  return null;
}
async function fetchAndStore(cache, absolute, signal, progress = () => {}) {
  let job = pendingFetches.has(absolute) ? pendingFetches.get(absolute) : null;
  if (!job) {
    const controller = new AbortController();
    job = { controller, listeners: new Set(), bytes: 0, task: null };
    const current = job;
    current.task = (async () => {
      const response = await fetch(absolute, { cache: 'reload', credentials: 'same-origin', signal: controller.signal });
      if (!response || !response.ok || response.status !== 200 || !response.body) throw new Error('optional asset download failed');
      const declared = Number(response.headers.get('content-length')) || 0;
      if (declared > MAX_OPTIONAL_BYTES) throw new Error('optional asset exceeds the size limit');
      const headers = new Headers(response.headers);
      headers.set(ENGINE_HEADER, ENGINE_VERSION);
      
      if (headers.has('content-encoding')) headers.delete('content-length');
      headers.delete('content-encoding');
      const reader = response.body.getReader();
      const stream = new ReadableStream({
        async pull(target) {
          try {
            const { done, value } = await reader.read();
            if (done) { target.close(); return; }
            current.bytes += value.byteLength;
            if (current.bytes > MAX_OPTIONAL_BYTES) throw new Error('optional asset exceeds the size limit');
            for (const listener of current.listeners) listener(current.bytes);
            target.enqueue(value);
          } catch (error) { target.error(error); await reader.cancel().catch(() => {}); }
        },
        cancel(reason) { return reader.cancel(reason); },
      });
      await cache.put(absolute, new Response(stream, { status: response.status, statusText: response.statusText, headers }));
      return current.bytes;
    })().finally(() => { if (pendingFetches.get(absolute) === current) pendingFetches.delete(absolute); });
    pendingFetches.set(absolute, current);
  }
  const listener = (bytes) => progress(bytes);
  job.listeners.add(listener);
  if (job.bytes) listener(job.bytes);
  let abort;
  try {
    if (!signal) return await job.task;
    return await Promise.race([job.task, new Promise((resolve, reject) => {
      abort = () => reject(new Error('cancelled'));
      if (signal.aborted) abort();
      else signal.addEventListener('abort', abort, { once: true });
    })]);
  } finally {
    if (abort) signal.removeEventListener('abort', abort);
    job.listeners.delete(listener);
    if (signal?.aborted && !job.listeners.size) job.controller.abort();
  }
}
async function cacheOptional(event) {
  const payload = event.data || {};
  const jobId = payload.jobId;
  if (!validJobId(jobId)) {
    failJob(event, 'invalid_job', typeof jobId === 'string' ? jobId.slice(0, 64) : '');
    return;
  }
  if (!validVersion(payload.version)) {
    failJob(event, 'version', jobId);
    return;
  }
  const requested = Array.isArray(payload.urls) ? payload.urls : [];
  if (requested.length < 1 || requested.length > MAX_OPTIONAL_URLS) {
    failJob(event, 'invalid_urls', jobId);
    return;
  }
  const urls = [];
  for (const raw of requested) {
    let absolute = null;
    if (typeof raw === 'string' && raw.length <= 512 && !/^(blob|data|file|filesystem|javascript):/i.test(raw.trim())) {
      try {
        const url = new URL(raw, self.registration.scope);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          if (url.origin === self.location.origin && optionalPathSet().has(url.pathname) && !url.search && !url.hash) absolute = url.href;
        }
      } catch {  }
    }
    if (!absolute) {
      failJob(event, 'invalid_urls', jobId);
      return;
    }
    urls.push(absolute);
  }
  replyTo(event, {
    type: 'OPTIONAL_START', jobId, cached: 0, failed: 0, total: urls.length, version: ENGINE_VERSION,
  });
  const controller = new AbortController();
  activeJobs.set(jobId, controller);
  const cache = await caches.open(ENGINE_VERSION);
  let cached = 0;
  let failed = 0;
  let bytes = 0;
  try {
    for (const absolute of urls) {
      if (controller.signal.aborted) break;
      let ok = false;
      let used = 0;
      try {
        if (await cachedOptionalResponse(cache, absolute)) {
          ok = true;
        } else {
          used = await fetchAndStore(cache, absolute, controller.signal, (received) => {
            replyTo(event, { type: 'OPTIONAL_BYTES', jobId, url: absolute,
              totalBytes: bytes + received, version: ENGINE_VERSION });
          });
          bytes += used;
          ok = true;
        }
      } catch {
        if (controller.signal.aborted) break;
      }
      if (ok) cached += 1;
      else failed += 1;
      replyTo(event, {
        type: 'OPTIONAL_PROGRESS', jobId, url: absolute, ok, cached, failed,
        total: urls.length, bytes: used, totalBytes: bytes, version: ENGINE_VERSION,
      });
    }
  } finally {
    activeJobs.delete(jobId);
    replyTo(event, {
      type: 'OPTIONAL_DONE', jobId, cached, failed, total: urls.length, bytes,
      cancelled: controller.signal.aborted, version: ENGINE_VERSION,
    });
  }
}
function cancelOptional(event) {
  const jobId = event.data?.jobId;
  if (!validJobId(jobId)) {
    failJob(event, 'invalid_job', typeof jobId === 'string' ? jobId.slice(0, 64) : '');
    return;
  }
  const controller = activeJobs.get(jobId);
  if (controller) controller.abort();
  replyTo(event, { type: 'OPTIONAL_CANCELLED', jobId, version: ENGINE_VERSION });
}
async function clearOptional(event) {
  const cache = await caches.open(ENGINE_VERSION);
  const optional = (await cache.keys()).filter((request) => isSameOrigin(request.url));
  await Promise.all(optional.map((request) => cache.delete(request)));
  replyTo(event, {
    type: 'OPTIONAL_CLEARED', cached: optional.length, failed: 0, deleted: optional.length, version: ENGINE_VERSION,
  });
}
async function optionalStatus(event) {
  const cache = await caches.open(ENGINE_VERSION);
  const allowed = optionalPathSet();
  const urls = [];
  for (const request of await cache.keys()) {
    const href = request.url;
    if (isSameOrigin(href) && allowed.has(new URL(href).pathname) && !new URL(href).search
      && await cachedOptionalResponse(cache, href)) urls.push(href);
  }
  replyTo(event, { type: 'OPTIONAL_STATUS_RESULT', urls, cached: urls.length, failed: 0, version: ENGINE_VERSION });
}
self.addEventListener('message', (event) => {
  const type = event.data?.type;
  if (!KNOWN_MESSAGE_TYPES.has(type)) {
    failJob(event, 'unknown_type', validJobId(event.data?.jobId) ? event.data.jobId : '');
    return;
  }
  if (type === 'SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
    return;
  }
  if (type === 'GET_VERSION') {
    replyTo(event, { type: 'VERSION', version: CACHE_VERSION, engineVersion: ENGINE_VERSION });
    return;
  }
  if (event.data?.version !== undefined && event.data.version !== ENGINE_VERSION) {
    failJob(event, 'version', validJobId(event.data?.jobId) ? event.data.jobId : '');
    return;
  }
  if (type === 'CACHE_OPTIONAL') event.waitUntil(cacheOptional(event));
  else if (type === 'CLEAR_OPTIONAL') event.waitUntil(clearOptional(event));
  else if (type === 'OPTIONAL_STATUS') event.waitUntil(optionalStatus(event));
  else if (type === 'CANCEL_OPTIONAL') cancelOptional(event);
});
