<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Catatan peluncuran (draf untuk pemilik)

[English](../en/launch-notes.md)

> [!NOTE]
> **Ini hanya draf.** Pemilik yang mempublikasikan semuanya, menetapkan deskripsi
> dan topik repositori GitHub, serta mengonfigurasi gambar pratinjau sosial secara
> manual. Tidak ada yang dipublikasikan oleh proyek atau CI dari sini.

## Daftar isi

- [Deskripsi repositori GitHub](#deskripsi-repositori-github)
- [Topik GitHub yang disarankan](#topik-github-yang-disarankan)
- [Show HN — draf (Bahasa Indonesia)](#show-hn--draf-bahasa-indonesia)

## Deskripsi repositori GitHub

Bahasa Indonesia (≤350 karakter):

```
Edit metadata gambar, PDF, audio, video, dan dokumen Office langsung di browser Anda. 100% sisi klien untuk berkas — tanpa upload atau akun. Situs resmi memakai Cloudflare Web Analytics untuk statistik kunjungan halaman. Berfungsi offline sebagai PWA. Lisensi source-available. Live: https://meinsert.my.id/
```

## Topik GitHub yang disarankan

Huruf kecil, dipisah tanda hubung. Disusun dari format yang didukung dan daftar
fitur README; pemilik memilih subset akhir di halaman repositori.

```
privacy metadata-editor pwa browser-only offline-first webassembly exif id3 pdf exiftool matroska mp4 office ooxml odf image-metadata audio-metadata video-metadata subtitle-editor lyrics-editor no-upload client-side javascript source-available
```

Editor lirik/subtitle tersinkronisasi (dikembangkan dari MEeL) diberi kredit
secara eksplisit di `NOTICE.md` / `NOTICE-en.md`, dengan sumber persis dan daftar
berkas yang diadaptasi di `assets/THIRD_PARTY_LICENSES.md`.

## Show HN — draf (Bahasa Indonesia)

> [!TIP]
> Draf, belum dipublikasikan. Konfirmasi URL live dan versi sebelum memposting.

**Show HN: MeInsert — edit metadata file di browser, tanpa upload**

Halo HN,

Saya membuat MeInsert karena ingin membersihkan metadata foto, PDF, musik, dan
video tanpa mengirim file tersebut ke sebuah situs.

MeInsert adalah editor metadata 100% di sisi klien: semuanya berjalan di browser
memakai JavaScript vanilla, WASM, dan Web Worker. File tidak pernah diunggah,
tidak ada akun, dan editor berkas tidak mengirim analitik atau permintaan ke
luar domain — Anda bisa mengeceknya di tab Network DevTools. Situs resmi
memakai Cloudflare Web Analytics hanya untuk statistik halaman publik, dan
aplikasinya tetap bisa dipakai offline sebagai PWA yang bisa dipasang.

Format yang didukung: JPEG, PNG, WebP, TIFF, PDF, MP3, FLAC, Ogg Vorbis/Opus,
MP4/M4A/MOV, MKV/WebM, serta dokumen Office (DOCX/XLSX/PPTX/ODT/ODS/ODP).
Anda bisa mengubah field umum, menambah custom tag,
dan mengganti atau menghapus sampul. Sebelum menyimpan, tersedia dialog tinjauan
yang menunjukkan persis apa yang berubah; setelah penulisan, hasil dibaca lagi
dan dibandingkan dengan berkas asli agar terlihat apa yang tetap utuh. File asli
tidak pernah ditimpa — Anda mengunduh file baru.

Aplikasi ini tidak sempurna. Beberapa codec dan container tidak bisa menjaga
semuanya: PDF bertanda tangan kehilangan validitas tanda tangannya, chapter dan
attachment MKV/WebM tidak ikut terbawa, dan beberapa frame ID3 yang tidak umum
mungkin hilang. Kasus-kasus ini didokumentasikan dan ditampilkan di laporan
integritas, bukan disembunyikan.

Kodenya memakai MeInsert Source-Available License v1.0 dan sumbernya ada di GitHub:
https://github.com/mifada2543/meinsert

Aplikasi live: https://meinsert.my.id/

Saya dengan senang hati menjawab pertanyaan soal arsitektur atau kompromi tiap
format.
