<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Deployment dan hosting

[English](../en/deployment.md)

MeInsert adalah sekumpulan file statis: tidak ada server aplikasi, database,
atau langkah build saat deploy. Aturan header berbeda tiap host.

| Host | File header yang dipakai | Catatan |
|---|---|---|
| Apache / XAMPP / cPanel | `.htaccess` | Satu-satunya file yang dibaca Apache. `_headers` diabaikan. |
| Netlify | `_headers` | `.htaccess` diabaikan. |
| Cloudflare Pages | `_headers` | `.htaccess` diabaikan. |
| GitHub Pages | **Tidak ada** | Mengabaikan `_headers` dan tidak menjalankan `.htaccess`. Satu-satunya CSP dari repo adalah meta CSP di enam halaman; header HTTP berasal dari edge. Per 2026-12-06 CSP live hanya `frame-ancestors 'none'` dan tanpa `Permissions-Policy`. |
---

MeInsert adalah sekumpulan file statis: tidak ada server aplikasi, database,
atau langkah build saat deploy. Namun aturan header berbeda-beda tiap host;
lihat tabel di atas.

### Mana yang berlaku di host Anda

Apache memakai `.htaccess`. Netlify dan Cloudflare Pages memakai `_headers`.
Keduanya menyetel header keamanan yang sama, termasuk
`Content-Security-Policy`, `Permissions-Policy`, `X-Frame-Options`,
`Referrer-Policy`, `X-Content-Type-Options`, dan HSTS. Apache mengirim HSTS
melalui HTTPS. Enam halaman HTML juga memuat meta CSP untuk hosting statis.

Tabel di atas menjelaskan file yang dibaca host, bukan header yang benar-benar
dikirim. Pada deployment GitHub Pages ini, kedua file repo tidak dibaca: meta CSP
adalah satu-satunya CSP yang ditulis di repo, sedangkan header HTTP berasal dari
Cloudflare/GitHub Pages. Aturan Response Header Transform di bawah adalah
perubahan di dashboard, bukan sesuatu yang diaktifkan repo ini. Per 2026-12-06
aturan itu belum menghasilkan CSP HTTP lengkap atau `Permissions-Policy` pada
respons live; temuan [SEC-003](security.md) tetap terbuka.

Untuk GitHub Pages di balik Cloudflare, pakai **Response Header Transform
Rule** dengan kondisi `http.host eq "meinsert.my.id"`. Isi header respons
`Content-Security-Policy` dan `Permissions-Policy` sesuai blok `/*` pada
`_headers`. Jika sudah ada rule yang menyetel CSP pada host ini, ubah nilainya
ke kebijakan lengkap termasuk `frame-ancestors 'none'`. Periksa header keamanan
lain pada blok yang sama dan pasang yang belum ada di Cloudflare.
Pertahankan domain kustom yang tercantum di `CNAME`.

Setelah deploy, periksa header beranda, editor, dan skrip worker, misalnya
dengan `curl -sSI https://meinsert.my.id/single.html` dan
`curl -sSI https://meinsert.my.id/sw.js`.

### Cache service worker di Cloudflare

Host saat ini menyajikan `/sw.js` dengan `max-age` panjang **dan** cache edge
Cloudflare. Kombinasi itu menyebabkan masalah worker basi: browser mempertahankan
service worker lama selama beberapa jam, sementara halaman sudah diperbarui.

Status saat ini (2026-12-06): `curl -sSI https://meinsert.my.id/sw.js`
menunjukkan `cache-control: max-age=14400` dan `cf-cache-status: REVALIDATED`.
Jadi `_headers` tidak berlaku di GitHub Pages dan Cloudflare Cache Rule belum
aktif. Satu-satunya mitigasi yang berjalan saat ini adalah deteksi worker basi
di halaman.

Mitigasi:

- `_headers` memuat aturan eksplisit untuk `/sw.js`:
  `Cache-Control: no-cache, no-store, must-revalidate`. Ini berlaku di
  Netlify/Cloudflare Pages.
- Di GitHub Pages, `_headers` diabaikan. Siapkan **Cloudflare Cache Rule** agar
  `/sw.js` tidak di-cache di edge, atau lakukan purge cache setelah setiap
  deploy. `.htaccess` sudah melakukan hal yang setara pada Apache/XAMPP.
- Halaman juga memiliki deteksi worker basi: bila build worker lebih tua dari
  build halaman, halaman memaksa pembaruan lalu menyegarkan diri.

### Cache shell dan cache engine

Sejak `meinsert-v52`, service worker memakai dua cache yang terpisah:

