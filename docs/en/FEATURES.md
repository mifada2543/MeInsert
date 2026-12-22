<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Features and technical details

[Bahasa Indonesia](../id/FEATURES.md)

An overview of MeInsert's feature scope for readers who want to understand how
the app behaves. Per-format limits, risks, and test evidence remain in
[LIMITATIONS.md](LIMITATIONS.md).

## Contents

- [Modes and workflow](#modes-and-workflow)
- [Formats and metadata](#formats-and-metadata)
- [Media editors](#media-editors)
- [Interface and language](#interface-and-language)
- [Offline and storage](#offline-and-storage)
- [MeInsert 2.0](#meinsert-20)

## Modes and workflow

MeInsert runs in the browser with ES2022 JavaScript without a framework,
WebAssembly, Web Workers, and a Service Worker. There is no backend and no
deployment build step; the static site can run from XAMPP/Apache or static
hosting.

One principle for three needs: edit a single file, process many files by format
group, or clean metadata. In **Clean metadata** mode you can choose the Privacy
profile, remove sensitive GPS/EXIF or everything safe, or pick categories
yourself. Results are still reviewed and verified as usual.

### Single file vs batch

| | Single file | Batch (mass) |
|---|---|---|
| Limits | Up to 4 GB per file | Up to 10 video files, 20 audio files, or 50 images/PDFs |
| Editing | Format-specific fields, custom tags, searchable raw table | Format groups or shared cross-format fields, file selection, per-file raw tags |
| Output | One verified file with controlled naming | ZIP + JSON/CSV reports |

### Safe workflow

- **Review before writing** — the dialog shows every changed field, custom tag,
  raw tag, and cover; no-op changes are omitted automatically.
- **Automatic verification** — output is read again, then metadata outside the
  change plan is compared before vs after.
- **Clear a field to remove its tag** — remove a field value, add custom tags,
  or replace a cover; no-op changes are skipped automatically.
- **Custom and raw tags** — add non-standard metadata per format and search raw
  tags quickly.
- **Undo/redo** — available in the single-file editor and, separately, per
  format group in batch mode.
- **Batch processing mode** — **Sequential** is the default; **Auto** is opt-in
  for light formats within a weighted memory budget and per-engine caps. Video,
  large files (≥64 MiB), low-memory mode, and direct ZIP stay sequential. Lookahead
  skips jobs blocked only by an engine cap, and the chosen mode persists in
  `localStorage` (Sequential fallback). Results, reports, and ZIP entries stay in
  input order; cancellation stops active workers, and `maxFailures` stops new
  scheduling and drains active jobs. See [BATCH-BENCH.md](BATCH-BENCH.md).
- **Office document preview** — see [Office documents](#office-documents).

> [!NOTE]
> **Change tracking:** only requested field changes are submitted for writing.
> This is not a promise that every unsupported tag survives. The output
> extension follows detected content by default; the mismatch dialog also offers
> an explicit option to keep the original extension. Renaming is not format
> conversion.

## Formats and metadata

Formats are detected from the **file contents**, not just the extension, so a
wrongly named file is still read correctly. Only the relevant fields are shown.

| Category | Formats | Writing method |
|---|---|---|
| Images | JPEG, PNG, WebP, TIFF | XMP + EXIF; IPTC for JPEG/TIFF |
| Best-effort images | HEIC, HEIF, AVIF, DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF | XMP (*best-effort*); placeholder preview for HEIC/RAW |
| RAW video | BRAW, R3D, ARRIRAW | **Read-only** — metadata can be read, the file cannot be saved |
| PDF | PDF | Info Dictionary + XMP stream |
| Audio | MP3, FLAC, OGG Vorbis / Opus | ID3v2.3, Vorbis Comment (lossless remuxing) |
| Video | MP4, M4V, M4A, MOV, MKV / WebM | ItemList + XMP (ExifTool); Matroska SimpleTag (lossless remuxing) |
| Office | DOCX, XLSX, PPTX, ODT, ODS, ODP | Patches metadata XML parts; all other ZIP entries verified byte-for-byte |
| Other documents | EPUB, SVG | OPF metadata only; UTF-8 title, description, and RDF creator/rights fields for SVG |

### GPS and IPTC/XMP metadata

Image metadata fields include **GPS** — latitude, longitude, altitude, and date —
in its own **GPS metadata** tab, plus the **IPTC/XMP DAM** fields: Credit, Source,
CaptionWriter, JobTitle, CopyrightOwner, Rating, Label, Identifier, and
Location. Fields appear for image formats that support XMP; values are written
to the XMP packet and verified by reading the output back, like any other field.
Only changed fields are written, so other unsupported tags are not guaranteed to
survive.

Invalid GPS coordinates are rejected. Negative altitude is stored with a
*Below Sea Level* reference. For TIFF-based RAW inferred from the extension
alone, the app shows a warning that format identity is uncertain. CinemaDNG
inside MOV/MKV containers keeps using the `mp4`/`mkv` adapters, not the RAW
adapter.

### HEIC, RAW, and RAW video

- **HEIC / HEIF** — only XMP tags are requested for writing on a *best-effort*
  basis. Container structure may still change during writing. The preview uses
  a placeholder because browsers do not render the format natively.
- **RAW images** (DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF) — **XMP-only**
  (*best-effort*) with a placeholder preview. Only XMP tags are requested;
  the engine may repack RAW containers, so preserving all sensor/maker-note data
  is not guaranteed without real-format verification.
- **RAW video** (BRAW, R3D, ARRIRAW) — **read-only**: metadata can be read, but
  the file cannot be saved; the save guard rejects writes. The preview is also a
  placeholder.

Every flow still runs on your device and works offline once cached; nothing is
uploaded.

### Covers / thumbnails

JPEG/PNG/WebP up to 10 MB are supported for formats that use covers; GIF/BMP up
to 10 MB are also supported for MP3, FLAC, OGG/Opus, and MKV. MP4/M4A/MOV `covr`
only accepts JPEG/PNG. Covers can be replaced or removed.

| Format | Native structure |
|---|---|
| MP3 | `APIC` |
| FLAC, OGG, Opus | `METADATA_BLOCK_PICTURE` |
| MP4 / M4V / M4A / MOV | `covr` (JPEG/PNG only) |
| MKV / WebM | Matroska attachment |

### Office documents

Custom tags start collapsed. The Office inspector shows metadata, attributes,
and package structure; only supported metadata can be edited or removed.

- **Fully supported:** DOCX, XLSX, PPTX, as well as ODT, ODS, ODP.
- **Best-effort:** macro-enabled variants `.docm`, `.xlsm`, `.pptm`. Macros are
  preserved byte-for-byte, but verify the output after saving.
- **Signatures:** editing metadata in a signed Office document invalidates its
  signature.
- **Unsupported:** encrypted Office files and legacy `.doc`, `.xls`, `.ppt`
  formats.
- Every write patches only the metadata XML parts and verifies all other ZIP
  entries byte-for-byte.
- **Office document preview:** a summary card built from document metadata
  (title, creator, counts, signature/macro status) helps confirm you picked the
  right file. A bounded content excerpt can be opened when available; this is not
  a full page-content rendering.

### Image data

Photo camera data (ISO, shutter speed, aperture, focal length, exposure
compensation, flash, and white balance) is **read-only by default**. Only the
single-file editor offers editing, with confirmation when unlocking and before
saving changes. Unlocking alone does not change data; manually changed values
may no longer reflect the original capture. In batch mode, camera data is shown
only in the detail summary when available, not as group inputs.

Numeric fields offer standard values or **Custom** with strict numeric
validation (ISO, aperture, fractional/seconds shutter speed, focal length, and
signed EV), separate units, and inline errors; invalid values block saving.
**Value from file** is retained unchanged rather than rounded to a preset;
blank/unknown values get no fabricated default. The flash card separates all
EXIF components, including reserved bits, while white balance offers only the
automatic/manual codes reported by tags, not Kelvin or pixel-colour changes.
Uncommon inherited codes remain preserved. Native MakerNotes are not adjusted to
match manual edits.

## Media editors

### Synchronized lyrics and subtitles

The **Lyrics & subtitles** button in the editor opens a two-column editor: media
preview on the left and the line list on the right (video uses a landscape
layout). The preview uses your local media (`blob:`), with no upload.

- **Editing:** type text, timestamp each line directly, import (`.lrc`, `.srt`,
  `.vtt`), and export timed text.
- **Text appearance (video subtitles only):** the **gear** button opens a card
  for text colour, background colour and opacity, size, bold, shadow, position,
  and alignment, including a **MEeL** preset. LRC cannot store colours or
  backgrounds, so the button is not offered for lyrics.
- **Card behaviour:** while the card is open the **+ Line** / gear ✕ / **Show:
  Subtitle** toolbar stays visible, the controls are arranged as compact rows,
  the editor is covered by a dark overlay (no blur), and the primary button
  becomes **Save preference** (stored in `localStorage`); when closed it returns
  to **Apply**. Click outside the card or press the gear ✕ to close; unsaved
  changes prompt **Discard** / **Save**.
- **Drafts:** saving is **off by default**. Turn on **Save drafts on this device**
  for automatic saving; turning it off stops saving and restoration. **Delete all
  drafts** removes old and current drafts and turns the option off; text already
  open in the dialog stays there.
- **Writing to the file:** text is embedded inside the container, not into video
  pixels. Lyrics can also become a track labelled "Lirik". The original file is
  never overwritten.

| Format | Where it is stored |
|---|---|
| MP3 | `SYLT` |
| FLAC, OGG, Opus | `LYRICS` comment |
| MP4 / M4A | `©lyr` + WebVTT track |
| MKV / WebM | WebVTT track |

The `STYLE` block and cue settings are written too. Colours and backgrounds are
guaranteed in the preview and the `.vtt` file; internal players may differ.
Details are in [LIMITATIONS.md](LIMITATIONS.md).

### Cut audio/video

The **Cut audio/video** button appears in the action-bar options for MP3, FLAC,
OGG/Opus, MP4/M4V/M4A/MOV, MKV, and WebM. The dialog shows a local preview,
`mm:ss.mmm` inputs, buttons to mark the start/end from the playhead, and two
modes:

- **Copy** (default): stream-copy without transcoding when keyframes allow it.
- **Precise**: exact boundaries; may transcode locally. This mode is not yet
  available for MP3; use **Copy** mode.

The range is staged as a `trim` change in the editor and joins undo/redo; it is
processed only when you press **Save**. The output is verified against a media
range proof before download, and the original file is never overwritten. An
offline guard blocks the button when the related engine package has not been
cached.

### Change history

The **History** button in the editor head, next to **Undo** / **Redo**, opens a
list of every action in the current session: field edits, custom tags, cover,
raw tags, metadata cleaning, lyrics/subtitles, cuts, and the output name. Each
entry shows a label and time.

Choosing **Roll back to this version** asks for confirmation first. After a
rollback you can still press **Undo** (Ctrl+Z) to cancel that rollback. History
is not persisted across reloads or file changes.

## Interface and language

### User experience

- **Light/dark theme** — follows the system or a manual preference, with no
  flash on load.
- **PDF preview** — the inline view uses an `<iframe>` without a `sandbox`
  attribute for compatibility with Chrome's built-in PDF viewer. If the inline
  viewer is empty, an **Open in a new tab** link is available to view the file
  outside the page. See [security.md](security.md) for the security note.
- **Format chips & drop cards** — hover a format chip to see its usage category;
  the summaries on the Single and Batch drop cards share the same chip design.
- **Settings panel** — click the gear to open it and click again to close; the
  page behind the card blurs slightly and the gear spins while it is active.
- **Continuous media preview** — changing a thumbnail or discarding changes does
  not stop audio/video preview.
- **Animated preview** — smooth open/close that keeps media playing and respects
  the system's reduced-motion setting.
- **Comfortable on small screens** — theme, language, and settings move into the
  ☰ menu (which turns into ✕ when open); primary actions stay visible, secondary
  controls live in the **Options** panel.
- **About page** — a short summary of principles, supported formats, and policy
  links on one page ([`about.html`](https://meinsert.my.id/about.html)).
- **One-time policy notice** — just click **Got it**; the choice is saved in your
  browser for 30 days.

### Interface language

Select **ID** (Indonesian) or **EN** (English) in the header of the home,
single-file, or batch page. On small screens (≤700px), the toggle lives in the
☰ menu together with the theme button and **Storage & Offline**.

- The preference is stored locally under `meinsert-language`.
- Without a saved preference, the Indonesian/English browser language is used;
  other languages fall back to Indonesian.
- Switching language does not reload the page or change files, metadata values,
  or JSON/CSV report schemas.
- Documentation: **[Indonesian](../../README.md)** · **[English](../../README-en.md)**.

## Offline and storage

- **Installable PWA** — install to the home screen; the app shell and format
  dependencies work offline after first load.
- **First visit** — stay online until the browser finishes caching the pages and
  main assets. Vendor libraries and ExifTool WASM are fetched on first use and
  then stored. WASM engine SHA-256 integrity verification requires Web Crypto;
  without `crypto.subtle` the engine download fails instead of falling back to
  structural validation. Engine and optional-package download sizes are recorded
  in [LIMITATIONS.md](LIMITATIONS.md).
- **Storage & Offline** — choose *Frugal* (default), *Mostly ready*, or
  *Download everything*. Frugal mode is forced automatically when the browser
  enables Save-Data.
- **Local metadata presets** — saved or imported presets can contain local
  metadata values such as creator names and copyright; presets stay in the
  browser until deleted in the presets menu or by clearing site data.

## MeInsert 2.0

- **Local metadata presets** — supports saving and import/export of presets; see
  [Offline and storage](#offline-and-storage) and the sensitive-data limits in
  [LIMITATIONS.md](LIMITATIONS.md#meinsert-20).
- **Batch find/replace and track numbering** — regex runs inside a disposable
  worker with a time limit; output is staged as a draft and reviewed before
  writing. Track padding applies to text fields such as ID3; Vorbis fields remain
  numeric.
- **Direct ZIP processing** — in browsers with the Save File Picker, verified
  outputs are saved one at a time and failed/unverified results are excluded.
  Cancelling a batch before finalization aborts its archive.
- **Raw diff after verification** — covers tags reported by the adapter after
  read-back, including repeated values; JSON export can contain sensitive values.
- **EPUB and SVG** — EPUB supports a single rendition with a valid first OCF
  `mimetype` entry and edits only OPF metadata; signed books and multi-rendition
  books are read-only, and required metadata cannot be removed. SVG supports
  UTF-8 title, description, and simple RDF Dublin Core creator and rights fields;
  vector markup is not rendered or executed in MeInsert.
- **AVIF** — still-image XMP metadata with *best-effort* container preservation;
  AVIF sequences are unsupported.

Full limits for 2.0 features are in
[LIMITATIONS.md](LIMITATIONS.md#meinsert-20).

### Related

[Documentation map](README.md) · [Limitations](LIMITATIONS.md) ·
[Security](security.md) · [Deployment](deployment.md)
