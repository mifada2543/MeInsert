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
  bersama `CURRENT_VERSION` (saat ini `meinsert-v91`). Naikkan `ENGINE_VERSION`
  untuk adapter/dependensi opsional yang berubah dan tinjau path refresh migrasi;
  saat ini `meinsert-engine-v12`.
- `KNOWN_OPTIONAL_URLS` di `sw.js` harus sama persis dengan gabungan
  `OFFLINE_FEATURES[*].urls`; tes `offline-manifest` memeriksanya.
- Sebelum mengunduh, worker memakai ulang entri engine yang memiliki header
  `X-MeInsert-Engine-Version` sesuai versi, menduplikasi fetch konkuren, dan
  mendukung pembatalan per `jobId`.

### XAMPP dan hosting statis

Tidak perlu build. File HTML/CSS/JS statis dan library vendor sudah termasuk di
repositori.

```bash
# Letakkan salinan di folder htdocs XAMPP Anda, lalu buka di browser
git clone https://github.com/mifada2543/meinsert.git MeInsert
# http://localhost/MeInsert/
```

`npm install` **tidak** diperlukan untuk memakai aplikasi. Perintah `npm install`
dan `npm run vendor` hanya dibutuhkan jika Anda **mengembangkan** atau
memperbarui library (lihat [CONTRIBUTING.md](../../CONTRIBUTING.md)).

Gunakan menu browser **Install / Tambahkan ke layar utama** untuk memasang PWA.
Kunjungan pertama tetap online sampai browser selesai menyimpan halaman dan aset
utamanya. Setelah itu halaman bisa dibuka offline. Library vendor dan ExifTool
WASM diambil saat pertama dipakai lalu disimpan. Verifikasi integritas SHA-256
engine WASM memerlukan Web Crypto; tanpa `crypto.subtle` unduhan engine gagal,
bukan memakai fallback validasi struktural. Di pengaturan **Penyimpanan &
Offline** Anda bisa memilih mode Hemat, Siap sebagian, atau Unduh semuanya;
lihat [LIMITATIONS.md](LIMITATIONS.md) untuk ukuran unduhan yang tercatat.

Menjalankan server lokal tanpa XAMPP:

```bash
npm run serve  # http://localhost:8000
```

Catatan hosting: `.htaccess` untuk Apache/XAMPP, `_headers` untuk
Netlify/Cloudflare Pages, dan GitHub Pages mengabaikan keduanya (lihat tabel di
atas).

### CLI npm

Prasyarat: Node.js 18.3 atau lebih baru. CLI hanya menyajikan file situs statis
yang sudah termasuk dalam paket; semua pemrosesan berkas tetap di browser. Paket
npm diuji dari tarball hasil `npm pack`, bukan hanya dari source repository.

```bash
npm install -g @mifada2543/meinsert
meinsert
```

Instalasi lokal dalam proyek juga didukung:

```bash
npm install @mifada2543/meinsert
npx meinsert
```

```bash
meinsert -p 8080                                # port lain
meinsert -H 127.0.0.1                           # alamat bind (default)
meinsert -H 0.0.0.0                             # hanya bila ingin diakses dari jaringan
meinsert --cert fullchain.pem --key privkey.pem # HTTPS langsung
meinsert -h                                     # bantuan
meinsert -v                                     # versi
```

- Default `127.0.0.1:8000`; port divalidasi 1-65535 dan `--cert`/`--key` harus
  berpasangan.
- Hanya `GET` dan `HEAD`. `package.json`, `bin/`, dotfile (kecuali
  `.well-known/security.txt`), `tests/`, `scripts/`, `docs/`, dan `node_modules`
  selalu 404.
- `--host` kosong atau tidak valid ditolak. Bind ke `0.0.0.0` atau alamat
  non-loopback hanya bila diminta secara eksplisit; CLI memberi peringatan karena
  situs menjadi terbuka ke jaringan.
- Browser hanya menganggap `localhost` sebagai secure context. Tanpa HTTPS,
  akses dari perangkat lain membuat Web Crypto mati dan gambar gagal dibaca; CLI
  memperingatkan bila bind ke selain loopback tanpa TLS.
- File sertifikat dan private key divalidasi sebagai PEM. Isi private key tidak
  pernah dicetak ke log; pesan error hanya menyebut nama file.
- Header CSP server lokal menghapus origin beacon Cloudflare yang disuntikkan
  host produksi. Paket npm tidak memuat beacon tersebut, jadi tidak ada skrip
  analitik yang diizinkan.
- CLI tidak menyediakan autentikasi. Jalankan di localhost atau di belakang
  reverse proxy/TLS untuk akses jaringan; jangan mengeksposnya langsung ke
  internet.

### Reverse proxy HTTPS

Contoh nginx; ganti nama host dan path sertifikat sesuai milik Anda:

```nginx
server {
    listen 443 ssl;
    server_name meinsert.example.com;

    ssl_certificate     /etc/letsencrypt/live/meinsert.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/meinsert.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
    }
}
```

### Unit systemd

```ini
[Unit]
Description=MeInsert metadata editor
After=network-online.target

[Service]
Type=simple
DynamicUser=yes
ExecStart=/usr/local/bin/meinsert -H 127.0.0.1 -p 8000
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Simpan sebagai `/etc/systemd/system/meinsert.service`, lalu jalankan
`systemctl enable --now meinsert`.

### Verifikasi

```bash
npm run check:policies          # HTML kebijakan masih sinkron
node tests/e2e/security.mjs     # CSP + tidak ada permintaan eksternal
node --test tests/unit/site-url.test.js
```

Lihat [security.md](security.md) untuk pemeriksaan manual DevTools dan mode
pesawat, serta [SECURITY.md](../../SECURITY.md) untuk pelaporan masalah keamanan.
