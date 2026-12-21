<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Testing

[Bahasa Indonesia](../id/TESTING.md)

This guide centralizes how to run every test layer in MeInsert. There is no
application server: some checks use `node --test`, some drive a real
Chrome/Chromium over CDP, and some use real-file fixtures.

| Need | Go to |
|---|---|
| A quick local gate before a pull request | [Commands](#commands) |
| CI-style parallel browser runs | [Selection and sharding](#selection-and-sharding) |
| Adding coverage for a new feature | [Writing tests](#writing-tests) |
| A failing check | [When a check fails](#when-a-check-fails) |

---

### Prerequisites

| Requirement | Used by | Note |
|---|---|---|
| Node.js 22 | all layers | The version used in CI. |
| Chrome or Chromium | E2E, compatibility, offline-real | Set `CHROME_BIN` when not auto-detected. |
| FFmpeg and FFprobe | compatibility, independent audio | Optional; skipped explicitly when absent. |
| OpenSSL (`openssl cms`) | compatibility, signed PDF case | Required only for that case. |
| `xmllint`, LibreOffice | independent Office validation | Optional; a skip is never a pass. |

### Test layers

| Layer | Command | Scope |
|---|---|---|
| Unit | `npm test` | Detectors, change plans, integrity, adapters, i18n, offline manifest, README parity, batch scheduler and worker pool. |
| Fast gate | `npm run test:fast` | Unit, lint, CSS, policy, and asset checks without a browser. |
| E2E, single suite | `npm run test:e2e` | Open, edit, save smoke flow. |
| E2E, all suites | `npm run test:e2e:all` | Every suite listed in `tests/e2e/run-all.mjs`, one shared Chrome process. |
| Compatibility | `npm run test:compat` | Real files with real Workers and WASM; jobs are listed in `tests/compat/jobs.mjs`. |
| Independent | `npm run test:audit`, `npm run test:independent:office`, `npm run test:independent:audio` | Out-of-browser verification; artifacts go to an OS temporary directory. |
| npm package | `npm run test:package`, `npm run test:package:browser` | Install the real tarball, audit the server/allowlist/TLS/signals, and run the browser flow. |
| Static | `npm run lint`, `npm run check:css`, `npm run check:policies`, `npm run check:assets` | Bundles, policy pages, vendored assets, and README parity. |

Detailed harness notes live in
[tests/compat/README.md](../../tests/compat/README.md),
[tests/fixtures/README.md](../../tests/fixtures/README.md), and
[tests/independent/README.md](../../tests/independent/README.md).

### Commands

```bash
npm ci                    # install pinned dev dependencies
npm run serve             # local static server at http://localhost:8000
npm run test:fast         # fastest local gate, no browser
npm test                  # unit tests
npm run lint              # ESLint
npm run check:css         # CSS bundle matches its sources
npm run check:policies    # policy HTML matches its Markdown sources
npm run check:assets      # vendored asset size and SHA-256
npm run build:css         # regenerate app.bundle.css
npm run build:policies    # regenerate policy pages from Markdown
npm run test:e2e          # browser smoke test, one suite
npm run test:e2e:all      # all E2E suites, requires Chrome
node tests/e2e/batch-scheduler.mjs # batch scheduler Auto/lane suite
node tests/e2e/batch-resilience.mjs # cancel/corrupt/mixed/worker retry
node scripts/bench-batch.mjs --quick # batch timing and heap hint
npm run test:cut          # audio/video range-cut suite only
npm run test:history      # change-history / rollback suite only
npm run test:timed-text   # lyrics/subtitle editor suite only
npm run test:compat       # real-file harness
npm run test:package      # install the real npm tarball, audit the server
npm run test:package:browser # browser flow from the tarball (needs Chrome)
npm run fixtures:generate # regenerate optional fixtures
```

### Per-feature E2E suites

| Command | Coverage |
|---|---|
| `npm run test:preview` | Preview open/close animation. |
| `npm run test:action-bar` | Action bar and Options panel. |
| `npm run test:about` | About page and mobile menu. |
| `npm run test:offline` | Storage & Offline settings. |
| `npm run test:offline:real` | Real Service Worker and Cache Storage. |
| `npm run test:reveal` | Scroll-reveal animation. |
| `npm run test:i18n` | Bilingual UI and offline. |
| `npm run test:undo` · `npm run test:undo:batch` | Single-file and batch undo/redo. |
| `npm run test:security` | CSP and network audit. |
| `npm run test:engine` | WASM engine download and status. |
| `npm run test:wasm-integrity` | WASM E2E with an active Service Worker. |
| `npm run test:timed-text` | Lyrics/subtitle editor and appearance preferences. |
| `npm run test:cut` | Audio/video range cut. |
| `npm run test:history` | Change history and rollback. |
| `npm run test:quick-save` | Quick save. |
| `npm run test:clean` · `npm run test:clean:batch` | Clean metadata (single file and batch). |
| `npm run test:policy` | Policy notice. |
| `npm run test:office` | OOXML/ODF documents. |
| `node tests/e2e/batch-scheduler.mjs` | Batch Auto mode, sequential default, multiple engine lanes. |
| `node tests/e2e/batch-resilience.mjs` | Cancellation, corrupt sibling, mixed image+video, write retry after worker crash. |

HEIC, RAW still images, and RAW video are covered by the unit suites
`tests/unit/image-metadata-fields.test.js`, `tests/unit/detector.test.js`, and
`tests/unit/raw-video.test.js`. There are no dedicated npm scripts for those
formats. If a fixture is unavailable (for example a licensed BRAW/R3D sample),
report the case explicitly as `SKIP:` — a skip is **not** a pass.

For the batch scheduler and worker pool, run:

```bash
node --test tests/unit/batch-scheduler.test.js tests/unit/batch-processor-scheduler.test.js tests/unit/worker-pool.test.js
node tests/e2e/batch-scheduler.mjs
node tests/e2e/batch-resilience.mjs
node scripts/bench-batch.mjs --quick --out /tmp/opencode/bench.json
```

The unit suites cover weighted budgets, per-engine caps, exclusive video/large
files, input-order finalization, cancellation, `maxFailures`, direct ZIP/low
memory forcing sequential execution, lane recycling, and one-time retry on
`WORKER_CRASH`/`WATCHDOG_TIMEOUT`. The E2E suite verifies the sequential default
and multiple ExifTool lanes in Auto mode. See [BATCH-BENCH.md](BATCH-BENCH.md)
for the full results and caveats.

For the v2.1.4 editor/Office regression checks, run:

```bash
node --test tests/unit/custom-collapse.test.js tests/unit/tab-panes.test.js tests/unit/raw-view.test.js tests/unit/office-raw-full.test.js tests/unit/office-cache-migration.test.js tests/unit/batch-office-locators.test.js
```

The `image-exposure` suite (`tests/e2e/image-exposure.mjs`) checks photo camera
fields are read-only by default in the image-only **Image data** tab after
**Raw tags**, confirmation before unlocking and before saving,
and read-only camera information in batch mode. Run it with
`node tests/e2e/image-exposure.mjs` or via `test:e2e:all`. The unit suite
`tab-panes.test.js` also checks that batch payloads reject camera SETs from
group/per-file drafts without dropping removal operations.

Camera-control regression expectations (unit and browser follow-up):

- Check standard presets and **Custom** for ISO, aperture, fractional/seconds
  shutter speed, focal length, and signed EV; units stay outside numeric input.
  Alphabetic, malformed, or out-of-range edits show inline errors and deny save.
- Round-trip nonstandard inherited values through **Value from file** without
  nearest-preset coercion. Opening/unlocking without editing must produce no
  camera change plan, including when saving an unrelated field; blank/unknown
  tags must remain absent/unknown, not receive a fabricated default.
- Exercise every flash component: fired, all four modes, all four return states
  (including reserved), no-function, and red-eye. Check explicit component edits
  and no-op round-trips retain unrelated unknown/reserved EXIF bits.
- Check automatic/manual white balance and an uncommon inherited code; opening
  or editing another field must not coerce it. Do not expect Kelvin controls or
  changed pixels. Verify MakerNotes remain preserved within the supported fixture
  scope and are not rewritten to match manual settings.
- Retain the default lock, both confirmations, cancellation, and batch read-only
  checks; use behaviour assertions rather than relying on control selectors.

For documentation-only verification, run `node --test tests/unit/readme-parity.test.js`.
These expectations do not by themselves establish that implementation or browser
coverage passes; record the suites actually executed.

These unit checks cover disclosure state, pane reuse, raw presentation, Office
inspection, and cache migration. Migration tests execute service-worker source
with mocked caches/fetch: v9→v10 refreshes the image adapter and ExifTool bridge,
v8→v10 also refreshes Office, and earlier refresh rules remain cumulative.
Verified WASM and unchanged vendor/media are reused. Offline migration must not
copy the stale image adapter/bridge as a fallback. Unit results do not establish
browser switching latency or audio smoothness. Browser follow-up should check
retained pane DOM, the initially closed custom-tag disclosure, read-only Office
structure/relationships/inventory, and supported metadata edits without treating
the inspector as a document-content editor or complete ExifTool equivalent.

`tests/e2e/workspace-tabs.mjs` (included in `test:e2e:all`) checks 600+ Office
tags at 4× CPU throttling, retained drafts/search, disclosure state, and audio
playback across tab switches. This simulation does not replace testing on a
physical phone. The offline-real scenario from v8 to the active engine checks
server requests to prove that Office is refreshed without downloading WASM/media
again, then opens Office offline. In v2.1.4, image and the ExifTool bridge are also
refreshed.

### npm package tests

Package tests use the tarball produced by `npm pack`, not the working tree, so
`files`, `bin`, and the published contents are exercised as users receive them:

```bash
npm pack --pack-destination dist
node tests/npm/package-smoke.mjs
node tests/npm/browser-smoke.mjs   # requires Chrome
```

`package-smoke.mjs` installs the tarball in a temporary directory (local and
global), runs `meinsert --version`, then checks the HTTP server: 21 required
public paths, `404` for internal files (`package.json`, `bin/meinsert.js`),
rejection of an occupied port, and a clean `SIGTERM` exit. `browser-smoke.mjs`
opens pages from the tarball, verifies CSS, fonts, and the service worker load,
runs a Worker plus Brotli WASM, edits the title, downloads the result, and
confirms the original file is unchanged with no external requests or uploads.
On Windows, CI runs `package-smoke.mjs --skip-global` because global shims
differ; the browser flow remains Linux-only. CI covers Node 22, Node 18.3.0,
and Windows 22; paths not run locally are reported as CI evidence, not local
evidence.

### Selection and sharding

CI splits the E2E suites across several runners. Recognized variables:

| Variable | Example | Purpose |
|---|---|---|
| `MEINSERT_E2E_SHARD` | `1/4` | Run one quarter of the suites, numbered from one. |
| `MEINSERT_SUITES` | `smoke,security,office` | Run only the named suites. |
| `CHROME_BIN` | `/usr/bin/google-chrome` | Explicit browser executable path. |
| `COMPAT_CONCURRENCY` | `2` | Parallel compatibility jobs, from one to eight. |

```bash
MEINSERT_E2E_SHARD=1/4 npm run test:e2e:all
node tests/e2e/run-all.mjs --suites=smoke,security
npm run test:compat -- --concurrency 1
npm run test:compat -- --format tiff,mp4
```

Valid suite names come from `allSuites` in `tests/e2e/run-all.mjs`; valid
compatibility job ids come from `tests/compat/jobs.mjs`.

### Writing tests

1. Add unit tests under `tests/unit/` with `node:test`. Exercise the real flow:
   read, plan, write, re-read, and verify — not just one helper.
2. For an E2E suite, add a file under `tests/e2e/` and register it in
   `allSuites` in `tests/e2e/run-all.mjs`. Keep every request same-origin.
3. For a new format, follow
   [Adding a new format](../../CONTRIBUTING.md#adding-a-new-format): fixture, unit
   test, compatibility case, and an update to
   [LIMITATIONS.md](LIMITATIONS.md).
4. Every new UI string must exist in both `id.js` and `en.js`, and be looked up
   with `t('…')`.
5. New offline assets must be added to `sw.js`; keep the version markers in
   sync as described in [RELEASING.md](RELEASING.md#version-sync).

> [!IMPORTANT]
> Report a `SKIP:` result as a skip, never as a pass. Do not add a
> known-failure allowlist that hides a regression.

### When a check fails

- A static check fails: run the matching generator (`build:css`,
  `build:policies`, or `vendor`), then repeat the `check:*` command.
- One E2E suite fails: rerun only that suite with `MEINSERT_SUITES`.
- One compatibility job fails: narrow it with `--format <id>` and read the
  per-job log.
- A tool is missing: see [Troubleshooting](TROUBLESHOOTING.md) and the
  prerequisites table above.

### Related

[Documentation map](README.md) · [Contributing](../../CONTRIBUTING.md) ·
[Release checklist](RELEASING.md)

---
