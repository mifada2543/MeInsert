# MeInsert — Notice

Copyright (C) 2026 mifada2543

MeInsert is a 100% client-side metadata editor for images, PDF, audio, and video.
All processing happens in your browser (WebAssembly + Web Workers). Files are never
uploaded, there is no backend, and no account is required. The application works
offline after the first visit, because a service worker caches the app shell.

Unless a file or component states otherwise, the source code in this repository is
licensed under the MeInsert Source-Available License, version 2.0. A
copy of the license is available in the LICENSE file. This is not an *open source*
license; a summary of its obligations follows.

This NOTICE file is informational only. It does not modify, replace, or add to the
terms of any applicable license. When redistributing MeInsert, preserve this file,
the LICENSE file, and all other copyright and license notices included with the
corresponding work.

## Third-party software and technologies

MeInsert bundles the following independent software in `assets/vendor/` and
`assets/fonts/`:
- ExifTool 13.60 — by Phil Harvey — https://exiftool.org/
  (Perl Artistic License or GPL; runs inside the WebAssembly build)
- @colorhythm/exiftool-wasm v1.0.5 — https://github.com/6over3/exiftool (Apache-2.0)
- zeroperl — https://github.com/6over3/zeroperl (MIT — Perl-in-WebAssembly runtime)
- Mediabunny v1.65.0 — https://github.com/Vanilagy/mediabunny (MPL-2.0)
- pdf-lib v1.17.1 — https://github.com/Hopding/pdf-lib (MIT)
- fflate v0.8.3 — https://github.com/101arrowz/fflate (MIT)
- browser-id3-writer v6.4.0 — https://github.com/egoroof/browser-id3-writer (MIT)
- IBM Plex fonts (Sans, Sans Condensed, Mono) — https://github.com/IBM/plex
  (SIL Open Font License 1.1)
- MEeL — LRC editor & timed-text helpers (adapted source) — © 2026 Mifada
  (mifada2543) — https://github.com/mifada2543/MEeL-HUB (original releases: AGPL-3.0-or-later;
  adaptation in MeInsert: MeInsert Source-Available License v2.0)
  Source files used (MEeL repo, commit `95e4937c74c3929977a907a463a415dcea50d2da`):
  - `assets/js/music/lrc-editor.js` — LRC parser, tap-to-timestamp, player controls
  - `assets/css/music/lrc-editor.css` — editor and karaoke styling
  - `assets/js/music/watch/karaoke.js` — active-line sync and click-to-seek
  - `modules/core/helpers/lyrics.php` — LRC parse/generate rules
  - `modules/core/helpers/subtitle.php` — SRT-to-WebVTT conversion
  Adapted files in MeInsert:
  - `assets/js/core/timed-text.js` — pure parser/serializer (from lyrics.php + subtitle.php + lrc-editor.js)
  - `assets/js/ui/timed-text-editor.js` — editor dialog (from lrc-editor.js + karaoke.js)
  - `assets/css/components/timed-text-editor.css` — editor styling (from lrc-editor.css)
  - `assets/vendor/licenses/meel-LICENSE` — AGPL-3.0 text of the original MEeL-HUB
    (provenance only; not the license of the MeInsert adaptation)
  Modification details and attribution index: `assets/THIRD_PARTY_LICENSES.md`.

**`assets/THIRD_PARTY_LICENSES.md` is the authoritative attribution index**
for the bundle, and `assets/vendor/licenses/` holds the verbatim license texts.
If an entry there disagrees with a file in `assets/vendor/licenses/`, the license
file controls for that component.

The bundled pdf-lib additionally carries the following transitive dependencies:
`pako` (MIT AND Zlib), `@pdf-lib/standard-fonts` (MIT), `@pdf-lib/upng` (MIT),
and `tslib` (0BSD) — see `assets/vendor/licenses/pdf-lib-dependencies-LICENSES.md`.

Brand artwork in `assets/img/` is original work authored for this project; see
`assets/img/PROVENANCE.md`.

These projects are separate works and are governed by their own licenses and
notices. Their names and trademarks belong to their respective owners. The
presence of a technology in this list does not by itself mean that a copy of that
technology is redistributed with every MeInsert installation.

