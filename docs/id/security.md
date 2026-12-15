<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Memverifikasi klaim lokal

[English](../en/security.md)

MeInsert berjanji: **Tidak ada server. Tidak ada upload. Tidak ada akun.**
Halaman ini menunjukkan cara membuktikannya sendiri.

| Pemeriksaan | Usaha | Yang dibuktikan |
|---|---|---|
| [DevTools Network](#1-devtools-network-saat-open--edit--save) | Manual, 2 menit | Tidak ada request keluar origin saat edit nyata. |
| [Mode pesawat](#2-mode-pesawat-setelah-kunjungan-pertama) | Manual, 1 menit | Semua tetap bekerja tanpa jaringan. |
| [CSP](#3-csp-membuat-permintaan-eksternal-mustahil) | Baca saja | Browser menolak request lintas origin. |
| [Audit otomatis](#4-audit-otomatis) | Satu perintah | Bentuk request dan isi Cache Storage diperiksa tiap kali. |
---

MeInsert berjanji: **Tidak ada server. Tidak ada upload. Tidak ada akun.**
Berikut cara membuktikannya sendiri — bukan sekadar mempercayai tulisan ini.
Ringkasan pemeriksaan ada pada tabel di bagian atas halaman.

### 1. DevTools Network saat open → edit → save

Buka DevTools (F12) → tab **Network**, lalu jalankan alur nyata:

1. Buka `single.html` atau `batch.html`.
2. Pilih berkas dari perangkat Anda.
3. Ubah salah satu field, misalnya **Judul / Title**.
4. Klik **Simpan / Save**, tinjau perubahan, lalu konfirmasi.
5. Unduh hasilnya.

Sepanjang alur itu, operasi berkas hanya boleh menghasilkan permintaan ke
**origin yang sama** dengan halaman (mis. `https://meinsert.my.id/...` di
produksi, atau `http://localhost/...` di XAMPP), plus URL `blob:` dan `data:`
untuk pratinjau dan unduhan. Tidak boleh ada isi berkas, metadata yang diedit,
sampul, atau hasil yang dikirim ke domain analitik, CDN, atau endpoint upload
mana pun. Di situs produksi, beacon Cloudflare dari host boleh muncul di panel
Network; itu telemetri kunjungan halaman, bukan bagian dari alur pengeditan.

Penyuntingan teks berirama mengikuti aturan yang sama: pratinjau audio/video
berasal dari `URL.createObjectURL(file)` (`blob:`), dan draf serta preferensi
tampilan hanya ditulis ke `localStorage` (`meinsert-timed-text-draft-v1-*`,
`meinsert-timed-text-keep-drafts`, dan `meinsert-timed-text-style-v1`).
Penyimpanan draf **mati secara default**: aktifkan **Simpan draf di perangkat ini**
terlebih dahulu, setelah itu perubahan berikutnya tersimpan otomatis. Mematikan
opsi menghentikan penyimpanan dan pemulihan otomatis; teks yang sedang dibuka
tetap ada di dialog, dan draf dihapus saat Anda menekan **Terapkan**. **Hapus
semua draf** menghapus draf lama maupun yang baru, lalu mematikan opsi. Tidak ada
teks lirik atau subtitle yang diunggah.

Mode Single dan Batch menampilkan PDF yang terdeteksi dalam `<iframe>` dengan
URL blob bertipe `application/pdf`. Iframe tidak memakai atribut `sandbox` agar
viewer PDF bawaan Chrome dapat berjalan. `SEC-005` adalah label audit untuk
penguatan iframe dengan `sandbox`; temuan ini tetap terbuka karena viewer bawaan
tidak merender di dalam iframe bersandbox. Jika tampilan inline kosong, gunakan
**Buka di tab baru**
(`target="_blank"`, `rel="noopener noreferrer"`) untuk membuka berkas di luar
halaman. Preset metadata yang disimpan dapat memuat nilai metadata lokal seperti
nama kreator dan hak cipta; preset tetap di `localStorage` sampai dihapus.

Pemeriksaan otomatis (server lokal + Chromium):

```bash
node tests/e2e/security.mjs
```

Skrip ini memeriksa CSP di keenam halaman HTML (termasuk `about.html`),
mencocokkan konfigurasi `_headers` dan `.htaccess`, memeriksa tipe blob PDF, isolasi tautan tab baru, dan pemuatan viewer Chrome, dan gagal bila alur open → edit → save, baik satu file maupun batch,
membuat permintaan ke origin lain.
Status keluar 0 dan baris `PASS:` berarti audit berhasil.

### 2. Mode pesawat setelah kunjungan pertama

Buka MeInsert sekali saat masih online dan biarkan service worker selesai
menyimpan app shell. Setelah itu aktifkan **mode pesawat** dan:

- buka beranda, `single.html`, dan `batch.html`;
- pilih berkas, edit metadata, simpan, dan unduh hasilnya.

Semua langkah tetap berjalan tanpa jaringan karena pemrosesan terjadi di
perangkat. Jika sebuah format engine (mis. ExifTool WASM) belum pernah dimuat
sebelum mode pesawat aktif, engine itu perlu diunduh sekali saat masih online.
Verifikasi integritas ExifTool memakai SHA-256 lewat Web Crypto
(`crypto.subtle.digest`); tanpa Web Crypto unduhan engine gagal, bukan jatuh ke
validasi struktural. Engine ini dengan demikian memerlukan konteks aman (HTTPS
atau `localhost`).

### 3. CSP membuat permintaan eksternal mustahil

Keenam halaman HTML — `index.html`, `single.html`, `batch.html`, `about.html`,
`privacy.html`, dan `Terms.html` — memuat meta CSP berikut:

```text
default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com; worker-src 'self'; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'self' blob:; child-src 'self' blob:
```

`connect-src 'self'` berarti browser menolak semua `fetch`, `XMLHttpRequest`,
WebSocket, dan `EventSource` ke origin lain — bukan hanya "tidak kami tulis",
tetapi **tidak diizinkan oleh kebijakan**. `wasm-unsafe-eval` diperlukan agar
runtime WASM tetap bisa dijalankan; `frame-src blob:` diperlukan untuk pratinjau
PDF inline. `https://static.cloudflareinsights.com` diizinkan di `script-src`
untuk beacon yang disuntikkan host; MeInsert sendiri tidak menambahkan skrip
analitik. Tidak ada `'unsafe-inline'` dan tidak ada CDN eksternal.

`SEC-003` adalah label audit untuk temuan yang masih terbuka: header keamanan
HTTP yang benar-benar dikirim host produksi belum sesuai kebijakan yang
dituju. Di sini `Content-Security-Policy` produksi masih hanya
`frame-ancestors 'none'` dan `Permissions-Policy` belum dikirim. Label ini
melacak kesenjangan deploy tersebut; bukan fitur MeInsert dan bukan kode standar
eksternal.

Berkas `_headers` dan `.htaccess` di repositori ini adalah **konfigurasi
hosting**: keduanya menetapkan HTTP CSP yang sama ditambah `frame-ancestors
'none'` (yang tidak bisa dinyatakan di meta CSP), `Permissions-Policy`, HSTS,
`nosniff`, `X-Frame-Options: DENY`, dan `Referrer-Policy: no-referrer`.
`tests/e2e/security.mjs` memastikan kedua konfigurasi saling cocok dan cocok
dengan meta CSP di keenam halaman. Berkas itu menjelaskan cara host seharusnya
menyajikan aplikasi; berkas itu tidak membuktikan apa yang benar-benar dikirim
host langsung. Di GitHub Pages, `_headers` maupun `.htaccess` tidak dibaca,
sehingga keduanya hanya contoh untuk host yang mendukungnya; header HTTP di
`meinsert.my.id` berasal dari edge/default GitHub Pages, bukan dari repo ini.
Enam meta CSP tetap ditegakkan browser, tetapi tidak bisa menyatakan
`frame-ancestors` dan tidak memenuhi SEC-003. Pada 2026-12-05, dicek ulang
2026-12-06, respons langsung `https://meinsert.my.id/single.html` dan
`/about.html` hanya memuat `Content-Security-Policy: frame-ancestors 'none'`
(HSTS, `nosniff`, `X-Frame-Options: DENY`, dan `Referrer-Policy: no-referrer`
hadir; tidak ada `Permissions-Policy`). Kumpulan direktif lengkap yang dipakai
halaman itu saat ini berasal dari meta CSP. SEC-003 tetap terbuka dan hanya bisa
ditutup setelah respons langsung dari `meinsert.my.id` menunjukkan CSP HTTP
lengkap (bukan hanya `frame-ancestors`) serta header `Permissions-Policy`. Ini
memerlukan Cloudflare Response Header Transform Rule (atau aturan edge yang
setara); mengedit `_headers` saja tidak mengubah GitHub Pages.

### 4. Audit otomatis

Dua skrip E2E melengkapi pemeriksaan manual di atas:

```bash
node tests/e2e/security.mjs       # CSP + asal + bentuk request
npm run test:offline:real          # Service Worker sungguhan + Cache Storage
```

`security.mjs` tetap memeriksa CSP di keenam halaman, kesesuaian konfigurasi
header, pratinjau PDF, dan menolak request lintas origin. Selain itu,
untuk alur open → edit → save (single **dan** batch) skrip
mengaudit **setiap request**: tidak boleh ada `POST`/`PUT`/`PATCH`/`DELETE`,
tidak boleh ada body, tidak boleh ada content-type upload, dan tidak boleh ada
query string yang membawa nilai field atau nama berkas. Dengan demikian tes
mendeteksi "upload" walaupun endpoint-nya masih origin yang sama.

`offline-real.mjs` menjalankan Chrome dengan `serviceWorkers: 'allow'`
terhadap server lokal dan mengukur unduhan lewat event `request` Playwright
**serta** isi `caches.keys()`/`cache.keys()` — bukan hanya teks status di UI.
Skenarionya:

- kunjungan pertama mode hemat yang hanya meng-precache shell, tanpa WASM/vendor
  berat;
- edit MP3 yang hanya mengunduh engine audio;
- pasang satu engine lewat panel Penyimpanan & Offline, lalu instal penuh;
- reload dan edit saat offline sungguhan;
- pembaruan aplikasi tanpa mengunduh ulang WASM yang tidak berubah;
- hapus engine opsional;
- instal ulang aset yang tidak berubah harus transfer **0 byte**;
- unduhan yang dibatalkan berhenti langsung;
- pesan SW ditolak untuk tipe tak dikenal, URL `blob:`/`file:`, dan `jobId` yang
  salah.

`Content-Length` dari server tes dipakai untuk mengukur byte transfer sungguhan
lewat event `response` Playwright. Skrip juga memastikan tidak pernah ada URL
`blob:`/`data:` atau berkas pengguna di Cache Storage. Skenario yang tidak dapat
dijalankan tanpa merusak isolasi dicetak sebagai `SKIP:` dengan alasan — bukan
`PASS`.

#### Batasan audit

- Server dan berkas uji bersifat lokal dan sintetis; skrip tidak menguji host
  produksi, beacon CDN/analitik yang disuntikkan host, atau HTTPS publik.
- "Offline" disimulasikan dengan `context.setOffline(true)`, bukan benar-benar
  mematikan radio perangkat; Service Worker harus tetap berada di origin aman
  (`localhost`/`127.0.0.1` memenuhi syarat).
- Skenario pembaruan menyimulasikan deployment dengan melayani `sw.js` dan
  `build.js` yang dimodifikasi **dari server tes** — tidak ada file aplikasi
  yang diubah. Ini membuktikan pemisahan cache shell/engine, bukan proses rilis
  produksi yang sebenarnya.
- Hasil bergantung pada versi Chrome/Playwright; `SKIP` adalah hasil yang sah
  dan tetap dilaporkan, bukan dianggap lulus.

### 5. Server CLI lokal (`npx @mifada2543/meinsert`)

Paket npm hanya membungkus berkas statis yang sama dengan server Node kecil;
tidak ada kode aplikasi tambahan dan tidak ada dependensi runtime. Batas
keamanannya:

- Server mengikat **`127.0.0.1:8000`** secara default. Alamat non-loopback hanya
  dipakai bila `--host` diberikan eksplisit, dan tanpa HTTPS server mencetak
  peringatan bahwa situs dapat diakses dari jaringan. `--host` kosong, berisi
  spasi/garis miring, atau `*` ditolak.
- Hanya `GET` dan `HEAD` yang dilayani. Path melewati allowlist
  `SITE_FILES`/`SITE_PREFIXES`, lalu `realpath`; traversal, separator
  terenkode, null byte, dan symlink yang menunjuk keluar paket ditolak dengan
  `404` atau `400` dan tidak pernah disajikan. Nama berkas internal seperti
  `package.json` atau `bin/meinsert.js` tidak dapat diunduh.
- `--cert`/`--key` harus dipakai berpasangan. Berkas dibaca sebagai buffer,
  diperiksa pola PEM, dan isi private key tidak pernah dicetak ke log. HSTS
  hanya dikirim pada HTTPS.
- Header diambil dari `_headers`. Header CSP pada server lokal membuang direktif
  `https://static.cloudflareinsights.com` karena CLI tidak menyuntikkan beacon
  host; meta CSP dan kebijakan halaman yang di-host tidak berubah.
- Respons error memakai `Cache-Control: no-store` dan tetap membawa header
  keamanan. `SIGINT`/`SIGTERM` menutup server dengan rapi, dan port yang sudah
  dipakai dilaporkan sebagai error yang jelas dengan exit code nonzero.
- `/LICENSE` ikut disajikan karena halaman HTML menautkannya.

`tests/unit/cli.test.js` menguji allowlist, traversal, symlink, MIME/cache,
TLS, sinyal, dan pesan error. `tests/npm/package-smoke.mjs` mengulang pemeriksaan
kunci terhadap **tarball npm yang benar-benar dipasang** (termasuk instalasi
global), sedangkan `tests/npm/browser-smoke.mjs` menjalankan alur baca → edit →
unduh di Chrome dari paket tersebut. Tes ini tidak menggantikan audit host
produksi dan tidak menguji firewall jaringan pengguna.

### Catatan penting untuk pemilik host

> [!WARNING]
> **Host produksi menyuntikkan beacon Cloudflare Analytics yang TIDAK ada di
> repositori ini.** Baik meta CSP maupun konfigurasi header mengizinkan
> `https://static.cloudflareinsights.com` untuk beacon tersebut; MeInsert sendiri
> tidak menambahkan skrip analitik.
> Beacon itu dipakai untuk statistik trafik dan performa halaman publik, bukan
> untuk membaca berkas atau perubahan metadata.

Alur pengeditan berkas tetap lokal: tidak ada berkas yang dipilih, metadata yang
diedit, sampul, atau hasil pemrosesan yang dikirim ke analitik. Lihat
[PRIVACY.md](../../PRIVACY.md) untuk perbedaan antara analitik kunjungan dan
pemrosesan lokal.

Berkas statis yang disajikan host tidak pernah menerima berkas pengguna; lihat
[SECURITY.md](../../SECURITY.md) untuk pelaporan kerentanan secara privat.
