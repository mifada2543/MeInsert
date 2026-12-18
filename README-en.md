<div align="center">

<img src="assets/img/icon-512.webp" alt="MeInsert logo" width="112" height="112" />

# MeInsert

**Edit metadata without uploading — entirely in your browser.**

Read and write image, PDF, audio, video, and Office document metadata directly on your device without a server, uploads, or an account.

[Bahasa Indonesia](README.md) · **English**

[Try now](https://meinsert.my.id/) · [Single](https://meinsert.my.id/single.html) · [Batch](https://meinsert.my.id/batch.html) · [Docs](#documentation)

[![CI](https://github.com/mifada2543/meinsert/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml) [![Version](https://img.shields.io/github/package-json/v/mifada2543/meinsert?style=flat-square&label=version)](package.json) [![License](https://img.shields.io/badge/license-Source--Available-orange?style=flat-square)](LICENSE)

<!-- Temporary: replace og-image.jpg with a real workflow screenshot; do not use mockups. -->
![MeInsert interface preview](assets/img/og-image.jpg)

</div>

Source-available, not open source — see [LICENSE](LICENSE) and the [license summary](#license).

## Key features

- **Local processing.** WebAssembly and Web Workers read and write files in the browser; there is no server, upload, or account.
- **Review and verification.** Changes are shown before writing; output is read back and the integrity report is authoritative per file.
- **Single file, batch, and metadata cleaning.** Dynamic fields, custom tags, a raw tag table, and batch results as a ZIP plus JSON/CSV reports.
- **Media editors.** GPS/IPTC/XMP, covers, synchronized lyrics/subtitles, audio/video cutting, change history, and photo camera data.
- **Office and other documents.** DOCX/XLSX/PPTX, ODT/ODS/ODP, EPUB, SVG, and AVIF; the Office inspector shows metadata, attributes, and package structure.
- **Offline-ready and lightweight.** Installable PWA, system-following theme, ID/EN interface, and a static site with no deployment build step.

## Supported formats

Formats are detected from **file contents**, not just the extension, so a wrongly named file is still read correctly. Only the relevant fields are shown.

| Category | Formats | Writing method |
|---|---|---|
| Images | JPEG, PNG, WebP, TIFF | XMP + EXIF; IPTC for JPEG/TIFF |
| Best-effort images | HEIC, HEIF, AVIF, DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF | XMP (*best-effort*); placeholder preview for HEIC/RAW |
| RAW video | BRAW, R3D, ARRIRAW | **Read-only** — metadata can be read, the file cannot be saved |
| PDF | PDF | Info Dictionary + XMP stream |
| Audio | MP3, FLAC, OGG Vorbis / Opus | ID3v2.3, Vorbis Comment (lossless remuxing) |
| Video | MP4, M4V, M4A, MOV, MKV / WebM | ItemList + XMP (ExifTool); Matroska SimpleTag (lossless remuxing) |
| Office | DOCX, XLSX, PPTX, ODT, ODS, ODP | Patches metadata XML parts; all other ZIP entries verified byte-for-byte |
| Other documents | EPUB, SVG | OPF metadata; UTF-8 title, description, and RDF creator/rights fields for SVG |

Per-format details and editor behavior: [docs/en/FEATURES.md](docs/en/FEATURES.md). Limits and evidence: [docs/en/LIMITATIONS.md](docs/en/LIMITATIONS.md).

## Quick start

**Online.** Open [meinsert.my.id](https://meinsert.my.id/) or go directly to [single file](https://meinsert.my.id/single.html), [batch](https://meinsert.my.id/batch.html), or [clean metadata](https://meinsert.my.id/index.html?clean=1).

**npm CLI.** Requires Node.js 18.3 or newer:

```bash
npm install -g @mifada2543/meinsert
meinsert
```

The CLI serves the static site at `http://127.0.0.1:8000/`; file processing stays in the browser. The [npm CLI](docs/en/deployment.md#npm-cli), [HTTPS/reverse proxy](docs/en/deployment.md#https-reverse-proxy), and [systemd unit](docs/en/deployment.md#systemd-unit) options are in the deployment guide.

**XAMPP or static hosting.** There is no build step and `npm install` is not needed to use the app. Copy the repository into `htdocs`, then open `http://localhost/MeInsert/`:

```bash
git clone https://github.com/mifada2543/meinsert.git MeInsert
```

XAMPP details, host headers, service worker caching, offline mode, and the local server are in the [deployment guide](docs/en/deployment.md#xampp-and-static-hosting).

## How it works

1. **Choose a file and edit.** On the home page select **Single file** or **Batch**, open a file from your device, then change metadata fields, custom tags, cover art, or the output name. Format is detected from contents and only relevant fields appear.
2. **Review and save.** Select **Save** to see every requested change. Confirm after reviewing; no-op changes are skipped automatically and only changed fields are written.
3. **Download the verified result.** Output is read back and verified automatically before download as a new file or batch ZIP. The original file is never overwritten; the extension follows detected content by default and renaming is not format conversion.

## Privacy and verification

MeInsert processes **100% in the browser** with WebAssembly and Web Workers. File contents, edited metadata, covers, and processing outputs are not sent or uploaded by the application engine. The official site uses **Cloudflare Web Analytics** for public-page traffic and site-performance statistics, not to read files or metadata changes; the npm/self-host package contains no beacon and the local CLI server CSP strips the beacon origin. Details: [docs/en/security.md](docs/en/security.md).

Verify with DevTools → **Network**:

1. Open `single.html` or `batch.html`, pick a file, edit metadata, then save.
2. There must be no requests to another origin; the host-injected Cloudflare beacon on the official site may appear as visit telemetry.
3. After the first visit, turn on airplane mode; pages and the editor still work for formats whose engines are already stored.

## Limitations

MeInsert rewrites metadata locally and verifies the result, but some data cannot be preserved. The integrity report after writing is the authoritative per-file result.

- **Size and memory:** up to 4 GB per file; the estimated peak memory raises a warning. In the block band, writing can continue only via low-memory mode (batch) or explicit risk acknowledgement (single file); quick-save cannot bypass it.
- **Change scope:** only fields you change are written; this is not a guarantee that every unsupported tag survives. The default extension follows detected content and renaming is not format conversion.
- **Digital signatures:** editing a signed PDF or Office document invalidates its signature.
- **HEIC, RAW, and RAW video:** HEIC/HEIF and RAW images are XMP *best-effort* only and their containers may change; RAW video is read-only and cannot be saved. HEIC/RAW previews are placeholders; TIFF-based RAW inferred from the extension gets an uncertain-identity warning; CinemaDNG inside MOV/MKV uses the `mp4`/`mkv` adapters.
- **Specific formats:** MKV/WebM chapters and attachments are generally not carried over; FLAC-in-Ogg and Speex are unsupported; encrypted PDFs are unsupported; encrypted Office files are rejected; macro-enabled Office variants are best-effort; AVIF sequences are unsupported.
- **Players:** some players do not show Ogg/Opus cover art or embedded subtitle colours.

Per-format details: [docs/en/LIMITATIONS.md](docs/en/LIMITATIONS.md).

## FAQ

### Are my files uploaded?

No. The application engine processes files in the browser with no server or account. The official site uses Cloudflare Web Analytics only for public-page visit telemetry, not file contents; the npm/self-host package contains no beacon.

### Does the original file change?

No. MeInsert never overwrites the original file. After review and verification, the result downloads as a new file (or batch ZIP). Preferences, presets, and enabled drafts are stored only in browser `localStorage`.

### Do digital signatures stay valid?

Not for signed PDFs and Office documents: editing metadata changes the signed byte range, so the signature becomes invalid. Keep signed originals untouched, or edit a copy and sign it again with an appropriate tool.

### Why are HEIC and RAW best-effort?

HEIC/RAW container structures are complex and the engine may repack the container when writing XMP; preserving all sensor data and maker notes is not guaranteed without real-format testing. That is why only XMP tags are requested and previews use placeholders. RAW video is intentionally read-only.

### Can MeInsert work offline?

After the first visit and once the needed format engines have loaded while online, the app shell and stored engines work offline. ExifTool SHA-256 verification requires Web Crypto, so it needs HTTPS or `localhost`; without it the engine download fails instead of falling back to structural validation. An engine that has never loaded needs one online download first.

## Documentation

| Document | Contents |
|---|---|
| [Features and technical details](docs/en/FEATURES.md) | Formats, GPS/IPTC/XMP, covers, lyrics/subtitles, cutting, history, Office, image data, UI, offline, and later features. |
| [Limitations](docs/en/LIMITATIONS.md) | Per-format limits, harness evidence, and notes on later features. |
| [Security and local verification](docs/en/security.md) | DevTools, airplane mode, CSP, automated audits, and CLI. |
| [Deployment and hosting](docs/en/deployment.md) | XAMPP/static hosting, npm CLI, reverse proxy, systemd, host headers, and caching. |
| [Testing](docs/en/TESTING.md) | Test layers, commands, per-feature E2E suites, sharding, and variables. |
| [Troubleshooting](docs/en/TROUBLESHOOTING.md) | Common symptoms, causes, and safe actions. |
| [Architecture](docs/en/ARCHITECTURE.md) | Workflow, modules, workers, WASM, and offline strategy. |
| [Documentation map](docs/en/README.md) | Complete document list, audiences, and languages. |
| [Release checklist](docs/en/RELEASING.md) | Version and cache sync for maintainers. |
| [Launch notes](docs/en/launch-notes.md) | Release summary. |
| [About page](https://meinsert.my.id/about.html) | A quick explanation for new users. |
| [Contributing guide](CONTRIBUTING.md) | Project rules, npm scripts, and how to add a format. |
| [Changelog](CHANGELOG.md) | Change history. |

## Development

Development and CI prerequisite: Node.js 22. The static app itself does not need `npm install` or a build step to run.

```bash
npm ci
npm run serve
npm run test:fast
```

`npm run serve` starts the local server at `http://localhost:8000`; `npm run test:fast` runs the no-browser gate (unit, lint, assets, CSS, policies). Contribution rules: [CONTRIBUTING.md](CONTRIBUTING.md). All test layers and per-feature E2E suites: [docs/en/TESTING.md](docs/en/TESTING.md).

## License

**Application code:** [MeInsert Source-Available License v2.0](LICENSE) — not an open source license. The [LICENSE](LICENSE) text is binding; summaries are in [NOTICE.md](NOTICE.md) and [NOTICE-en.md](NOTICE-en.md).

1. **Original and Modified Versions for internal use** may be used, self-hosted, built, and modified for internal use, including commercial operations, with no user limit.
2. **Free Public Hosting** is allowed without a user limit when access is free of charge, ad-free, and free of mandatory payments, with attribution met; voluntary hosting cost contributions and donations must be genuinely optional with no benefit in return, while sponsorship requires written permission.
3. **Monetized hosting, access, or distribution** (including advertising, paywalls, subscriptions, selling copies, or sponsorship) requires separate written permission from the Rights Holder; paid professional services with MeInsert remain allowed as long as access to MeInsert is not sold.
4. **Redistribution and attribution** must include LICENSE, NOTICE, and third-party licenses; modified versions must be marked and must not imply official endorsement.

Earlier releases remain under their original license (section 9.3 of [LICENSE](LICENSE)).

**Third-party attribution.** ExifTool (Artistic/GPL), @colorhythm/exiftool-wasm (Apache-2.0), zeroperl (MIT); Mediabunny (MPL-2.0), pdf-lib, browser-id3-writer, fflate (MIT); IBM Plex fonts (SIL Open Font License 1.1); brand artwork is original ([provenance](assets/img/PROVENANCE.md)). MEeL — LRC editor and timed-text helpers (MeInsert Source-Available License v2.0) adapted from MEeL-HUB; original MEeL releases remain AGPL-3.0. File list and licenses: [NOTICE.md](NOTICE.md) · [NOTICE-en.md](NOTICE-en.md) · [assets/THIRD_PARTY_LICENSES.md](assets/THIRD_PARTY_LICENSES.md).

## Usage policies

- **Terms of Use:** [ID/EN page](https://meinsert.my.id/Terms.html) · [Indonesian source](TERMS.md) · [English source](TERMS-en.md)
- **Privacy Policy:** [ID/EN page](https://meinsert.my.id/privacy.html) · [Indonesian source](PRIVACY.md) · [English source](PRIVACY-en.md)
- **Security:** [SECURITY.md](SECURITY.md) · [security.txt](https://meinsert.my.id/.well-known/security.txt)

Use MeInsert as a tool for reading and writing standard tags responsibly. You are responsible for files you edit: do not remove or forge copyright attribution, and comply with local law. Forgery for deception or unlawful purposes is prohibited; established violations may be subject to penalties under applicable law and lawful proceedings. The usage policy does not add restrictions to the MeInsert Source-Available License v2.0.
