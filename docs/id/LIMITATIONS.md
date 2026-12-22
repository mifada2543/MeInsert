<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Keterbatasan dan kehilangan yang diketahui

[English](../en/LIMITATIONS.md)

> **Singkatnya:** MeInsert memverifikasi setiap penulisan, tetapi tidak bisa
> menjanjikan bahwa semua tag, tanda tangan, atau fitur container yang tidak
> didukung tetap utuh. Laporan integritas yang ditampilkan setelah menyimpan
> adalah hasil resmi untuk tiap berkas.

## Daftar isi

- [Batas global](#batas-global)
- [Teks berwaktu (lirik & subtitle)](#teks-berwaktu-lirik--subtitle)
- [Potong audio/video](#potong-audiovideo)
- [Catatan khusus format](#catatan-khusus-format)
- [Catatan batch](#catatan-batch)
- [Temuan harness kompatibilitas (konteks)](#temuan-harness-kompatibilitas-konteks)
- [MeInsert 2.0](#meinsert-20)

MeInsert menulis ulang metadata secara lokal dan memverifikasi hasilnya, tetapi
beberapa data tidak bisa dijaga. Halaman ini mengumpulkan catatan dari bagian
"Keterbatasan" di [`README.md`](../../README.md) /
[`README-en.md`](../../README-en.md) serta temuan harness berkas nyata
(`tests/compat/README.md`). Ini observasi terbatas dari matriks fixture, bukan
jaminan untuk setiap kombinasi berkas, codec, chapter, atau tag.

## Batas global

- **Data kamera foto** — ISO, kecepatan rana, bukaan lensa, panjang fokus,
  kompensasi eksposur, flash, dan white balance default hanya baca. Hanya editor
  satu file, pada tab **Data gambar** setelah **Tag mentah** (khusus gambar),
  yang dapat membuka edit setelah konfirmasi dan meminta konfirmasi
  lagi sebelum menyimpan perubahan. Membuka kunci saja tidak mengubah nilai.
  Nilai yang ditulis manual mungkin tidak lagi mencerminkan pengambilan foto;
  hasil edit bukan bukti keaslian. Batch tidak menyediakan SET untuk field ini,
  termasuk lewat preset atau draf per-file; pembersihan/penghapusan metadata
  tetap tersedia. Ringkasan kamera hanya muncul bila ada nilai yang terbaca.
  Penulisan ISO dibatasi 1–65535; kode Flash XMP dibatasi 0–127 karena struktur
  tersebut merepresentasikan tujuh bit. Nilai tidak valid/tidak didukung ditolak,
  bukan dikoreksi diam-diam. MakerNotes asli tidak ditulis ulang mengikuti edit manual.
- **Kontrol kamera dan nilai bawaan** — preset standar adalah kemudahan, bukan
  daftar seluruh pengaturan pengambilan foto yang valid. **Nilai dari file**
  mempertahankan nilai nonstandar apa adanya; membuka kunci tanpa edit tidak
  menciptakan tag kosong/tidak diketahui. **Kustom** menerima angka ketat untuk
  ISO, bukaan, rana pecahan/detik, panjang fokus, dan EV bertanda, dengan satuan
  terpisah dari input. Huruf atau input salah format memunculkan kesalahan inline
  dan memblokir simpan, bukan diganti diam-diam dengan preset.
  Flash bukan sekadar sakelar on/off: kartunya menampilkan fired, mode
  (unknown/on/off/auto), deteksi return (none/reserved/not-detected/detected),
  no-function, dan red-eye melalui pilihan eksplisit. Bit unknown/reserved pada
  kode EXIF bawaan harus tetap utuh kecuali diedit secara eksplisit; mempertahankan
  nilai sumber bukan izin menulis kode Flash XMP baru yang tidak didukung.
  White balance hanya menjelaskan enum otomatis/manual pada tag; kode sumber yang
  tidak umum dipertahankan tanpa pemaksaan nilai. Kontrol ini tidak menyediakan
  suhu Kelvin yang tidak dilaporkan dan tidak mengubah warna piksel. MakerNotes
  asli dipertahankan, bukan disesuaikan dengan pengaturan manual, dengan batas
  format yang dijelaskan di bawah.
- **Ukuran berkas** — maksimal 4 GB per berkas. Berkas lebih besar ditolak
  sebelum dibaca (`assets/js/editor/editor-state.js#MAX_FILE_SIZE`, dicek di
  `editor/editor-file.js`).
- **Memori** — puncak memori hanya *diestimasi* (browser tidak memberi angka
  pasti). `assets/js/core/memory-estimate.js` memberi peringatan sekitar 350 MB
  dan memblokir sekitar 900 MB estimasi puncak. Estimasi dihitung dari input +
  output yang ditahan + byte sampul, faktor salinan, dan overhead engine tetap;
  engine WASM berjalan di worker, tetap hangat antara pemindaian dan penerapan
  batch, mendaur ulang lane setelah pekerjaan terbatas (52 permintaan atau
  128 MiB), dan dibebaskan setelah penerapan batch, setelah ~8 menit idle, dan
  saat halaman ditutup. Pemakaian nyata bergantung browser dan perangkat.
  Flag `?mem=1` mencatat payload pesan/hasil worker terbesar agar estimasi bisa
  memakai puncak teramati; flag ini tidak mengubah pemrosesan. Buffer payload ke
  worker ditransfer, bukan disalin dua kali. Dialog tinjau batch menyarankan mode
  hemat memori otomatis saat puncak memasuki band peringatan/blokir. Klasifikasi
  `block` kini ditegakkan di semua jalur simpan: pemrosesan dinonaktifkan sampai
  mode hemat memori (batch) atau pengakuan risiko eksplisit (single) dipilih;
  quick-save tidak bisa melewatinya. `warn` tetap peringatan yang bisa ditutup.
  Estimasi ukuran payload bukan pengukuran heap JS atau RSS browser.
- **Lingkup kehilangan** — hanya perubahan field yang diminta yang ditulis. Ini
  bukan janji bahwa semua tag tak didukung tetap ada; periksa temuan integritas
  setelah tiap penulisan. Hasil `failed` ditandai ke pengguna.
- **Preferensi lokal** — tema, bahasa, quick save, dan konfirmasi kebijakan sekali
  (`meinsert.policyAck`, berlaku 30 hari) hanya ada di `localStorage` browser ini.
  Tidak pernah diunggah, dan menghapus data situs mengulangnya (notifikasi muncul
  lagi).
- **Riwayat perubahan** — panel riwayat bisa mengembalikan editor ke entri
  sebelumnya, dan pengembalian itu sendiri bisa dibatalkan dengan **Undo**
  (Ctrl+Z). Riwayat hanya ada di sesi editor saat ini: memuat ulang halaman atau
  membuka berkas lain menghapusnya, dan tidak pernah berisi berkas yang sudah
  disimpan.

## Teks berwaktu (lirik & subtitle)

- Lirik dan subtitle disisipkan **di dalam container**, tidak dibakar ke piksel
  video. File sedikit membesar; selisihnya ditampilkan di dialog tinjau sebelum
  menyimpan.
- **MP3** memakai ID3v2 `SYLT` (stamp millidetik). Frame `SYLT` yang sudah ada
  dipertahankan saat Anda mengedit field lain.
- **FLAC / OGG / Opus** menyimpan lirik berwaktu sebagai komentar Vorbis `LYRICS`
  dengan sintaks LRC; field lirik teks dan trek berwaktu tetap sinkron.
- **MP4 / M4A** menyimpan lirik polos di `©lyr` dan menaruh cue WebVTT di trek
  subtitle `wvtt`. `<video>` native browser tidak merender `wvtt`; pakai pemutar
  yang mendukung WebVTT di MP4, atau ekspor sidecar `.vtt`.
- **MKV / WebM** menaruh cue WebVTT di trek subtitle `S_TEXT/WEBVTT`. Engine
  menyalin paket A/V yang sudah ada tanpa encode ulang dan memverifikasi hash-nya
  sebelum hasil dilepas.
- Engine tidak bisa membaca kembali cue dari trek subtitle tertanam (mediabunny
  hanya mendemux video/audio). Saat dimuat ulang, field lirik dipulihkan dari
  `LYRICS`, tetapi cue subtitle harus diimpor ulang dari berkas `.vtt`.
- Hanya satu bahasa per trek yang didukung di versi ini.
- Warna teks, warna/opasitas latar, ukuran, tebal/bayangan, posisi, dan alignment
  bisa diubah di panel **Tampilan teks**, yang hanya ditawarkan untuk subtitle
  video: lirik LRC tidak membawa format warna/latar. Semua diterapkan persis ke
  pratinjau editor dan berkas `.vtt` hasil ekspor. Blok `STYLE` dan pengaturan cue
  yang sama ditulis ke trek WebVTT tertanam, tetapi dukungan pemutar berbeda:
  pemutar MKV/WebVTT seperti mpv/VLC biasanya mengikuti, sedangkan `wvtt` MP4 dan
  pemutar native browser bisa mengabaikan warna/latar. Pengaturan posisi/alignment
  paling luas didukung.
- Preferensi tampilan disimpan di `localStorage` terpisah dari draf baris. Draf
  dihapus saat Anda menekan **Terapkan**. Kartu preferensi dibuat ringkas dan
  toolbar `+ Baris` / gear / `Tampilkan: Subtitle` tetap terlihat; kartu berada di
  panel editor kanan, bukan dialog terpusat terpisah.

## Potong audio/video

Dialog potong menyiapkan rentang `{ start, end, mode }` di state editor; pemotongan
terjadi saat menyimpan. Hasil diverifikasi oleh laporan integritas yang menjadi
acuan tiap berkas. Catatan yang diketahui:

- **Batas keyframe (mode copy)** — copy adalah stream-copy bila container
  mengizinkan dan tidak encode ulang secara default. Titik potong bisa bergeser
  ke batas keyframe/paket terdekat, jadi rentang yang tersimpan bisa sedikit
  berbeda dari permintaan; `conversionCutOptions()` memakai
  `boundaryPolicy: 'shrink'` agar tidak melewati akhir yang diminta.
- **Transcode (mode precise)** — precise meminta batas persis dan bisa
  melakukan transcode. Kualitas, bitrate, waktu encode, dan ukuran bisa berubah;
  beberapa kombinasi codec/container ditolak daripada dirusak diam-diam.
- **Chapter dan attachment** — trek chapter, attachment, dan struktur non-A/V
  umumnya tidak ikut saat remux stream-copy MKV/WebM/MP4; frame chapter MP3
  (`CHAP`/`CTOC`) juga perlu perhatian sama.
- **Xing/TLEN/CHAP/CTOC** — pemotongan frame MP3 menyalin byte ID3v2 apa adanya,
  tetapi header Xing/Info frame pertama dibuang bila potongan tidak mulai dari
  nol (header itu menggambarkan stream penuh semula). Nilai `TLEN` dan entri
  chapter/table-of-contents bisa jadi basi dan sebaiknya dibaca ulang setelah
  menyimpan.
- **Memori** — engine potong menahan paket encoded terpilih dan blob hasil di
  memori. Berkas audio/video besar bisa melewati band peringatan (~350 MB) atau
  blokir (~900 MB). Puncak diestimasi, bukan diukur; kebijakan `warn`/`block`
  sama seperti penulisan lain (mode hemat memori untuk batch, pengakuan risiko
  eksplisit untuk single). Payload worker ditransfer, bukan diduplikasi.
- **Offline** — pemotongan butuh aset engine opsional. Saat offline, aksi diblokir
  dengan toast sampai paket yang benar diunduh di Pengaturan → Penyimpanan &
  Offline. MP3/FLAC/OGG/MKV memakai paket `audio`, keluarga MP4 (MP4/M4V/M4A/MOV)
  memakai paket `image` karena engine MP4/ExifTool dibundel di sana — meski berkas
  diklasifikasikan sebagai audio.

## Catatan khusus format

### Mesin metadata gambar

- Engine hanya hadir sebagai **payload Brotli mentah (`.br`)** (3.638.320 byte);
  tidak ada fallback gzip. Host menyajikan `.br` apa adanya sebagai
  `application/wasm` tanpa perlu `Content-Encoding: br` atau
  `Vary: Accept-Encoding`, sehingga byte terkompresi yang sama tersimpan di mana
  pun.
- Browser tanpa dekoder Brotli native memakai dekoder JavaScript bawaan ~91 KB.
  SHA-256 byte terkompresi dicek sebelum dekompresi, lalu panjang WASM hasil
  dekompresi dan SHA-256-nya dicek setelahnya.
- Paket offline gambar 4.822.717 byte; semua fitur opsional bersamaan 5.568.585
  byte offline. Estimasi ini mengikuti aset vendor di disk.
- ExifTool bawaan menyimpan tag EXIF, XMP, IPTC, koordinat GPS, MakerNotes, dan
  modul untuk RAW diam, HEIF, dan video RAW yang didukung. Database dan prosesor
  reverse-geocoding opsional tidak disertakan. Koordinat dan penyuntingan tag GPS
  tetap tersedia; pencarian kota/wilayah otomatis dari koordinat berada di luar
  build engine gambar ini.
- Build menghilangkan parser untuk format di luar cakupan dan format yang ditangani
  engine MeInsert lain. Beberapa format tersemat bisa menampilkan lebih sedikit
  tag mentah daripada rilis ExifTool desktop standar. Lihat daftar modul eksplisit
  di `scripts/optimize-exiftool.mjs`.
- Penyuntingan gambar standar dan pembersihan selektif tetap memakai namespace tag
  ExifTool dan verifikasi baca-ulang. Membuka gambar yang didukung untuk inspeksi
  penuh memuat engine sesuai permintaan. Rilis ini tidak menambahkan writer
  metadata gambar JavaScript native terpisah.
- Pembungkus ExifTool bawaan memakai ulang satu instance WASM/Perl per worker,
  tetapi setiap panggilan `parseMetadata`/`writeMetadata` mereset interpreter dan
  menjalankan `/exiftool` untuk satu berkas. Edit JPEG melakukan baca scan, tulis,
  dan baca verifikasi (tiga panggilan). Profiling lokal pada 2026-12-22 mengukur
  sekitar 0,17–0,19 dtk per baca hangat, 0,37–0,49 dtk per tulis, dan 0,15–0,17
  dtk untuk baca verifikasi (~0,74 dtk total per JPEG), dibanding sekitar 0,02
  dtk per PDF lewat engine JavaScript `pdf-lib`. API publik tidak menyediakan
  eksekusi banyak berkas; memproses beberapa berkas dalam satu panggilan
  memerlukan perubahan API engine/vendor.

### HEIC/HEIF

- **Hanya penulisan tag XMP yang diminta** (termasuk `XMP-exif` GPS). ExifTool
  bisa tetap menulis ulang struktur container; pelestarian byte piksel **tidak
  dibuktikan** untuk setiap varian HEIF. Pembaca yang hanya EXIF mungkin tidak
  menampilkan field ini. Tag yang tidak didukung tidak dijamin tetap ada.
- Pratinjau berupa **placeholder**: browser tidak mendekode HEIC/HEIF secara
  native. Pratinjau hanya mengidentifikasi jenis berkas, bukan render foto.
- Hasil dibaca ulang dan diverifikasi seperti berkas gambar lain, tetapi jalur
  XMP best-effort melaporkan temuan yang sebaiknya Anda tinjau sebelum mengunduh.

### Gambar RAW

- Subtipe RAW diam yang didukung: DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF.
- **Kebijakan tag XMP-only, best-effort**: MeInsert hanya meminta penulisan
  `XMP-*`; operasi custom/raw non-XMP ditolak, bukan dinyatakan berhasil. Engine
  ExifTool bisa tetap mengemas ulang byte container. Pelestarian data sensor RAW,
  maker note, dan offset gambar **tidak dibuktikan secara independen lintas format
  ini**, dan pembaca yang hanya EXIF mungkin tidak menampilkan field yang diedit.
- RAW berbasis TIFF yang subtipenya tidak dikenali dari signature header disimpulkan
  dari nama berkas **dengan peringatan eksplisit**; TIFF polos yang diganti nama
  `.nef` tidak dianggap teridentifikasi positif sebagai RAW Nikon. Verifikasi
  format asal sebelum menulis.
- Pratinjau berupa **placeholder** karena tidak ada dekoder raw di browser.
  Pratinjau tidak mewakili gambar sebenarnya.
- **Chapter dan offset:** CinemaDNG di dalam MOV/MKV tidak ditangani di sini.
  Berkas itu tetap memakai adapter `mp4`/`mkv` dan mewarisi catatan chapter serta
  offset adapter container tersebut.

### Video RAW

- Subtipe yang didukung: BRAW, R3D, ARRIRAW.
- **Read-only**: metadata bisa diperiksa, tetapi tidak ada jalur tulis. **Save
  guard** menolak semua upaya ekspor atau penimpaan, sehingga berkas asli tidak
  pernah disentuh.
- Pratinjau berupa **placeholder**; frame raw terkompresi tidak didekode atau
  dirender.
- **Chapter dan offset:** container ini bisa membawa metadata timecode, chapter,
  atau byte-offset yang bisa dibaca MeInsert tetapi tidak bisa dijaga atau ditulis
  ulang. Anggap tampilan baca sebagai parsial, bukan peta lengkap berkas.

### MP3

- Tag ID3v2.3/v2.4 ditambal secara bedah (`core/id3-passthrough.js`): frame yang
  tidak diedit disalin byte-per-byte, termasuk frame unknown/biner seperti `PRIV`,
  `CHAP`, dan `CTOC`. Penyuntingan sadar operasi: mengubah `TIT2` hanya menulis
  `TIT2`, sehingga frame `COMM`, `APIC`, dan `TXXX` yang tidak terkait tidak pernah
  dibangun ulang. Instansi ganda dibedakan lewat deskripsi/bahasa (`COMM`, `USLT`,
  `TXXX`) atau MIME/tipe/deskripsi (`APIC`); menyunting atau menghapus sampul/komentar
  hanya menyasar instansi utama dan mempertahankan sisanya.
- Tag ID3v2.2 dan tag rusak tidak bisa ditambal aman; MeInsert beralih ke penulisan
  ulang tag penuh dan memberi peringatan bahwa frame unknown bisa hilang.

### MKV / WebM

- Chapter dan attachment umumnya tidak ikut saat remux stream-copy.
- Penulisan ditolak bila jumlah trek atau timing paket tidak bisa dijaga (beberapa
  input audio, video dengan durasi variabel, dan timestamp di luar kemampuan muxer
  saat ini).
- Mediabunny 1.65 menghilangkan `DefaultDuration` pada jalur salinan Matroska.
  Aplikasi memulihkan nilai default konstan positif hanya setelah memindai
  timestamp yang sejajar grid, lalu memverifikasi ulang timing paket.
- Kasus off-grid, timing variabel, dan sebagian audio-only/audio+video AAC ditolak
  aman daripada di-remux.

### PDF

- PDF terenkripsi tidak didukung.
- **Menyunting PDF bertanda tangan digital membatalkan tanda tangannya**: byte CMS
  `Contents` tetap ada, tetapi rentang byte yang ditandatangani berubah. Harness
  melaporkannya eksplisit sebagai `INVALIDATED`; sel invariants hijau berarti
  asersi peringatan/pelestarian lolos, bukan bahwa validitas tetap terjaga.
- XMP yang rusak atau tidak lazim ditulis ulang dengan peringatan, dan properti
  asing bisa hilang dalam kasus itu.

### Office (OOXML / ODF)

- **Subtipe didukung:** `docx`, `xlsx`, `pptx`, `.docm`, `.xlsm`, `.pptm` (OOXML)
  dan `odt`, `ods`, `odp` (ODF). Hanya subtipe berbasis ZIP ini yang didukung.
- **Kemasan ODF:** entri `mimetype` harus tetap menjadi **entri ZIP pertama** dan
  **tanpa kompresi (stored)**; ini ditegaskan oleh suite pelestarian.
- **Berkas bertanda tangan:** menyunting dokumen Office bertanda tangan digital
  **membatalkan tanda tangannya**. Peringatan muncul di tinjau, tetapi pengguna
  tetap bisa menulis dengan sengaja.
- **Makro:** berkas bermakro (`.docm`, `.xlsm`, `.pptm`) mempertahankan bagian makro
  secara best-effort. Menjalankan makro menjadi tanggung jawab pembaca dan tidak
  pernah dieksekusi MeInsert.
- **Input ditolak:** berkas Office terenkripsi dan format biner lama (`.doc`,
  `.xls`, `.ppt`).
- **Validasi sebelum baca/tulis:** MeInsert memvalidasi semantik paket. Content types
  OOXML, relationships root, dan bagian dokumen utama yang diresolusi dari
  relationship-nya harus sepakat (namespace Transitional dan Strict dikenali);
  ODF memvalidasi manifest, `mimetype`, dan `content.xml`. Ini **validasi struktur
  dan XML, bukan kepatuhan skema Office penuh** — sebuah paket bisa tetap gagal
  dibuka di versi Office tertentu karena hal yang tidak dimodelkan MeInsert.
- **Penanganan namespace:** XML metadata diurai sadar namespace, sehingga prefiks
  valid apa pun dan default namespace bekerja tanpa membuat prefiks tak terikat.
- **Inspektor raw:** `rawFull` Office menampilkan struktur paket, relationships,
  dan inventaris entri untuk inspeksi read-only. Ini bukan paritas ExifTool penuh,
  dan baris struktural tidak bisa diedit atau dihapus selektif. Hanya metadata
  yang didukung yang bisa ditulis; MeInsert bukan editor konten dokumen.
- **Lingkup tulis:** penulisan hanya mengubah bagian metadata
  (`docProps/core.xml`, `docProps/app.xml`, `meta.xml`, `docProps/custom.xml`).
  Pemeriksaan SHA-256 entri ZIP memastikan setiap entri lain identik byte, dan
  kegagalan ditampilkan sebagai hasil integritas `failed`.

### Pratinjau Office

- Kartu yang ditampilkan untuk berkas Office adalah ringkasan metadata yang sudah
  dibaca (judul, kreator, jumlah yang tersedia, status tanda tangan/makro), plus
  kutipan teks terbatas opsional (hingga ~280 karakter dari paragraf pertama,
  nama sheet, atau slide pertama).
- Kartu ini sengaja **bukan** render penuh halaman dokumen; gunakan pembaca dokumen
  bila perlu memeriksa isinya.

### Deteksi ZIP dan batas dekompresi

- Deteksi tidak pernah memuat berkas Office utuh: hanya membaca ekor EOCD
  (≤65.557 byte), central directory (≤8 MiB) plus jendela awal kecil, dan entri
  lokal `mimetype` yang tersimpan.
- Saat inspeksi hanya bagian metadata/pratinjau yang diketahui yang didekompresi,
  masing-masing dibatasi 2 MiB. Bagian pratinjau lebih besar dilaporkan sebagai
  temuan dengan data kosong, bukan error, dan entri media/lain tidak pernah
  didekompresi.
- Ditolak: nama duplikat (setelah normalisasi `./`, `\`, dan percent-decode),
  path traversal/absolut, rentang lokal/central yang tumpang tindih, jumlah EOCD
  tidak konsisten, serta deflate/CRC rusak.
- Arsip ZIP64 tidak diklasifikasikan saat deteksi dan tidak bisa ditulis.

### PNG / WebP

- Field kamera ditulis sebagai XMP (`XMP-tiff:Make/Model`, `XMP-aux:Lens`,
  `XMP-exif:DateTimeOriginal`), bukan EXIF biner; pembaca yang hanya EXIF mungkin
  tidak menampilkannya.

### Ogg

- Hanya Vorbis dan Opus yang didukung; FLAC-in-Ogg dan Speex ditolak saat baca
  maupun tulis.
- Tidak semua pemutar menampilkan sampul Ogg/Opus.
- String `vendor` Ogg bisa ditulis ulang oleh Mediabunny
  (`ENGINE_VENDOR_CHANGED`), peringatan eksplisit yang terbatas pada tanda tangan
  format/tag/engine itu; hilangnya tag `ENCODER` tetap gagal.
- Bila komentar Vorbis muat dalam satu halaman Ogg depan, penulisan hanya menambal
  halaman itu lewat `Blob.slice()`, bukan memuat berkas utuh. Komentar multi-halaman,
  stream berantai, dan halaman rusak beralih ke remux penuh dengan peringatan
  eksplisit; hasil tetap dibaca ulang dan diverifikasi sebelum diunduh.

### Metadata gambar FLAC / Ogg

- Blok/komentar gambar native dipertahankan, bukan dibangun ulang, tetapi yang
  terverifikasi adalah matriks fixture yang lebih luas (beberapa tipe gambar,
  deskripsi Unicode, dimensi/depth/warna, sampul belakang); ini tidak menyeluruh
  untuk semua encoder.

### Deteksi MP4 / M4A / MOV

- Audio vs video diputus dari box trek container (`hdlr`: `soun` vs `vide`), bukan
  dari ekstensi atau brand `ftyp` saja; `.m4a` yang berisi trek video dilaporkan
  sebagai video dengan peringatan ketidaksesuaian ekstensi.
- Deteksi membaca 128 byte pertama untuk brand, dan hanya bila `moov` tidak ada
  membaca maksimal 2 MiB dari akhir berkas. Bila `moov` di luar jendela itu,
  deteksi jatuh ke petunjuk brand/ekstensi, jadi tata letak tidak lazim bisa tetap
  diklasifikasikan berdasarkan brand.
- Brand `qt  ` (MOV) mempertahankan konvensi historis `video/quicktime` dan tidak
  dipindai treknya, sehingga MOV audio-only tetap ditampilkan sebagai video.
- Label codec pada kartu berkas berasal dari entri sampel `stsd` pertama: AAC,
  ALAC, H.264, HEVC, AV1, Opus, VP9, AC-3/E-AC-3, dengan fourcc mentah untuk
  sisanya.

### Sampul MP4 / M4A / MOV

- Atom `covr` hanya menerima JPEG/PNG; WebP, GIF, dan BMP ditolak oleh kebijakan
  pemilih sampul. Untuk WebP, ExifTool menulis tipe data yang tidak dikenali
  (tipe 1, bukan tipe gambar), sehingga pemutar tidak menampilkannya meski
  byte-nya tersimpan.
- Berkas lama yang tipe sampulnya tidak dikenali Mediabunny tetap bisa dibaca
  lewat ExifTool dan memunculkan peringatan; ganti sampul dengan JPEG atau PNG
  agar tampil.
- Sampul ditulis sebagai biner lewat sintaks `-Tag<=file` ExifTool (jembatan WASM
  menulis nilai biner sebagai file). Pembacaan ulang mengutamakan Mediabunny dan
  beralih ke keluaran `-b` ExifTool bila tipe `covr` tidak dikenali.

### Cermin tag MP4 / M4A / MOV

- Menulis sebuah field dapat mengisi tag iTunes `ItemList` sekaligus cermin
  XMP-nya (misalnya `ItemList:Artist` dan `XMP-tiff:Artist`). Adapter
  mendeklarasikan cermin tersebut sebagai tag native, sehingga laporan
  integritas memperlakukannya sebagai target yang direncanakan, bukan metadata
  baru.
- Penanda milik ExifTool seperti `XMP-x:XMPToolkit` dan `QuickTime:HandlerType`
  diklasifikasikan sebagai tag yang dihasilkan dan tidak dilaporkan sebagai tag
  pengguna yang hilang atau bertambah.

### Sampul (umum)

- JPEG/PNG/WebP hingga 10 MB untuk semua format; GIF/BMP hingga 10 MB hanya untuk
  MP3/FLAC/OGG/MKV (bukan `covr` MP4).
- Beberapa pemutar tidak menampilkan sampul Ogg/Opus.

## Catatan batch

- Keluaran ZIP mengalir ke disk lewat File System Access API bila didukung
  (Chrome/Edge), dengan fallback in-memory di tempat lain. Batas: 10 video
  (≤1 jam tiap, ≤2 GB total), 20 audio (≤30 menit tiap, ≤1 GB total), atau 50
  gambar/PDF (≤1 GB total). Berkas dengan durasi tak terbaca dikunci.
- Berkas `.m4a` yang diklasifikasikan audio masuk kuota 20 berkas/30 menit audio;
  `.m4a` yang benar-benar berisi trek video masuk kuota 10 berkas/60 menit video.
- Hasil batch dengan integritas `failed` atau `unverified` perlu tinjauan. Dalam
  alur ZIP reguler, penyertaan memerlukan pilihan eksplisit di detail berkas.
- Field umum dipetakan lintas grup format; field yang tidak diekspos format tujuan
  dilewati. Tag custom tetap per grup format.
- **Mode pemrosesan** — **Sekuensial** adalah default. **Otomatis** opt-in dan
  menjadwalkan format ringan dalam anggaran memori berbobot (default 256 MiB)
  serta batas lane per engine; video dan berkas ≥64 MiB tetap eksklusif, dan
  mode hemat memori atau ZIP langsung memaksa eksekusi sekuensial. Finalisasi,
  laporan, dan entri ZIP tetap mengikuti urutan input. `maxFailures` menghentikan
  penjadwalan baru dan menuntaskan pekerjaan aktif; pembatalan menghentikan
  engine aktif dan membuang output yang belum dikomit. Dalam benchmark
  2026-12-22, lookahead Auto tidak meningkatkan skenario Lookahead 48 berkas:
  satu run penuh +1,9% lebih lambat dan median tiga run +14,1% lebih lambat
  daripada v2.2.5. Sinyal tekanan memori masih berupa estimasi internal
  penjadwal, biaya job masih didominasi overhead engine tetap 32 MiB, dan
  `engineOrder()` masih mempertahankan urutan input. Lihat
  [BATCH-BENCH.md](BATCH-BENCH.md) untuk batas terukur: benchmark hanya
  mengambil sampel heap JS thread utama, bukan RSS/WASM worker.

## Temuan harness kompatibilitas (konteks)

Harness (`tests/compat/README.md`, terakhir diverifikasi 2026-11-15) menjalankan
38 kasus dalam 19 job terisolasi memakai berkas nyata, Worker/WASM nyata, dan
engine integritas produksi — tanpa mock engine atau worker. Perilaku yang
terverifikasi:

- **Strip TIFF / offset MP4** — `MEDIA_RELOCATED` hanya diberikan bila bukti
  payload SHA-256 berbatas memori cocok; pengecekan piksel/paket independen juga
  dilakukan. BigTIFF dan struktur tak didukung tidak mendapat pengecualian.
- **Metadata gambar Vorbis** — komentar gambar native lengkap dipertahankan;
  regenerasi dimensi/tipe yang merugikan dihindari.
- **Judul MOV UserData** — diperlakukan sebagai alias judul, hanya diizinkan untuk
  operasi judul yang memang direncanakan.
- **Durasi MKV** — dipertahankan hanya untuk `DefaultDuration` paket konstan yang
  terbukti dengan timestamp sejajar grid; selain itu ditangani dengan penolakan
  aman.
- Matriks ini **bukan bukti** untuk semua berkas/codec/chapter/tag asing/kombinasi
  field, dan tidak ada daftar pengecualian kegagalan yang diharapkan.

## MeInsert 2.0

- **ZIP batch langsung** memerlukan Save File Picker browser. Mode ini menyimpan
  hasil terverifikasi satu per satu dan mengecualikan hasil gagal atau tak
  terverifikasi. Membatalkan batch sebelum finalisasi membatalkan arsipnya.
  Penyuntingan tetap butuh memori untuk berkas aktif dan tidak menaikkan batas
  ukuran berkas yang ada.
- **Preset** tersimpan di penyimpanan lokal browser. Single menyimpan field
  terstruktur yang sudah diedit dan tidak kosong. Batch menyimpan draf efektif
  dari berkas pertama yang dipilih dan memenuhi syarat. Impor/ekspor JSON manual
  dan bisa memuat nilai sensitif.
- **Regex** berjalan di worker sekali pakai dengan batas waktu. Hasilnya disiapkan
  sebagai draf dan muncul di tinjauan batch biasa sebelum berkas apa pun ditulis.
  Padding trek berlaku untuk field teks seperti ID3; field Vorbis tetap numerik.
- **Diff tag raw** mencakup tag yang dilaporkan adapter setelah baca-ulang,
  termasuk nilai berulang. Ekspor JSON bisa memuat nilai tag sensitif.
- **SVG** mendukung judul, deskripsi, serta field creator dan rights RDF Dublin
  Core sederhana ber-UTF-8. Markup vektor tidak dirender atau dijalankan di
  MeInsert. Skrip dan referensi eksternal yang sudah ada tetap ada di hasil, jadi
  perlakukan seperti berkas asli di luar MeInsert.
- **EPUB** mendukung satu rendition dengan entri OCF `mimetype` pertama yang valid
  dan tersimpan. Hanya metadata OPF yang diedit. Buku bertanda tangan dan
  multi-rendition bersifat read-only. Metadata yang wajib atau direferensikan tidak
  bisa dihapus.
- **AVIF** mendukung metadata XMP gambar diam dengan pelestarian container
  best-effort. Sekuens AVIF tidak didukung.
- **Aproksimasi GPS** saat ini menarget JPEG dengan koordinat yang bisa dibaca.
  Sebuah titik bisa melintasi batas administrasi. Metadata dan isi gambar lain
  tetap bisa mengungkap lokasi. Pakai penghapusan GPS bila tidak menginginkan
  koordinat.
- **Pekerjaan rilis yang tersisa** mencakup verifikasi I/O streaming MP4/MOV/MKV
  end-to-end di atas 4 GiB, penyesuaian pool worker paralel terhadap pengukuran
  perangkat nyata, bundling JS produksi, pelestarian media RAW/HEIC lintas format,
  dan paket Tauri di platform targetnya.
