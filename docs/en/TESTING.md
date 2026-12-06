<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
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
| Unit | `npm test` | Detectors, change plans, integrity, adapters, i18n, offline manifest, README parity. |
| Fast gate | `npm run test:fast` | Unit, lint, CSS, policy, and asset checks without a browser. |
| E2E, single suite | `npm run test:e2e` | Open, edit, save smoke flow. |
| E2E, all suites | `npm run test:e2e:all` | Every suite listed in `tests/e2e/run-all.mjs`, one shared Chrome process. |
| Compatibility | `npm run test:compat` | Real files with real Workers and WASM; jobs are listed in `tests/compat/jobs.mjs`. |
| Independent | `npm run test:audit`, `npm run test:independent:office`, `npm run test:independent:audio` | Out-of-browser verification; artifacts go to an OS temporary directory. |
| Static | `npm run lint`, `npm run check:css`, `npm run check:policies`, `npm run check:assets` | Bundles, policy pages, vendored assets, and README parity. |

Detailed harness notes live in
[tests/compat/README.md](../../tests/compat/README.md),
[tests/fixtures/README.md](../../tests/fixtures/README.md), and
[tests/independent/README.md](../../tests/independent/README.md).

### Commands

```bash
npm ci                    # install pinned dev dependencies
npm run test:fast         # fastest local gate, no browser
npm test                  # unit tests
npm run lint              # ESLint
npm run check:css         # CSS bundle matches its sources
npm run check:policies    # policy HTML matches its Markdown sources
npm run check:assets      # vendored asset size and SHA-256
npm run test:e2e:all      # all E2E suites, requires Chrome
npm run test:cut          # audio/video range-cut suite only
npm run test:history      # change-history / rollback suite only
npm run test:timed-text   # lyrics/subtitle editor suite only
npm run test:compat       # real-file harness
npm run fixtures:generate # regenerate optional fixtures
```

HEIC, RAW still images, and RAW video are covered by the unit suites
`tests/unit/image-metadata-fields.test.js`, `tests/unit/detector.test.js`, and
`tests/unit/raw-video.test.js`. There are no dedicated npm scripts for those
formats. If a fixture is unavailable (for example a licensed BRAW/R3D sample),
report the case explicitly as `SKIP:` — a skip is **not** a pass.

For the v2.1.3 editor/Office regression checks, run:

```bash
node --test tests/unit/custom-collapse.test.js tests/unit/tab-panes.test.js tests/unit/raw-view.test.js tests/unit/office-raw-full.test.js tests/unit/office-cache-migration.test.js tests/unit/batch-office-locators.test.js
```

These unit checks cover disclosure state, pane reuse, raw presentation, Office
inspection, and cache migration. The migration test checks that v8 refreshes the
Office adapter while reusing image/media entries. Unit results do not establish
browser switching latency or audio smoothness. Browser follow-up should check
retained pane DOM, the initially closed custom-tag disclosure, read-only Office
structure/relationships/inventory, and supported metadata edits without treating
the inspector as a document-content editor or complete ExifTool equivalent.

`tests/e2e/workspace-tabs.mjs` (included in `test:e2e:all`) checks 600+ Office
tags at 4× CPU throttling, retained drafts/search, disclosure state, and audio
playback across tab switches. This simulation does not replace testing on a
physical phone. The offline-real v8→v9 scenario checks server requests to prove
that Office is refreshed without downloading WASM/media again, then opens Office
offline.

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
