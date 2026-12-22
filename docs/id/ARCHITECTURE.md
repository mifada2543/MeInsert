<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Arsitektur

[English](../en/ARCHITECTURE.md)

> Peta cara MeInsert disusun: tata letak sumber, alur berkas tunggal, dan
> strategi offline. Untuk perilaku pengguna lihat [README](../../README.md);
> untuk kaveat tiap format lihat [LIMITATIONS.md](LIMITATIONS.md).

## Daftar isi

- [Ringkasan](#ringkasan)
- [Peta sumber](#peta-sumber)
- [Alur berkas tunggal](#alur-berkas-tunggal)
- [Service worker / strategi offline](#service-worker--strategi-offline)

## Ringkasan

MeInsert adalah aplikasi statis 100% sisi klien. Tidak ada komponen server:
browser memuat modul ES langsung dan melakukan semua pembacaan, penulisan,
verifikasi, dan perakitan ZIP secara lokal. Tiga entry HTML adalah `index.html`
(beranda), `single.html`, dan `batch.html` (kedua editor), plus `privacy.html`
dan `Terms.html` (halaman kebijakan hasil generate). `home.js` dan `app.js`
adalah modul entry kecil; `app.js` mengimpor `batch/batch-view.js` secara dinamis
hanya di halaman batch.

**Tanpa upload berkas. Tanpa analitik untuk pemrosesan berkas. Tanpa request
eksternal untuk penyuntingan.** Deteksi, dekode, penulisan, dan verifikasi tidak
pernah keluar dari browser. Situs resmi memakai Cloudflare Web Analytics hanya
untuk statistik kunjungan halaman publik; situs itu tidak memeriksa berkas atau
perubahan metadata. Service worker mengabaikan request yang origin-nya berbeda
dari aplikasi (`sw.js`), dan harness kompatibilitas (`tests/compat/`) gagal pada
request browser lain selama penyuntingan.

## Peta sumber

### `assets/js/core/**` — logika agnostik format

- `detector.js` — deteksi mengutamakan isi. `detectFile()` membaca 128 byte
  pertama dan mencium magic bytes (`sniff`, `sniffMp4Brand`, `sniffEbml`,
  `sniffOgg`), lalu membandingkannya dengan peta ekstensi (`EXTENSIONS`,
  `EXT_BY_SUBTYPE`). Ketidaksesuaian memunculkan peringatan dan jenis terdeteksi
  yang menang.
- `registry.js` — pemuatan adapter malas. `ADAPTER_LOADERS` memetakan id format ke
  dynamic import; `getAdapter` dan `adapterForDetection` menyelesaikannya dengan
  cache dan eviksi saat gagal; `fieldsBySection` mengelompokkan field adapter ke
  bagian yang dideklarasikan.
- `format-map.js` — `STANDARD_FIELDS` dan `FORMAT_FIELDS` memetakan field umum
  (judul, artis, album, …) lintas format untuk mode batch;
  `crossFormatPatch`/`crossTarget` menyusun payload per format dari nilai bersama.
- `metadata-snapshot.js` — `createSnapshot` plus normalizer nilai/kunci/tag yang
  dipakai perencanaan perubahan dan integritas.
- `change-plan.js` — `buildChangePlan()` mengubah snapshot dasar plus payload yang
  diminta menjadi daftar `operations` eksplisit (field / custom / raw / cover /
  `sidecar`) dan `payload` tulis minimal. Edit no-op dibuang; risiko dilampirkan
  (mis. `SIGNED_PDF`, `MKV_REWRITE`, peringatan memori).
- `timed-text.js` — parser/serializer LRC/SRT/WebVTT tanpa DOM, plus normalisasi
  gaya cue (`normalizeCueStyle`, `cueStyleToCss`, `cueStyleToSettings`).
  `serializeVtt(cues, style)` menghasilkan blok `STYLE`, wrapper `<c.mi-cue>`, dan
  pengaturan posisi/alignment cue yang bertahan di muxer MKV/MP4. Di-porting dari
  MEeL (lihat atribusi pihak ketiga).
- `integrity.js` — `verifyIntegrity(plan, afterSnapshot)` membandingkan ulang setiap
  perubahan yang direncanakan dan setiap field, tag custom, tag raw, properti XMP,
  sampul, dan properti struktur yang *tidak berubah* terhadap snapshot hasil.
  Menghasilkan status `ok` / `warning` / `failed`, ringkasan, temuan, dan entri
  `knownLoss` yang dideklarasikan. `integrity-rules.js` berisi aturan per format
  untuk tag yang diabaikan, volatil, dihasilkan, sampul, dan kehilangan diketahui.
- `media-proof.js` — bukti SHA-256 berbatas memori atas rentang payload media;
  dipakai untuk membenarkan `MEDIA_RELOCATED` saat offset container berubah
  (strip TIFF, `mdat` MP4).
- `media-cut.js` / `mp3-cut.js` — helper kontrak potong: `normalizeTrim()`,
  `conversionCutOptions()`, `expectedCutDuration()`, dan `mediaRangeProof()`;
  `mp3-cut.js` memotong frame MPEG utuh sambil menyalin byte ID3 apa adanya.
- `memory-estimate.js` — estimasi `estimateForSingle` / batch yang memberi
  peringatan dan blokir memori (`core/change-plan.js` melampirkannya sebagai
  risiko). Estimasi juga mempertimbangkan puncak teramati opsional dari klien.
- `memory-meter.js` — instrumentasi opt-in (`?mem=1`) yang mencatat payload
  pesan/hasil terbesar yang melintas batas worker. Jalanan normal tidak melakukan
  apa-apa.
- `worker-client.js` — `MetadataClient`, `EngineWorker`, dan `EnginePool`: satu
  pool per engine (`exiftool`, `media`, `pdf`, `office`, `document`) dengan satu
  lane Worker modul secara default dan konkurensi per engine opsional untuk mode
  Auto batch. Permintaan membawa pesan progres, timeout per aksi yang diskalakan
  dengan ukuran berkas, dan watchdog inactivity (setiap pesan progres memulai
  ulang hitungan). Lane yang crash/timeout diganti; `WORKER_CRASH` dan
  `WATCHDOG_TIMEOUT` mendapat satu retry. Lane idle dibuang setelah ~8 menit,
  dan lane didaur ulang setelah 52 permintaan atau 128 MiB untuk membatasi
  pertumbuhan memori engine/WASM. `cancel(engine)` menghentikan semua lane
  engine tersebut; `disposeAll()` mempertahankan klien terdaftar untuk event
  retry sampai `dispose()`. `ArrayBuffer` payload diklone dan **ditransfer**
  (bukan disalin dua kali), sehingga state editor tidak pernah terlepas.
- `pwa.js` / `build.js` / `reload-guard.js` — registrasi dan alur pembaruan service
  worker, penanda `CURRENT_VERSION` (harus sama dengan `CACHE_VERSION` shell di
  `sw.js`) plus penanda `ENGINE_VERSION` independen untuk engine opsional, serta
  gating "aman untuk reload" agar pembaruan tidak menyela pemrosesan.
- `history.js` — stack undo/redo (single dan per grup batch), dibersihkan setelah
  simpan berhasil atau saat berkas baru dibuka.
- `tag-utils.js`, `image-utils.js`, `errors.js` — helper koersi nilai/tanggal,
  ekstraksi byte sampul, dan tipe `AppError` dengan kode error stabil.

### `assets/js/formats/**` — adapter

Satu modul per format: `image.js`, `pdf.js`, `mp3.js`, `flac.js`, `ogg.js`,
`mkv.js`, `mp4.js`, dengan helper bersama `vorbis-common.js` dan
`vorbis-pictures.js`. Penulisan OGG/Opus memakai
`core/ogg-comment.js#rewriteOggCommentBlob` untuk menambal hanya halaman komentar
depan lewat `Blob.slice()`; komentar unsafe/multi-halaman jatuh ke remux penuh.
Penulisan MP3 memakai `core/id3-passthrough.js` untuk menambal tag ID3v2.3/v2.4
yang sudah ada secara bedah, mempertahankan frame yang tidak disentuh apa adanya;
`core/id3-sylt.js` menangani frame lirik tersinkronisasi. Tiap modul
mengekspor default deskriptor adapter (`meta`, `fields`/`fieldsFor`,
`sections`/`sectionsFor`, `read`, `write`, dan `dispose` opsional). Lihat
[CONTRIBUTING.md](../../CONTRIBUTING.md#adding-a-new-format) untuk bentuk ekspor
persisnya.

Adapter gambar juga mengenali beberapa subtipe baru. **HEIC/HEIF** menulis XMP
secara best-effort, dan berkas RAW diam (DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF)
**hanya XMP**. Keduanya mengembalikan **pratinjau placeholder** bukan piksel hasil
dekode, karena browser tidak bisa merender format itu secara native; data sensor
mentah tidak pernah didekode atau ditulis ulang. CinemaDNG di dalam MOV/MKV tetap
resolusi ke adapter `mp4`/`mkv`, jadi perilaku chapter/offset mengikuti adapter
container.

Adapter **`raw-video` read-only** terpisah mencakup BRAW, R3D, dan ARRIRAW:
`read()`-nya mengekspos field dan peringatan, tetapi tidak ada jalur tulis.
Deteksi read-only ditandai sebagai risiko di
`core/change-plan.js#buildChangePlan`, dan **save guard** di
`editor/editor-save.js#saveMetadata` (dicermin di `batch/batch-save-flow.js`)
menolak penulisan sebelum engine apa pun berjalan, sehingga berkas itu bisa
diperiksa tetapi tidak pernah diekspor atau ditimpa.

Metadata Office memakai dua helper aman-worker: `core/office-xml.js` adalah
parser/writer XML kecil sadar namespace (resolusi URI + local name, prefiks
sewenang-wenang, default namespace, prefix shadowing, dekode entitas, penolakan
DTD/entitas eksternal) yang menyunting XML lewat rentang byte bedah sehingga
atribut, komentar, dan elemen yang tidak disentuh tetap identik;
`core/office-package.js` melakukan validasi semantik terbatas atas content types
OOXML, relationships root, dan bagian dokumen utama, serta manifest/mimetype/content
ODF. Ini validasi **struktural/XML, bukan** kepatuhan skema Office penuh. Deteksi
dan inspeksi memakai `core/zip-directory.js` (pembacaan central directory terbatas
lewat `Blob.slice()`) dan `core/office-zip.js` (inflasi selektif hanya bagian
metadata/pratinjau dengan anggaran byte aktual).

Adapter Office juga mengembalikan `rawFull` untuk inspeksi struktur paket,
relationships, dan inventaris entri ZIP. Baris struktural ini read-only; hanya
metadata yang didukung yang bisa diedit atau dihapus selektif. Ini bukan editor
konten dokumen dan tidak menjanjikan paritas tag ExifTool lengkap.

### `assets/js/engines/**` — jembatan WASM / pustaka

`exiftool.js` membungkus runtime ExifTool WASM vendor (`readTags`, `writeTags`,
`disposeExifToolRuntime`). Engine lain dicapai lewat pustaka vendor yang dimuat
di dalam worker (Mediabunny, pdf-lib, browser-id3-writer, fflate). Worker ExifTool
mengambil aset Brotli mentah ter-hash konten (`.br`) pada operasi gambar pertama
(3.638.320 byte). Host menyajikan byte itu apa adanya sebagai `application/wasm`
tanpa `Content-Encoding`, sehingga Fetch tidak pernah mengembang respons. Worker
memverifikasi SHA-256 terkompresi lebih dulu, mendekode dengan Brotli native bila
ada atau dekoder JavaScript ~91 KB bawaan bila tidak, lalu memeriksa panjang dan
SHA-256 WASM hasil dekompresi. Kedua hash memakai Web Crypto
(`crypto.subtle.digest`); tanpanya engine gagal dengan error, dan fallback
`WebAssembly.validate` lama sudah dihapus. Tidak ada fallback gzip. Request,
dekompresi, dan kerja metadata tetap lokal.

Paket offline gambar eksplisit menyimpan payload `.br` mentah yang sama untuk
portabilitas, dan worker memakai ulang paket tersimpan sebelum fetch. Cache engine
PWA (`meinsert-engine-v12`) juga memakai ulang respons Brotli sesuai permintaan.
Karena tidak ada host yang menetapkan `Content-Encoding`, Cache Storage menyimpan
persis 3.638.320 byte terkompresi di semua tempat: itulah biaya transfer dan cache
per engine. Seluruh paket offline gambar 4.822.717 byte, dan semua fitur opsional
bersama-sama 5.568.585 byte offline.

Untuk mereproduksi aset, jalankan `npm ci`, lalu `npm run vendor` dengan Node
24.22.3. Build memeriksa hash upstream yang dipin, menulis ulang tabel berkas Perl
tertanam, menghapus POD dari sumber ExifTool yang dipertahankan, dan mengoptimasi
dengan Binaryen 125 (`-Oz --strip-debug`, bulk memory, sign extension, dan
nontrapping float-to-int). Upstream sudah tidak memuat section kustom/debug.
Tabel tag bersama menjaga indeks stabil, dengan entri modul yang dihapus dilewati.
Build menulis Brotli level 11 dengan jendela 24-bit dan `core/image-engine-build.js`.
Bila memperbarui versi upstream yang dipin, audit tata letak VFS. Build
menyinkronkan pin service worker. Loader yang di-vendor turut dipatch pada
langkah yang sama: filesystem in-memory upstream mengalokasikan ulang dan
menyalin seluruh file output pada setiap penulisan yang memperpanjang file
(kuadratik untuk media besar), sehingga `scripts/vendor.mjs` menggantinya
dengan pertumbuhan geometrik sambil mempertahankan panjang logis file. Langkah
patch yang sama menulis nilai tag biner (sampul) sebagai file lalu meneruskannya
lewat sintaks `-Tag<=file` ExifTool, karena argumen string akan mengubah byte
menjadi teks. Patch menggagalkan build secara eksplisit bila teks loader
upstream berubah.
`npm run check:assets` memeriksa signature WASM, ukuran, SHA-256, dan jalur aset.

### `assets/js/workers/**` — eksekusi di luar thread utama

`rpc.js` adalah helper RPC worker bersama. `exiftool.worker.js`,
`media.worker.js`, dan `pdf.worker.js` mendistribusikan aksi `read` / `write` /
`dispose` ke adapter yang bersesuaian di dalam Worker, dengan pesan `progress`
yang mengalir balik ke `core/worker-client.js`. Menjaga engine WASM tetap di worker
menghindari pemblokiran UI dan memungkinkan memori diklaim saat dispose.

### `assets/js/editor/**` — editor berkas tunggal

`editor-state.js` menyimpan objek state dan `MAX_FILE_SIZE` (4 GB);
`editor-file.js` membuka berkas (guard ukuran → `detectFile` →
`adapterForDetection` → `client.read` → snapshot dasar); `editor-view.js` merender
tab, form, dan workspace; `editor-changes.js` mengumpulkan perubahan dan action
bar; `editor-save.js` menggerakkan simpan/unduh; `editor-shell.js` membangun layout
dan UI progres.

Panel editor dibuat sekali dan di-cache untuk dipakai ulang, sehingga perpindahan
tab bisa memakai DOM panel yang ada daripada membangun ulang form. Panel `details`
tag custom tertutup secara default dan melacak state buka. Perubahan siklus hidup
ini **bukan** bukti pergantian tanpa delay atau audio tanpa jeda; pengukuran
performa browser masih diperlukan.

### `assets/js/batch/**` — editor batch

`batch-view.js` / orkestrasi `batch-controller`, `batch-item.js`,
`batch-groups-view.js`, `batch-detail-view.js`, `batch-preview.js`, dan
`batch-history.js` mengelola seleksi, pengelompokan, pratinjau, dan undo per grup;
pratinjau PDF di Single maupun Batch memakai viewer PDF native browser dalam
iframe tanpa atribut `sandbox`. Keduanya memakai URL blob `application/pdf` dan
menyediakan tautan "Buka di tab baru". `batch-limits.js` menegakkan batas per
jenis; `batch-scheduler.js` adalah penjadwal murni yang dapat diinjeksi, dipakai
`batch-processor.js` dan `batch-save-flow.js` untuk baca/tulis worker,
verifikasi berurutan, dan finalisasi output. Mode Sekuensial adalah default;
Otomatis opt-in dan memakai anggaran memori berbobot (`size * 2.3 + 32 MiB`,
default 256 MiB), batas per engine, konkurensi adaptif yang mulai dari satu, dan
eksekusi eksklusif untuk video serta berkas ≥64 MiB. `startNext()` melihat ke
depan (8 job di Otomatis, 1 di Sekuensial) untuk melewati job yang hanya
terhalang batas engine sambil mempertahankan batas global, anggaran memori, dan
job eksklusif sebagai penghalang. Sekuensial non-hemat-memori memakai jendela
hasil 2 agar job berikutnya bisa tumpang tindih dengan finalisasi hasil
sebelumnya; mode hemat memori dan ZIP langsung tetap 1. Job urutan-input
berikutnya dikecualikan dari jendela hasil setelah lompatan lookahead agar tidak
deadlock. Video dan berkas besar tidak pernah tumpang tindih dengan pekerjaan
lain; hasil, laporan, dan entri ZIP tetap sesuai urutan input, `maxFailures`
menghentikan penjadwalan dan menuntaskan pekerjaan aktif, pembatalan menghentikan
engine aktif serta membuang hasil yang belum dikomit, dan mode pemrosesan yang
dipilih disimpan di `localStorage` dengan kunci `meinsert.batchProcessingMode`
(fallback Sekuensial).
`batch-report.js` menyusun laporan JSON/CSV; `batch-zip.js` mengalirkan ZIP ke
disk lewat File System Access API bila tersedia, jika tidak memakai memori
(fflate). Lihat [BATCH-BENCH.md](BATCH-BENCH.md) untuk trade-off terukur.

Field kamera foto (`iso`, `shutter`, `fNumber`, `focalLength`,
`exposureCompensation`, `flash`, `whiteBalance`) dibaca dari EXIF/XMP dan default
**hanya baca**. Field ini berada pada tab **Data gambar** setelah **Tag mentah**,
khusus gambar di editor satu file. Penulisan hanya terjadi setelah dua
konfirmasi pengguna (izinkan mengedit, lalu tetap simpan data buatan). Di batch,
field bertanda `unlockable` tidak dirender sebagai input dan detail menampilkan
seksi ringkasan "Info kamera (hanya baca)". Membuka kunci saja tidak mengubah data;
nilai yang benar-benar diubah mungkin tidak lagi mencerminkan pengambilan foto.
SET kamera dari draf grup maupun `itemPatches` diblokir; operasi penghapusan
metadata tetap tersedia.

Kontrol angka kamera memisahkan satuan dari nilai serta menyediakan preset standar
dan nilai **Kustom** tervalidasi ketat: ISO bulat, bukaan/panjang fokus numerik,
rana pecahan atau detik, serta kompensasi eksposur (EV) bertanda. Kesalahan inline
memblokir simpan. Pilihan **Nilai dari file** mempertahankan nilai bawaan persis,
terpisah dari daftar preset; membuka editor/kunci tidak memilih preset terdekat,
menormalisasi nilai nonstandar, atau mengisi tag kosong/tidak diketahui dengan
default.

Kartu flash menampilkan setiap komponen EXIF Flash melalui kontrol eksplisit:
fired, mode (unknown/on/off/auto), deteksi return
(none/reserved/not-detected/detected), no-function, dan red-eye. Edit komponen
harus mempertahankan bit unknown/reserved bawaan, bukan menyusun ulang kode hanya
dari flag umum. White balance adalah enum EXIF otomatis/manual; kode bawaan yang
tidak umum dipertahankan tanpa pemaksaan nilai. Tag ini tidak dianggap menyimpan
Kelvin atau mengedit warna piksel. MakerNotes asli tetap dipertahankan, bukan
diselaraskan dengan field kamera yang diubah manual; batas preservasi umum per
format tetap berlaku.

### `assets/js/ui/**` — komponen UI bersama

`dom.js`, `icons.js`, `toast.js`, `theme.js`, `form-view.js`, `raw-view.js`,
`result-view.js`, `file-card.js`, `review-dialog.js`, `confirm.js`,
`lightbox.js`, `media-session.js`, `editing-navigation.js`, dan `policy-toc.js`.

Modul shell dan utilitas yang lebih baru:

- `mobile-menu.js` — menu ☰ responsif yang berubah menjadi ✕.
- `action-bar.js` dan `batch-action-bar.js` — action bar ringkas yang dipin dengan
  panel **Opsi**.
- `offline-settings.js` — Hemat / Siap sebagian / Unduh semuanya; gear membuka dan
  menutup panel yang berada di atas blur halaman tipis.
- `format-chips.js` dan `core/format-capabilities.js` — label kapabilitas format
  dengan title hover dan nama grup terlokalisasi.
- `scroll-reveal.js` — animasi masuk saat scroll.
- `clean-metadata.js` — profil privasi.
- `timed-text-editor.js` — editor lirik/subtitle tersinkronisasi: mode audio/video
  berdasarkan ekstensi, pratinjau dua kolom, tampilan karaoke, timestamp per baris,
  kartu tampilan mengambang khusus video dengan latar gelap (tanpa blur; klik di
  luar untuk menutup), tombol utama yang berganti konteks (**Terapkan** /
  **Simpan preferensi**), serta penyimpanan draf yang mati sampai pengguna memilih
  **Simpan draf di perangkat ini**. Mematikannya menghentikan simpan dan pulih;
  **Hapus semua draf** membersihkan draf saat ini dan lama lalu mematikan opsi.

Halaman `about.html` berdiri sendiri, memakai `assets/css/pages/about.css`, dan
bagian dari app shell yang precache. `review-dialog.js` adalah langkah konfirmasi:
menampilkan operasi yang direncanakan, jumlah yang tidak berubah, dan peringatan
risiko sebelum penulisan diizinkan.

### `assets/js/i18n/**` — lokalisasi

`index.js` menyediakan `t()` / state bahasa; `id.js` dan `en.js` adalah kamus
Indonesia dan Inggris. Setiap string UI harus ada di keduanya.

## Alur berkas tunggal

Jalur berkas dari pemilihan hingga unduhan (semuanya di browser):

```mermaid
flowchart LR
    A[Pilih / drop] --> B[Deteksi]
    B --> C[Resolusi adapter]
    C --> D[Baca di Worker]
    D --> E[Edit & rencana]
    E --> F[Tinjau]
    F --> G[Tulis di Worker]
    G --> H[Verifikasi]
    H --> I[Unduh berkas baru]
```

Tiap tahap secara detail:

1. **Pilih / drop** — `editor/editor-file.js#openFile` menolak berkas di atas
   `MAX_FILE_SIZE` (4 GB), lalu memanggil `core/detector.js#detectFile`.
2. **Deteksi** — magic bytes (dengan cross-check ekstensi) menghasilkan
   `{ id, subtype, ext, mime, label, warning? }`.
3. **Resolusi adapter** — `core/registry.js#adapterForDetection` memuat malas
   adapter untuk `detection.id`.
4. **Baca** — `core/worker-client.js#MetadataClient.read` mengirim berkas ke Worker
   engine; `read()` adapter mengembalikan field, tag raw/custom, info, sampul, dan
   peringatan. Adapter audio/video juga bisa mengembalikan `sidecar` (cue
   lirik/subtitle tersinkronisasi). Snapshot dasar dibuat
   (`core/metadata-snapshot.js#createSnapshot`) dan form dirender. Field gambar
   dikelompokkan per bagian; bagian `lokasi` hanya dirender di tab `gps` terpisah
   agar tab Metadata umum tetap ringkas.
5. **Edit & rencana** — pengguna mengubah field, membuka editor teks berwaktu
   (`ui/timed-text-editor.js`, porting dari MEeL — lihat atribusi pihak ketiga),
   atau membuka dialog potong (`ui/media-cut-editor.js`). Dialog potong menyiapkan
   rentang `trim` (`{ start, end, mode }`, detik) di `state.trim` lewat
   `editor/editor-state.js#setTrim`; tidak pernah mendekode byte media dan dicatat
   sebagai perubahan riwayat `trim`. `normalizeTrim()` dari `core/media-cut.js`
   memvalidasi rentang terhadap durasi media dan `CUT_MODES` (`copy`-default aman,
   `precise` bisa transcode). Draf baris autosave ke `localStorage` berdasarkan
   identitas berkas hanya setelah pengguna mengaktifkan simpan draf; draf dihapus
   saat **Terapkan**, sementara **Hapus semua draf** menghapus draf saat ini dan
   lama serta mematikan opsi. Preferensi tampilan tersimpan terpisah di
   `meinsert-timed-text-style-v1`, dan preset metadata yang disimpan bisa memuat
   nilai lokal seperti nama kreator dan hak cipta. Panel preferensi berupa kartu
   ringkas di dalam panel editor: toolbar `+ Baris` / gear / `Tampilkan: Subtitle`
   tetap terlihat di atasnya, dan aksi utama tetap **Simpan preferensi**.
   `ui/change-history.js#mountChangeHistory` membuka panel riwayat perubahan
   (`.history-dialog`) dari kepala editor: menampilkan state saat ini plus entri
   berlabel dari `core/history.js#historyEntries`, terbaru lebih dulu. Rollback
   memanggil `core/history.js#rollbackTo` setelah konfirmasi, lalu menyinkronkan
   action bar dan workspace; rollback itu sendiri bisa dibatalkan.
   `editor/editor-changes.js#collectChanges` mengumpulkan payload termasuk
   `sidecar` dan `trim` yang tertunda, dan
   `core/change-plan.js#buildChangePlan` menghasilkan daftar operasi dan payload
   tulis minimal dengan lampiran peringatan risiko.
6. **Tinjau** — `ui/review-dialog.js#openReviewDialog` menampilkan persis apa yang
   berubah (dan apa yang tidak) serta meminta konfirmasi. Tidak ada yang ditulis
   sebelum pengguna mengonfirmasi.
7. **Tulis di worker** — `editor/editor-save.js#saveMetadata` memanggil
   `MetadataClient.write`; adapter menerapkan `plan.payload` lewat engine-nya dan
   mengembalikan `Blob` baru plus baca-ulang hasilnya sendiri. Bila `state.trim`
   ada, jalur tulis melakukan **operasi potong**: `core/media-cut.js` menyediakan
   `conversionCutOptions()` (copy forced vs precise/boundary-shrink) dan
   `expectedCutDuration()`, sementara MP3 memakai
   `core/mp3-cut.js#sliceMp3Range` untuk menghasilkan hanya frame utuh dalam
   jendela dan menyalin byte ID3v2 apa adanya. Untuk teks berwaktu,
   `mkv.js`/`mp4.js` menambahkan trek WebVTT berisi blok `STYLE` dari
   `core/timed-text.js`, dan memverifikasi kesetaraan paket A/V sebelum melepas
   hasil. Hasil potong yang melewati kebijakan memori diperlakukan seperti
   penulisan besar lain: `warn` bisa ditutup, `block` memerlukan mode hemat memori
   atau pengakuan eksplisit, dan payload worker ditransfer, bukan disalin. Deteksi
   video RAW read-only berhenti di save guard: tidak ada penulisan dikirim dan tidak
   ada blob hasil dibuat.
8. **Verifikasi** — `core/integrity.js#verifyIntegrity` membandingkan snapshot hasil
   terhadap rencana dan baseline asli untuk field, tag custom, tag raw, XMP,
   sampul, struktur, dan bukti payload. Untuk potongan, paket media yang tersimpan
   dicek dengan **bukti rentang** berbatas memori
   (`core/media-cut.js#mediaRangeProof`, `av-range-v1`): ia meng-hash paket encoded
   dalam `[start, end)` beserta durasinya, sehingga penulisan ulang container yang
   mempertahankan sampel terkompresi tetap terverifikasi. Kebijakan memori yang sama
   berlaku untuk buffer verifikasi, dan hasil ditampilkan ke pengguna (`ok`,
   `warning`, atau `failed`).
9. **Unduh** — `editor/editor-save.js#downloadResult` membuat object URL untuk
   berkas **baru**. Berkas asli tidak pernah ditimpa.

Alur batch (`assets/js/batch/`) mengulang langkah 4–8 per berkas lewat
`MetadataClient`, adapter, perencana perubahan, dan engine integritas yang sama,
lalu merakit ZIP dan laporan JSON/CSV alih-alih satu unduhan.

## Service worker / strategi offline

`sw.js` memperlakukan aplikasi sebagai PWA offline-first dengan precache dan
**dua cache independen**:

- **Cache shell** (`CACHE_VERSION`, saat ini `meinsert-v93`) menyimpan app shell
  yang selalu dibutuhkan. **Cache engine** (`ENGINE_VERSION`, saat ini
  `meinsert-engine-v12`) menyimpan engine format opsional yang diunduh sesuai
  permintaan. Pemisahan berarti pembaruan shell tidak pernah membuang engine yang
  sudah dibayar pengguna, dan membersihkan engine opsional tidak pernah menghapus
  aset shell. Kedua penanda dicerminkan oleh `CURRENT_VERSION` dan
  `ENGINE_VERSION` di `assets/js/core/build.js`; worker adalah classic script dan
  tidak bisa mengimpor modul, jadi tes menjaga keduanya tetap sinkron. Halaman juga
  mendeteksi worker basi dengan membandingkan build worker dan build halaman. Ini
  penting di GitHub Pages, tempat `_headers` diabaikan dan `/sw.js` pada
  2026-12-06 masih disajikan dengan `cache-control: max-age=14400` plus cache edge.
- **Install** — precache `SHELL_URLS` (halaman HTML, bundle CSS, semua modul JS,
  termasuk `core/zip-directory.js`, font, ikon, dan Markdown kebijakan) ke cache
  shell. Fetch precache memakai `cache: 'reload'` dan
  `credentials: 'same-origin'`; kegagalan hanya diperingatkan, bukan fatal. Lalu
  `skipWaiting()` mengaktifkan worker baru dengan cepat.
- **Activate** — pertama memigrasi entri opsional dari cache tunggal lama
  (`meinsert-v51`) ke cache engine, melewati apa pun yang sudah ada di shell.
  Upgrade dari `meinsert-engine-v3` ke `v4` sengaja tidak menyalin berkas di
  `/exiftool-wasm/`: payload `.br` mentah diunduh sekali ke cache engine baru dan
  dipakai ulang setelahnya. Terakhir worker menghapus cache `meinsert-*` lama
  kecuali dua cache *aktif*, lalu memanggil `clients.claim()` untuk mengontrol
  halaman saat ini.
- **Migrasi v9 → v10** — `migratePreviousEngineCache` memprioritaskan cache v9,
  menyegarkan `assets/js/formats/image.js` dan `assets/js/engines/exiftool.js`,
  serta memakai ulang WASM/vendor/media yang tidak berubah. Dari v8, adapter
  Office juga disegarkan; aturan refresh versi sebelumnya tetap kumulatif.
  `image.js` tetap di luar `SHELL_URLS`: pemetaan tag kamera editor berada
  pada modul shell `core/camera-controls.js`, dan adapter gambar tetap
  merupakan fitur opsional yang dimuat sesuai kebutuhan. Migrasi tidak
  menyalin adapter gambar lama ke engine v10.
- **Fetch** — hanya request GET; apa pun lintas origin diabaikan. URL shell memakai
  **cache-first terhadap cache shell**; aset lain yang bisa di-cache (pustaka
  vendor, WASM, adapter format) memakai cache-first terhadap cache engine.
  Navigasi memakai **network-first dengan fallback cache shell**: coba jaringan,
  lalu sajikan shell tersimpan (fallback ke `index.html` / `./`), dengan respons
  offline 503 bila tidak ada yang tersimpan. Ini menghindari halaman kosong saat
  Ctrl+R bila jaringan lambat atau tidak ada.
- **Protokol cache opsional** — hanya enam tipe pesan diterima:
  `SKIP_WAITING`, `GET_VERSION`, `CACHE_OPTIONAL`, `CLEAR_OPTIONAL`,
  `OPTIONAL_STATUS`, dan `CANCEL_OPTIONAL`. Lainnya mendapat balasan
  `OPTIONAL_ERROR`. `CACHE_OPTIONAL` memvalidasi `jobId` unik, `ENGINE_VERSION`,
  dan 1–128 URL terhadap `KNOWN_OPTIONAL_URLS` (gabungan persis
  `OFFLINE_FEATURES[*].urls` yang dijaga sinkron oleh tes); URL same-origin
  sembarangan serta URL `blob:`/`data:`/`file:` ditolak.
  `assets/js/ui/offline-settings.js` mengirim versi engine yang sama, sehingga
  pembaruan shell di tengah unduhan tidak membatalkannya karena beda versi.
- **Pemakaian ulang cache opsional** — sebelum request jaringan apa pun, worker
  mencari URL di cache engine. Entri dipakai ulang hanya bila respons `ok` dan
  membawa `X-MeInsert-Engine-Version: <ENGINE_VERSION>`; jika tidak, URL di-fetch
  ulang dan diganti. `Map<url, Promise>` menduplikasi fetch bersamaan untuk URL
  yang sama, `AbortController` per job menerapkan cancel, dan entri dengan
  `Content-Length` dinyatakan lebih dari 96 MiB ditolak. Balasan progres menyertakan
  `bytes`/`totalBytes` saat panjang diketahui; respons `!ok` tidak pernah di-cache.
  Pemasangan kedua atas aset yang tidak berubah karena itu mentransfer nol byte.
- **State UI** — panel pengaturan melacak `queued`, `downloading`, `cached`,
  `failed`, dan `cancelled` per `jobId`. Pesan dari job lain (termasuk sesi dialog
  sebelumnya atau setelah `pagehide`) diabaikan. Tidak ada batas total 30 detik:
  hanya timer inaktivitas 60 detik yang direset oleh setiap pesan progres
  entri/byte yang menghentikan job macet. Kontrol retry dan cancel tersedia untuk
  state terminal.
- **Probe versi** — pesan `GET_VERSION` dibalas dengan `VERSION`, `CACHE_VERSION`
  shell saat ini, dan `engineVersion` saat ini.
  `core/pwa.js#probeActiveWorker` membandingkan `version` dengan
  `CURRENT_VERSION` (`core/build.js`) dan memicu pembaruan + reload aman bila
  berbeda. Registrasi memakai `updateViaCache: 'none'` agar browser selalu
  merevalidasi `sw.js`; `reload-guard.js` mencegah reload saat pemrosesan.
- Pustaka vendor dan ExifTool WASM **tidak** ada di precache shell; keduanya
  diambil pada pemakaian pertama ke cache engine, atau disimpan di sana oleh UI
  unduhan opsional.

`SHARED_SHELL_URLS` di `core/format-capabilities.js` mencatat sekumpulan kecil
modul (RPC worker, `errors`, `tag-utils`, `image-utils`, `integrity-rules`) yang
diimpor setiap engine opsional saat startup. `tests/unit/offline-manifest.test.js`
menelusuri graf impor **statik dan dinamis** dari setiap entry fitur — termasuk
`import('...')` dengan dua gaya tanda kutip, re-export, dan `new Worker(new URL(...))`
— serta memastikan penutupannya tercakup oleh himpunan bersama itu atau `urls`
fitur itu sendiri, bahwa setiap URL ada di disk, dan bahwa aset vendor/WASM tidak
bocor ke shell. Aset yang hanya dicapai saat runtime lewat `fetch()` atau URL
komputasi (ID3 writer, `engines/exiftool.js`, ExifTool WASM) dideklarasikan
eksplisit; tes gagal bila dependensi yang dideklarasikan dihapus dari daftar URL,
dan graf in-memory memverifikasi impor dinamis bersarang diikuti secara transitif.
Inilah sebabnya `browser-id3-writer.mjs` masuk fitur audio, `engines/exiftool.js`
dan `mediabunny.mjs` masuk fitur image/video, serta `office-xml.js` /
`office-package.js` masuk fitur office dan shell.

Naikkan `CACHE_VERSION` (`sw.js`) dan `CURRENT_VERSION`
(`assets/js/core/build.js`) bersama-sama bila *isi* aset shell yang sudah
tercache berubah; naikkan `ENGINE_VERSION` bila aset engine opsional berubah.
