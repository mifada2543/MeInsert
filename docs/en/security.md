<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Verifying the local-only claim

[Bahasa Indonesia](../id/security.md)

MeInsert promises: **No server. No uploads. No account.** This page shows how to
verify that claim yourself instead of taking its word for it.

| Check | Effort | What it proves |
|---|---|---|
| [DevTools Network](#1-devtools-network-during-open--edit--save) | Manual, 2 minutes | No request leaves the page's origin during a real edit. |
| [Airplane mode](#2-airplane-mode-after-the-first-visit) | Manual, 1 minute | Everything still works with no network at all. |
| [CSP](#3-the-csp-makes-external-requests-impossible) | Read-only | The browser itself refuses cross-origin requests. |
| [Automated audits](#4-automated-audits) | One command each | Request shape and Cache Storage contents are checked on every run. |

---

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

Single and Batch display detected PDFs in an `<iframe>` using an
`application/pdf` blob URL. The iframe has no `sandbox` attribute for
compatibility with Chrome’s built-in PDF viewer. `SEC-005` is the audit label
for hardening this iframe with `sandbox`; it remains open because the built-in
viewer does not render in a sandboxed iframe. If the inline viewer is empty,
use **Open in a new tab**
(`target="_blank"`, `rel="noopener noreferrer"`) to view the file outside the
page. Saved metadata presets can contain local metadata values such as creator
names and copyright; presets stay in `localStorage` until deleted.

Automated check (local server + Chromium):

```bash
node tests/e2e/security.mjs
```

The script checks the CSP on all six HTML pages, including `about.html`,
compares the `_headers` and `.htaccess` policies, checks the PDF blob type, new-tab link isolation, and native Chrome
viewer loading, and fails if either the single-file or the batch open → edit → save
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
runtime and `frame-src blob:` is required for inline PDF previews.
`https://static.cloudflareinsights.com` is allowed in `script-src` for the
host-injected beacon; MeInsert itself adds no analytics script. There is no
`'unsafe-inline'` and no external CDN.

`SEC-003` is the audit label for an open finding: the HTTP security headers
actually sent by the production host do not yet match the intended header
policy. Here the live `Content-Security-Policy` is still only
`frame-ancestors 'none'` and no `Permissions-Policy` is sent. The label tracks
that deployment gap; it is not a MeInsert feature or an external standard ID.

The `_headers` and `.htaccess` files in this repository are **hosting
configuration**: they define the same HTTP CSP plus `frame-ancestors 'none'`
(which meta CSP cannot express), `Permissions-Policy`, HSTS, `nosniff`,
`X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
`tests/e2e/security.mjs` checks that the two configs agree with each other and
with the meta CSP on all six pages. These files describe how a host should serve
the app; they do not prove what a live host actually sends. On GitHub Pages
neither `_headers` nor `.htaccess` is read, so those files are only examples for
hosts that support them; any HTTP security header on `meinsert.my.id` comes from
the edge layer or GitHub Pages defaults, not from this repository. The six meta
CSP tags are still enforced in the browser, but they cannot express
`frame-ancestors` and do not satisfy SEC-003. On 2026-12-05, rechecked on
2026-12-06, the live responses for `https://meinsert.my.id/single.html` and
`/about.html` had HTTP `Content-Security-Policy: frame-ancestors 'none'` only
(HSTS, `nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`
were present; no `Permissions-Policy`). The full directive set used on those
pages currently comes from the meta CSP. SEC-003 remains open and can only be
closed after a live response from `meinsert.my.id` shows the full HTTP CSP (not
just `frame-ancestors`) and a `Permissions-Policy` header. That requires a
Cloudflare Response Header Transform Rule (or an equivalent edge rule); editing
`_headers` alone will not change GitHub Pages.

### 4. Automated audits

Two E2E scripts extend the manual checks above:

```bash
node tests/e2e/security.mjs       # CSP + origin + request shape
npm run test:offline:real          # real Service Worker + Cache Storage
```

`security.mjs` keeps the CSP, header-config parity, PDF preview, and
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

### 5. Local CLI server (`npx @mifada2543/meinsert`)

The npm package only wraps the same static files in a small Node server; it adds
no application code and no runtime dependencies. Its security boundaries:

- The server binds **`127.0.0.1:8000`** by default. A non-loopback address is
  used only when `--host` is given explicitly, and without HTTPS the server
  warns that the site is reachable from the network. An empty `--host`, or one
  containing whitespace, slashes, or `*`, is rejected.
- Only `GET` and `HEAD` are served. Paths pass the `SITE_FILES`/`SITE_PREFIXES`
  allowlist and then `realpath`; traversal, encoded separators, null bytes, and
  symlinks pointing outside the package are rejected with `404` or `400` and
  never served. Internal names such as `package.json` or `bin/meinsert.js`
  cannot be downloaded.
- `--cert`/`--key` must be supplied together. Files are read as buffers, checked
  for a PEM marker, and private-key contents are never printed. HSTS is sent
  only over HTTPS.
- Headers come from `_headers`. The local header CSP removes the
  `https://static.cloudflareinsights.com` directive because the CLI does not
  inject the host beacon; the meta CSP and the policy for hosted pages are
  unchanged.
- Error responses use `Cache-Control: no-store` and keep the security headers.
  `SIGINT`/`SIGTERM` shut the server down cleanly, and an occupied port is
  reported as a clear error with a nonzero exit code.
- `/LICENSE` is served because the HTML pages link to it.

`tests/unit/cli.test.js` covers the allowlist, traversal, symlinks, MIME/cache,
TLS, signals, and error messages. `tests/npm/package-smoke.mjs` repeats the key
checks against a **real installed npm tarball** (including a global install),
while `tests/npm/browser-smoke.mjs` drives read → edit → download in Chrome from
that package. These tests do not replace a production-host audit and do not test
the user's network firewall.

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
[PRIVACY.md](../../PRIVACY.md) for the distinction between visit analytics and
local processing.

The static files served by the host never receive user files; see
[SECURITY.md](../../SECURITY.md) for private vulnerability reporting.

---
