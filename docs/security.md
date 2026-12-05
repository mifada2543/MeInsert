<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Verifying the local-only claim / Memverifikasi klaim lokal

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia)

MeInsert promises: **No server. No uploads. No account.** This page shows how to
verify that claim yourself instead of taking its word for it.

| Check | Effort | What it proves |
|---|---|---|
| [DevTools Network](#1-devtools-network-during-open--edit--save) | Manual, 2 minutes | No request leaves the page's origin during a real edit. |
| [Airplane mode](#2-airplane-mode-after-the-first-visit) | Manual, 1 minute | Everything still works with no network at all. |
| [CSP](#3-the-csp-makes-external-requests-impossible) | Read-only | The browser itself refuses cross-origin requests. |
| [Automated audits](#4-automated-audits) | One command each | Request shape and Cache Storage contents are checked on every run. |

---

## English

### 1. DevTools Network during open → edit → save

Open DevTools (F12) → **Network** tab, then run a real flow:

1. Open `single.html` or `batch.html`.
2. Pick a file from your device.
3. Edit a field such as **Title**.
4. Click **Save**, review the changes, and confirm.
5. Download the result.

Throughout that flow, file operations must produce only requests to the
**same origin** as the page (for example `https://meinsert.my.id/...` in
production or `http://localhost/...` on XAMPP), plus `blob:` and `data:` URLs
for previews and downloads. No file content, edited metadata, cover, or result
may be sent to an analytics domain, CDN, or upload endpoint. On the production
site, the host-injected Cloudflare beacon may appear in the Network panel; it
is page-traffic telemetry, not part of the editing flow.

Timed-text editing follows the same rule: audio/video previews come from
`URL.createObjectURL(file)` (`blob:`), and drafts and appearance preferences
stay in `localStorage` (`meinsert-timed-text-draft-v1-*`,
`meinsert-timed-text-keep-drafts`, and `meinsert-timed-text-style-v1`). Draft
saving is **off by default**: turn on **Save drafts on this device** first, then
later edits are saved automatically. Turning the option off stops both automatic
saving and restoration; text already open in the editor stays there, and the
draft is cleared when you press **Apply**. **Delete all drafts** removes old and
current drafts and turns the option off. No lyric or subtitle text is uploaded.

PDF previews use a sandboxed `<iframe>` with a `blob:` URL typed as
`application/pdf`. If the inline viewer is empty, use **Open in a new tab**
(`target="_blank"`, `rel="noopener noreferrer"`) to view the file outside the
page. Saved metadata presets can contain local metadata values such as creator
names and copyright; presets stay in `localStorage` until deleted.

Automated check (local server + Chromium):

```bash
node tests/e2e/security.mjs
```

The script checks the CSP on all six HTML pages, including `about.html`,
compares the `_headers` and `.htaccess` policies, verifies sandboxed PDF
previews, and fails if either the single-file or the batch open → edit → save
flow makes a request to any other origin. Exit status 0 and `PASS:` lines mean
the audit succeeded.

### 2. Airplane mode after the first visit

Load MeInsert once while online and let the service worker finish caching the
app shell. Then turn on **airplane mode** and:

- open the home page, `single.html`, and `batch.html`;
- pick a file, edit its metadata, save, and download the result.

Everything still works because processing happens on the device. A format engine
that has never been loaded before (for example the ExifTool WASM runtime) still
needs one online download first. The ExifTool integrity check uses SHA-256 via
Web Crypto (`crypto.subtle.digest`); without Web Crypto the engine download
fails instead of falling back to structural validation, so that engine requires
a secure context (HTTPS or `localhost`).

### 3. The CSP makes external requests impossible

All six HTML pages — `index.html`, `single.html`, `batch.html`, `about.html`,
`privacy.html`, and `Terms.html` — carry the following meta CSP:

```text
default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com; worker-src 'self'; connect-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-src 'self' blob:; child-src 'self' blob:
```

`connect-src 'self'` makes the browser refuse every `fetch`, `XMLHttpRequest`,
WebSocket, and `EventSource` to another origin: not merely "we did not write
it", but **forbidden by policy**. `wasm-unsafe-eval` is required to run the WASM
runtime and `frame-src blob:` is required for sandboxed PDF previews.
`https://static.cloudflareinsights.com` is allowed in `script-src` for the
host-injected beacon; MeInsert itself adds no analytics script. There is no
`'unsafe-inline'` and no external CDN.

The `_headers` and `.htaccess` files in this repository are **hosting
configuration**: they define the same HTTP CSP plus `frame-ancestors 'none'`
(which meta CSP cannot express), `Permissions-Policy`, HSTS, `nosniff`,
`X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
`tests/e2e/security.mjs` checks that the two configs agree with each other and
with the meta CSP on all six pages. These files describe how a host should serve
the app; they do not prove what a live host actually sends. On 2026-12-05 the
live responses for `https://meinsert.my.id/single.html` and `/about.html` were
checked: the HTTP `Content-Security-Policy` header was `frame-ancestors 'none'`
only (HSTS, `nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy:
no-referrer` were present; no `Permissions-Policy` header was seen). The full
directive set used on those pages currently comes from the meta CSP. Re-check
the production response before claiming that the repository header policy is
active on `meinsert.my.id`.

### 4. Automated audits

Two E2E scripts extend the manual checks above:

```bash
node tests/e2e/security.mjs       # CSP + origin + request shape
npm run test:offline:real          # real Service Worker + Cache Storage
```

`security.mjs` keeps the CSP, header-config parity, sandboxed-PDF, and
cross-origin checks and additionally audits the **shape** of every request
during single and batch open → edit → save: no
mutating methods (`POST`/`PUT`/`PATCH`/`DELETE`), no body, no upload
content-type, and no query parameter carrying field values or file names. This
catches an "upload" even if its endpoint were on the same origin.

`offline-real.mjs` runs Chrome with real service workers against a local server
and measures downloads through Playwright request events **and** Cache Storage
inspection, not UI status text. It covers:

- a first frugal visit that precaches only the shell;
- an MP3 edit that downloads only the audio engine;
- selective engine install and a full install;
- a genuinely offline reload and edit;
- an app update that must not re-download unchanged WASM;
- optional-engine removal;
- a second identical install that must transfer **0 bytes**;
- a cancelled download that stops immediately;
- rejection of unknown message types, `blob:`/`file:` URLs, and malformed job
  ids.

Real transferred bytes are measured from response `Content-Length` headers. No
`blob:`/`data:` URL or user file is ever written to Cache Storage. Any scenario
that cannot run without breaking isolation is printed as `SKIP:` with a reason,
never as `PASS`.

#### Limitations of the audits

- The server and test files are local and synthetic; the scripts do not test the
  production host, CDN/analytics beacons injected by the host, or public HTTPS.
- "Offline" is simulated with `context.setOffline(true)` rather than by turning
  off a device radio; the Service Worker must still run on a secure origin
  (`localhost`/`127.0.0.1` qualify).
- The update scenario simulates a deployment by serving a modified `sw.js` and
  `build.js` **from the test server**; no application file is changed. It proves
  the shell/engine cache separation, not the real production release process.
- Results depend on the Chrome/Playwright version; `SKIP` is a legitimate
  result and is reported, not counted as a pass.

### Important note for the host owner

> [!WARNING]
> **The production host injects a Cloudflare Analytics beacon that is not in this
> repository.** Both the meta CSP and the header configs allow
> `https://static.cloudflareinsights.com` for that beacon; no analytics script is
> added by MeInsert itself. The beacon is
> for public-page traffic and performance statistics, not for reading files or
> metadata changes.

The file-editing path remains local-only: no selected file, edited metadata,
cover, or processing output is sent to analytics. See
[PRIVACY.md](../PRIVACY.md) for the distinction between visit analytics and
local processing.

The static files served by the host never receive user files; see
[SECURITY.md](../SECURITY.md) for private vulnerability reporting.

---

## Bahasa Indonesia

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

Pratinjau PDF memakai `<iframe>` sandbox dengan URL `blob:` bertipe
`application/pdf`. Jika tampilan inline kosong, gunakan **Buka di tab baru**
(`target="_blank"`, `rel="noopener noreferrer"`) untuk membuka berkas di luar
halaman. Preset metadata yang disimpan dapat memuat nilai metadata lokal seperti
nama kreator dan hak cipta; preset tetap di `localStorage` sampai dihapus.

Pemeriksaan otomatis (server lokal + Chromium):

```bash
node tests/e2e/security.mjs
```

Skrip ini memeriksa CSP di keenam halaman HTML (termasuk `about.html`),
mencocokkan konfigurasi `_headers` dan `.htaccess`, memeriksa pratinjau PDF yang
disandbox, dan gagal bila alur open → edit → save, baik satu file maupun batch,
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
PDF bersandbox. `https://static.cloudflareinsights.com` diizinkan di `script-src`
untuk beacon yang disuntikkan host; MeInsert sendiri tidak menambahkan skrip
analitik. Tidak ada `'unsafe-inline'` dan tidak ada CDN eksternal.

Berkas `_headers` dan `.htaccess` di repositori ini adalah **konfigurasi
hosting**: keduanya menetapkan HTTP CSP yang sama ditambah `frame-ancestors
'none'` (yang tidak bisa dinyatakan di meta CSP), `Permissions-Policy`, HSTS,
`nosniff`, `X-Frame-Options: DENY`, dan `Referrer-Policy: no-referrer`.
`tests/e2e/security.mjs` memastikan kedua konfigurasi saling cocok dan cocok
dengan meta CSP di keenam halaman. Berkas itu menjelaskan cara host seharusnya
menyajikan aplikasi; berkas itu tidak membuktikan apa yang benar-benar dikirim
host langsung. Pada 2026-12-05 respons langsung
`https://meinsert.my.id/single.html` dan `/about.html` diperiksa: header HTTP
`Content-Security-Policy` hanya berisi `frame-ancestors 'none'` (HSTS, `nosniff`,
`X-Frame-Options: DENY`, dan `Referrer-Policy: no-referrer` hadir; tidak ada
header `Permissions-Policy`). Kumpulan direktif lengkap yang dipakai halaman itu
saat ini berasal dari meta CSP. Periksa ulang respons produksi sebelum
menyatakan kebijakan header dari repo sudah aktif di `meinsert.my.id`.

### 4. Audit otomatis

Dua skrip E2E melengkapi pemeriksaan manual di atas:

```bash
node tests/e2e/security.mjs       # CSP + asal + bentuk request
npm run test:offline:real          # Service Worker sungguhan + Cache Storage
```

`security.mjs` tetap memeriksa CSP di keenam halaman, kesesuaian konfigurasi
header, pratinjau PDF bersandbox, dan menolak request lintas origin. Selain itu,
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
[PRIVACY.md](../PRIVACY.md) untuk perbedaan antara analitik kunjungan dan
pemrosesan lokal.

Berkas statis yang disajikan host tidak pernah menerima berkas pengguna; lihat
[SECURITY.md](../SECURITY.md) untuk pelaporan kerentanan secara privat.
