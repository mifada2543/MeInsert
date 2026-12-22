<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Release checklist

[Bahasa Indonesia](../id/RELEASING.md)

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

For v2.2.6, the active markers are shell `meinsert-v93` and engine
`meinsert-engine-v12`; v2.2.5 used shell `meinsert-v92` and engine v12, v2.2.4
used shell `meinsert-v91` and engine v12, v2.2.3 used shell `meinsert-v90` and
engine v12, v2.2.2 used shell `meinsert-v89` and engine v12, v2.2.1 used shell
`meinsert-v88` and engine v12, v2.2.0 used shell `meinsert-v87` and engine v12,
and v2.1.4 used shell `meinsert-v85` and engine v10. The Office adapter belongs
to the optional Office pack.
Migration from v11 or v10 refreshes `formats/image.js`, `formats/mp4.js`,
`engines/exiftool.js`, and the vendored ExifTool loader while reusing unchanged
WASM/vendor/media. From v8 and older, `formats/office.js` is refreshed too, and
from v6 and older `formats/vorbis-common.js`; earlier refresh rules remain
cumulative. Keep `image.js` out of `SHELL_URLS` (the camera-tag mapping lives in
the shell module `core/camera-controls.js`) and in the optional image feature
list only, so unrelated formats never pull the image adapter.

### Pre-release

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
node tests/npm/browser-smoke.mjs   # requires Chrome
```

- [ ] The target version is set in `package.json` and both lock file fields.
- [ ] Both README badges show that version.
- [ ] `CACHE_VERSION` equals `CURRENT_VERSION`; `ENGINE_VERSION` is consistent.
- [ ] Changed optional assets are refreshed, not copied stale during migration;
      run `node --test tests/unit/office-cache-migration.test.js` for the
      v11→v12 chain and cumulative refresh from v10 and older.
- [ ] CSS and policy generators were run when their sources changed.
- [ ] New known losses are recorded in
      [LIMITATIONS.md](LIMITATIONS.md).
- [ ] `CHANGELOG.md` and [launch notes](launch-notes.md) are updated.
- [ ] The npm tarball from `npm pack` is tested: version, allowlist, HTTP,
      occupied port, and the browser flow from the installed package.
- [ ] No new DNS or hosting change is required by the release.

### Deploy and host

| Host | Header file in use |
|---|---|
| Apache, XAMPP, cPanel | `.htaccess` |
| Netlify, Cloudflare Pages | `_headers` |
| GitHub Pages | Neither; meta CSP only. HTTP CSP/headers come from edge rules (currently `frame-ancestors 'none'` only; SEC-003 open) |

Keep `/sw.js` out of long-lived edge caches; a stale worker is the most common
deployment problem. Do not change `CNAME`, which holds the custom domain. Serve
`.wasm` and `.mjs` with correct MIME types so engines can load. Full details are
in [deployment.md](deployment.md).

### Post-release

- [ ] The version tag matches `package.json`.
- [ ] Pushing the `vX.Y.Z` tag runs `.github/workflows/release.yml`, which re-runs
      the checks, builds `dist/meinsert-site-X.Y.Z.zip` plus the npm tarball and
      `SHA256SUMS`, and creates the GitHub Release.
- [ ] The live PWA picks up the new worker without re-downloading unchanged
      engines.
- [ ] An open, edit, save flow was checked in more than one browser, with the
      Network panel still showing same-origin requests only.
- [ ] [Launch notes](launch-notes.md) are used by the owner for repository
      metadata and announcements; CI never publishes those drafts.
- [ ] Publishing to the npm registry, if desired, is done **manually** from the
      audited tarball; no workflow runs `npm publish`.

### Policy note

The production host injects a Cloudflare Analytics beacon that is not in this
repository. The CSP allows only `https://static.cloudflareinsights.com` for that
beacon; MeInsert adds no analytics script itself. The beacon is for public-page
traffic statistics, not for reading files or metadata changes. See
[security.md](security.md#important-note-for-the-host-owner).

### Related

[Documentation map](README.md) · [Testing](TESTING.md) ·
[Deployment](deployment.md) · [Changelog](../../CHANGELOG.md)

---
