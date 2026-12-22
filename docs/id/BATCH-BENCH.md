<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Benchmark pemrosesan batch

[English](../en/BATCH-BENCH.md)

`scripts/bench-batch.mjs` menggerakkan halaman `batch.html` asli di Chromium
headless, membuat fixture kecil di direktori sementara, mengisi field judul,
lalu menerapkan batch lewat alur tinjau produksi. Tidak ada fixture besar yang
di-commit dan tidak ada permintaan jaringan.

## Metode

- Setiap skenario membuat kumpulan berkas **berbeda** yang baru di direktori
  sementara OS (`os.tmpdir()`); skrip tidak mengubah fixture repositori. JPEG
  memakai bergantian basis `pattern.jpg`, `clean-gps.jpg`, dan `gps-iptc.jpg`
  yang di-commit lalu menambahkan segmen COM unik dengan panjang bervariasi. PDF
  menambahkan komentar unik di akhir; berkas Office di-zip ulang dengan entri
  tambahan unik; MP3 menambahkan tag ID3v1 unik; MP4 menambahkan kotak `free`
  unik. Jadi berkas berbeda dalam byte dan ukuran, bukan salinan identik.
- `--full` memakai 50 JPEG, 50 PDF, 20 Office (10 DOCX + 10 XLSX), 20 MP3, 16
  campuran (6 JPEG + 5 PDF + 5 MP3), 48 lookahead (16 JPEG + 12 PDF + 6 DOCX + 6
  XLSX + 8 MP3 dalam blok 4 berkas per engine), dan 3 MP4. `--quick` memakai 12
  JPEG, 12 PDF, 6 Office, 6 MP3, 8 campuran, 17 lookahead, dan 2 MP4.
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
  inti logis dan `deviceMemory` 16 GB; angka absolut akan berbeda pada perangkat
  lain.

## Hasil (2026-12-22)

Baseline adalah v2.2.5 (`meinsert-v92`) sebelum patch penjadwal; sesudahnya
adalah v2.2.6 (`meinsert-v93`) dengan fixture hasil generator yang sama, browser
yang sama, dan satu kali run `--full`. Delta negatif berarti lebih cepat; delta
positif berarti lebih lambat. Waktu ZIP tidak termasuk dalam tabel ini; pakai
`--zip` untuk mengukurnya terpisah.

| Skenario | Berkas | Total seq v2.2.5 (ms) | Total auto v2.2.5 (ms) | Total seq v2.2.6 (ms) | Total auto v2.2.6 (ms) | Δ seq / auto | Puncak heap seq/auto MB (sebelum → sesudah) | Worker seq/auto (sebelum → sesudah) |
|---|---:|---:|---:|---:|---:|---|---|---|
| JPEG | 50 | 43517 | 25628 | 42823 | 22960 | -1.6% / -10.4% | 9.22/9.48 → 9.65/9.45 | 2/3 → 2/2 |
| PDF | 50 | 913 | 799 | 756 | 763 | -17.2% / -4.5% | 8.19/8.40 → 8.64/8.68 | 2/3 → 2/3 |
| Office | 20 | 722 | 677 | 687 | 679 | -4.8% / +0.3% | 9.44/9.28 → 9.21/9.10 | 1/2 → 1/2 |
| Audio | 20 | 625 | 705 | 614 | 639 | -1.8% / -9.4% | 7.92/7.96 → 7.86/8.04 | 1/1 → 1/1 |
| Campuran | 16 | 6519 | 5597 | 5494 | 4651 | -15.7% / -16.9% | 8.34/8.65 → 8.36/8.48 | 3/5 → 3/5 |
| Lookahead | 48 | 15315 | 9939 | 13672 | 10129 | -10.7% / +1.9% | 10.36/10.46 → 10.49/10.52 | 4/7 → 4/7 |
| Video | 3 | 4023 | 4563 | 3548 | 3956 | -11.8% / -13.3% | 7.37/7.30 → 7.36/7.37 | 1/1 → 1/1 |

Skenario Lookahead dirancang untuk memunculkan efek lompatan batas engine.
Dalam satu run penuh ini total Auto-nya 1,9% lebih lambat daripada v2.2.5 (scan
3764 → 3382 ms, apply 6175 → 6747 ms). Pemeriksaan terpisah tiga run untuk
Lookahead Auto memberi median total 9434 ms sebelum dan 10768 ms sesudah
(+14,1%), jadi patch **tidak** menunjukkan percepatan lookahead pada Auto.
Skenario Campuran memang meningkat di kedua mode. Beban kerja berupa berkas
kecil dan bervariasi; perlakukan delta individual sebagai petunjuk arah, bukan
jaminan. Karena keuntungannya tidak konsisten untuk setiap format dan puncak
memori belum mencakup RSS worker, **Sekuensial tetap default** dan **Otomatis
opt-in**.

## Penggunaan

```bash
node scripts/bench-batch.mjs --quick
node scripts/bench-batch.mjs --full --mode sequential --out /tmp/meinsert-bench.json
node scripts/bench-batch.mjs --quick --only jpeg --mode auto
node scripts/bench-batch.mjs --full --only lookahead --mode auto --out /tmp/meinsert-bench-lookahead.json
node scripts/bench-batch.mjs --quick --zip --out /tmp/meinsert-bench-zip.json
```

Flag: `--quick` (skenario default penuh bila `--quick` tidak diberikan),
`--full`, `--mode sequential|auto`, `--only <scenario>`, `--zip`, dan `--out
<file.json>`. Skrip keluar non-nol saat harness gagal; periksa `failed`,
`itemErrors`, dan `pageErrors` di JSON sebelum memercayai hasil.

## Batasan

- Fixture berbeda dan deterministik tetapi tetap kecil; video besar serta
  tekanan memori perangkat tidak terwakili oleh tabel ini.
- RSS worker dan heap WASM tidak disediakan browser untuk benchmark; penjadwal
  anggaran memori dicakup oleh tes unit.
- ZIP langsung, pembatalan, berkas rusak, dan restart worker diverifikasi oleh
  suite unit/E2E, bukan oleh skrip waktu ini.
