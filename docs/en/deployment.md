<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Deployment and hosting

[Bahasa Indonesia](../id/deployment.md)

MeInsert is a set of static files: no application server, no database, and no
build step at deploy time. Header rules, however, differ per host.

| Host | Header file used | Notes |
|---|---|---|
| Apache / XAMPP / cPanel | `.htaccess` | The only file Apache reads. `_headers` is ignored. |
| Netlify | `_headers` | `.htaccess` is ignored. |
| Cloudflare Pages | `_headers` | `.htaccess` is ignored. |
| GitHub Pages | **Neither** | Ignores `_headers` and does not run `.htaccess`. The pages' meta CSP is the only CSP authored in the repo; HTTP headers come from the edge (Cloudflare/GitHub Pages). On 2026-12-06 the live CSP was only `frame-ancestors 'none'` and no `Permissions-Policy` was sent. |

---

### Which file applies where

Apache uses `.htaccess`. Netlify and Cloudflare Pages use `_headers`.
Both configurations ship the same security headers, including
`Content-Security-Policy`, `Permissions-Policy`, `X-Frame-Options`,
`Referrer-Policy`, `X-Content-Type-Options`, and HSTS. Apache emits HSTS over
HTTPS. The six HTML pages also carry a meta CSP for static hosting.

The table describes which file a host reads, not what is actually sent. On this
GitHub Pages deployment neither repo file is read: the meta CSP is the only CSP
authored here, while HTTP headers are whatever Cloudflare/GitHub Pages emit.
The Cloudflare Response Header Transform Rule below is a dashboard change, not
something this repo enables. As of 2026-12-06 it has not produced a full HTTP
CSP or `Permissions-Policy` in the live response; the [SEC-003 finding](security.md) remains open.

For the GitHub Pages deployment behind Cloudflare, use an HTTP **Response
Header Transform Rule** matching `http.host eq "meinsert.my.id"`. Set the
response `Content-Security-Policy` and `Permissions-Policy` to the values in
the `/*` block of `_headers`. Edit any existing rule that sets CSP for this
host to use the full policy, including `frame-ancestors 'none'`. Check the
other security headers in that block and set any missing values at the edge.
Keep `CNAME` pointed at the current custom domain.

After deploying, check the headers for the homepage, editor, and worker
scripts, for example with `curl -sSI https://meinsert.my.id/single.html` and
`curl -sSI https://meinsert.my.id/sw.js`.

### Service worker caching on Cloudflare

The current host serves `/sw.js` with a long `max-age` **and** Cloudflare edge
caching. That combination caused stale-worker problems: browsers kept an old
service worker for hours while the pages had already been updated.

Current status (2026-12-06): `curl -sSI https://meinsert.my.id/sw.js` shows
`cache-control: max-age=14400` and `cf-cache-status: REVALIDATED`, so neither
the repo header file nor a Cloudflare Cache Rule is active on GitHub Pages. The
stale-worker detection in the pages is the only mitigation currently running.

Mitigations:

- `_headers` has an explicit `/sw.js` rule:
  `Cache-Control: no-cache, no-store, must-revalidate`. This applies on
  Netlify/Cloudflare Pages.
- On GitHub Pages `_headers` is ignored: set a **Cloudflare Cache Rule** so
  `/sw.js` is not cached at the edge, or purge the cache after each deploy.
  `.htaccess` already does the equivalent on Apache/XAMPP.
- The pages also detect a stale worker: when the worker build is older than the
  page build, the page forces an update and then refreshes itself.

### Shell and engine caches

Since `meinsert-v52`, the service worker uses two separate caches:

| Cache | Version marker | Holds | Bump when |
|---|---|---|---|
| Shell | `CACHE_VERSION` (`sw.js`), equal to `CURRENT_VERSION` in `assets/js/core/build.js` | Always-needed app shell | The *content* of an already cached shell asset changes |
| Engine | `ENGINE_VERSION` (`sw.js`), equal to `ENGINE_VERSION` in `build.js`, currently `meinsert-engine-v12` | Optional engines, adapters, and dependencies | Cached optional code or engine assets change, even without a WASM change |

The two are versioned independently: a shell update does not invalidate engines
already downloaded, and clearing optional engines never deletes the shell. Always
bump `CACHE_VERSION` **and** `CURRENT_VERSION` together.

Behavior to know about:

- `activate` migrates once from the old `meinsert-v51` cache: entries outside
  `SHELL_URLS` are copied into the engine cache before the old cache is deleted.
  Only stale `meinsert-*` caches are removed; both active caches are preserved.
- Migration from engine v10 to v11 refreshes the vendored ExifTool loader
  (`assets/vendor/exiftool-wasm/index.js`), which now grows its in-memory output
  buffer geometrically, plus the MP4 adapter, and reuses the unchanged
  WASM/media libraries.
- For v2.1.4, v9 to v10 migration refreshes `formats/image.js` and
  `engines/exiftool.js`, reusing unchanged WASM/vendor/media. Migration from v8
  also refreshes Office; earlier refresh rules remain cumulative. The editor's
  camera-tag mapping lives in the lightweight shell module
  `core/camera-controls.js`; `image.js` itself stays in the optional image
  feature and is loaded on demand, never for unrelated formats such as MP3.
- For v2.1.3, migration from engine v8 to v9 refreshes `formats/office.js` and
  reuses unchanged image/media entries. Older caches retain the earlier refresh
  rules too. Office is in `OFFLINE_FEATURES.office.urls`; updating only the shell
  does not invalidate its optional cached copy.
- `CACHE_OPTIONAL`, `OPTIONAL_STATUS`, and `CLEAR_OPTIONAL` messages use the
  **engine version**, while the `GET_VERSION` probe uses the shell version (and
  also reports `engineVersion`).
- Adding a new URL to `SHELL_URLS` does not always require a version bump:
  editing `sw.js` already triggers `install`, which re-precaches every
  `SHELL_URLS` entry into the same cache name.
- The timed-text editor modules (`core/timed-text.js` and
  `ui/timed-text-editor.js`) are part of `SHELL_URLS`, so they work offline
  without an extra engine download.
- When the size of a file listed in `OFFLINE_FEATURES[*].urls` changes (for
  example `mp3.js`, `mkv.js`, `id3-sylt.js`, or a new format adapter for HEIC/HEIF,
  still RAW, or RAW video), update its `bytes` value so the offline estimate test
  keeps passing. Adding those formats changes the offline byte total too:
  register the new adapter URLs in `OFFLINE_FEATURES` and `KNOWN_OPTIONAL_URLS`,
  refresh their `bytes` values, then bump the shell cache together with
  `CURRENT_VERSION` (currently `meinsert-v91`). Bump `ENGINE_VERSION` for
  changed optional adapters/dependencies and review migration refresh paths;
  currently `meinsert-engine-v12`.
- `KNOWN_OPTIONAL_URLS` in `sw.js` must equal the union of
  `OFFLINE_FEATURES[*].urls` exactly; the `offline-manifest` test enforces it.
- Before fetching, the worker reuses an engine entry carrying
  `X-MeInsert-Engine-Version` equal to the version, deduplicates concurrent
  fetches, and supports cancellation by `jobId`.

### Verification

```bash
npm run check:policies          # policy HTML is still in sync
node tests/e2e/security.mjs     # CSP + no external requests
node --test tests/unit/site-url.test.js
```

See [security.md](security.md) for the manual DevTools and airplane-mode checks,
and [SECURITY.md](../../SECURITY.md) for reporting security issues.

---
