<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Release checklist / Checklist rilis

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia)

MeInsert is static: there is no build step at deploy time. A release still
requires several version markers to move together, or users receive a stale
service worker, an old CSS bundle, or a mismatched badge.

| Phase | Go to |
|---|---|
| Align versions before tagging | [Version sync](#version-sync) |
| Run the required checks | [Pre-release](#pre-release) |
| Publish to each host | [Deploy and host](#deploy-and-host) |
| Verify after publishing | [Post-release](#post-release) |

---

## English

### Version sync

| Marker | Location | Rule |
|---|---|---|
| `version` | `package.json` | Source of truth for the release version. |
| `version` | `package-lock.json` | Root and `packages[""]` must match `package.json`. |
| Version badge | `README.md` and `README-en.md` | Badge must show the same version; parity test enforces it. |
| `CACHE_VERSION` | `sw.js` | Shell cache. Bump together with `CURRENT_VERSION`. |
| `CURRENT_VERSION` | `assets/js/core/build.js` | Must equal `CACHE_VERSION` exactly. |
| `ENGINE_VERSION` | `sw.js` and `build.js` | Bump when cached optional engines, adapters, or dependencies change, even if WASM does not. |
| `app.bundle.css` | `assets/css/` | Regenerate with `npm run build:css` when CSS sources change. |
| Policy pages | `*.md` sources to generated HTML | Regenerate with `npm run build:policies`. |
| `CHANGELOG.md` | repository root | Add the release entry and update the table of contents. |

Bump `CACHE_VERSION` and `CURRENT_VERSION` together when shell asset *content*
changes. Adding a URL to `SHELL_URLS` does not always need a bump, because
editing `sw.js` already triggers `install`. The list `KNOWN_OPTIONAL_URLS` must
equal the union of `OFFLINE_FEATURES[*].urls`; the offline manifest test checks
this.

For v2.1.3, the active markers are shell `meinsert-v84` and engine
`meinsert-engine-v9`. The Office adapter belongs to the optional Office pack.
Migration from v8 must refresh `formats/office.js` while reusing unchanged
image/media entries; v7 and earlier retain the earlier refresh rules too.

### Pre-release

```bash
git status --short
npm ci
npm run test:fast
npm run check:assets
node --test tests/unit/readme-parity.test.js
npm run test:e2e:all
npm run test:compat
```

- [ ] The target version is set in `package.json` and both lock file fields.
- [ ] Both README badges show that version.
- [ ] `CACHE_VERSION` equals `CURRENT_VERSION`; `ENGINE_VERSION` is consistent.
- [ ] Changed optional assets are refreshed, not copied stale during migration;
      run `node --test tests/unit/office-cache-migration.test.js` for the v8 case.
- [ ] CSS and policy generators were run when their sources changed.
- [ ] New known losses are recorded in
      [LIMITATIONS.md](LIMITATIONS.md).
- [ ] `CHANGELOG.md` and [launch notes](launch-notes.md) are updated.
- [ ] No new DNS or hosting change is required by the release.

### Deploy and host

| Host | Header file in use |
|---|---|
| Apache, XAMPP, cPanel | `.htaccess` |
| Netlify, Cloudflare Pages | `_headers` |
| GitHub Pages | Neither; CSP is delivered through a `meta` tag |

Keep `/sw.js` out of long-lived edge caches; a stale worker is the most common
deployment problem. Do not change `CNAME`, which holds the custom domain. Serve
`.wasm` and `.mjs` with correct MIME types so engines can load. Full details are
in [deployment.md](deployment.md).

### Post-release

- [ ] The version tag matches `package.json`.
- [ ] The live PWA picks up the new worker without re-downloading unchanged
      engines.
- [ ] An open, edit, save flow was checked in more than one browser, with the
      Network panel still showing same-origin requests only.
- [ ] [Launch notes](launch-notes.md) are used by the owner for repository
      metadata and announcements; CI never publishes those drafts.

### Policy note

The production host injects a Cloudflare Analytics beacon that is not in this
repository. The CSP allows only `https://static.cloudflareinsights.com` for that
beacon; MeInsert adds no analytics script itself. The beacon is for public-page
traffic statistics, not for reading files or metadata changes. See
[security.md](security.md#important-note-for-the-host-owner).

### Related

[Documentation map](README.md) · [Testing](TESTING.md) ·
[Deployment](deployment.md) · [Changelog](../CHANGELOG.md)

---

## Bahasa Indonesia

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

Untuk v2.1.3, penanda aktif adalah shell `meinsert-v84` dan engine
`meinsert-engine-v9`. Adapter Office termasuk paket Office opsional. Migrasi
dari v8 harus menyegarkan `formats/office.js` sambil memakai ulang entri
image/media yang tidak berubah; v7 ke bawah tetap mengikuti aturan refresh
terdahulu juga.

### Pra-rilis

```bash
git status --short
npm ci
npm run test:fast
npm run check:assets
node --test tests/unit/readme-parity.test.js
npm run test:e2e:all
npm run test:compat
```

- [ ] Versi target sudah ditetapkan di `package.json` dan dua field lock file.
- [ ] Kedua badge README menampilkan versi tersebut.
- [ ] `CACHE_VERSION` sama dengan `CURRENT_VERSION`; `ENGINE_VERSION` konsisten.
- [ ] Aset opsional yang berubah disegarkan, bukan disalin basi saat migrasi;
      jalankan `node --test tests/unit/office-cache-migration.test.js` untuk kasus v8.
- [ ] Generator CSS dan kebijakan dijalankan bila sumbernya berubah.
- [ ] Kehilangan data baru dicatat di
      [LIMITATIONS.md](LIMITATIONS.md).
- [ ] `CHANGELOG.md` dan [catatan peluncuran](launch-notes.md) diperbarui.
- [ ] Tidak ada perubahan DNS atau hosting yang disyaratkan rilis ini.

### Deploy dan hosting

| Host | File header yang dipakai |
|---|---|
| Apache, XAMPP, cPanel | `.htaccess` |
| Netlify, Cloudflare Pages | `_headers` |
| GitHub Pages | Keduanya diabaikan; CSP lewat tag `meta` |

Jangan biarkan `/sw.js` di-cache edge terlalu lama; worker basi adalah masalah
deploy paling umum. Jangan ubah `CNAME`, yang berisi domain kustom. Sajikan
`.wasm` dan `.mjs` dengan MIME type yang benar agar engine bisa dimuat. Rincian
lengkap ada di [deployment.md](deployment.md).

### Pasca-rilis

- [ ] Tag versi sesuai dengan `package.json`.
- [ ] PWA live mengambil worker baru tanpa mengunduh ulang engine yang tidak
      berubah.
- [ ] Alur buka, edit, save sudah dicek di lebih dari satu browser, dengan
      Network tetap hanya menampilkan permintaan same-origin.
- [ ] [Catatan peluncuran](launch-notes.md) dipakai owner untuk metadata repo
      dan pengumuman; CI tidak pernah mempublikasikan draf tersebut.

### Catatan kebijakan

Host produksi menyuntikkan beacon Cloudflare Analytics yang tidak ada di
repository ini. CSP hanya mengizinkan `https://static.cloudflareinsights.com`
untuk beacon tersebut; MeInsert tidak menambahkan skrip analitik sendiri.
Beacon itu dipakai untuk statistik trafik halaman publik, bukan untuk membaca
berkas atau perubahan metadata. Lihat
[security.md](security.md#catatan-penting-untuk-pemilik-host).

### Terkait

[Peta dokumentasi](README.md) · [Pengujian](TESTING.md) ·
[Deployment](deployment.md) · [Catatan perubahan](../CHANGELOG.md)


### Integrity manifest (2.0)

Run `npm run build:sri` after changing a page entry module, the shell stylesheet,
the service worker, or pinned vendor assets. Review the changed SHA-384
values in `scripts/asset-integrity.json`. `npm run check:assets` verifies the
manifest and separately checks the pinned Brotli and decompressed WASM hashes.
The manifest is checked during release validation. It does not alter how an
existing service worker serves a page while a shell update is pending.
