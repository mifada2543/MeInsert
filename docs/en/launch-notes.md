<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Launch notes (drafts for the owner)

[Bahasa Indonesia](../id/launch-notes.md)

> [!NOTE]
> **These are drafts only.** The owner performs all posting, sets the GitHub
> repository description and topics, and configures the social preview image
> manually. Nothing here is published by the project or by CI.

## Contents

- [GitHub repository description](#github-repository-description)
- [Suggested GitHub topics](#suggested-github-topics)
- [Show HN — draft (English)](#show-hn--draft-english)

## GitHub repository description

English (≤350 characters):

```
Edit image, PDF, audio, video and Office metadata locally in your browser. 100% client-side for files — no upload, no account. Official site uses Cloudflare Web Analytics for page traffic. Works offline as a PWA. Source-available license. Live: https://meinsert.my.id/
```

## Suggested GitHub topics

Lowercase, hyphenated. Refined from the supported formats and the README's
feature list; the owner selects the final subset on the repository page.

```
privacy metadata-editor pwa browser-only offline-first webassembly exif id3 pdf exiftool matroska mp4 office ooxml odf image-metadata audio-metadata video-metadata subtitle-editor lyrics-editor no-upload client-side javascript source-available
```

The synchronized lyrics/subtitle editor (extended from MEeL) is credited
explicitly in `NOTICE.md` / `NOTICE-en.md`, with the exact source and adapted
file list in `assets/THIRD_PARTY_LICENSES.md`.

## Show HN — draft (English)

> [!TIP]
> Keep the tone honest, low-key, and factual. Confirm the live URL and version
> before posting.

**Show HN: MeInsert — edit file metadata in your browser, no upload**

Hi HN,

I built MeInsert because I wanted to clean up metadata on photos, PDFs, music,
and video files without sending those files to a website.

It is a 100% client-side metadata editor: everything runs in the browser using
vanilla JavaScript, WASM, and Web Workers. Files are never uploaded, there is no
account, and the file editor makes no analytics or external requests — you can
verify this in the DevTools Network tab. The official site uses Cloudflare Web
Analytics for public-page traffic only, and the app works offline as a PWA.

Supported formats: JPEG, PNG, WebP, TIFF, PDF, MP3, FLAC, Ogg Vorbis/Opus,
MP4/M4A/MOV, MKV/WebM, and Office documents (DOCX/XLSX/PPTX/ODT/ODS/ODP).
You can edit common fields, add custom tags, and
replace or remove cover art. Before saving you get a review of exactly what
changes; after writing, the output is read again and compared against the
original so you can see what was preserved. The original file is never
overwritten — you download a new one.

It is not perfect. Some codecs and containers cannot preserve everything: signed
PDFs lose their signature validity, MKV/WebM chapters and attachments are not
carried over, and a few exotic ID3 frames may be dropped. These cases are
documented and surfaced in the integrity report rather than hidden.

The code is under the MeInsert Source-Available License v1.0 and the source is on GitHub:
https://github.com/mifada2543/meinsert

Live app: https://meinsert.my.id/

Happy to answer questions about the architecture or the format-specific
trade-offs.
