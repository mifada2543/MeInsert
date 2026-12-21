<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Pengujian

[English](../en/TESTING.md)

Panduan ini memusatkan cara menjalankan semua lapisan tes di MeInsert. Tidak
ada server aplikasi: sebagian pemeriksaan memakai `node --test`, sebagian
mengendarai Chrome/Chromium lewat CDP, dan sebagian memakai fixture nyata.

| Kebutuhan | Lihat |
|---|---|
| Gate lokal cepat sebelum pull request | [Perintah](#perintah) |
| Jalankan browser paralel ala CI | [Seleksi dan sharding](#seleksi-dan-sharding) |
| Menambah cakupan fitur baru | [Menulis tes](#menulis-tes) |
| Pemeriksaan gagal | [Saat pemeriksaan gagal](#saat-pemeriksaan-gagal) |
---

### Prasyarat

| Kebutuhan | Dipakai oleh | Catatan |
|---|---|---|
| Node.js 22 | semua lapisan | Versi yang dipakai CI. |
| Chrome atau Chromium | E2E, kompatibilitas, offline-real | Atur `CHROME_BIN` bila tidak terdeteksi. |
| FFmpeg dan FFprobe | kompatibilitas, audio independen | Opsional; dilewati secara eksplisit bila absen. |
| OpenSSL (`openssl cms`) | kompatibilitas, kasus PDF bertanda tangan | Hanya diperlukan untuk kasus itu. |
| `xmllint`, LibreOffice | validasi Office independen | Opsional; skip bukan berarti lulus. |

### Lapisan tes

| Lapisan | Perintah | Lingkup |
|---|---|---|
| Unit | `npm test` | Deteksi, change plan, integritas, adapter, i18n, manifest offline, parity README, penjadwal batch dan pool worker. |
| Gate cepat | `npm run test:fast` | Unit, lint, CSS, kebijakan, dan aset tanpa browser. |
| E2E satu suite | `npm run test:e2e` | Alur open, edit, save. |
| E2E semua | `npm run test:e2e:all` | Semua suite dalam `tests/e2e/run-all.mjs`, satu proses Chrome bersama. |
| Kompatibilitas | `npm run test:compat` | File nyata dengan Worker dan WASM sungguhan; job ada di `tests/compat/jobs.mjs`. |
| Independen | `npm run test:audit`, `npm run test:independent:office`, `npm run test:independent:audio` | Verifikasi di luar browser; artefak di direktori sementara OS. |
| Paket npm | `npm run test:package`, `npm run test:package:browser` | Pasang tarball nyata, audit server/allowlist/TLS/sinyal, dan alur browser. |
| Statis | `npm run lint`, `npm run check:css`, `npm run check:policies`, `npm run check:assets` | Bundel, halaman kebijakan, aset vendor, parity README. |

Catatan tiap harness ada di
[tests/compat/README.md](../../tests/compat/README.md),
[tests/fixtures/README.md](../../tests/fixtures/README.md), dan
[tests/independent/README.md](../../tests/independent/README.md).

### Perintah

```bash
npm ci                    # pasang dependensi pengembangan yang di-pin
npm run serve             # server statis lokal di http://localhost:8000
npm run test:fast         # gate lokal tercepat, tanpa browser
npm test                  # unit test
npm run lint              # ESLint
npm run check:css         # bundel CSS sesuai sumber
npm run check:policies    # HTML kebijakan sesuai Markdown
npm run check:assets      # ukuran dan SHA-256 aset vendor
npm run build:css         # regenerasi app.bundle.css
npm run build:policies    # regenerasi halaman kebijakan dari Markdown
npm run test:e2e          # smoke test browser, satu suite
npm run test:e2e:all      # semua suite E2E, butuh Chrome
node tests/e2e/batch-scheduler.mjs # suite Auto/lane penjadwal batch
node tests/e2e/batch-resilience.mjs # batal/rusak/campuran/retry worker
node scripts/bench-batch.mjs --quick # timing batch dan petunjuk heap
npm run test:cut          # hanya suite potong audio/video
npm run test:history      # hanya suite riwayat perubahan / rollback
npm run test:timed-text   # hanya suite editor lirik/subtitle
npm run test:compat       # harness file nyata
npm run test:package      # pasang tarball npm nyata, audit server
npm run test:package:browser # alur browser dari tarball (butuh Chrome)
npm run fixtures:generate # regenerasi fixture opsional
```

### Suite E2E per fitur

| Perintah | Cakupan |
|---|---|
| `npm run test:preview` | Animasi buka/tutup pratinjau. |
| `npm run test:action-bar` | Action bar dan panel Opsi. |
| `npm run test:about` | Halaman Tentang dan menu mobile. |
| `npm run test:offline` | Pengaturan Penyimpanan & Offline. |
| `npm run test:offline:real` | Service Worker nyata dan Cache Storage. |
| `npm run test:reveal` | Animasi muncul saat scroll. |
| `npm run test:i18n` | UI bilingual dan offline. |
| `npm run test:undo` · `npm run test:undo:batch` | Undo/redo satu file dan batch. |
| `npm run test:security` | CSP dan audit jaringan. |
| `npm run test:engine` | Unduh dan status engine WASM. |
| `npm run test:wasm-integrity` | E2E WASM dengan Service Worker aktif. |
| `npm run test:timed-text` | Editor lirik/subtitle dan preferensi tampilan. |
| `npm run test:cut` | Potong audio/video. |
| `npm run test:history` | Riwayat perubahan dan rollback. |
| `npm run test:quick-save` | Simpan cepat. |
| `npm run test:clean` · `npm run test:clean:batch` | Bersihkan metadata satu file dan batch. |
| `npm run test:policy` | Pemberitahuan kebijakan. |
| `npm run test:office` | Dokumen Office OOXML/ODF. |
| `node tests/e2e/batch-scheduler.mjs` | Mode Auto batch, default sekuensial, beberapa lane engine. |
| `node tests/e2e/batch-resilience.mjs` | Pembatalan, berkas rusak, campuran gambar+video, retry tulis setelah worker crash. |

HEIC, gambar RAW, dan RAW video diuji lewat suite unit
`tests/unit/image-metadata-fields.test.js`, `tests/unit/detector.test.js`, dan
`tests/unit/raw-video.test.js`. Tidak ada skrip npm khusus untuk format tersebut.
Bila fixture tidak tersedia (misalnya sampel BRAW/R3D berlisensi), laporkan kasus
tersebut secara eksplisit sebagai `SKIP:` — skip **bukan** lulus.

Untuk penjadwal batch dan pool worker, jalankan:

```bash
node --test tests/unit/batch-scheduler.test.js tests/unit/batch-processor-scheduler.test.js tests/unit/worker-pool.test.js
node tests/e2e/batch-scheduler.mjs
node tests/e2e/batch-resilience.mjs
node scripts/bench-batch.mjs --quick --out /tmp/opencode/bench.json
```

Suite unit mencakup anggaran berbobot, batas per engine, video/berkas besar
eksklusif, finalisasi urutan input, pembatalan, `maxFailures`, ZIP langsung/mode
hemat memori yang memaksa eksekusi sekuensial, daur ulang lane, dan retry sekali
untuk `WORKER_CRASH`/`WATCHDOG_TIMEOUT`. Suite E2E memeriksa default sekuensial
dan beberapa lane ExifTool di mode Auto. Lihat [BATCH-BENCH.md](BATCH-BENCH.md)
untuk hasil lengkap dan batasannya.

Untuk regresi editor/Office v2.1.4, jalankan:

```bash
node --test tests/unit/custom-collapse.test.js tests/unit/tab-panes.test.js tests/unit/raw-view.test.js tests/unit/office-raw-full.test.js tests/unit/office-cache-migration.test.js tests/unit/batch-office-locators.test.js
```

Suite `image-exposure` (`tests/e2e/image-exposure.mjs`) memeriksa tab **Data gambar**
setelah **Tag mentah** yang khusus muncul untuk gambar, field kamera
foto default read-only, konfirmasi sebelum membuka edit dan sebelum menyimpan,
serta tampilan kamera read-only di batch. Jalankan terpisah dengan
`node tests/e2e/image-exposure.mjs` atau melalui `test:e2e:all`. Tes unit
`tab-panes.test.js` juga memeriksa bahwa payload batch tidak menerima SET kamera
dari draf grup/per-file, tanpa menghilangkan operasi penghapusan.

Ekspektasi regresi kontrol kamera (unit dan pemeriksaan browser lanjutan):

- Periksa preset standar dan **Kustom** untuk ISO, bukaan, rana pecahan/detik,
  panjang fokus, dan EV bertanda; satuan tetap di luar input angka. Huruf, format
  salah, atau nilai di luar rentang menampilkan kesalahan inline dan menolak simpan.
- Round-trip nilai bawaan nonstandar melalui **Nilai dari file** tanpa pemaksaan
  preset terdekat. Membuka editor/kunci tanpa edit tidak boleh membuat change plan
  kamera, termasuk saat menyimpan field lain; tag kosong/tidak diketahui tetap
  kosong/tidak diketahui, bukan memperoleh default buatan.
- Uji setiap komponen flash: fired, keempat mode, keempat status return (termasuk
  reserved), no-function, dan red-eye. Pastikan edit komponen eksplisit dan
  round-trip tanpa perubahan mempertahankan bit EXIF unknown/reserved lainnya.
- Periksa white balance otomatis/manual serta kode bawaan tidak umum; membuka
  atau mengedit field lain tidak boleh memaksanya menjadi kode umum. Jangan
  mengharapkan kontrol Kelvin atau piksel berubah. Verifikasi MakerNotes tetap
  dipertahankan dalam cakupan fixture yang didukung, bukan ditulis ulang mengikuti
  pengaturan manual.
- Pertahankan pengujian kunci default, kedua konfirmasi, pembatalan, dan batch
  read-only; uji perilaku tanpa bergantung pada selector kontrol tertentu.

Untuk verifikasi dokumentasi saja, jalankan `node --test tests/unit/readme-parity.test.js`.
Ekspektasi ini sendiri tidak membuktikan implementasi atau cakupan browser lolos;
catat suite yang benar-benar dijalankan.

Tes unit ini mencakup status disclosure, pemakaian ulang pane, tampilan raw,
inspeksi Office, dan migrasi cache. Tes migrasi menjalankan source service worker
dengan cache/fetch tiruan: v9→v10 menyegarkan adapter gambar dan jembatan ExifTool,
v8→v10 juga menyegarkan Office, dan aturan versi sebelumnya tetap kumulatif.
WASM terverifikasi dan vendor/media yang tidak berubah dipakai ulang. Kasus
migrasi offline tidak boleh menyalin adapter gambar/jembatan lama sebagai fallback.
Hasil unit tidak membuktikan
latensi perpindahan tab atau kelancaran audio di browser. Pemeriksaan browser
lanjutan perlu menguji DOM pane yang dipertahankan, Tag kustom tertutup default,
struktur/relationships/inventory Office yang read-only, dan edit metadata yang
didukung; inspector bukan editor isi dokumen atau padanan lengkap ExifTool.

`tests/e2e/workspace-tabs.mjs` (bagian dari `test:e2e:all`) menguji 600+ tag
Office pada CPU throttle 4×, draf/pencarian yang dipertahankan, status disclosure,
dan audio saat berpindah tab. Simulasi ini tidak menggantikan pengujian di HP
fisik. Skenario offline-real dari cache v8 ke engine aktif memeriksa request server
untuk membuktikan refresh Office tanpa mengunduh ulang WASM/media, lalu membuka
Office offline. Pada v2.1.4, gambar dan jembatan ExifTool juga disegarkan.

### Tes paket npm

Tes paket memakai tarball hasil `npm pack`, bukan direktori kerja, sehingga
`files`, `bin`, dan isi publikasi diuji seperti yang diterima pengguna:

```bash
npm pack --pack-destination dist
node tests/npm/package-smoke.mjs
node tests/npm/browser-smoke.mjs   # butuh Chrome
```

`package-smoke.mjs` memasang tarball di direktori sementara (lokal dan global),
menjalankan `meinsert --version`, lalu memeriksa server HTTP: 21 path publik
yang wajib ada, `404` untuk berkas internal (`package.json`,
`bin/meinsert.js`), penolakan port yang sudah dipakai, dan exit bersih pada
`SIGTERM`. `browser-smoke.mjs` membuka halaman dari tarball, memastikan CSS,
font, dan service worker termuat, menjalankan Worker + WASM Brotli, mengedit
judul, mengunduh hasil, dan memastikan berkas asli tidak berubah serta tidak ada
request eksternal atau upload. Pada Windows, CI menjalankan
`package-smoke.mjs --skip-global` karena shim global berbeda; alur browser tetap
Linux. CI juga menguji Node 22, Node 18.3.0, dan Windows 22; jalur yang tidak
dijalankan lokal dicatat sebagai bukti CI, bukan bukti lokal.

### Seleksi dan sharding

CI membagi suite E2E ke beberapa runner. Variabel yang dikenal:

| Variabel | Contoh | Fungsi |
|---|---|---|
| `MEINSERT_E2E_SHARD` | `1/4` | Jalankan bagian ke-N dari empat. |
| `MEINSERT_SUITES` | `smoke,security,office` | Jalankan hanya suite yang disebut. |
| `CHROME_BIN` | `/usr/bin/google-chrome` | Path eksplisit ke browser. |
| `COMPAT_CONCURRENCY` | `2` | Job kompatibilitas paralel, rentang satu sampai delapan. |

```bash
MEINSERT_E2E_SHARD=1/4 npm run test:e2e:all
node tests/e2e/run-all.mjs --suites=smoke,security
npm run test:compat -- --concurrency 1
npm run test:compat -- --format tiff,mp4
```

Nama suite yang valid berasal dari `allSuites` di `tests/e2e/run-all.mjs`;
id job kompatibilitas berasal dari `tests/compat/jobs.mjs`.

### Menulis tes

1. Tambahkan unit test di `tests/unit/` dengan `node:test`. Uji alur nyata:
   baca, rencanakan, tulis, baca ulang, dan verifikasi — bukan hanya satu helper.
2. Untuk suite E2E, tambahkan file di `tests/e2e/` dan daftarkan di `allSuites`
   pada `tests/e2e/run-all.mjs`. Pastikan semua permintaan tetap same-origin.
3. Untuk format baru, ikuti
   [Adding a new format](../../CONTRIBUTING.md#adding-a-new-format): fixture, unit
   test, kasus kompatibilitas, dan pembaruan
   [LIMITATIONS.md](LIMITATIONS.md).
4. Setiap string UI baru harus ada di `id.js` dan `en.js`, lalu diakses dengan
   `t('…')`.
5. Aset offline baru wajib ditambahkan ke `sw.js`; jaga sinkronisasi penanda
   versi seperti di [RELEASING.md](RELEASING.md#sinkronisasi-versi).

> [!IMPORTANT]
> Laporkan `SKIP:` sebagai skip, jangan pernah sebagai lulus. Jangan menambah
> daftar pengecualian kegagalan yang menyembunyikan regresi.

### Saat pemeriksaan gagal

- Pemeriksaan statis gagal: jalankan generator yang sesuai (`build:css`,
  `build:policies`, atau `vendor`), lalu ulangi perintah `check:*`.
- Satu suite E2E gagal: jalankan hanya suite itu dengan `MEINSERT_SUITES`.
- Satu job kompatibilitas gagal: persempit dengan `--format <id>` dan baca log
  per-job.
- Alat tidak tersedia: lihat [Pemecahan masalah](TROUBLESHOOTING.md) dan tabel
  prasyarat di atas.

### Terkait

[Peta dokumentasi](README.md) · [Kontribusi](../../CONTRIBUTING.md) ·
[Checklist rilis](RELEASING.md)
