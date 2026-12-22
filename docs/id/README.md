<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Peta dokumentasi

[English](../en/README.md)

README sengaja dibuat singkat. Halaman ini memetakan setiap dokumen ke
pembaca dan bahasanya, agar pembaca langsung menuju kedalaman yang dibutuhkan.

| Saya... | Mulai di | Lanjut ke |
|---|---|---|
| Pengguna baru | [README.md](../../README.md) | [Pemecahan masalah](TROUBLESHOOTING.md) |
| Kontributor | [CONTRIBUTING.md](../../CONTRIBUTING.md) | [Arsitektur](ARCHITECTURE.md), [Pengujian](TESTING.md) |
| Maintainer | [RELEASING.md](RELEASING.md) | [Deployment](deployment.md), [Keamanan](security.md) |

---

### Mulai dari mana

Pengguna baru sebaiknya mulai dari "Mulai cepat" dan tabel format yang didukung
di [README.md](../../README.md). Kontributor perlu membaca aturan keras di
[CONTRIBUTING.md](../../CONTRIBUTING.md) sebelum membuka pull request. Maintainer
memakai [RELEASING.md](RELEASING.md) untuk checklist sinkronisasi versi dan
[deployment.md](deployment.md) untuk header tiap host. Rilis saat ini:
**v2.2.6** — lihat [changelog](../../CHANGELOG.md#226--2026-12-22).

### Peta dokumen

| Dokumen | Audiens | Bahasa | Isi |
|---|---|---|---|
| [README.md](../../README.md) | Pengguna | ID | Ringkasan, format, instalasi cepat, kebijakan. |
| [README-en.md](../../README-en.md) | Pengguna | EN | Ringkasan yang sama dalam bahasa Inggris. |
| [Fitur dan detail teknis](FEATURES.md) | Pengguna, kontributor | ID | Fitur lengkap, format, editor media, dan perilaku UI. |
| [Pemecahan masalah](TROUBLESHOOTING.md) | Pengguna, kontributor | ID | Gejala, penyebab, dan tindakan aman. |
| [Keamanan](security.md) | Semua orang | ID | Cara membuktikan klaim tanpa upload. |
| [Deployment](deployment.md) | Host, maintainer | ID | Header host, cache service worker. |
| [Pengujian](TESTING.md) | Kontributor | ID | Lapisan tes, perintah, variabel lingkungan. |
| [Benchmark batch](BATCH-BENCH.md) | Kontributor | ID | Metode, hasil, dan batasan benchmark penjadwal batch. |
| [Checklist rilis](RELEASING.md) | Maintainer | ID | Sinkronisasi versi/cache, pra- dan pasca-rilis. |
| [Arsitektur](ARCHITECTURE.md) | Kontributor | ID | Modul, pipeline, strategi offline. |
| [Keterbatasan](LIMITATIONS.md) | Pengguna, kontributor | ID | Batas per format dan kehilangan yang diketahui. |
| [Panduan gaya](STYLE-GUIDE.md) | Penulis | ID | Konvensi Markdown repositori ini. |
| [Catatan peluncuran](launch-notes.md) | Pemilik | ID | Draf deskripsi repo dan pengumuman. |
| [Kontribusi](../../CONTRIBUTING.md) | Kontributor | EN | Aturan, skrip, cara menambah format. |
| [Catatan perubahan](../../CHANGELOG.md) | Semua orang | ID | Riwayat rilis. |
| [Kebijakan keamanan](../../SECURITY.md) | Pelapor | EN | Pelaporan kerentanan secara privat. |

### Konvensi

- Kedua README harus memiliki urutan heading dan kumpulan tautan `docs/*.md`
  yang sama setelah awalan `docs/en/` dan `docs/id/` dinormalisasi;
  `tests/unit/readme-parity.test.js` memberlakukan aturan ini.
- Dokumen di folder ini berbahasa Indonesia; padanan Inggrisnya ada di
  `docs/en/`. Tiap file menaut ke versi bahasa lain tepat di bawah judul.
- Kedua versi harus memiliki urutan bagian, tabel, dan daftar yang sama.
  Lihat [STYLE-GUIDE.md](STYLE-GUIDE.md).
- Hindari angka statis yang cepat usang. Rujuk ke file sumbernya, misalnya
  `tests/e2e/run-all.mjs` atau `tests/compat/jobs.mjs`.
- Pertahankan tiga baris komentar provenance di setiap dokumen dan file sumber.
- Pakai tautan relatif, dan periksa ulang anchor saat mengganti nama heading.

### Terkait

[Melaporkan masalah](TROUBLESHOOTING.md#melaporkan-masalah) ·
[Template issue](../../.github/ISSUE_TEMPLATE/) ·
[Catatan perubahan](../../CHANGELOG.md)
