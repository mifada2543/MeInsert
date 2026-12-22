<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Changelog

Semua perubahan penting pada proyek ini dicatat di sini. Format mengacu pada
[Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan penomoran versi
mengikuti [Semantic Versioning](https://semver.org/lang/id/).

## Daftar isi

- [2.2.6 — 2026-12-22](#226--2026-12-22)
- [2.2.5 — 2026-12-21](#225--2026-12-21)
- [2.2.4 — 2026-12-15](#224--2026-12-15)
- [2.2.3 — 2026-12-15](#223--2026-12-15)
- [2.2.2 — 2026-12-15](#222--2026-12-15)
- [2.2.1 — 2026-12-15](#221--2026-12-15)
- [2.2.0 — 2026-12-14](#220--2026-12-14)
- [2.1.4 — 2026-12-06](#214--2026-12-06)
- [2.1.3 — 2026-12-05](#213--2026-12-05)
- [2.1.2 — 2026-12-05](#212--2026-12-05)
- [2.1.1 — 2026-12-01](#211--2026-12-01)
- [2.1.0](#210)
- [2.0.0 — 2026-11-27](#200--2026-11-27)
- [Perbaikan sejak 1.6.0](#perbaikan-sejak-160)
- [1.6.0 — 2026-11-22](#160--2026-11-22)
- [1.5.0 — 2026-11-21](#150--2026-11-21)
- [1.4.1 — 2026-11-21](#141--2026-11-21)
- [1.4.0 — 2026-11-21](#140--2026-11-21)
- [1.3.0 — 2026-11-18](#130--2026-11-18)

## [2.2.6] — 2026-12-22

### Added

- Lookahead di penjadwal batch: `startNext()` melewati job yang hanya terhalang
  batas per engine (8 job di mode Otomatis, 1 di Sekuensial) sementara batas
  konkurensi global, anggaran memori, dan job eksklusif tetap menjadi
  penghalang. Job urutan-input berikutnya dikecualikan dari jendela hasil agar
  tidak deadlock setelah lookahead.
- Mode Sekuensial non-hemat-memori memakai jendela hasil 2 sehingga penulisan
  file berikutnya dapat tumpang tindih dengan finalisasi file sebelumnya; mode
  hemat memori dan ZIP langsung tetap 1. Job eksklusif menunggu semua hasil
  sebelumnya selesai difinalisasi.
- Pilihan mode pemrosesan batch disimpan di `localStorage` dengan kunci
  `meinsert.batchProcessingMode` (fallback Sekuensial) dan diuji di E2E.
- Generator fixture benchmark yang membuat berkas berbeda per file (bukan
  salinan identik), skenario `lookahead` 48 berkas kecil dari engine berbeda,
  serta tes race untuk pembatalan, `stop()` dengan job yang dilewati lookahead,
  crash worker tanpa deadlock, urutan laporan, dan urutan entri ZIP.

### Changed

- Adaptasi konkurensi memakai throughput agregat berbasis waktu dinding dan
  menurunkan konkurensi satu langkah saat throughput <70% jendela sebelumnya.
- Dokumentasi benchmark EN/ID diperbarui dengan angka v2.2.5 vs v2.2.6,
  kenaikan versi ke **2.2.6**, cache shell `meinsert-v93`, dan cache engine tetap
  `meinsert-engine-v12`.

### Notes

- Benchmark `--full` 2026-12-22: sebagian besar skenario membaik atau setara,
  tetapi skenario Lookahead Auto **tidak** menunjukkan percepatan: satu run
  penuh +1,9% lebih lambat dan median tiga run +14,1% lebih lambat daripada
  v2.2.5. **Sekuensial tetap default** dan **Otomatis tetap opt-in**.
- Profiling ExifTool WASM: instance WASM/Perl sudah dipakai ulang per worker,
  tetapi setiap baca/tulis mereset interpreter dan menjalankan `/exiftool`
  untuk satu berkas; satu edit JPEG memakai tiga panggilan (~0,74 dtk total).
  Tidak ada perubahan kode engine pada rilis ini; eksekusi banyak berkas per
  panggilan memerlukan perubahan API vendor/engine.
- Sinyal tekanan memori penjadwal masih estimasi internal (belum memakai
  `observedPeakMb`), `engineOrder()` masih mempertahankan urutan input, dan
  pembobotan biaya job masih didominasi overhead tetap 32 MiB.

## [2.2.5] — 2026-12-21

### Added

- Mode pemrosesan batch **Sekuensial** (default) dan **Otomatis** (opt-in)
  dengan penjadwal berbasis anggaran memori, batas per engine, finalisasi
  berurutan, pembatalan seluruh pekerjaan aktif, serta batas kegagalan yang
  menghentikan antrean tanpa memutus hasil yang sudah selesai.
- `EnginePool` per engine di `MetadataClient`: beberapa lane worker untuk mode
  otomatis, engine tetap hangat antara pemindaian dan penerapan, daur ulang lane
  setelah 52 permintaan atau 128 MiB, dan retry sekali untuk `WORKER_CRASH` /
  `WATCHDOG_TIMEOUT` tanpa menghasilkan output ganda.
- Harness benchmark `scripts/bench-batch.mjs`, suite E2E `batch-scheduler` dan
  `batch-resilience`, serta tes unit untuk penjadwal, integrasi
  `BatchProcessor`, dan pool/retry worker.
- Dokumentasi benchmark dan pembaruan arsitektur, batas memori, pengujian,
  serta rilis untuk penanda shell `meinsert-v92`; cache engine tetap
  `meinsert-engine-v12`.

### Changed

- Video dan berkas besar (≥64 MiB) tetap eksklusif dan diproses berurutan,
  begitu pula mode hemat memori serta ZIP langsung. Urutan input
  dipertahankan untuk hasil akhir dan laporan.
- Panel Opsi batch menampilkan pilihan mode pemrosesan; label tersedia dalam
  bahasa Indonesia dan Inggris.

### Notes

- Mode **Otomatis** belum menjadi default karena pengukuran penuh belum
  membuktikan keuntungan yang konsisten di semua skenario; **Sekuensial** tetap
  default yang aman. Benchmark mengukur heap JS thread utama, bukan RSS worker
  atau WASM. Lihat `docs/id/BATCH-BENCH.md` untuk tabel dan batasannya.

## [2.2.4] — 2026-12-15

### Changed

- Versi naik ke **2.2.4** setelah 2.2.3 terbit di npm, dengan cache shell
  `meinsert-v91` karena label versi di `about.html` berubah; cache engine tetap
  `meinsert-engine-v12`. Tidak ada perubahan perilaku aplikasi.

### Fixed

- Tes npm menjalankan `bin/meinsert.js` lewat Node di Windows, sehingga job
  `npm-package` tidak lagi gagal dengan `EFTYPE`. Perbaikan ini hanya menyentuh
  harness tes dan tidak mengubah isi paket yang diterbitkan.

## [2.2.3] — 2026-12-15

### Changed

- Versi naik ke **2.2.3** sebagai penerbitan ulang setelah 2.2.2 ditarik dari
  npm; nomor versi 2.2.2 tidak dapat dipakai lagi. Isi aplikasi sama dengan
  2.2.2. Cache shell naik ke `meinsert-v90` karena label versi di `about.html`
  berubah; cache engine tetap `meinsert-engine-v12`.

### Fixed

- `tests/npm/package-smoke.mjs` dan `tests/npm/browser-smoke.mjs` tidak lagi
  menganggap flag `--skip-global`/`--keep` sebagai path tarball. Job Windows
  `npm-package` kini menerima argumen dengan benar.

## [2.2.2] — 2026-12-15

> Versi ini sempat terbit di npm lalu ditarik dan tidak dapat diterbitkan
> ulang; gunakan [2.2.3](#223--2026-12-15).

### Changed

- Versi naik ke **2.2.2** dan cache shell ke `meinsert-v89` karena label versi
  di `about.html` berubah; cache engine tetap `meinsert-engine-v12`. Arsitektur
  lokal-first, `127.0.0.1` sebagai default, dan tidak adanya dependensi runtime
  tidak berubah.
- Metadata npm dilengkapi: `author`, `repository`, `homepage`, `bugs`,
  `keywords`, dan `engines.node: ">=18.3.0"` yang selaras dengan
  `package-lock.json`. Tarball
  memuat `LICENSE` — sebelumnya tidak ikut padahal halaman menautkannya — dan
  tetap mengecualikan `.wasm` ExifTool 22 MB yang tidak terkompresi; hanya
  `.wasm.br` yang dikirim. `files` kini diuji terhadap tarball nyata.
- README dan README-en memakai tautan dokumentasi absolut ke GitHub serta gambar
  dari `https://meinsert.my.id/`, sehingga tautan di halaman npm tidak rusak.
  Contoh pemasangan lokal/global dan catatan batas keamanan CLI ditambahkan.
- Server CLI diperketat: `--host` kosong, berisi spasi/garis miring, atau `*`
  ditolak; alamat non-loopback hanya dipakai bila diminta eksplisit dan memicu
  peringatan akses jaringan. Header CSP lokal membuang direktif beacon
  Cloudflare yang tidak disuntikkan CLI, sementara meta CSP dan kebijakan
  halaman yang di-host tetap sama.
  `--cert`/`--key` divalidasi sebagai PEM tanpa mencetak isi private key, HSTS
  hanya dikirim pada HTTPS, dan `/LICENSE` disajikan.
- Respons error memakai `Cache-Control: no-store` dan tetap membawa header
  keamanan; port yang sudah dipakai dilaporkan jelas dengan exit code nonzero;
  `SIGINT`/`SIGTERM` menutup server dengan rapi. Stat berkas yang gagal tidak
  lagi menjadi error 500.
- Tautan halaman yang salah di `TERMS.md` dan `TERMS-en.md` diperbaiki, lalu
  `Terms.html` diregenerasi.

### Added

- `tests/unit/package-metadata.test.js` memeriksa metadata npm, `files`, dan
  berkas runtime yang wajib ikut terbit.
- `tests/unit/cli.test.js` diperluas menjadi 22 tes: allowlist, traversal dan
  separator terenkode, symlink keluar paket, MIME/cache, TLS, sinyal, dan pesan
  error.
- `tests/npm/package-smoke.mjs` memasang tarball nyata (lokal dan global),
  menjalankan `meinsert --version`, mengaudit path publik dan internal, port
  terpakai, serta `SIGTERM`. `tests/npm/browser-smoke.mjs` menguji alur baca →
  edit → unduh di Chrome dari tarball, termasuk Worker + WASM Brotli, dan
  memastikan tidak ada request eksternal atau upload.
- CI mendapat job `npm-package` (Node 22, Node 18.3.0, Windows 22) dan
  `npm-package-browser` (Chrome); workflow rilis mengaudit tarball. Tidak ada
  langkah `npm publish` otomatis; workflow rilis hanya membuat GitHub Release
  dari tag yang didorong.

## [2.2.1] — 2026-12-15

### Changed

- Versi aplikasi naik ke **2.2.1** sebagai rilis ulang paket npm setelah 2.2.0;
  tidak ada perubahan kode aplikasi. Cache shell naik ke `meinsert-v88` karena
  label versi di `about.html` berubah; cache engine tetap `meinsert-engine-v12`.

## [2.2.0] — 2026-12-14

### Fixed

- **Penulisan metadata MP4/M4A/MOV berukuran besar tidak lagi kuadratik.**
  Filesystem in-memory pada loader ExifTool WASM yang di-vendor mengalokasikan
  ulang dan menyalin seluruh isi file output setiap kali file bertambah panjang.
  Loader kini memakai pertumbuhan buffer geometrik dengan panjang file logis;
  pada 64 MB, waktu tulis turun dari ±98 detik menjadi sekitar 1 detik di mesin
  uji.
- Watchdog worker kini berbasis inactivity: setiap pesan progress memulai ulang
  hitungan, dan batas waktu diskalakan dengan ukuran file (write 5–15 menit,
  read 1,5–5 menit) alih-alih 300/90 detik tetap.
- MP4: pemindaian penuh file untuk marker `wvtt` hanya dilakukan bila container
  benar-benar memiliki trek subtitle; buffer hasil tulis tidak lagi digandakan
  sebagai Blob dan File terpisah.
- MP4: sampul kini benar-benar ditulis sebagai data biner. Sebelumnya
  `Uint8Array` diubah menjadi teks `"255,216,…"` oleh argumen ExifTool, sehingga
  file berisi teks alih-alih gambar. Loader menulis nilai biner ke file sementara
  WASM dan memakai sintaks `-Tag<=file`.
- MP4: verifikasi sampul memakai keluaran biner ExifTool (`-b`) bila Mediabunny
  tidak mengenali tipe atom `covr` (mis. WebP), jadi sampul yang ada tidak lagi
  dilaporkan "tidak tersimpan sesuai permintaan".
- MP4: tag XMP cermin dari field yang ditulis (`XMP-tiff:Artist`,
  `XMP-tiff:Copyright`, `XMP-xmpDM:Album`, `XMP-xmpDM:Genre`) dan
  `XMP-x:XMPToolkit` tidak lagi dilaporkan sebagai tag baru palsu di laporan
  integritas.
- MP4: sampul dibatasi ke JPEG/PNG. Atom `covr` tidak mendukung WebP (ExifTool
  menulis tipe `data` 1, bukan tipe gambar), sehingga thumbnail tidak tampil di
  pemutar meski byte-nya tersimpan. File lama dengan tipe tak dikenali diberi
  peringatan saat dibuka dan bisa diganti dengan JPEG/PNG.

### Changed

- Versi aplikasi naik ke **2.2.0**, cache shell ke `meinsert-v87`, dan cache
  engine ke `meinsert-engine-v12`. Migrasi engine menyegarkan loader ExifTool
  yang di-vendor beserta adapter MP4, dan memakai ulang WASM/media yang tidak
  berubah.

## [2.1.4] — 2026-12-06

### Added

- Tujuh field kamera foto kini terbaca dan ditampilkan: `iso`, `shutter`,
  `fNumber`, `focalLength`, `exposureCompensation`, `flash`, dan
  `whiteBalance`. Di editor satu file, ketujuh field default **hanya baca** dan
  berada pada tab **Data gambar**, tepat setelah **Tag mentah**, khusus berkas gambar.
- Akses tulis di editor satu file hanya diberikan lewat konfirmasi ganda:
  pengguna mengizinkan pengeditan data kamera terlebih dahulu, lalu menyetujui
  penyimpanan perubahan data kamera buatan. Membuka kunci saja tidak mengubah
  data; nilai yang benar-benar diubah mungkin tidak lagi mencerminkan pengambilan
  foto asli. Membatalkan konfirmasi simpan membatalkan proses simpan tersebut.

### Changed

- Field kamera numerik memakai pilihan standar atau **Kustom** dengan angka ketat,
  satuan terpisah, kesalahan inline, dan penolakan simpan untuk nilai tidak valid.
  ISO, bukaan, rana pecahan/detik, panjang fokus, dan EV bertanda tidak menerima
  teks bebas. **Nilai dari file** tetap utuh tanpa dipaksa ke preset terdekat;
  membuka edit tanpa perubahan tidak mengisi nilai kosong/tidak diketahui.
- Flash memakai kartu komponen EXIF: status menyala, mode unknown/on/off/auto,
  deteksi return none/reserved/not-detected/detected, bit no-function, dan red-eye.
  Edit memakai pilihan eksplisit, bukan teks bebas, dengan bit unknown/reserved
  kode bawaan tetap dipertahankan. White balance memakai pilihan kode EXIF
  otomatis/manual dan mempertahankan kode bawaan yang tidak umum, bukan Kelvin
  atau koreksi warna piksel. MakerNotes asli tidak disesuaikan dengan edit manual.
- Mode batch bersifat **read-only** untuk data kamera: field `unlockable` tidak
  dirender sebagai input yang bisa diedit di form grup, dan ringkasan detail
  menampilkan bagian "Info kamera (hanya baca)". Tidak ada checkbox, badge
  edit kamera, atau tab Metadata baru di mode batch. SET kamera dari draf grup
  atau per-file diabaikan; operasi pembersihan/penghapusan tetap tersedia.
- Versi aplikasi naik ke **2.1.4**, cache shell ke `meinsert-v85`, dan cache engine
  ke `meinsert-engine-v10`. Migrasi v9 menyegarkan `formats/image.js` serta
  `engines/exiftool.js` tanpa mengunduh ulang WASM/vendor/media yang tidak berubah;
  migrasi dari v8 ke bawah juga mempertahankan refresh kumulatif adapter lama.
  Pemetaan tag kamera editor berada pada modul shell ringan
  `core/camera-controls.js`; `image.js` tetap hanya dalam paket gambar
  opsional agar format lain (mis. MP3) tidak ikut memuatnya. Semua penanda versi, badge README, tombol
  `about.html`, dan ekspektasi E2E diselaraskan.

### Fixed

- Kartu hasil (`result-card`) menyajikan ringkasan metadata tersimpan dan
  temuan integritas secara konsisten, termasuk keterangan bahwa metadata lain
  tidak diubah dan status unduhan yang sudah tersedia.

## [2.1.3] — 2026-12-05

### Fixed

- Pratinjau PDF inline kembali memakai iframe tanpa atribut `sandbox` agar viewer PDF bawaan Chrome dapat berjalan. Penguatan sandbox iframe (SEC-005) masih terbuka.

- Perpindahan tab tanpa rebuild form editor.
- Office `rawFull` dan penghapusan tag berbasis locator yang aman.
- Nilai tag kustom Office bertipe angka/boolean divalidasi; tag kustom ODF baru ditulis di dalam `office:meta`.

### Changed

- Raw view memakai halaman berisi maksimal 100 baris; pencarian tetap mencakup seluruh tag dan atribut.
- Tag kustom memakai panel yang dapat dibuka/tutup, default tertutup.
- Versi aplikasi 2.1.3, cache shell `meinsert-v84`, dan engine `meinsert-engine-v9`; migrasi menyegarkan adapter Office tanpa mengunduh ulang media yang masih valid.
- Dokumentasi hosting diperjelas: `_headers`/`.htaccess` tidak dibaca GitHub Pages, CSP lengkap di repo hanya berupa meta CSP, dan header HTTP produksi per 2026-12-06 masih `frame-ancestors 'none'` tanpa `Permissions-Policy`. SEC-003 (label audit untuk header HTTP produksi yang belum lengkap) tetap terbuka sampai CSP HTTP lengkap dan `Permissions-Policy` terverifikasi di `meinsert.my.id`.
- Dokumentasi dipisah menjadi `docs/en/` dan `docs/id/`, satu bahasa per file, dengan versi Indonesia juga untuk dokumen yang sebelumnya hanya berbahasa Inggris. Semua tautan internal dan tes parity README diperbarui.

## [2.1.2] — 2026-12-05

### Added

- Panel **Penyimpanan & Offline** dapat ditutup dengan menekan gear yang sama
  yang membukanya. Saat panel terbuka, halaman di luar card diberi blur tipis
  (`backdrop-filter: blur(3px)`) dan gear berputar sekali; animasi mengikuti
  `prefers-reduced-motion`.
- Tombol gear Pengaturan kini juga muncul di `about.html`, sehingga navbar halaman
  Tentang identik dengan halaman lain.
- Tooltip chip format ditambahkan dalam dua bahasa: *"Format ini biasa digunakan
  di …"* / *"Commonly used for …"*, mengikuti kategori gambar, PDF, audio, video,
  atau dokumen.

### Changed

- Versi naik ke **2.1.2** pada `package.json`, lock file, badge README ID/EN,
  tombol versi di `about.html`, dan ekspektasi E2E. Cache shell naik ke
  `meinsert-v83`; manifest SRI diperbarui.
- DropCard di `single.html` dan `batch.html` memakai satu desain chip yang sama
  dengan chip kapabilitas format: dot warna grup pada Single, dot `feature` pada
  Batch, serta tata letak `flex-wrap` yang rata tengah.
- Penyimpanan draf lirik/subtitle bersifat opt-in: aktif setelah memilih
  **Simpan draf di perangkat ini**. Mematikan opsi menghentikan simpan dan pulih
  otomatis; **Hapus semua draf** menghapus draf lama dan baru lalu mematikan opsi.
- `_headers` dan `.htaccess` menyetel header keamanan yang sama, termasuk CSP
  lengkap dengan `frame-ancestors`, `Permissions-Policy`, HSTS, `nosniff`, dan
  `Referrer-Policy`. Audit E2E memeriksa enam halaman HTML, termasuk `about.html`.
- Pratinjau PDF memakai `<iframe>` sandbox dan menyediakan **Buka di tab baru**
  bila tampilan inline kosong. Verifikasi SHA-256 ExifTool kini wajib memakai Web
  Crypto; tanpa `crypto.subtle` unduhan engine gagal tanpa fallback
  `WebAssembly.validate`.
- Dokumentasi (`README` ID/EN, `docs/security.md`, `docs/ARCHITECTURE.md`,
  `docs/deployment.md`, `PRIVACY`, dan halaman kebijakan hasil generate)
  diselaraskan dengan perilaku di atas.

### Fixed

- Terjemahan ID untuk tautan dukungan diperbaiki dari `Lihat dukungan &amp;
  keterbatasan` menjadi `Lihat dukungan & keterbatasan`.
- Navbar `about.html` tidak lagi kehilangan tombol Pengaturan.
- Skenario E2E Pengaturan dan offline disesuaikan dengan perilaku toggle gear,
  sehingga klik berulang tidak lagi dianggap selalu membuka panel.

### Verifikasi

- 526 unit test, ESLint, `git diff --check`, `check:css`, `check:sri`,
  `check:assets`, dan `check:policies`.
- E2E: `offline-settings`, `offline-real`, `about`, `security`, `i18n`, dan
  `smoke`, plus audit browser untuk tooltip, toggle, dan kesamaan desain chip.

## [2.1.1] — 2026-12-01

### Fixed

- Lirik FLAC dari Musicolet terbaca: `LYRICS` dipakai sebagai sumber utama dan
  `UNSYNCEDLYRICS` sebagai fallback. Timestamp `[00:01]` dan `[00:01.25]` sama-sama
  dikenali sebagai lirik sinkron; teks polos tetap tampil apa adanya tanpa timestamp
  otomatis. Tag `DATE`/`TRACKNUMBER` dan paket audio tetap utuh saat file disimpan.
- Pembacaan metadata gambar menerima koordinat XMP ringkas (`6,12.528S`), pasangan
  koordinat kontainer, serta nilai numerik bertanda `+`. Tag yang kosong atau rusak
  jatuh ke alternatif berikutnya; rating `0` dan kata kunci berulang tidak hilang.
  Prioritas EXIF/XMP/IPTC mengikuti format, cermin IPTC ditulis konsisten, dan
  verifikasi hasil baca ulang tetap berjalan.

### Changed

- Cache shell/engine naik ke `meinsert-v81` / `meinsert-engine-v8`; migrasi engine
  menyegarkan adapter gambar tanpa membuang bundel media yang masih valid.
- Mapping field gambar disederhanakan dengan helper fallback altitude dan `Set`
  untuk kunci koordinat kontainer, tanpa mengubah perilaku yang sudah diuji.

## [2.1.0]

### Added

- Lima ketukan pada versi di halaman Tentang membuka sakelar Mode Eksperimen di Pengaturan Offline. Sakelar bisa diaktifkan lagi kapan saja setelah ritual pertama.
- Ekstrak Audio memilih track video dan menyalinnya ke kontainer audio yang kompatibel secara default. Opsi transcode mengikuti dukungan browser. File audio di Single memakai alur yang sama, dengan penjelasan untuk konversi lossy ke FLAC.
- Ekspor audio menambahkan MP3 (LAME) untuk kompatibilitas dan AAC-LC dalam M4A, dengan encoder WASM lokal sebagai fallback saat browser belum mendukung codec itu.
- Preset metadata tampil di area editor Single dan Batch, dengan panduan impor dan pratinjau isi sebelum diterapkan.

## [2.0.0] — 2026-11-27

- Preset metadata lokal untuk Single dan Batch, dengan impor/ekspor JSON,
  pemetaan field yang didukung dan undo/redo.
- Batch cari/ganti literal atau regex dengan worker terisolasi dan batas
  waktu, serta penomoran trek untuk format yang menyediakan field terkait.
- Proses langsung ke ZIP di browser yang menyediakan picker penyimpanan.
  Setiap file diverifikasi sebelum ditulis. Mode hemat memori per file juga
  menahan hasil yang gagal atau belum bisa diverifikasi.
- Estimasi batch memakai file yang mempunyai perubahan nyata.
- Raw diff aktual setelah baca ulang, termasuk tag berulang dan ekspor JSON.
- Metadata dasar EPUB dan SVG melalui worker lokal. Pembersihan memakai
  field yang dapat dihapus per file. SVG tidak dirender.
- AVIF still-image melalui jalur XMP dengan status best effort.
- Pengaburan GPS JPEG opsional dengan radius 1, 5, atau 10 km.
- Manifest SHA-384 memeriksa aset rilis saat build. Cache shell PWA naik
  ke `meinsert-v75`. Migrasi engine v5 memakai ulang WASM Brotli yang valid
  dan memuat ulang adapter EPUB/SVG yang sebelumnya tersimpan.
- Deteksi MP4/M4A/MOV kini menentukan audio vs video dari track kontainer
  (`hdlr` `soun`/`vide`) dan membaca label codec dari `stsd`, bukan dari
  ekstensi atau brand `ftyp` saja. Berkas `.m4a` ber-brand generik tidak lagi
  terbaca sebagai video; berkas `.m4a` yang memuat track video diberi
  peringatan ketidaksesuaian. Pembacaan dibatasi 128 byte kepala dan maksimal
  2 MiB ekor dengan cache per berkas.
- Klasifikasi media disatukan di `core/media-kind.js` untuk ikon, batas batch,
  pratinjau, dan mode potong. Potong MP4/M4A kini memeriksa paket offline
  `image` sesuai lokasi engine, kartu berkas menampilkan `MP4 (audio)` /
  `MP4 (video)` serta codec, dan kaveatnya tercantum di `docs/LIMITATIONS.md`.

## Perbaikan sejak 1.6.0

- GPS altitude now round-trips signed values via `GPSAltitudeRef` for EXIF and
  XMP; invalid decimal coordinates are rejected before writing.
- RAW/HEIC (also PNG/WebP) request XMP tags only, including GPS; non-XMP custom
  tag writes/removals are rejected explicitly rather than silently applied.
- Ambiguous TIFF-based RAW detection includes an explicit uncertainty warning;
  DNGVersion/CR2 and select RAW signatures are recognized from content.
- Added real ExifTool GPS round-trip regression tests and clarified remaining
  limitations: RAW/HEIF container/pixel byte preservation is not proven.
- Bumped shell cache to `meinsert-v72` and optional engine cache to
  `meinsert-engine-v4` so existing PWA installs cannot retain stale `image.js`.

### Perubahan lisensi (2026-11-22)

- Kode MeInsert beralih dari AGPLv3 ke **MeInsert Source-Available License v1.0**
  (bilingual). Lisensi baru membatasi Versi Modifikasi untuk penggunaan internal
  maksimal tiga orang dan mewajibkan izin tertulis untuk monetisasi hosting,
  akses, atau distribusi.
- Rilis sebelumnya tetap tunduk pada lisensi semula (§7). Komponen pihak ketiga
  tidak berubah; rilis asli MEeL-HUB tetap AGPL-3.0-or-later, sedangkan kode
  adaptasinya di MeInsert memakai lisensi baru dengan provenance tetap dijaga.
- Watermark tiga baris di seluruh sumber, README, NOTICE, TERMS, CONTRIBUTING,
  atribusi, dan dokumen diperbarui; metadata paket memakai `SEE LICENSE IN LICENSE`.

### Migrasi Brotli-only

- Mesin ExifTool kini didistribusikan **hanya sebagai `.br` mentah** (3.638.320
  byte). Host menyajikan byte tersebut apa adanya sebagai `application/wasm`
  tanpa `Content-Encoding: br`, sehingga Cache Storage menyimpan payload
  terkompresi yang identik di semua host.
- PWA offline menyimpan dan memakai langsung respons `.br`, baik untuk paket
  gambar maupun unduhan opsional. Tidak ada lagi jalur gzip, termasuk di
  header host, manifest build, skrip vendor, dan pemeriksa aset.
- Cache engine bermigrasi dari `meinsert-engine-v3` ke `meinsert-engine-v4`:
  payload `.br` diunduh satu kali saat upgrade, lalu dipakai ulang tanpa
  transfer pada instalasi berikutnya. Cache shell naik ke `meinsert-v72`.
- Penghematan **2.208.572 byte per transfer/cache** (5.846.892 → 3.638.320 byte)
  dan **5.846.892 byte di repositori** setelah aset gzip dihapus. Aset `.gz`
  baru dihapus setelah gate `check:assets` memastikan tidak ada lagi
  `*.wasm.gz` di direktori engine; sebelum itu pemeriksaan sengaja gagal.
- Banner atribusi decoder Brotli dipertahankan saat vendoring: `scripts/vendor.mjs`
  menulis watermark AGPL, lalu banner `Copyright 2013 Google Inc. Apache-2.0`,
  di atas hasil build `assets/vendor/brotli-decode.mjs`.
- Estimasi offline disesuaikan setelah decoder bertambah 97 byte: paket gambar
  **4.822.717 byte** dan total semua fitur opsional **5.568.585 byte**.

## [1.6.0] — 2026-11-22

Rilis ini memperluas metadata gambar dengan field GPS dan IPTC/XMP DAM, serta
menambahkan dukungan HEIC/HEIF, gambar RAW, dan video RAW. Badge README ID/EN
menunjukkan `v1.6.0`; cache shell naik ke `meinsert-v65`, cache engine tetap
`meinsert-engine-v1`. Seluruh alur tetap client-side/offline-first: tidak ada
upload, dan file asli tidak pernah ditimpa.

### Fitur — GPS & metadata IPTC/XMP DAM

- Field **GPS** baru untuk gambar: lintang, bujur, altitude, dan tanggal. Field
  ini ditempatkan di tab **Metadata GPS** tersendiri, bukan di tab Metadata umum.
- Field **IPTC/XMP DAM** baru: Credit, Source, CaptionWriter, JobTitle,
  CopyrightOwner, Rating, Label, Identifier, dan Location.
- Field mengikuti alur editor yang sama dengan field lain: muncul sesuai format,
  masuk review sebelum penulisan, ditulis ke paket XMP, lalu diverifikasi dengan
  membaca ulang hasil. Hanya field yang diubah yang ditulis.

### Fitur — format HEIC/HEIF, gambar RAW, dan video RAW

- **HEIC / HEIF**: penulisan metadata XMP secara *best-effort* dengan pratinjau
  placeholder (browser tidak merender format ini secara native).
- **Gambar RAW** — DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF: **XMP-only**
  (*best-effort*) dengan pratinjau placeholder. Data sensor mentah tidak
  di-decode atau diubah.
- **Video RAW** — BRAW, R3D, ARRIRAW: **read-only**. Metadata dapat dibaca,
  tetapi tidak bisa disimpan; guard save menolak penulisan pada format ini.
- CinemaDNG di dalam kontainer MOV/MKV tetap memakai adapter `mp4`/`mkv`, bukan
  adapter RAW, sehingga perilaku chapter/offset mengikuti adapter kontainer.

### Dokumentasi

- `docs/ARCHITECTURE.md` mendokumentasikan subtype baru pada adapter image,
  adapter `raw-video` yang read-only, dan guard save.
- `docs/LIMITATIONS.md` menambahkan bagian "HEIC/HEIF", "RAW images", dan
  "RAW video" untuk kaveat pratinjau placeholder, XMP-only, read-only, serta
  chapter/offset.
- Chip format di `index.html`, `batch.html`, dan `single.html` kini menampilkan
  HEIC/HEIF, gambar RAW, dan RAW video. `about.html` memisahkan format didukung
  penuh, best-effort, tidak didukung, dan keterbatasan.
- `docs/TESTING.md` mencatat perintah suite format baru dan aturan `SKIP`
  bila fixture tidak tersedia; `docs/deployment.md` memperbarui catatan bytes
  offline untuk aset format baru.

### Verifikasi yang akan dijalankan

- ESLint 0 error, unit test, `check:css`, `check:policies`, `check:assets`, dan
  parity README (urutan heading serta kumpulan tautan `docs/*.md` ID/EN).
- Unit test format baru lewat `image-metadata-fields`, `detector`, dan
  `raw-video`; fixture yang absen dilaporkan sebagai `SKIP:`, bukan lulus.
- Audit offline `test:offline:real`: shell `meinsert-v65` terpasang offline,
  cache engine tetap dipertahankan, dan tidak ada request keluar origin.

## [1.5.0] — 2026-11-21

Rilis ini menambahkan pemotongan rentang audio/video, panel riwayat perubahan,
dan penyempurnaan ikon serta kartu preferensi subtitle ke editor satu berkas.
`package.json`, lock file, dan badge README ID/EN menunjukkan `v1.5.0`. Cache
shell naik ke `meinsert-v62`; cache engine tetap `meinsert-engine-v1`.

### Fitur — potong audio/video

- Tombol **Potong audio/video** muncul di panel opsi action bar hanya untuk
  MP3, FLAC, OGG/Opus, MP4/M4A, MOV, MKV, dan WebM; mode (audio/video) dikunci
  dari ekstensi berkas dan diperbarui saat berkas selesai dibuka.
- Dialog potong dua kolom menampilkan pratinjau `blob:` berbasis `<audio>` /
  `<video>`, input waktu `mm:ss.mmm`, tombol tandai mulai/selesai dari posisi
  putar, putar rentang, atur ulang, terapkan, dan batal. Pratinjau dan URL
  objek dilepaskan saat dialog ditutup.
- Dua mode: **Salin** (default, stream-copy bila keyframe mengizinkan) dan
  **Presisi** (batas waktu eksak, dapat melakukan transcode). Ringkasan durasi
  hasil, rencana rentang, dan peringatan keyframe/transcode/bab/Xing/memori
  ditampilkan sebelum penerapan.
- Rentang divalidasi dengan `core/media-cut.js#normalizeTrim` terhadap durasi
  media; rentang tidak valid ditolak dengan toast dan pesan status. Penerapan
  masuk ke undo/redo sebagai perubahan `trim` melalui `setTrim()` dan
  `syncActionBar()`.
- Guard offline dipulihkan: fitur audio memakai paket offline `audio`, video
  memakai `image`; mesin yang belum ter-cache menampilkan toast dan memblokir
  dialog saat offline.

### Fitur — riwayat perubahan & kerapian ikon

- Tombol **Riwayat perubahan** ditaruh di kepala kartu editor, berdampingan
  dengan **Urungkan** / **Ulangkan**. Panel mencatat semua aksi yang masuk undo
  (field, tag kustom, sampul, tag mentah, pembersihan metadata, lirik/subtitle,
  potong, dan nama hasil) dengan label manusiawi dan waktu.
- Memilih entri lalu **Kembali ke versi ini** meminta konfirmasi terlebih
  dahulu. Rollback dapat dibatalkan dengan **Urungkan** (Ctrl+Z); riwayat
  berlaku untuk sesi editing saat ini dan tidak disimpan lintas reload.
- Tombol **Lirik & Subtitle** memakai ikon caption, tombol **Potong** memakai
  ikon gunting. Keduanya berukuran 16×16, tidak berganti ikon mengikuti mode
  berkas, sehingga tampil simetris dan mudah dibedakan.
- Kartu pengaturan tampilan subtitle kini memakai kartu ringkas bergaya kartu
  cue: toolbar **+ Baris** / gear / **Tampilkan: Subtitle** tetap terlihat,
  semua kontrol (tema, warna teks/latar, opacity, ukuran, tebal/bayang, posisi,
  perataan) dirapikan menjadi baris-baris kompak, dan tombol bawah tetap
  **Simpan preferensi**.

### Dokumentasi & offline

- `docs/ARCHITECTURE.md` mendokumentasikan `state.trim`, operasi potong, panel
  riwayat, range proof, dan kebijakan memori pada langkah pipeline 5/7/8.
- `docs/LIMITATIONS.md` menambahkan bagian "Cut audio/video" untuk keyframe,
  transcode, chapter/attachment, Xing/TLEN/CHAP/CTOC, dan memori.
- `media-cut.js`, `mp3-cut.js`, dan dependensinya masuk ke manifest offline
  audio/image; `KNOWN_OPTIONAL_URLS` Service Worker mengikuti union manifest.
- Skrip `test:cut`, `test:history`, dan `test:timed-text` ditambahkan untuk
  suite E2E potong media, riwayat perubahan, dan editor teks berirama.

### Verifikasi rilis

- ESLint 0 error, 439 unit test, `check:css`, `check:policies`, dan
  `check:assets` hijau.
- 20/20 suite E2E lolos dengan satu Chrome bersama, termasuk `cut-media`,
  `change-history`, dan `timed-text`.
- Audit `test:offline:real` lolos: shell terpasang offline, engine cache
  dipertahankan saat pembaruan, dan tidak ada request keluar origin.

## [1.4.1] — 2026-11-21

Rilis ini menambahkan editor teks berirama, memperketat preservasi metadata,
dan menurunkan puncak memori pada alur baca/tulis. `package.json`, lock file,
dan badge README ID/EN menunjukkan `v1.4.1`. Cache shell naik ke
`meinsert-v58`; cache engine tetap `meinsert-engine-v1`.

### Fitur — lirik & subtitle

- Editor dua kolom berbasis ekstensi: audio membuka editor lirik dengan
  pratinjau karaoke, video membuka editor subtitle dengan tata lanskap paksa,
  pratinjau layar penuh, serta tombol ciutkan/buka pratinjau.
- Tombol aksi hanya muncul untuk format audio/video. Teks tersinkron ditulis ke
  `SYLT` (MP3), komentar `LYRICS` (FLAC/OGG/Opus), `©lyr` + WebVTT (MP4), dan
  track WebVTT (MKV/WebM); file `.vtt` tetap bisa diekspor.
- Preferensi tampilan warna/latar/ukuran/posisi hanya tersedia untuk subtitle
  video (LRC tidak menyimpan warna), tersimpan di `localStorage`, dengan kartu
  pengaturan, overlay gelap, dan konfirmasi saat belum disimpan.
- Draf baris tersimpan otomatis dan dihapus setelah **Terapkan**.

### Preservasi metadata & UX

- Patch ID3v2.3/v2.4 tingkat byte yang **operation-aware**: hanya frame yang
  benar-benar diedit yang ditulis ulang. Frame lain — termasuk `COMM`, `APIC`,
  `TXXX` ganda, `PRIV`, `CHAP`, `CTOC`, dan frame biner tak dikenal — disalin apa
  adanya; fallback disertai peringatan untuk tag v2.2/rusak.
- Perbaikan regresi: mengubah hanya `TIT2` tidak lagi menggabungkan dua `COMM`
  menjadi satu; mengubah satu cover/komentar tidak menghapus instance lain.
- Comment header Ogg/Opus ditimpa per rentang `Blob.slice()` dan tetap
  diverifikasi penuh; fallback remux dipertahankan untuk kasus multi-page.
- File picker satu file kini mencantumkan semua format Office seperti mode
  Batch; regression test menjaga kedua daftar tetap sinkron.

### Performa & verifikasi

- Instrumentasi opsional `?mem=1` mencatat puncak payload worker; estimasi
  memori memakai puncak teramati. Payload `ArrayBuffer` ditransfer, bukan
  disalin dua kali. Batch menyarankan mode hemat memori otomatis dan melepaskan
  snapshot setelah verifikasi integritas.
- Kebijakan memori kini konsisten di semua jalur simpan: `ok` normal, `warn`
  peringatan yang bisa diabaikan, `block` memerlukan mode hemat memori (batch)
  atau konfirmasi risiko eksplisit (satu file). Quick-save tidak bisa
  melewatinya.

### Verifikasi rilis

- **402 unit test**, `check:assets`/CSS/policy hijau, **48/48** kasus
  kompatibilitas, **18/18** suite E2E browser, offline Service Worker nyata,
  validator independen audio/Office (0 kegagalan), dan audit independen 24/24.
- Regression test baru untuk preservasi multi-instance ID3 mencakup `COMM`,
  `APIC`, `TXXX`, frame tak dikenal, `PRIV`, edit selektif, v2.3/v2.4, siklus
  berulang, dan fallback tag rusak.

## [1.4.0] — 2026-11-21

Rilis ini merangkum seluruh perubahan yang sebelumnya tertunda di `main`.
`package.json`, lock file, dan badge README ID/EN kini menunjukkan `v1.4.0`.
Cache shell naik ke `meinsert-v57`; cache engine tetap `meinsert-engine-v1`.
Daftar disusun dari yang terbaru ke yang terlama.

### Dokumentasi

- Menambah `docs/README.md` sebagai peta dokumentasi, `docs/TROUBLESHOOTING.md`,
  `docs/TESTING.md`, dan `docs/RELEASING.md` sesuai panduan gaya di
  `docs/STYLE-GUIDE.md`.
- Menghubungkan keempat dokumen tersebut dari README ID/EN, `CONTRIBUTING.md`,
  dan daftar dokumentasi; urutan heading dan tautan `docs/*.md` kedua README
  tetap sinkron.
- Menambah entri rilis ini dan memperbarui daftar isi `CHANGELOG.md`.

### Eksperimen 2 — gzip-only hardening

- Decoder wajib cocok ukuran WASM upstream dan SHA-256 jika Web Crypto tersedia; fallback tanpa Web Crypto memvalidasi struktur WASM.
- Profil gambar mencakup fflate; estimasi gabungan tidak menghitung aset bersama dua kali. Indikator kesiapan diperbarui ketika status cache berubah.
- Service Worker v55 memigrasikan WASM lama yang lolos SHA-256 ke key gzip tanpa download; jika CompressionStream tidak tersedia, cache menyimpan respons raw terverifikasi pada key baru. Aset production tetap gzip-only.
- Regression test menggunakan binary upstream asli dari gzip, bukan header WASM sintetis. Test browser tidak memerlukan aset raw di checkout.

### Hardening lokal — build #17

- XML Office menolak prefix tidak terikat, entity ilegal, atribut duplikat berdasarkan namespace, teks di luar root, dan tag penutup rusak; resolusi prefix mengikuti scope aktif.
- Validasi part utama Office dipisah dari batas preview 2 MiB dan mengikuti relationship package; batas keamanan ZIP dan parser tetap berlaku.
- Cache engine menggunakan progress byte selama transfer, deduplikasi fetch, dan reuse cache runtime. Shell v53; engine v1 dipertahankan. Progress byte menghitung body setelah decoding HTTP, bukan kuota jaringan aktual.
- Pengujian tambahan: XML adversarial, relationship nonstandar, dan stream cache dengan mock Service Worker. Browser E2E masih perlu dijalankan pada environment dengan Playwright.
- Kompresi aset `assets/img/`: WebP (FFmpeg q90) menggantikan ikon PWA, WebP lossless menggantikan logo, JPEG q85 menggantikan OG; PNG tetap hanya untuk `apple-touch-icon` dan `favicon` yang memang butuh kompatibilitas luas. Total **513.437 → 56.814 byte (-88,9%)** untuk 7 file (dulu 7 file 513 KB, sempat 9 file 185 KB karena turunan WebP disimpan ganda). Tidak ada format duplikat lagi. Ikon PWA kini ikut di-precache shell. Shell `meinsert-v54`, engine tetap `meinsert-engine-v1`.
- QA release validation: 313 unit, E2E/offline-real dengan Service Worker nyata, verifikasi independen Office/Media (LibreOffice, FFmpeg/FFprobe, xmllint), fuzz deterministik 240 kasus, dan pengukuran memori/transfer. Tidak ada defect produk yang terkonfirmasi; 2 kasus Ogg multi-page Vorbis **BLOCKED** karena FFprobe tidak dapat mendecode fixture buatan (adapter menolak aman).

### Setelah v1.3.0 (di `main`)

Perubahan ini sudah ter-push ke `mifada2543/main` (komit `7f519a9`–`94cec19`).
Shell cache `meinsert-v52` dan engine cache `meinsert-engine-v1` kini memiliki
siklus hidup terpisah.

#### Pengalaman pengguna
- Halaman **Tentang MeInsert** (`about.html`) merangkum prinsip, format, dan tautan kebijakan untuk pengguna baru.
- Pemberitahuan kebijakan sekali konfirmasi (**Mengerti**, disimpan 30 hari) di beranda, editor satu file, dan batch.
- Menu ☰ di layar ≤700px: tombol tema, ID/EN, dan **Penyimpanan & Offline** pindah ke menu; ikon menu berubah menjadi ✕ saat terbuka dan ikon tiap aksi dibedakan.
- Pengaturan **Penyimpanan & Offline**: *Hemat* (default), *Siap sebagian*, *Unduh semuanya*; Save-Data memaksa mode hemat.
- Action bar editor dan footer batch jadi kompak pinned dengan panel **Opsi**; policy notice tidak menutup panel tersebut.
- Chip kapabilitas format, scroll reveal (kecuali kartu dukungan agar tidak menimpa panel), dan animasi buka/tutup pratinjau yang tidak memutus putar media.
- Dukungan dokumen Office OOXML/ODF (docx/xlsx/pptx/docm/xlsm/pptm/odt/ods/odp) dengan patch ZIP terarah dan verifikasi byte-preservation.
- Pratinjau Office: kartu ringkasan dari metadata yang sudah dibaca (judul, pembuat, jumlah halaman/slide/kata, status tanda tangan/makro) di editor tunggal dan batch — tanpa renderer berat dan tanpa menyesatkan sebagai tampilan isi halaman.
- Halaman About desktop disusun ulang: hero penuh lebar dan kartu tersebar dalam tiga kolom; ikon "Banyak file" kini dua lembar bertumpuk.

#### Keandalan dan infrastruktur
- Perbaikan Ctrl+R: registrasi SW dengan `updateViaCache: 'none'`, navigasi network-first + fallback cache; shell `meinsert-v52` (`CACHE_VERSION` = `CURRENT_VERSION`) dan engine `meinsert-engine-v1` yang dipertahankan lintas update aplikasi.

#### Hardening hasil audit lanjutan
- Deteksi Office memakai **ZIP central directory** (modul `core/zip-directory.js`), sehingga arsip ber-prefix tetap dikenali dari isi; ZIP biasa yang diganti nama `.docx` ditolak sebagai `NOT_OFFICE_PACKAGE`.
- Parser metadata Office **namespace-aware**: prefix alternatif (`d:` untuk `dc:`) tetap terbaca dan ditulis tanpa menambah elemen ber-prefix tak terdeklarasi.
- Validasi struktur package OOXML/ODF, deteksi tanda tangan ODF, serta proteksi ZIP bomb (batas entri, ukuran, rasio kompresi, dan central directory) sebelum dekompresi.
- Custom properties Office kini ditulis native ke `docProps/custom.xml` (OOXML) atau `meta:user-defined` (ODF), lengkap dengan content type dan relationship.
- Cuplikan isi Office terbatas (~280 karakter: paragraf awal, nama sheet, atau teks slide pertama) ditampilkan di bawah ringkasan metadata bila tersedia.
- Ogg Vorbis/Opus: penulisan metadata kini mematch comment packet secara langsung—termasuk menumbuhkan halaman Ogg bila perlu—tanpa mengubah packet audio, sequence, granule, atau CRC. Fallback engine diberi warning eksplisit bila tidak feasible.
- `write` pada adapter audio/video mengembalikan `info` hasil baca ulang blob output, menghilangkan `STRUCTURE_LOST` palsu untuk sample rate/channel.
- Offline: dependency engine diverifikasi dengan test closure statis; E2E Service Worker nyata mengukur request/cache (frugal, MP3, selektif, penuh, offline, update, uninstall) dan security test memeriksa method/body/query selain origin.

#### Hardening fase II (akar masalah)
- XML Office diproses oleh parser namespace-aware mandiri (`core/office-xml.js`) yang bekerja di Worker tanpa `DOMParser`: resolusi URI + local name, prefix alternatif/default, shadowing, entitas numerik, Unicode, DTD/entitas eksternal ditolak. Edit bersifat bedah sehingga atribut (`xsi:type`), komentar, dan elemen asing tetap utuh.
- Validasi paket semantik (`core/office-package.js`): `[Content_Types].xml`, `_rels/.rels`, part dokumen utama dari relationship, content type, akar XML, dan namespace harus konsisten; ODF memvalidasi manifest, mimetype, dan `content.xml`. Ini adalah validasi **struktural/XML**, bukan klaim konformitas skema Office penuh.
- Deteksi ZIP kini hanya membaca tail EOCD, central directory, dan `mimetype` lewat `Blob.slice()` (tidak `file.arrayBuffer()`); dekompresi hanya untuk part metadata/preview dengan batas aktual memakai buffer `out` fflate, bukan hanya ukuran yang dideklarasikan.
- Nama duplikat/path traversal/overlap rentang dan ZIP64 ditolak; media tidak pernah di-inflate saat inspeksi.
- Bagian metadata yang dibuat ulang kini mendaftarkan content type + relationship (OOXML) atau entri manifest (ODF); custom property mempertahankan tipe `vt:*` yang ada.
- `rawRemove` kini memuat semua metadata part sebelum mencocokkan tag; penghapusan field dan `rawRemove` yang menyasar elemen sama tidak lagi menghasilkan edit XML yang tumpang tindih (menutup kegagalan alur "Bersihkan Metadata").
- Test portabilitas: Ogg proof memakai `os.tmpdir()` + `mkdtemp()` dan dibersihkan. Semua harness verifikasi independen dipindahkan ke `tests/independent/` dan memakai path relatif repositori; artefak dibuat di direktori sementara OS lalu dihapus. Didaftarkan sebagai `npm run test:audit`, `test:independent:office`, dan `test:independent:audio`.
- Ogg: edge case comment panjang/Unicode/kunci duplikat, CRC korup, stream terpotong, dan chained stream diuji; decoded audio diverifikasi dengan FFmpeg.
- Offline: closure dependency kini memindai import statis **dan dinamis** (`browser-id3-writer.mjs`, `engines/exiftool.js`, `office-xml.js`, `office-package.js` termasuk); `cacheOptional` memakai cache yang sudah valid, dedup konkuren, job id, dan timeout inactivity 60 detik yang di-reset oleh progress (bukan timeout total 30 detik). Pesan SW divalidasi terhadap allowlist 26 URL; URL arbitrari/blob/data ditolak.
- Perbaikan hang CI `offline-real`: precache shell memakai `AbortController` 15 detik per URL sehingga `registration.update()` tidak menunggu fetch yang macet; simulasi update di E2E dibatasi 60 detik dengan log stage dan `SKIP` eksplisit bila update tidak teramati; job CI diberi `timeout-minutes: 15`.

#### Verifikasi hardening fase II
- 292 unit test (termasuk fuzz namespace/ZIP deterministik), lint, `check:css`, `check:policies`.
- 9 dokumen Office hasil edit: **53/53 bagian XML lolos `xmllint --noout`**; **9/9 dikonversi LibreOffice headless** tanpa error.
- Compat **48/48**; deteksi ZIP hanya **131.420 byte** dari file 2.101.785 byte (~6,25%), `file.arrayBuffer()` = 0.

#### Verifikasi hardening
- 250 unit test, lint, `check:css`, `check:policies`.
- Audit mandiri 24/24: 16 roundtrip format, prefix namespace, padded ZIP, generic ZIP rejection, ODF signature, integritas Ogg/Opus/MP3/MKV.
- FFprobe/FFmpeg development-only: durasi `0.250000` (Vorbis) dan `0.256500` (Opus) identik sebelum/sesudah; decoded MD5 identik (`af0c2520…` dan `8f1304dd…`).
- E2E: 16 suite + `offline-real` dengan Service Worker aktif; compat 48/48.
- Catatan batas: comment baru yang membutuhkan >255 lacing segment masih jatuh ke engine dengan warning; FLAC-in-Ogg/Speex dan stream multi-page tidak dipatch langsung.
- Satu proses Chrome bersama untuk seluruh suite E2E lewat CDP; CI membagi 16 suite ke 4 runner paralel dan melewati `apt-get` bila ffmpeg/openssl sudah tersedia.
- Dokumentasi disegarkan: fitur bersihkan metadata tidak lagi ditandai "segera hadir", README ID/EN lebih ramah pemula, arsitektur SW dan daftar script diperbarui.

#### Verifikasi tahap UI
- 218 unit test, 16/16 suite E2E, 48/48 kasus kompatibilitas, lint, `check:css`, `check:policies`.

## [1.3.0] — 2026-11-18

Rilis stabil pertama dengan fitur bersihkan metadata, hardening keamanan, dan
perbaikan pengalaman pengguna.

### Fase 0 — Kebersihan repositori
- Hapus `probe-tmp.mjs` (skrip debug dengan path Chrome hardcode; tidak ada referensi).
- Tambah `CONTRIBUTING.md`, template issue/PR di `.github/`, serta `docs/ARCHITECTURE.md`, `docs/LIMITATIONS.md`, `docs/launch-notes.md`.
- `CONTRIBUTING.md` mendokumentasikan arti penanda *reference build* sebagai penanda provenance non-fungsional (bukan tes; jangan dihapus massal).
- README ID/EN dipecah: ringkasan 30 detik di atas, detail ke `docs/`. `tests/unit/readme-parity.test.js` menjaga struktur kedua README tetap sinkron.

### Fase 1 — Keamanan & hardening
- Meta CSP ketat di `index.html`, `single.html`, `batch.html`, `privacy.html`, `Terms.html`: `script-src 'self' 'wasm-unsafe-eval'`, `connect-src 'self'`, `frame-src 'self' blob:`, tanpa `'unsafe-inline'`.
- Template `scripts/build-policies.mjs` juga memuat CSP agar halaman kebijakan hasil generate tetap konsisten.
- `tests/e2e/security.mjs` membuktikan tidak ada request non-same-origin saat open → edit → save di mode single maupun batch.
- Tambah `SECURITY.md`, `.well-known/security.txt`, `_headers`, `docs/security.md`, `docs/deployment.md`.
- Keputusan: beacon Cloudflare Web Analytics **sengaja diblokir** CSP. Pengendali trafik (WAF/rate limiting/cache) tidak terpengaruh karena berjalan di edge; angka kunjungan diambil dari Cloudflare Dashboard → Analytics → Traffic. Klaim "tanpa analytics" tetap benar.

### Fase 2 — Pengalaman & performa
- Progres unduh ExifTool WASM melalui opsi `fetch` yang sudah didukung library vendor (tanpa mengubah `assets/vendor/**`), dengan status error + tombol coba lagi.
- Prefetch WASM saat idle, hormati `navigator.connection.saveData` dan koneksi lambat; dijadwalkan dari halaman home, single, dan batch.
- Pemetaan `RangeError`/OOM dari worker ke pesan ramah tanpa menyembunyikan error atau kode aslinya.
- Quick save pada editor tunggal (default nonaktif, tersimpan di `localStorage`), hanya untuk perubahan field standar; verifikasi pasca-tulis dan tampilan hasil tetap berjalan.
- Seret file/folder rekursif di batch dengan batas kedalaman 8 dan 500 file; tetap melalui `validateSelection`.
- Perbaikan aksesibilitas: target skip link, fokus dialog, navigasi panah tablist, nama/deskripsi toggle yang terakses.

### Fase 3 — Bersihkan metadata
- Entri baru di halaman home (`?clean=1`) dan tombol manual di editor: profil **Privasi**, **Hapus semua yang aman**, dan **Kustom** per kategori.
- Ringkasan **sebelum → sesudah** per kategori, daftar tag sensitif (termasuk koordinat GPS), dan daftar tag yang sengaja dipertahankan.
- Klasifier murni `assets/js/core/privacy-categories.js` menghasilkan payload standar yang dipahami `buildChangePlan` — **tidak ada jalur tulis paralel**.
- Tag yang dipertahankan: orientasi gambar, struktur/durasi/stream, format, serta tag sistem/generated. "Hapus semua" adalah allowlist penghapusan aman, bukan hapus segalanya.
- Mode batch: aksi bersih per profil untuk file terpilih, terhubung ke review/apply yang ada; laporan JSON/CSV menambah `removedCategories` dan `removedTagCount`.
- Fixture `tests/fixtures/clean-gps.jpg` berisi IFD GPS nyata + generator deterministik; E2E membuktikan koordinat hilang dan gambar tetap valid.
- Perbaikan `assets/js/formats/image.js`: grup `GPS:` kini ikut dikumpulkan sebagai raw tag sehingga classifier melihat koordinat.

### Perubahan umum
- Versi `package.json`/lock → `1.3.0`; badge README ID/EN → `v1.3.0`.
- `CACHE_VERSION` (`sw.js`) dan `CURRENT_VERSION` (`assets/js/core/build.js`) → `meinsert-v45` (nilai sama; kemudian dinaikkan ke `meinsert-v50`, lalu `meinsert-v51` di `main`).
- Modul offline baru masuk `SHELL_URLS`; bundel CSS di-rebuild dari sumber modular.
- Skrip/CI baru: `test:security`, `test:engine`, `test:quick-save`, `test:clean`, `test:clean:batch`.

### Ditunda
- Fase 4(a–d). Khususnya **simpan langsung ke file asli** (File System Access API) ditunda ke v1.4 karena bertentangan dengan janji bahwa file asli tidak pernah ditimpa.
- Fase 4(a) pratinjau GPS lokal, 4(b) template/CSV massal, dan format audio tambahan (WAV/AIFF, M4B) belum dikerjakan. Dokumen Office OOXML/ODF sudah didukung di komit `88bf6d6`.

### Status
- Rilis v1.3.0 di-commit sebagai `bbf6a6a` dan sudah ter-push ke remote; perbaikan bundel CSS menyusul di `e408bd9`.

### Verifikasi (saat rilis v1.3.0)
- 184 unit test, ESLint 0 error, `check:css` dan `check:policies` lulus.
- E2E: smoke, bilingual, security, undo single, undo batch, engine loading, quick save, clean single, clean batch — semuanya lulus.
- Compatibility: **38/38** kasus lulus.
