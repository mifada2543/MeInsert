<div align="center">

<img src="assets/img/icon-512.webp" alt="Logo MeInsert" width="112" height="112" />

# MeInsert

**Edit metadata tanpa upload — 100% di browser.**

Baca dan tulis metadata gambar, PDF, audio, video, dan dokumen Office langsung di perangkat Anda tanpa server, upload, atau akun.

**Bahasa Indonesia** · [English](README-en.md)

[Coba sekarang](https://meinsert.my.id/) · [Satu file](https://meinsert.my.id/single.html) · [Batch](https://meinsert.my.id/batch.html) · [Dokumentasi](#dokumentasi)

[![CI](https://github.com/mifada2543/meinsert/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml) [![Versi](https://img.shields.io/github/package-json/v/mifada2543/meinsert?style=flat-square&label=version)](package.json) [![Lisensi](https://img.shields.io/badge/license-Source--Available-orange?style=flat-square)](LICENSE)

<!-- Sementara: ganti og-image.jpg dengan tangkapan layar alur kerja nyata; jangan memakai mockup. -->
![Pratinjau antarmuka MeInsert](assets/img/og-image.jpg)

</div>

Source-available (kode tersedia, bukan open source) — lihat [LICENSE](LICENSE) dan [ringkasan lisensi](#lisensi).

## Fitur utama

- **Pemrosesan lokal.** WebAssembly dan Web Worker membaca dan menulis berkas di browser; tidak ada server, upload, atau akun.
- **Tinjau dan verifikasi.** Perubahan ditampilkan sebelum ditulis; hasil dibaca ulang dan laporan integritas menjadi hasil otoritatif per berkas.
- **Satu file, batch, dan bersihkan metadata.** Field dinamis, tag kustom, tabel tag mentah (raw tag), serta hasil batch berupa ZIP dan laporan JSON/CSV.
- **Editor media.** GPS/IPTC/XMP, sampul, lirik/subtitle tersinkron, potong audio/video, riwayat perubahan, dan data kamera foto.
- **Office dan dokumen lain.** DOCX/XLSX/PPTX, ODT/ODS/ODP, EPUB, SVG, dan AVIF; pemeriksa (inspector) Office menampilkan metadata, atribut, dan struktur paket.
- **Siap offline dan ringan dipasang.** PWA dapat dipasang, tema mengikuti sistem, antarmuka ID/EN, dan situs statis tanpa langkah build saat deploy.

## Format didukung

Format dikenali dari **isi berkas**, bukan hanya ekstensi, sehingga berkas yang salah nama tetap terbaca dengan benar. Hanya field yang relevan yang ditampilkan.

| Kategori | Format | Metode penulisan |
|---|---|---|
| Gambar | JPEG, PNG, WebP, TIFF | XMP + EXIF; IPTC untuk JPEG/TIFF |
| Gambar best-effort | HEIC, HEIF, AVIF, DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF | XMP (*best-effort*, upaya terbaik); pratinjau placeholder untuk HEIC/RAW |
| Video RAW | BRAW, R3D, ARRIRAW | **Read-only** — metadata dapat dibaca, berkas tidak bisa disimpan |
| PDF | PDF | Info Dictionary + XMP stream |
| Audio | MP3, FLAC, OGG Vorbis / Opus | ID3v2.3, Vorbis Comment (remux lossless, tanpa encode ulang) |
| Video | MP4, M4V, M4A, MOV, MKV / WebM | ItemList + XMP (ExifTool); Matroska SimpleTag (remux lossless, tanpa encode ulang) |
| Office | DOCX, XLSX, PPTX, ODT, ODS, ODP | Menambal bagian XML metadata; entri ZIP lain diverifikasi byte-for-byte |
| Dokumen lain | EPUB, SVG | Metadata OPF; judul, deskripsi, creator/rights RDF SVG (UTF-8) |

Detail per format dan perilaku editor: [docs/id/FEATURES.md](docs/id/FEATURES.md). Batas dan bukti: [docs/id/LIMITATIONS.md](docs/id/LIMITATIONS.md).

## Mulai cepat

**Online.** Buka [meinsert.my.id](https://meinsert.my.id/) atau langsung ke [satu file](https://meinsert.my.id/single.html), [batch](https://meinsert.my.id/batch.html), atau [bersihkan metadata](https://meinsert.my.id/index.html?clean=1).

**CLI npm.** Perlu Node.js 18.3 atau lebih baru:

```bash
npm install -g @mifada2543/meinsert
meinsert
```

CLI menyajikan situs statis di `http://127.0.0.1:8000/`; pemrosesan berkas tetap di browser. Opsi [CLI npm](docs/id/deployment.md#cli-npm), [HTTPS/reverse proxy](docs/id/deployment.md#reverse-proxy-https), dan [unit systemd](docs/id/deployment.md#unit-systemd) ada di panduan deployment.

**XAMPP atau hosting statis.** Tidak ada langkah build dan `npm install` tidak diperlukan untuk memakai aplikasi. Salin repositori ke `htdocs`, lalu buka `http://localhost/MeInsert/`:

```bash
git clone https://github.com/mifada2543/meinsert.git MeInsert
```

Detail XAMPP, header host, cache service worker, mode offline, dan server lokal ada di [panduan deployment](docs/id/deployment.md#xampp-dan-hosting-statis).

## Cara kerja

1. **Pilih berkas dan edit.** Di beranda pilih **Satu file** atau **Batch**, buka berkas dari perangkat, lalu ubah field metadata, tag kustom, sampul, atau nama hasil. Format dideteksi dari isi dan hanya field relevan yang muncul.
2. **Tinjau dan simpan.** Klik **Simpan** untuk melihat seluruh perubahan yang diminta. Konfirmasi setelah meninjau; perubahan tanpa efek otomatis dilewati dan hanya field yang diubah yang ditulis.
3. **Unduh hasil terverifikasi.** Hasil dibaca ulang dan diverifikasi otomatis sebelum dapat diunduh sebagai berkas baru atau ZIP batch. Berkas asli tidak pernah ditimpa; ekstensi mengikuti isi terdeteksi secara default dan mengganti nama bukan konversi format.

## Privasi dan verifikasi

MeInsert memproses **100% di browser** dengan WebAssembly dan Web Worker. Isi berkas, metadata yang diedit, sampul, dan hasil pemrosesan tidak dikirim atau diunggah oleh engine aplikasi. Situs resmi memakai **Cloudflare Web Analytics** untuk statistik kunjungan halaman publik dan performa situs, bukan untuk membaca berkas atau perubahan metadata; paket npm/self-host tidak memuat beacon tersebut dan CSP server CLI lokal membuang origin beacon. Detail: [docs/id/security.md](docs/id/security.md).

Verifikasi lewat DevTools → **Network**:

1. Buka `single.html` atau `batch.html`, pilih berkas, ubah metadata, lalu simpan.
2. Tidak boleh ada permintaan ke origin lain; beacon Cloudflare dari host situs resmi boleh muncul sebagai telemetri kunjungan.
3. Setelah kunjungan pertama, aktifkan mode pesawat; halaman dan editor tetap bekerja untuk format yang engine-nya sudah tersimpan.

## Keterbatasan

MeInsert menulis ulang metadata secara lokal dan memverifikasi hasilnya, tetapi sebagian data tidak dapat dipertahankan. Laporan integritas setelah penulisan adalah hasil otoritatif per berkas.

- **Ukuran dan memori:** maks. 4 GB per file; estimasi memori puncak memunculkan peringatan. Di ambang blokir, penulisan hanya bisa dilanjutkan lewat mode hemat memori (batch) atau konfirmasi risiko eksplisit (satu file); simpan cepat (quick-save) tidak dapat melewatinya.
- **Cakupan perubahan:** hanya field yang Anda ubah yang ditulis; ini bukan jaminan semua tag yang tidak didukung tetap utuh. Ekstensi default mengikuti isi terdeteksi dan mengganti nama bukan konversi format.
- **Tanda tangan digital:** mengedit PDF atau dokumen Office bertanda tangan membuat tanda tangannya tidak valid.
- **HEIC, RAW, dan RAW video:** HEIC/HEIF dan gambar RAW hanya XMP *best-effort* (upaya terbaik) dan kontainernya dapat berubah; RAW video hanya dapat dibaca dan tidak bisa disimpan. Pratinjau HEIC/RAW berupa placeholder (gambar pengganti); RAW berbasis TIFF yang dikenali dari ekstensi diberi peringatan identitas belum pasti; CinemaDNG dalam MOV/MKV memakai adapter `mp4`/`mkv`.
- **Format khusus:** chapter dan attachment MKV/WebM umumnya tidak ikut terbawa; FLAC-in-Ogg dan Speex tidak didukung; PDF terenkripsi tidak didukung; Office terenkripsi ditolak; varian makro Office best-effort; sekuens AVIF tidak didukung.
- **Pemutar:** sebagian pemutar tidak menampilkan sampul Ogg/Opus atau warna subtitle yang tertanam.

Rincian per format: [docs/id/LIMITATIONS.md](docs/id/LIMITATIONS.md).

## FAQ

### Apakah berkas saya diunggah?

Tidak. Engine aplikasi memproses berkas di browser tanpa server atau akun. Situs resmi hanya memakai Cloudflare Web Analytics untuk telemetri kunjungan halaman publik, bukan isi berkas; paket npm/self-host tidak memuat beacon itu.

### Apakah berkas asli berubah?

Tidak. MeInsert tidak pernah menimpa berkas asli. Setelah tinjauan dan verifikasi, hasil diunduh sebagai berkas baru (atau ZIP batch). Preferensi, preset, dan draf yang diaktifkan hanya disimpan di `localStorage` browser.

### Apakah tanda tangan digital tetap valid?

Tidak untuk PDF dan dokumen Office bertanda tangan: mengubah metadata mengubah rentang byte yang ditandatangani sehingga tanda tangan menjadi tidak valid. Biarkan berkas bertanda tangan tetap asli, atau edit salinan lalu tanda tangani ulang dengan alat yang sesuai.

### Mengapa HEIC dan RAW bersifat best-effort?

Struktur kontainer HEIC/RAW kompleks dan engine dapat mengemas ulang kontainer saat menulis XMP; preservasi semua data sensor dan maker notes belum dijamin tanpa uji format asli. Karena itu hanya tag XMP yang diminta dan pratinjau memakai placeholder. RAW video sengaja read-only.

### Apakah MeInsert bisa dipakai offline?

Setelah kunjungan pertama dan engine format yang dibutuhkan pernah dimuat saat online, app shell dan engine tersimpan dapat dipakai offline. Verifikasi SHA-256 ExifTool memerlukan Web Crypto sehingga butuh HTTPS atau `localhost`; tanpa itu unduhan engine gagal, bukan beralih ke validasi struktural. Engine yang belum pernah dimuat perlu diunduh sekali saat online.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [Fitur dan detail teknis](docs/id/FEATURES.md) | Format, GPS/IPTC/XMP, sampul, lirik/subtitle, potong, riwayat, Office, data gambar, UI, offline, dan fitur lanjutan. |
| [Keterbatasan](docs/id/LIMITATIONS.md) | Batas per format, bukti harness, dan catatan fitur lanjutan. |
| [Keamanan dan verifikasi lokal](docs/id/security.md) | DevTools, mode pesawat, CSP, audit otomatis, dan CLI. |
| [Deployment dan hosting](docs/id/deployment.md) | XAMPP/statis, CLI npm, reverse proxy, systemd, header host, dan cache. |
| [Pengujian](docs/id/TESTING.md) | Lapisan tes, perintah, suite E2E per fitur, sharding, dan variabel. |
| [Pemecahan masalah](docs/id/TROUBLESHOOTING.md) | Gejala umum, penyebab, dan tindakan aman. |
| [Arsitektur](docs/id/ARCHITECTURE.md) | Alur kerja, modul, worker, WASM, dan strategi offline. |
| [Peta dokumentasi](docs/id/README.md) | Daftar lengkap dokumen, audiens, dan bahasa. |
| [Checklist rilis](docs/id/RELEASING.md) | Sinkronisasi versi dan cache untuk maintainer. |
| [Catatan peluncuran](docs/id/launch-notes.md) | Ringkasan rilis. |
| [Halaman Tentang](https://meinsert.my.id/about.html) | Penjelasan singkat untuk pengguna baru. |
| [Panduan kontribusi](CONTRIBUTING.md) | Aturan proyek, skrip npm, dan cara menambah format. |
| [Catatan perubahan](CHANGELOG.md) | Riwayat perubahan. |

## Pengembangan

Prasyarat pengembangan dan CI: Node.js 22. Aplikasi statis sendiri tidak memerlukan `npm install` atau langkah build untuk dijalankan.

```bash
npm ci
npm run serve
npm run test:fast
```

`npm run serve` membuka server lokal di `http://localhost:8000`; `npm run test:fast` menjalankan gate tanpa browser (unit, lint, aset, CSS, kebijakan). Aturan kontribusi: [CONTRIBUTING.md](CONTRIBUTING.md). Semua lapisan tes dan suite E2E per fitur: [docs/id/TESTING.md](docs/id/TESTING.md).

## Lisensi

**Kode aplikasi:** [MeInsert Source-Available License v2.0](LICENSE) — bukan lisensi open source. Teks [LICENSE](LICENSE) mengikat; ringkasan ada di [NOTICE.md](NOTICE.md) dan [NOTICE-en.md](NOTICE-en.md).

1. **Versi Asli dan Modifikasi untuk penggunaan internal** boleh dipakai, di-host sendiri, dibangun, dan dimodifikasi untuk penggunaan internal, termasuk operasional komersial, tanpa batas pengguna.
2. **Hosting Publik gratis** boleh tanpa batas pengguna bila tanpa biaya akses, iklan/promosi berbayar, atau pembayaran wajib, serta mematuhi atribusi; kontribusi biaya hosting dan donasi sukarela harus benar-benar opsional tanpa imbalan, sedangkan sponsor memerlukan izin tertulis.
3. **Monetisasi hosting, akses, atau distribusi** (termasuk iklan, paywall, langganan, penjualan salinan, atau sponsor) memerlukan izin tertulis terpisah dari Pemegang Hak; pekerjaan jasa profesional dengan MeInsert tetap diperbolehkan selama tidak menjual akses ke MeInsert.
4. **Redistribusi dan atribusi** wajib menyertakan LICENSE, NOTICE, dan lisensi pihak ketiga; versi modifikasi harus ditandai dan tidak boleh mengesankan dukungan resmi.

Rilis sebelum lisensi ini tetap tunduk pada lisensi semula (§9.3 [LICENSE](LICENSE)).

**Atribusi pihak ketiga.** ExifTool (Artistic/GPL), @colorhythm/exiftool-wasm (Apache-2.0), zeroperl (MIT); Mediabunny (MPL-2.0), pdf-lib, browser-id3-writer, fflate (MIT); font IBM Plex (SIL Open Font License 1.1); gambar merek adalah karya asli ([provenance](assets/img/PROVENANCE.md)). MEeL — editor LRC dan helper teks berirama (MeInsert Source-Available License v2.0) diadaptasi dari MEeL-HUB; rilis asli MEeL tetap AGPL-3.0. Daftar file dan lisensi: [NOTICE.md](NOTICE.md) · [NOTICE-en.md](NOTICE-en.md) · [assets/THIRD_PARTY_LICENSES.md](assets/THIRD_PARTY_LICENSES.md).

## Kebijakan penggunaan

- **Ketentuan Penggunaan:** [halaman ID/EN](https://meinsert.my.id/Terms.html) · [sumber Indonesia](TERMS.md) · [English](TERMS-en.md)
- **Kebijakan Privasi:** [halaman ID/EN](https://meinsert.my.id/privacy.html) · [sumber Indonesia](PRIVACY.md) · [English](PRIVACY-en.md)
- **Keamanan:** [SECURITY.md](SECURITY.md) · [security.txt](https://meinsert.my.id/.well-known/security.txt)

Gunakan MeInsert sebagai alat untuk membaca dan menulis tag standar secara bertanggung jawab. Anda bertanggung jawab atas berkas yang diedit: jangan menghapus atau memalsukan atribusi hak cipta, dan patuhi hukum setempat. Pemalsuan untuk menipu atau melakukan pelanggaran hukum dilarang; pelanggaran yang terbukti dapat dikenai sanksi sesuai hukum dan proses pihak berwenang. Kebijakan penggunaan tidak menambahkan pembatasan pada Lisensi MeInsert Source-Available v2.0.
