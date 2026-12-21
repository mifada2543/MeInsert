<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Benchmark pemrosesan batch

[English](../en/BATCH-BENCH.md)

`scripts/bench-batch.mjs` menggerakkan halaman `batch.html` asli di Chromium
headless, menyalin fixture kecil ke direktori sementara, mengisi field judul,
lalu menerapkan batch lewat alur tinjau produksi. Tidak ada fixture besar yang
di-commit dan tidak ada permintaan jaringan.

## Metode

- Setiap skenario menyalin fixture yang di-commit ke direktori sementara baru di
  direktori sementara OS (`os.tmpdir()`); skrip tidak mengubah fixture repositori.
- `--full` memakai 50 JPEG, 50 PDF, 20 Office (10 DOCX + 10 XLSX), 20 MP3, 16
  campuran (6 JPEG + 5 PDF + 5 MP3), dan 3 MP4. `--quick` memakai 12 JPEG, 12
  PDF, 6 Office, 6 MP3, 8 campuran, dan 2 MP4.
- `scanMs` dihitung dari pemilihan berkas sampai semua berkas siap; `applyMs`
  dari klik terapkan melewati konfirmasi tinjau sampai status selesai.
  `totalMs` adalah jumlahnya.
- `peakHeapMb` mengambil sampel `performance.memory.usedJSHeapSize` di thread
  utama dengan `--enable-precise-memory-info`. Ini hanya petunjuk heap JS thread
  utama, **bukan** RSS worker, memori linear WASM, atau total memori proses.
- `workers` menghitung pemanggilan konstruksi Worker yang diamati skrip init.
  Angka ini berguna untuk memeriksa pemakaian ulang engine dan daur ulang lane,
  bukan target performa.
- Benchmark dijalankan di satu mesin dengan Chromium headless yang melaporkan 12
  inti logis dan `deviceMemory` 16 GB; angka absolut akan berbeda di perangkat
  lain.

## Hasil (2026-12-21)

Baseline adalah v2.2.4 (`meinsert-v91`); setelah adalah v2.2.5 (`meinsert-v92`)
dengan fixture dan browser yang sama. Waktu ZIP tidak termasuk dalam tabel ini;
pakai `--zip` untuk mengukurnya terpisah.

| Skenario | Berkas | Total seq baseline (ms) | Total seq v2.2.5 (ms) | Total auto v2.2.5 (ms) | Puncak heap base / seq / auto (MB) | Worker base / seq / auto |
|---|---:|---:|---:|---:|---|---|
| JPEG | 50 | 42630 | 36864 | 22089 | 7.64 / 7.77 / 8.19 | 2 / 2 / 3 |
| PDF | 50 | 951 | 936 | 801 | 8.25 / 8.42 / 8.41 | 2 / 2 / 3 |
| Office | 20 | 770 | 741 | 681 | 8.63 / 9.11 / 9.26 | 2 / 1 / 2 |
| Audio | 20 | 730 | 745 | 665 | 7.76 / 8.07 / 7.76 | 2 / 1 / 1 |
| Campuran | 16 | 7017 | 5910 | 5028 | 8.43 / 8.41 / 8.42 | 6 / 3 / 5 |
| Video | 3 | 4819 | 4374 | 4389 | 7.24 / 7.29 / 7.37 | 2 / 1 / 1 |

Rincian scan/apply dan tiap run disimpan oleh `--out`. Mode Auto membantu
skenario JPEG, PDF, Office, dan campuran yang dapat diparalelkan; engine media
dibatasi satu lane, dan video tetap eksklusif, sehingga skenario itu tidak
mendapat keuntungan dari lane paralel. Mode Sekuensial sudah mendapat manfaat
dari engine hangat dan lebih sedikit worker pada batch Office, audio, video, dan
campuran. Karena keuntungannya tidak konsisten untuk setiap format dan puncak
memori belum mencakup RSS worker, **Sekuensial tetap default** dan **Otomatis
opt-in**.

## Penggunaan

```bash
node scripts/bench-batch.mjs --quick
node scripts/bench-batch.mjs --full --mode sequential --out /tmp/meinsert-bench.json
node scripts/bench-batch.mjs --quick --only jpeg --mode auto
node scripts/bench-batch.mjs --quick --zip --out /tmp/meinsert-bench-zip.json
```

Flag: `--quick` (skenario default penuh bila `--quick` tidak diberikan),
`--full`, `--mode sequential|auto`, `--only <skenario>`, `--zip`, dan `--out
<file.json>`. Skrip keluar non-nol saat harness gagal; periksa `failed`,
`itemErrors`, dan `pageErrors` di JSON sebelum memercayai hasil.

## Batasan

- Fixture kecil dan deterministik; video besar serta tekanan memori perangkat
  tidak terwakili oleh tabel ini.
- RSS worker dan heap WASM tidak disediakan browser untuk benchmark; penjadwal
  anggaran memori dicakup oleh tes unit.
- ZIP langsung, pembatalan, berkas rusak, dan restart worker diverifikasi oleh
  suite unit/E2E, bukan oleh skrip waktu ini.
