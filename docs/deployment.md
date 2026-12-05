<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Deployment and hosting / Deployment dan hosting

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia)

MeInsert is a set of static files: no application server, no database, and no
build step at deploy time. Header rules, however, differ per host.

| Host | Header file used | Notes |
|---|---|---|
| Apache / XAMPP / cPanel | `.htaccess` | The only file Apache reads. `_headers` is ignored. |
| Netlify | `_headers` | `.htaccess` is ignored. |
| Cloudflare Pages | `_headers` | `.htaccess` is ignored. |
| GitHub Pages | **Neither** | Ignores `_headers` and does not run `.htaccess`. Meta CSP applies. A response-header rule at the edge supplies HTTP CSP. |

---

## English

### Which file applies where

Apache uses `.htaccess`. Netlify and Cloudflare Pages use `_headers`.
Both configurations ship the same security headers, including
`Content-Security-Policy`, `Permissions-Policy`, `X-Frame-Options`,
`Referrer-Policy`, `X-Content-Type-Options`, and HSTS. Apache emits HSTS over
HTTPS. The six HTML pages also carry a meta CSP for static hosting.

For the GitHub Pages deployment behind Cloudflare, use an HTTP **Response
Header Transform Rule** matching `http.host eq "meinsert.my.id"`. Set the
response `Content-Security-Policy` and `Permissions-Policy` to the values in
the `/*` block of `_headers`. Edit any existing rule that sets CSP for this
host to use the full policy, including `frame-ancestors 'none'`. Check the
other security headers in that block and set any missing values at the edge.
Keep `CNAME` pointed at the current custom domain.

After deploying, check the headers for the homepage, editor, and worker
scripts, for example with `curl -sSI https://meinsert.my.id/single.html` and
`curl -sSI https://meinsert.my.id/sw.js`.

### Service worker caching on Cloudflare

The current host serves `/sw.js` with a long `max-age` **and** Cloudflare edge
caching. That combination caused stale-worker problems: browsers kept an old
service worker for hours while the pages had already been updated.

Mitigations:

- `_headers` has an explicit `/sw.js` rule:
  `Cache-Control: no-cache, no-store, must-revalidate`. This applies on
  Netlify/Cloudflare Pages.
- On GitHub Pages `_headers` is ignored: set a **Cloudflare Cache Rule** so
  `/sw.js` is not cached at the edge, or purge the cache after each deploy.
  `.htaccess` already does the equivalent on Apache/XAMPP.
- The pages also detect a stale worker: when the worker build is older than the
  page build, the page forces an update and then refreshes itself.

### Shell and engine caches

Since `meinsert-v52`, the service worker uses two separate caches:

| Cache | Version marker | Holds | Bump when |
|---|---|---|---|
| Shell | `CACHE_VERSION` (`sw.js`), equal to `CURRENT_VERSION` in `assets/js/core/build.js` | Always-needed app shell | The *content* of an already cached shell asset changes |
| Engine | `ENGINE_VERSION` (`sw.js`), equal to `ENGINE_VERSION` in `build.js`, currently `meinsert-engine-v9` | Optional engines, adapters, and dependencies | Cached optional code or engine assets change, even without a WASM change |

The two are versioned independently: a shell update does not invalidate engines
already downloaded, and clearing optional engines never deletes the shell. Always
bump `CACHE_VERSION` **and** `CURRENT_VERSION` together.

Behavior to know about:

- `activate` migrates once from the old `meinsert-v51` cache: entries outside
  `SHELL_URLS` are copied into the engine cache before the old cache is deleted.
  Only stale `meinsert-*` caches are removed; both active caches are preserved.
- For v2.1.3, migration from engine v8 to v9 refreshes `formats/office.js` and
  reuses unchanged image/media entries. Older caches retain the earlier refresh
  rules too. Office is in `OFFLINE_FEATURES.office.urls`; updating only the shell
  does not invalidate its optional cached copy.
