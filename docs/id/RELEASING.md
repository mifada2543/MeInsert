<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Checklist rilis

[English](../en/RELEASING.md)

MeInsert adalah file statis: tidak ada langkah build saat deploy. Sebuah rilis
tetap memerlukan beberapa penanda versi bergerak bersama, kalau tidak pengguna
mendapat service worker basi, bundle CSS lama, atau badge yang tidak cocok.

| Tahap | Lihat |
|---|---|
| Samakan versi sebelum tag | [Sinkronisasi versi](#sinkronisasi-versi) |
| Jalankan pemeriksaan wajib | [Pra-rilis](#pra-rilis) |
| Publikasi ke tiap host | [Deploy dan hosting](#deploy-dan-hosting) |
| Verifikasi setelah publikasi | [Pasca-rilis](#pasca-rilis) |
---

### Sinkronisasi versi

| Penanda | Lokasi | Aturan |
|---|---|---|
| `version` | `package.json` | Sumber kebenaran versi rilis. |
| `version` | `package-lock.json` | Bagian root dan `packages[""]` harus sama dengan `package.json`. |
| Badge versi | `README.md` dan `README-en.md` | Badge harus menampilkan versi yang sama; diuji oleh tes parity. |
| `CACHE_VERSION` | `sw.js` | Cache shell. Naikkan bersama `CURRENT_VERSION`. |
| `CURRENT_VERSION` | `assets/js/core/build.js` | Harus sama persis dengan `CACHE_VERSION`. |
| `ENGINE_VERSION` | `sw.js` dan `build.js` | Naikkan bila engine, adapter, atau dependensi dalam cache opsional berubah, meskipun WASM tetap. |
| `app.bundle.css` | `assets/css/` | Regenerasi dengan `npm run build:css` bila sumber CSS berubah. |
| Halaman kebijakan | sumber `*.md` ke HTML | Regenerasi dengan `npm run build:policies`. |
| `CHANGELOG.md` | root repositori | Tambah entri rilis dan perbarui daftar isi. |

Naikkan `CACHE_VERSION` dan `CURRENT_VERSION` bersamaan saat *isi* aset shell
berubah. Menambah URL ke `SHELL_URLS` tidak selalu perlu bump, karena mengubah
`sw.js` sudah memicu `install`. `KNOWN_OPTIONAL_URLS` harus sama dengan gabungan
`OFFLINE_FEATURES[*].urls`; tes manifest offline memeriksanya.

Untuk v2.2.6, penanda aktif adalah shell `meinsert-v93` dan engine
`meinsert-engine-v12`; v2.2.5 memakai shell `meinsert-v92` dan engine v12,
v2.2.4 memakai shell `meinsert-v91` dan engine v12, v2.2.3 memakai shell
`meinsert-v90` dan engine v12, v2.2.2 memakai shell `meinsert-v89` dan engine
v12, v2.2.1 memakai shell `meinsert-v88` dan engine v12, v2.2.0 memakai shell
`meinsert-v87` dan engine v12, dan v2.1.4 memakai shell `meinsert-v85` dan
engine v10.
Adapter Office termasuk paket Office opsional. Migrasi dari v11 atau v10
menyegarkan `formats/image.js`, `formats/mp4.js`, `engines/exiftool.js`, dan
loader ExifTool yang di-vendor, sambil memakai ulang WASM/vendor/media yang
tidak berubah. Dari
v8 ke bawah, `formats/office.js` juga disegarkan, dan dari v6 ke bawah
`formats/vorbis-common.js`; aturan refresh terdahulu tetap kumulatif.
`image.js` harus tetap di luar `SHELL_URLS` (pemetaan tag kamera berada pada
modul shell `core/camera-controls.js`) dan hanya tercantum dalam paket gambar
opsional, agar format lain tidak ikut menarik adapter gambar.

### Pra-rilis

```bash
git status --short
npm ci
npm run test:fast
npm run check:assets
node --test tests/unit/readme-parity.test.js
npm run test:e2e:all
npm run test:compat
mkdir -p dist && npm pack --pack-destination dist
node tests/npm/package-smoke.mjs
node tests/npm/browser-smoke.mjs   # butuh Chrome
```

- [ ] Versi target sudah ditetapkan di `package.json` dan dua field lock file.
- [ ] Kedua badge README menampilkan versi tersebut.
- [ ] `CACHE_VERSION` sama dengan `CURRENT_VERSION`; `ENGINE_VERSION` konsisten.
- [ ] Aset opsional yang berubah disegarkan, bukan disalin basi saat migrasi;
      jalankan `node --test tests/unit/office-cache-migration.test.js` untuk rantai
      v11→v12 dan refresh kumulatif dari v10 ke bawah.
- [ ] Generator CSS dan kebijakan dijalankan bila sumbernya berubah.
- [ ] Kehilangan data baru dicatat di
      [LIMITATIONS.md](LIMITATIONS.md).
- [ ] `CHANGELOG.md` dan [catatan peluncuran](launch-notes.md) diperbarui.
- [ ] Tarball npm hasil `npm pack` sudah diuji: versi, allowlist, HTTP,
      port terpakai, dan alur browser dari paket terpasang.
- [ ] Tidak ada perubahan DNS atau hosting yang disyaratkan rilis ini.

### Deploy dan hosting

| Host | File header yang dipakai |
|---|---|
| Apache, XAMPP, cPanel | `.htaccess` |
| Netlify, Cloudflare Pages | `_headers` |
| GitHub Pages | Keduanya diabaikan; hanya meta CSP. Header HTTP dari aturan edge (saat ini hanya `frame-ancestors 'none'`; SEC-003 terbuka) |

Jangan biarkan `/sw.js` di-cache edge terlalu lama; worker basi adalah masalah
deploy paling umum. Jangan ubah `CNAME`, yang berisi domain kustom. Sajikan
`.wasm` dan `.mjs` dengan MIME type yang benar agar engine bisa dimuat. Rincian
lengkap ada di [deployment.md](deployment.md).

### Pasca-rilis

- [ ] Tag versi sesuai dengan `package.json`.
- [ ] Push tag `vX.Y.Z` menjalankan `.github/workflows/release.yml`, yang
      mengulang pengecekan, membangun `dist/meinsert-site-X.Y.Z.zip` beserta
      tarball npm dan `SHA256SUMS`, lalu membuat GitHub Release.
- [ ] PWA live mengambil worker baru tanpa mengunduh ulang engine yang tidak
      berubah.
- [ ] Alur buka, edit, save sudah dicek di lebih dari satu browser, dengan
      Network tetap hanya menampilkan permintaan same-origin.
- [ ] [Catatan peluncuran](launch-notes.md) dipakai owner untuk metadata repo
      dan pengumuman; CI tidak pernah mempublikasikan draf tersebut.
- [ ] Publikasi ke registry npm, bila diinginkan, dilakukan **manual** dari
      tarball yang sudah diaudit; workflow tidak menjalankan `npm publish`.

### Catatan kebijakan

Host produksi menyuntikkan beacon Cloudflare Analytics yang tidak ada di
repository ini. CSP hanya mengizinkan `https://static.cloudflareinsights.com`
untuk beacon tersebut; MeInsert tidak menambahkan skrip analitik sendiri.
Beacon itu dipakai untuk statistik trafik halaman publik, bukan untuk membaca
berkas atau perubahan metadata. Lihat
[security.md](security.md#catatan-penting-untuk-pemilik-host).

### Terkait

[Peta dokumentasi](README.md) · [Pengujian](TESTING.md) ·
[Deployment](deployment.md) · [Catatan perubahan](../../CHANGELOG.md)


### Manifest integritas (2.0)

Jalankan `npm run build:sri` setelah mengubah modul entry halaman, stylesheet shell,
service worker, atau aset vendor yang dipin. Tinjau perubahan nilai SHA-384 di
`scripts/asset-integrity.json`. `npm run check:assets` memverifikasi manifest dan
secara terpisah memeriksa hash Brotli serta WASM hasil dekompresi yang dipin.
Manifest diperiksa saat validasi rilis. Manifest tidak mengubah cara service worker
yang sudah ada menyajikan halaman saat pembaruan shell masih menunggu.
