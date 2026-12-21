<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Batch processing benchmark

[Bahasa Indonesia](../id/BATCH-BENCH.md)

`scripts/bench-batch.mjs` drives the real `batch.html` page in headless
Chromium, copies small fixtures into a temporary directory, fills a title field,
and applies the batch through the production review flow. No large fixtures are
committed and no network request is made.

## Method

- Each scenario copies committed fixtures to a fresh temporary directory under
  the OS temporary directory (`os.tmpdir()`); the script never edits the repository fixtures.
- `--full` uses 50 JPEG, 50 PDF, 20 Office (10 DOCX + 10 XLSX), 20 MP3, 16
  mixed (6 JPEG + 5 PDF + 5 MP3), and 3 MP4 files. `--quick` uses 12 JPEG, 12
  PDF, 6 Office, 6 MP3, 8 mixed, and 2 MP4 files.
- `scanMs` runs from file selection until every file is ready; `applyMs` runs
  from the apply click through review confirmation until the status reports
  completion. `totalMs` is their sum.
- `peakHeapMb` samples `performance.memory.usedJSHeapSize` on the main thread
  with `--enable-precise-memory-info`. It is a main-thread JS heap hint, **not**
  worker RSS, WASM linear memory, or total process memory.
- `workers` counts Worker construction calls observed by an init script. It is
  useful for checking engine reuse and lane recycling, not a performance target.
- The benchmark was run on one machine with headless Chromium reporting 12
  logical cores and 16 GB `deviceMemory`; absolute numbers will differ on other
  hardware.

## Results (2026-12-21)

Baseline is v2.2.4 (`meinsert-v91`); after is v2.2.5 (`meinsert-v92`) with the
same fixtures and browser. ZIP timing is not included in this table; pass
`--zip` to measure it separately.

| Scenario | Files | Baseline seq total (ms) | v2.2.5 seq total (ms) | v2.2.5 auto total (ms) | Peak heap base / seq / auto (MB) | Worker starts base / seq / auto |
|---|---:|---:|---:|---:|---|---|
| JPEG | 50 | 42630 | 36864 | 22089 | 7.64 / 7.77 / 8.19 | 2 / 2 / 3 |
| PDF | 50 | 951 | 936 | 801 | 8.25 / 8.42 / 8.41 | 2 / 2 / 3 |
| Office | 20 | 770 | 741 | 681 | 8.63 / 9.11 / 9.26 | 2 / 1 / 2 |
| Audio | 20 | 730 | 745 | 665 | 7.76 / 8.07 / 7.76 | 2 / 1 / 1 |
| Mixed | 16 | 7017 | 5910 | 5028 | 8.43 / 8.41 / 8.42 | 6 / 3 / 5 |
| Video | 3 | 4819 | 4374 | 4389 | 7.24 / 7.29 / 7.37 | 2 / 1 / 1 |

The scan/apply split and per-run details are stored by `--out`. Auto mode helps
the parallelizable JPEG, PDF, Office, and mixed scenarios; media engines are
capped at one lane, and video stays exclusive, so those scenarios do not gain
from parallel lanes. Sequential mode already benefits from warm engines and
fewer worker starts on Office, audio, video, and mixed batches. Because the
gains are not consistent for every format and peak memory does not include
worker RSS, **Sequential remains the default** and **Auto is opt-in**.

## Usage

```bash
node scripts/bench-batch.mjs --quick
node scripts/bench-batch.mjs --full --mode sequential --out /tmp/meinsert-bench.json
node scripts/bench-batch.mjs --quick --only jpeg --mode auto
node scripts/bench-batch.mjs --quick --zip --out /tmp/meinsert-bench-zip.json
```

Flags: `--quick` (default scenarios are full unless `--quick` is passed),
`--full`, `--mode sequential|auto`, `--only <scenario>`, `--zip`, and `--out
<file.json>`. The script exits non-zero on a harness error; inspect `failed`,
`itemErrors`, and `pageErrors` in the JSON before trusting a run.

## Limits

- The fixtures are small and deterministic; large videos and device-specific
  memory pressure are not represented by this table.
- Worker RSS and WASM heap are not exposed by the browser benchmark; the
  memory-budget scheduler is covered by unit tests instead.
- Direct ZIP, cancellation, corrupt files, and worker restarts are verified by
  the unit/E2E suites, not by this timing script.