- `CACHE_OPTIONAL`, `OPTIONAL_STATUS`, and `CLEAR_OPTIONAL` messages use the
  **engine version**, while the `GET_VERSION` probe uses the shell version (and
  also reports `engineVersion`).
- Adding a new URL to `SHELL_URLS` does not always require a version bump:
  editing `sw.js` already triggers `install`, which re-precaches every
  `SHELL_URLS` entry into the same cache name.
- The timed-text editor modules (`core/timed-text.js` and
  `ui/timed-text-editor.js`) are part of `SHELL_URLS`, so they work offline
  without an extra engine download.
- When the size of a file listed in `OFFLINE_FEATURES[*].urls` changes (for
  example `mp3.js`, `mkv.js`, `id3-sylt.js`, or a new format adapter for HEIC/HEIF,
  still RAW, or RAW video), update its `bytes` value so the offline estimate test
  keeps passing. Adding those formats changes the offline byte total too:
  register the new adapter URLs in `OFFLINE_FEATURES` and `KNOWN_OPTIONAL_URLS`,
  refresh their `bytes` values, then bump the shell cache together with
  `CURRENT_VERSION` (this release: `meinsert-v84`). Bump `ENGINE_VERSION` for
  changed optional adapters/dependencies and review migration refresh paths;
  this release uses `meinsert-engine-v9`.
- `KNOWN_OPTIONAL_URLS` in `sw.js` must equal the union of
  `OFFLINE_FEATURES[*].urls` exactly; the `offline-manifest` test enforces it.
- Before fetching, the worker reuses an engine entry carrying
  `X-MeInsert-Engine-Version` equal to the version, deduplicates concurrent
  fetches, and supports cancellation by `jobId`.

### Verification

```bash
npm run check:policies          # policy HTML is still in sync
node tests/e2e/security.mjs     # CSP + no external requests
node --test tests/unit/site-url.test.js
```

See [security.md](security.md) for the manual DevTools and airplane-mode checks,
and [SECURITY.md](../SECURITY.md) for reporting security issues.

---

## Bahasa Indonesia

MeInsert adalah sekumpulan file statis: tidak ada server aplikasi, database,
atau langkah build saat deploy. Namun aturan header berbeda-beda tiap host;
lihat tabel di atas.

### Mana yang berlaku di host Anda

Apache memakai `.htaccess`. Netlify dan Cloudflare Pages memakai `_headers`.
Keduanya menyetel header keamanan yang sama, termasuk
`Content-Security-Policy`, `Permissions-Policy`, `X-Frame-Options`,
`Referrer-Policy`, `X-Content-Type-Options`, dan HSTS. Apache mengirim HSTS
melalui HTTPS. Enam halaman HTML juga memuat meta CSP untuk hosting statis.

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
| Engine | `ENGINE_VERSION` (`sw.js`), sama dengan `ENGINE_VERSION` di `build.js`, saat ini `meinsert-engine-v9` | Engine, adapter, dan dependensi opsional | Kode atau aset engine dalam cache opsional berubah, meskipun WASM tetap |

Keduanya berversi sendiri-sendiri: memperbarui shell tidak membatalkan unduhan
engine yang sudah tersimpan, dan menghapus engine opsional tidak menghapus shell.
Naikkan `CACHE_VERSION` **dan** `CURRENT_VERSION` selalu bersamaan.

Perilaku yang perlu diketahui:

- `activate` melakukan migrasi sekali dari cache lama `meinsert-v51`: entri yang
  bukan bagian dari `SHELL_URLS` disalin ke cache engine sebelum cache lama
  dihapus. Hanya cache lama yang cocok pola `meinsert-*` yang dihapus; kedua
  cache aktif selalu dipertahankan.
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
  bersama `CURRENT_VERSION` (rilis ini: `meinsert-v84`). Naikkan `ENGINE_VERSION`
  untuk adapter/dependensi opsional yang berubah dan tinjau path refresh migrasi;
  rilis ini memakai `meinsert-engine-v9`.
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
pesawat, serta [SECURITY.md](../SECURITY.md) untuk pelaporan masalah keamanan.