If you distribute a package that includes third-party files, bundled assets,
modified components, generated media, fonts, icons, or other works not authored by
the project author, you are responsible for including the applicable license
texts and attribution notices required by those works. Please review the license
and notice files shipped with each dependency before redistribution.

## License, use limits, and monetization

The MeInsert Source-Available License v2.0 governs use as follows.

- **Internal Use** — Original and Modified Versions may be used, self-hosted,
  built, and modified for Internal Use, including commercial operations, with no
  user limit and no license fee. Giving customers or other external parties
  access for their own purposes counts as Public Hosting.
- **Free Public Hosting** — allowed without a user limit when access is free of
  charge, with no ads or paid promotional placements, no mandatory payment,
  contribution, purchase, or membership, compliant attribution, and no other
  monetization requiring Commercial Permission.
- **Contributions and donations** — voluntary Hosting Cost Contributions and
  voluntary Donations may be accepted without Commercial Permission only when
  genuinely optional, with no benefit or extra access in return, and hosting
  contributions must not exceed documented actual costs. Sponsorship and
  promotional placements require prior written Commercial Permission.
- **Monetization** — separate written permission from the Rights Holder is
  required before monetizing hosting, access, or distribution, including
  advertising, paywalls, selling copies, or inclusion in a paid package.
  Requests may be sent to mifada2543@gmail.com. Paid independent professional
  work or services performed with MeInsert remain allowed, provided customers
  are not charged for access to MeInsert.
- **Redistribution and attribution** — free copies may be redistributed when
  LICENSE, NOTICE, copyright notices, and component license texts are included;
  modified versions must be clearly marked and must not imply official
  endorsement. Public Hosting must give users reasonable access to LICENSE and
  NOTICE.
- **Components and earlier releases** — third-party components keep their own
  licenses. Original MEeL-HUB releases remain AGPL-3.0-or-later; the adapted code
  in MeInsert uses the MeInsert Source-Available License v2.0. This license does
  not revoke rights in copies previously released under GNU AGPLv3 or another
  license; Version 2.0 applies only to releases that expressly adopt it.

In short: internal use has no user limit, free Public Hosting is allowed with
conditions, and monetization requires written permission. The text of the
`LICENSE` file is binding; this is only a plain-language summary.

## User-provided content and external services

MeInsert reads and writes metadata tags (EXIF, XMP, IPTC, ID3, Vorbis Comment,
Matroska, PDF Info Dictionary) in files that stay on your own device. The tool
can process or display your media, but the project author does not grant
permission to redistribute copyrighted music, video, books, artwork, trademarks,
or other third-party content merely because MeInsert can process or display it.

You are responsible for the files you edit: do not delete or forge attribution
rights of the original author, and comply with applicable law, copyright,
terms of service, and privacy obligations. Tampering with a digital signature,
a content signature, or a rights-management tag may be illegal in your
jurisdiction. Editing a signed document can invalidate its signature. Do not
rely on metadata editing to preserve cryptographic signature validity; keep the
original signed file and verify signatures independently.

The MeInsert metadata-editing engine does not upload user files or metadata
changes and does not track file contents. The official website uses
**Cloudflare Web Analytics** for public-page traffic and performance statistics;
an analytics script may be loaded from a Cloudflare domain. This service is
separate from local file editing and may not be present on self-hosted copies.
See the [Privacy Policy](PRIVACY-en.md) for technical-data processing, hosting
logs, and search-engine crawling.

## Trademarks

MeInsert and the MeInsert name and logo are used to identify this project. They
may not be used to imply endorsement of modified or redistributed versions
without permission. ExifTool, Mediabunny, pdf-lib, fflate, browser-id3-writer,
IBM Plex, and zeroperl are trademarks of their respective owners; they are
mentioned only to identify the origin of the bundled code, not as endorsement or
sponsorship.

## Contact

- Project: https://github.com/mifada2543/meinsert
- Live: https://meinsert.my.id/
- Author: mifada2543
- Email: mifada2543@gmail.com