| Cache | Penanda versi | Isi | Naikkan versi saat |
|---|---|---|---|
| Shell | `CACHE_VERSION` (`sw.js`), sama dengan `CURRENT_VERSION` di `assets/js/core/build.js` | App shell yang selalu dibutuhkan | *Isi* aset shell yang sudah di-cache berubah |
| Engine | `ENGINE_VERSION` (`sw.js`), sama dengan `ENGINE_VERSION` di `build.js`, saat ini `meinsert-engine-v12` | Engine, adapter, dan dependensi opsional | Kode atau aset engine dalam cache opsional berubah, meskipun WASM tetap |

Keduanya berversi sendiri-sendiri: memperbarui shell tidak membatalkan unduhan
engine yang sudah tersimpan, dan menghapus engine opsional tidak menghapus shell.
Naikkan `CACHE_VERSION` **dan** `CURRENT_VERSION` selalu bersamaan.

Perilaku yang perlu diketahui:

- `activate` melakukan migrasi sekali dari cache lama `meinsert-v51`: entri yang
  bukan bagian dari `SHELL_URLS` disalin ke cache engine sebelum cache lama
  dihapus. Hanya cache lama yang cocok pola `meinsert-*` yang dihapus; kedua
  cache aktif selalu dipertahankan.
- Migrasi engine v10 ke v11 menyegarkan loader ExifTool yang di-vendor
  (`assets/vendor/exiftool-wasm/index.js`), yang kini menumbuhkan buffer output
  in-memory secara geometrik, beserta adapter MP4, dan memakai ulang
  WASM/media yang tidak berubah.
- Untuk v2.1.4, migrasi v9 ke v10 menyegarkan `formats/image.js` dan
  `engines/exiftool.js`, memakai ulang WASM/vendor/media yang tidak berubah.
  Migrasi dari v8 juga menyegarkan Office; aturan refresh versi lebih lama tetap
  kumulatif. Pemetaan tag kamera editor berada pada modul shell ringan
  `core/camera-controls.js`; `image.js` sendiri tetap dalam paket gambar
  opsional dan dimuat sesuai kebutuhan, tidak untuk format lain seperti MP3.
- Untuk v2.1.3, migrasi engine v8 ke v9 menyegarkan `formats/office.js` dan
  memakai ulang entri image/media yang tidak berubah. Cache lebih lama tetap
  mengikuti aturan refresh terdahulu juga. Office ada di
  `OFFLINE_FEATURES.office.urls`; bump shell saja tidak membatalkan salinan
  adapter dalam cache opsional.
- Pesan `CACHE_OPTIONAL`, `OPTIONAL_STATUS`, dan `CLEAR_OPTIONAL` memakai
  **versi engine**, sedangkan probe `GET_VERSION` memakai versi shell (dan
  menyertakan `engineVersion`).
- Menambah URL baru ke `SHELL_URLS` tidak selalu membutuhkan bump versi:
  perubahan pada `sw.js` sudah memicu `install`, yang meng-precache ulang seluruh
  `SHELL_URLS` ke cache dengan nama yang sama.
- Modul editor teks berirama (`core/timed-text.js` dan `ui/timed-text-editor.js`)
  termasuk `SHELL_URLS`, jadi tersedia offline tanpa unduhan engine tambahan.
- Perubahan ukuran file yang tercantum di `OFFLINE_FEATURES[*].urls` (mis.
  `mp3.js`, `mkv.js`, `id3-sylt.js`, atau adapter baru untuk HEIC/HEIF, gambar
  RAW, dan video RAW) harus diikuti pembaruan nilai `bytes` agar tes estimasi
  offline tetap lolos. Menambahkan format-format tersebut juga mengubah total byte
  offline: daftarkan URL adapter baru di `OFFLINE_FEATURES` dan
  `KNOWN_OPTIONAL_URLS`, perbarui nilai `bytes`-nya, lalu naikkan cache shell
  bersama `CURRENT_VERSION` (saat ini `meinsert-v87`). Naikkan `ENGINE_VERSION`
  untuk adapter/dependensi opsional yang berubah dan tinjau path refresh migrasi;
  saat ini `meinsert-engine-v12`.
- `KNOWN_OPTIONAL_URLS` di `sw.js` harus sama persis dengan gabungan
  `OFFLINE_FEATURES[*].urls`; tes `offline-manifest` memeriksanya.
- Sebelum mengunduh, worker memakai ulang entri engine yang memiliki header
  `X-MeInsert-Engine-Version` sesuai versi, menduplikasi fetch konkuren, dan
  mendukung pembatalan per `jobId`.

### Verifikasi

```bash
npm run check:policies          # HTML kebijakan masih sinkron
node tests/e2e/security.mjs     # CSP + tidak ada permintaan eksternal
node --test tests/unit/site-url.test.js
```

Lihat [security.md](security.md) untuk pemeriksaan manual DevTools dan mode
pesawat, serta [SECURITY.md](../../SECURITY.md) untuk pelaporan masalah keamanan.
