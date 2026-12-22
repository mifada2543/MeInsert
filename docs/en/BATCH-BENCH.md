<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Batch processing benchmark

[Bahasa Indonesia](../id/BATCH-BENCH.md)

`scripts/bench-batch.mjs` drives the real `batch.html` page in headless
Chromium, materializes small fixtures in a temporary directory, fills a title
field, and applies the batch through the production review flow. No large
fixtures are committed and no network request is made.

## Method

- Each scenario generates a fresh set of **distinct** files under the OS
  temporary directory (`os.tmpdir()`); the script never edits repository
  fixtures. JPEG files cycle the committed `pattern.jpg`, `clean-gps.jpg`, and
  `gps-iptc.jpg` bases and add a unique, varying-length COM segment. PDFs add a
  unique trailing comment; Office files are re-zipped with a unique extra entry;
  MP3s append a unique ID3v1 tag; MP4s append a unique `free` box. Files therefore
  differ in bytes and size instead of being byte-identical copies.
- `--full` uses 50 JPEG, 50 PDF, 20 Office (10 DOCX + 10 XLSX), 20 MP3, 16
  mixed (6 JPEG + 5 PDF + 5 MP3), 48 lookahead (16 JPEG + 12 PDF + 6 DOCX + 6
  XLSX + 8 MP3 in 4-file engine chunks), and 3 MP4 files. `--quick` uses 12 JPEG,
  12 PDF, 6 Office, 6 MP3, 8 mixed, 17 lookahead, and 2 MP4 files.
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

## Results (2026-12-22)

Baseline is v2.2.5 (`meinsert-v92`) before the scheduler patch; after is v2.2.6
(`meinsert-v93`) with the same generated fixtures, browser, and `--full` single
run. Negative deltas are faster; positive deltas are slower. ZIP timing is not
included in this table; pass `--zip` to measure it separately.

| Scenario | Files | v2.2.5 seq total (ms) | v2.2.5 auto total (ms) | v2.2.6 seq total (ms) | v2.2.6 auto total (ms) | Δ seq / auto | Peak heap seq/auto MB (before → after) | Worker starts seq/auto (before → after) |
|---|---:|---:|---:|---:|---:|---|---|---|
| JPEG | 50 | 43517 | 25628 | 42823 | 22960 | -1.6% / -10.4% | 9.22/9.48 → 9.65/9.45 | 2/3 → 2/2 |
| PDF | 50 | 913 | 799 | 756 | 763 | -17.2% / -4.5% | 8.19/8.40 → 8.64/8.68 | 2/3 → 2/3 |
| Office | 20 | 722 | 677 | 687 | 679 | -4.8% / +0.3% | 9.44/9.28 → 9.21/9.10 | 1/2 → 1/2 |
| Audio | 20 | 625 | 705 | 614 | 639 | -1.8% / -9.4% | 7.92/7.96 → 7.86/8.04 | 1/1 → 1/1 |
| Mixed | 16 | 6519 | 5597 | 5494 | 4651 | -15.7% / -16.9% | 8.34/8.65 → 8.36/8.48 | 3/5 → 3/5 |
| Lookahead | 48 | 15315 | 9939 | 13672 | 10129 | -10.7% / +1.9% | 10.36/10.46 → 10.49/10.52 | 4/7 → 4/7 |
| Video | 3 | 4023 | 4563 | 3548 | 3956 | -11.8% / -13.3% | 7.37/7.30 → 7.36/7.37 | 1/1 → 1/1 |

The Lookahead scenario is the one designed to expose the engine-cap
head-of-line skipping effect. In this single full run its Auto total was 1.9%
slower than v2.2.5 (scan 3764 → 3382 ms, apply 6175 → 6747 ms). A separate
three-run check of Lookahead Auto gave median totals of 9434 ms before and
10768 ms after (+14.1%), so the patch does **not** demonstrate an Auto
lookahead speedup. The Mixed scenario did improve in both modes. The workload is
small-file and noisy; treat individual deltas as directional, not guarantees.
Because the gains are not consistent for every format and peak memory does not
include worker RSS, **Sequential remains the default** and **Auto is opt-in**.

## Usage

```bash
node scripts/bench-batch.mjs --quick
node scripts/bench-batch.mjs --full --mode sequential --out /tmp/meinsert-bench.json
node scripts/bench-batch.mjs --quick --only jpeg --mode auto
node scripts/bench-batch.mjs --full --only lookahead --mode auto --out /tmp/meinsert-bench-lookahead.json
node scripts/bench-batch.mjs --quick --zip --out /tmp/meinsert-bench-zip.json
```

Flags: `--quick` (default scenarios are full unless `--quick` is passed),
`--full`, `--mode sequential|auto`, `--only <scenario>`, `--zip`, and `--out
<file.json>`. The script exits non-zero on a harness error; inspect `failed`,
`itemErrors`, and `pageErrors` in the JSON before trusting a run.

## Limits

- The fixtures are distinct and deterministic but still small; large videos and
  device-specific memory pressure are not represented by this table.
- Worker RSS and WASM heap are not exposed by the browser benchmark; the
  memory-budget scheduler is covered by unit tests instead.
- Direct ZIP, cancellation, corrupt files, and worker restarts are verified by
  the unit/E2E suites, not by this timing script.
