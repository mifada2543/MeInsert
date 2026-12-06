<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Pemecahan masalah

[English](../en/TROUBLESHOOTING.md)

MeInsert tidak pernah menimpa berkas asli. Bila hasil terlihat salah, batalkan
dan ulangi dengan salinan. Halaman ini mengumpulkan gejala umum dan tindakan
aman; batas tiap format ada di [LIMITATIONS.md](LIMITATIONS.md).

| Butuh bantuan | Lihat |
|---|---|
| Berkas ditolak, gagal ditulis, atau engine offline | [Masalah umum](#masalah-umum) |
| Laporan bug yang berguna | [Melaporkan masalah](#melaporkan-masalah) |
---

### Masalah umum

| Gejala | Penyebab | Tindakan | Rujukan |
|---|---|---|---|
| File ditolak atau terlalu besar | Batas ukuran per file, atau estimasi memori puncak di atas ambang blokir | Kecilkan file, tutup tab berat, atau proses lebih sedikit file per batch | [Batas global](LIMITATIONS.md#batas-global) |
| Format terdeteksi berbeda dari ekstensi | Deteksi mengutamakan magic bytes secara sengaja | Periksa file asal; ekstensi hasil mengikuti isi. Mengganti nama bukan konversi | [Caveat format](LIMITATIONS.md#catatan-khusus-format) |
| Engine WASM gagal diunduh | Engine opsional dimuat saat pertama dipakai; CSP hanya mengizinkan origin yang sama | Hubungkan internet sekali, buka Penyimpanan dan Offline, lalu ulangi. Pastikan host menyajikan `.wasm` dan `.mjs` | [Deployment](deployment.md#cache-service-worker-di-cloudflare) |
| Hasil integritas `failed` | Ada tag/struktur yang tidak bisa dijamin, atau engine menolak menulis | Baca findings dan bandingkan dengan batasan. Buang hasil bila tidak dapat diterima; file asli tetap utuh | [Keterbatasan](LIMITATIONS.md) |
| Tanda tangan jadi tidak valid | Mengubah metadata mengubah rentang byte yang ditandatangani | Biarkan berkas bertanda tangan apa adanya; edit salinan lalu tanda tangani ulang | [Caveat format](LIMITATIONS.md#catatan-khusus-format) |
| Sampul ditolak | Aturan ukuran/jenis; `covr` MP4 menerima lebih sedikit jenis gambar | Kompres atau konversi ke jenis yang diizinkan | [Sampul](LIMITATIONS.md#sampul-umum) |
| Dokumen Office ditolak | Hanya OOXML/ODF berbasis ZIP yang didukung; terenkripsi, lama, dan ZIP64 tidak | Konversi ke subjenis yang didukung dan hapus enkripsi | [Office](LIMITATIONS.md#office-ooxml--odf) |
| Penulisan MKV/WebM ditolak | Remux tidak dapat menjaga chapter, attachment, atau timing | Coba sumber dengan timing konstan, atau pakai MP4 bila chapter penting | [MKV / WebM](LIMITATIONS.md#mkv--webm) |
| Lirik atau subtitle tidak tampil | Video browser tidak merender `wvtt` MP4; dukungan gaya berbeda; cue harus diimpor ulang | Ekspor sidecar `.vtt` atau pakai pemutar yang mendukung WebVTT | [Teks berirama](LIMITATIONS.md#teks-berwaktu-lirik--subtitle) |
| Update PWA tidak muncul | Service worker basi karena `/sw.js` di-cache edge terlalu lama | Muat ulang paksa atau tutup semua tab. Host sebaiknya tidak meng-cache `/sw.js` | [Strategi worker](ARCHITECTURE.md#service-worker--strategi-offline) |
| Preferensi kembali ke awal | Tema, bahasa, dan notifikasi kebijakan hanya ada di `localStorage` browser ini | Atur ulang. Tidak ada file pengguna yang terpengaruh | [Batas global](LIMITATIONS.md#batas-global) |
| PWA tidak bisa dipasang | Diperlukan origin aman dan browser yang mendukung | Pakai HTTPS atau `localhost` di Chrome/Edge | [Instalasi](../../README.md#instalasi-cepat-xampp) |
| ZIP batch jatuh ke memori | File System Access API tidak tersedia di semua browser | Kurangi jumlah file atau pakai Chrome/Edge | [Caveat batch](LIMITATIONS.md#catatan-batch) |

### Melaporkan masalah

Buka issue dengan template yang sesuai dan sertakan:

1. Versi pada badge README serta nama dan versi browser.
2. Format dan ukuran file, serta contoh yang bisa direproduksi bila boleh dibagikan.
3. Langkah persis, termasuk apakah mode offline aktif.
4. Tangkapan layar dialog integritas atau tinjauan dan pesan Console.
5. Apakah perilaku muncul juga di tab atau perangkat lain.

Jangan lampirkan file pribadi atau sensitif tanpa menganonimkannya. Untuk
kerentanan gunakan [SECURITY.md](../../SECURITY.md), bukan issue bug biasa.

---

### Terkait

[Peta dokumentasi](README.md) · [Panduan pengujian](TESTING.md) ·
[Template issue](../../.github/ISSUE_TEMPLATE/)
