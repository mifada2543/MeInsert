<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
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
| Unit | `npm test` | Deteksi, change plan, integritas, adapter, i18n, manifest offline, parity README. |
| Gate cepat | `npm run test:fast` | Unit, lint, CSS, kebijakan, dan aset tanpa browser. |
| E2E satu suite | `npm run test:e2e` | Alur open, edit, save. |
| E2E semua | `npm run test:e2e:all` | Semua suite dalam `tests/e2e/run-all.mjs`, satu proses Chrome bersama. |
| Kompatibilitas | `npm run test:compat` | File nyata dengan Worker dan WASM sungguhan; job ada di `tests/compat/jobs.mjs`. |
| Independen | `npm run test:audit`, `npm run test:independent:office`, `npm run test:independent:audio` | Verifikasi di luar browser; artefak di direktori sementara OS. |
| Statis | `npm run lint`, `npm run check:css`, `npm run check:policies`, `npm run check:assets` | Bundel, halaman kebijakan, aset vendor, parity README. |

Catatan tiap harness ada di
[tests/compat/README.md](../../tests/compat/README.md),
[tests/fixtures/README.md](../../tests/fixtures/README.md), dan
[tests/independent/README.md](../../tests/independent/README.md).

### Perintah

```bash
npm ci                    # pasang dependensi pengembangan yang di-pin
npm run test:fast         # gate lokal tercepat, tanpa browser
npm test                  # unit test
npm run lint              # ESLint
npm run check:css         # bundel CSS sesuai sumber
npm run check:policies    # HTML kebijakan sesuai Markdown
npm run check:assets      # ukuran dan SHA-256 aset vendor
npm run test:e2e:all      # semua suite E2E, butuh Chrome
npm run test:cut          # hanya suite potong audio/video
npm run test:history      # hanya suite riwayat perubahan / rollback
npm run test:timed-text   # hanya suite editor lirik/subtitle
npm run test:compat       # harness file nyata
npm run fixtures:generate # regenerasi fixture opsional
```

HEIC, gambar RAW, dan RAW video diuji lewat suite unit
`tests/unit/image-metadata-fields.test.js`, `tests/unit/detector.test.js`, dan
`tests/unit/raw-video.test.js`. Tidak ada skrip npm khusus untuk format tersebut.
Bila fixture tidak tersedia (misalnya sampel BRAW/R3D berlisensi), laporkan kasus
tersebut secara eksplisit sebagai `SKIP:` — skip **bukan** lulus.

Untuk regresi editor/Office v2.1.3, jalankan:

```bash
node --test tests/unit/custom-collapse.test.js tests/unit/tab-panes.test.js tests/unit/raw-view.test.js tests/unit/office-raw-full.test.js tests/unit/office-cache-migration.test.js tests/unit/batch-office-locators.test.js
```

Tes unit ini mencakup status disclosure, pemakaian ulang pane, tampilan raw,
inspeksi Office, dan migrasi cache. Tes migrasi memeriksa refresh adapter Office
dari v8 sambil memakai ulang entri image/media. Hasil unit tidak membuktikan
latensi perpindahan tab atau kelancaran audio di browser. Pemeriksaan browser
lanjutan perlu menguji DOM pane yang dipertahankan, Tag kustom tertutup default,
struktur/relationships/inventory Office yang read-only, dan edit metadata yang
didukung; inspector bukan editor isi dokumen atau padanan lengkap ExifTool.

`tests/e2e/workspace-tabs.mjs` (bagian dari `test:e2e:all`) menguji 600+ tag
Office pada CPU throttle 4×, draf/pencarian yang dipertahankan, status disclosure,
dan audio saat berpindah tab. Simulasi ini tidak menggantikan pengujian di HP
fisik. Skenario offline-real v8→v9 memeriksa request server untuk membuktikan
refresh Office tanpa mengunduh ulang WASM/media, lalu membuka Office offline.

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
