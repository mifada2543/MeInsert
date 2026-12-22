<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Fitur dan detail teknis

[English](../en/FEATURES.md)

Ringkasan cakupan fitur MeInsert untuk pembaca yang ingin memahami perilaku
aplikasi. Batas, risiko, dan bukti pengujian per format tetap di
[LIMITATIONS.md](LIMITATIONS.md).

## Daftar isi

- [Mode dan alur kerja](#mode-dan-alur-kerja)
- [Format dan metadata](#format-dan-metadata)
- [Editor media](#editor-media)
- [Antarmuka dan bahasa](#antarmuka-dan-bahasa)
- [Offline dan penyimpanan](#offline-dan-penyimpanan)
- [MeInsert 2.0](#meinsert-20)

## Mode dan alur kerja

MeInsert berjalan di browser dengan JavaScript ES2022 tanpa framework,
WebAssembly, Web Worker, dan Service Worker. Tidak ada backend atau langkah
build saat deploy; situs statis dapat dijalankan dari XAMPP/Apache atau hosting
statis.

Satu prinsip untuk tiga kebutuhan: edit satu berkas, proses massal per grup
format, atau bersihkan metadata. Pada mode **Bersihkan metadata** Anda dapat
memilih profil Privasi, menghapus GPS/EXIF sensitif atau semua yang aman, atau
mengatur sendiri per kategori. Hasilnya tetap ditinjau dan diverifikasi seperti
biasa.

### Satu file vs batch

| | Satu file | Batch (massal) |
|---|---|---|
| Batas | Maks. 4 GB per file | Video maks. 10 file, audio maks. 20, gambar/PDF maks. 50 |
| Edit | Field dinamis, tag kustom, tabel raw tag + pencarian | Per grup format atau field standar lintas format, pilih file yang diproses, raw tag per file |
| Hasil | Satu file terverifikasi + rename aman | ZIP + laporan JSON/CSV |

### Alur kerja aman

- **Tinjau sebelum tulis** — dialog menampilkan seluruh field, tag kustom, raw
  tag, dan sampul yang berubah; perubahan yang tidak mengubah nilai otomatis
  dilewati.
- **Verifikasi otomatis** — output dibaca ulang, lalu metadata di luar rencana
  perubahan dibandingkan sebelum vs sesudah.
- **Kosongkan field untuk menghapus tag** — hapus nilai field, tambah tag
  kustom, atau ganti sampul; perubahan tanpa efek otomatis dilewati.
- **Tag kustom dan raw tag** — tambah metadata non-standar per format dan cari
  tag mentah dengan cepat.
- **Undo/redo** — tersedia di editor satu file dan, terpisah, per grup format
  pada batch.
- **Mode pemrosesan batch** — **Sekuensial** adalah default; **Otomatis**
  opt-in untuk format ringan dalam anggaran memori berbobot dan batas per
  engine. Video, berkas besar (≥64 MiB), mode hemat memori, dan ZIP langsung
  tetap sekuensial. Lookahead melewati job yang hanya terhalang batas engine, dan
  mode yang dipilih disimpan di `localStorage` (fallback Sekuensial). Hasil,
  laporan, dan entri ZIP tetap sesuai urutan input; pembatalan menghentikan
  worker aktif, dan `maxFailures` menghentikan penjadwalan baru serta menuntaskan
  pekerjaan aktif. Lihat [BATCH-BENCH.md](BATCH-BENCH.md).
- **Pratinjau dokumen Office** — lihat [Dokumen Office](#dokumen-office).

> [!NOTE]
> **Pelacakan perubahan:** hanya perubahan field yang diminta yang dikirim
> untuk ditulis. Ini bukan jaminan bahwa seluruh tag yang tidak didukung tetap
> utuh. Ekstensi hasil secara default mengikuti isi terdeteksi; dialog mismatch
> juga menawarkan pilihan mempertahankan ekstensi asli. Mengganti nama bukan
> konversi format.

## Format dan metadata

Format dikenali dari **isi berkas**, bukan hanya ekstensi, sehingga berkas yang
salah nama tetap terbaca dengan benar. Hanya field yang relevan yang ditampilkan.

| Kategori | Format | Metode penulisan |
|---|---|---|
| Gambar | JPEG, PNG, WebP, TIFF | XMP + EXIF; IPTC untuk JPEG/TIFF |
| Gambar best-effort | HEIC, HEIF, AVIF, DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF | XMP (*best-effort*); pratinjau placeholder untuk HEIC/RAW |
| Video RAW | BRAW, R3D, ARRIRAW | **Read-only** — metadata dapat dibaca, berkas tidak bisa disimpan |
| PDF | PDF | Info Dictionary + XMP stream |
| Audio | MP3, FLAC, OGG Vorbis / Opus | ID3v2.3, Vorbis Comment (remux lossless) |
| Video | MP4, M4V, M4A, MOV, MKV / WebM | ItemList + XMP (ExifTool); Matroska SimpleTag (remux lossless) |
| Office | DOCX, XLSX, PPTX, ODT, ODS, ODP | Menambal bagian XML metadata; entri ZIP lain diverifikasi byte-for-byte |
| Dokumen lain | EPUB, SVG | Metadata OPF saja; judul, deskripsi, serta creator/rights RDF SVG |

### GPS dan metadata IPTC/XMP

Field metadata gambar mencakup **GPS** — lintang, bujur, altitude, dan tanggal —
di tab **Metadata GPS** tersendiri, serta field **IPTC/XMP DAM**: Credit, Source,
CaptionWriter, JobTitle, CopyrightOwner, Rating, Label, Identifier, dan
Location. Field muncul untuk format gambar yang mendukung XMP; nilainya ditulis
ke paket XMP dan diverifikasi dengan membaca ulang hasil, seperti field lainnya.
Hanya field yang diubah yang ditulis, sehingga tag lain yang tidak didukung
tidak dijamin tetap utuh.

Koordinat GPS yang tidak valid ditolak. Altitude negatif disimpan memakai
referensi *Below Sea Level*. Untuk RAW berbasis TIFF yang hanya dikenali dari
ekstensi, aplikasi menampilkan peringatan bahwa identitas format belum pasti.
CinemaDNG di dalam kontainer MOV/MKV tetap memakai adapter `mp4`/`mkv`, bukan
adapter RAW.

### HEIC, RAW, dan RAW video

- **HEIC / HEIF** — hanya tag XMP diminta untuk ditulis secara *best-effort*.
  Struktur kontainer masih bisa berubah saat penulisan. Pratinjau memakai
  placeholder karena browser tidak merender format ini secara native.
- **Gambar RAW** (DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF) — **XMP-only**
  (*best-effort*) dengan pratinjau placeholder. Hanya tag XMP yang diminta
  untuk ditulis; engine dapat mengemas ulang kontainer RAW, sehingga preservasi
  semua data sensor/maker notes belum dijamin tanpa uji format asli.
- **Video RAW** (BRAW, R3D, ARRIRAW) — **read-only**: metadata dapat dibaca,
  tetapi berkas tidak bisa disimpan; guard save menolak penulisan. Pratinjau
  juga berupa placeholder.

Semua alur tetap berjalan di perangkat Anda dan berfungsi offline setelah cache
terpasang; tidak ada yang diunggah.

### Sampul / thumbnail

JPEG/PNG/WebP hingga 10 MB didukung untuk format yang memakai sampul; GIF/BMP
hingga 10 MB juga untuk MP3, FLAC, OGG/Opus, dan MKV. `covr` MP4/M4A/MOV hanya
menerima JPEG/PNG. Sampul dapat diganti atau dihapus.

| Format | Struktur native |
|---|---|
| MP3 | `APIC` |
| FLAC, OGG, Opus | `METADATA_BLOCK_PICTURE` |
| MP4 / M4V / M4A / MOV | `covr` (hanya JPEG/PNG) |
| MKV / WebM | Matroska attachment |

### Dokumen Office

Tag kustom tertutup secara default. Inspector Office menampilkan metadata,
atribut, dan struktur paket; hanya metadata yang didukung yang dapat diedit atau
dihapus.

- **Didukung penuh:** DOCX, XLSX, PPTX, serta ODT, ODS, ODP.
- **Best-effort:** varian makro `.docm`, `.xlsm`, `.pptm`. Makro dipertahankan
  apa adanya (byte-identik), tetapi periksa hasilnya setelah disimpan.
- **Tanda tangan:** mengubah metadata pada dokumen Office bertanda tangan membuat
  tanda tangannya tidak valid.
- **Tidak didukung:** Office terenkripsi dan format lama `.doc`, `.xls`, `.ppt`.
- Setiap penulisan hanya menambal bagian XML metadata dan memverifikasi semua
  entri ZIP lainnya byte-for-byte.
- **Pratinjau dokumen Office:** kartu ringkasan dari metadata dokumen (judul,
  pembuat, jumlah, status tanda tangan/makro) membantu memastikan Anda memilih
  berkas yang benar. Cuplikan isi terbatas bisa dibuka bila tersedia; ini bukan
  tampilan isi halaman penuh.

### Data gambar

Data kamera foto (ISO, kecepatan rana, bukaan lensa, panjang fokus, kompensasi
eksposur, flash, dan white balance) default **hanya baca**. Hanya editor satu
file yang menawarkan edit, dengan konfirmasi saat membuka kunci dan sebelum
menyimpan perubahan. Membuka kunci saja tidak mengubah data; nilai yang diubah
manual mungkin tidak lagi mencerminkan pengambilan foto asli. Di batch, data
kamera hanya ditampilkan pada ringkasan detail bila tersedia, bukan sebagai
input grup.

Field angka memakai pilihan nilai standar atau **Kustom** dengan validasi angka
ketat (ISO, bukaan, rana dalam pecahan/detik, panjang fokus, dan EV
bertanda), dengan satuan terpisah dan pesan kesalahan di field; nilai tidak
valid memblokir simpan. **Nilai dari file** dipertahankan apa adanya, bukan
dibulatkan ke preset; nilai kosong/tidak diketahui tidak diisi default. Kartu
flash memisahkan seluruh komponen EXIF, termasuk bit reserved, sedangkan white
balance hanya menawarkan kode otomatis/manual yang dilaporkan tag, bukan Kelvin
atau perubahan warna piksel. Kode bawaan yang tidak umum tetap dipertahankan.
MakerNotes asli tidak disesuaikan dengan perubahan manual.

## Editor media

### Lirik dan subtitle tersinkron

Tombol **Lirik & Subtitle** di editor membuka editor dua kolom: pratinjau media
di kiri dan daftar baris di kanan (mode video memakai tata letak lanskap).
Pratinjau memakai media lokal Anda (`blob:`), tanpa upload.

- **Penyuntingan:** ketik teks, tandai waktu langsung di tiap baris, impor
  (`.lrc`, `.srt`, `.vtt`), dan ekspor teks berirama.
- **Tampilan teks (khusus subtitle/video):** tombol **gear** membuka kartu
  pengaturan warna teks, warna dan opacity latar, ukuran, tebal, bayang, posisi,
  dan perataan, termasuk preset **MEeL**. Format LRC tidak menyimpan warna atau
  latar, sehingga tombol ini tidak tersedia untuk lirik.
- **Perilaku kartu:** saat terbuka, toolbar **+ Baris** / gear ✕ / **Tampilkan:
  Subtitle** tetap terlihat, isi kartu dirapikan menjadi baris-baris kompak,
  editor meredup dengan overlay gelap (tanpa blur), dan tombol utama berubah
  menjadi **Simpan preferensi** (disimpan di `localStorage`); saat tertutup
  kembali menjadi **Terapkan**. Klik di luar kartu atau tekan gear ✕ untuk
  menutup; perubahan yang belum disimpan memunculkan pilihan **Batalkan** /
  **Simpan**.
- **Draf:** penyimpanan draf **mati secara default**. Aktifkan **Simpan draf di
  perangkat ini** agar baris tersimpan otomatis; mematikan opsi menghentikan
  simpan dan pulih otomatis. **Hapus semua draf** menghapus draf lama maupun
  baru, lalu mematikan opsi; teks yang sedang dibuka tetap ada di dialog.
- **Penyimpanan ke berkas:** teks disisipkan ke dalam kontainer, bukan ke piksel
  video. Lirik juga bisa menjadi track berlabel "Lirik". File asli tidak pernah
  ditimpa.

| Format | Tempat penyimpanan |
|---|---|
| MP3 | `SYLT` |
| FLAC, OGG, Opus | Komentar `LYRICS` |
| MP4 / M4A | `©lyr` + track WebVTT |
| MKV / WebM | Track WebVTT |

Blok `STYLE` dan cue settings ikut ditulis. Warna dan latar dijamin pada
pratinjau dan file `.vtt`; pemutar internal mungkin berbeda. Detail ada di
[LIMITATIONS.md](LIMITATIONS.md).

### Potong audio/video

Tombol **Potong audio/video** tersedia di panel opsi action bar untuk MP3, FLAC,
OGG/Opus, MP4/M4V/M4A/MOV, MKV, dan WebM. Dialog menampilkan pratinjau lokal,
input waktu `mm:ss.mmm`, tombol tandai awal/akhir dari posisi putar, serta dua
mode:

- **Salin** (default): stream-copy tanpa transcode bila keyframe mengizinkan.
- **Presisi**: batas waktu eksak; dapat melakukan transcode lokal. Mode ini
  belum tersedia untuk MP3; gunakan mode **Salin**.

Rentang disimpan sebagai perubahan `trim` di editor, ikut undo/redo, dan baru
diproses saat Anda menekan **Simpan**. Hasil diverifikasi terhadap bukti
rentang media sebelum bisa diunduh; file asli tidak pernah ditimpa. Guard
offline memblokir tombol jika paket engine terkait belum ter-cache.

### Riwayat perubahan

Tombol **Riwayat** di kepala kartu editor, berdampingan dengan **Urungkan** /
**Ulangkan**, membuka daftar semua aksi pada sesi ini: perubahan field, tag
kustom, sampul, tag mentah, pembersihan metadata, lirik/subtitle, potong, dan
nama hasil. Tiap entri memuat label dan waktu.

Memilih **Kembali ke versi ini** memunculkan konfirmasi. Setelah rollback, Anda
masih bisa menekan **Urungkan** (Ctrl+Z) untuk membatalkan rollback tersebut.
Riwayat tidak disimpan lintas reload atau pergantian berkas.

## Antarmuka dan bahasa

### Pengalaman pengguna

- **Tema gelap/terang** — ikut sistem atau manual, tanpa flicker saat memuat.
- **Pratinjau PDF** — tampilan inline memakai `<iframe>` tanpa atribut `sandbox`
  agar viewer PDF bawaan Chrome dapat berjalan. Jika pratinjau inline kosong,
  tautan **Buka di tab baru** tetap tersedia untuk membuka berkas di luar
  halaman. Lihat [security.md](security.md) untuk catatan keamanannya.
- **Chip format & kartu unggah** — arahkan kursor ke chip format untuk melihat
  kategori penggunaannya; ringkasan di kartu unggah Single dan Batch memakai
  gaya chip yang sama.
- **Panel Pengaturan** — klik gear untuk membuka, klik lagi untuk menutup.
  Halaman di luar card sedikit blur dan gear berputar saat panel aktif.
- **Pratinjau media kontinu** — mengganti thumbnail atau membatalkan perubahan
  tidak menghentikan pratinjau audio/video.
- **Pratinjau beranimasi** — buka/tutup halus, tidak menghentikan putar media,
  dan menghormati pengaturan pengurangan gerak di sistem.
- **Nyaman di layar kecil** — tombol tema, bahasa, dan pengaturan masuk ke menu
  ☰ (berubah menjadi ✕ saat terbuka); tombol aksi utama tetap terlihat,
  pengaturan lain ada di panel **Opsi**.
- **Halaman Tentang** — ringkasan prinsip, format yang didukung, dan tautan
  kebijakan dalam satu halaman ([`about.html`](https://meinsert.my.id/about.html)).
- **Pemberitahuan kebijakan sekali konfirmasi** — cukup klik **Mengerti**;
  pilihan Anda disimpan di browser selama 30 hari.

### Bahasa antarmuka

Pilih **ID** (Indonesia) atau **EN** (English) di header beranda, editor satu
file, maupun batch. Di layar kecil (≤700px), tombolnya ada di dalam menu ☰
bersama tombol tema dan **Penyimpanan & Offline**.

- Pilihan disimpan secara lokal dengan kunci `meinsert-language`.
- Tanpa preferensi, bahasa browser Indonesia/Inggris dipakai; bahasa lain memakai
  Indonesia sebagai fallback.
- Pergantian bahasa tidak memuat ulang halaman dan tidak mengubah file, nilai
  metadata, atau skema laporan JSON/CSV.
- Dokumentasi: [Bahasa Indonesia](../../README.md) · [English](../../README-en.md).

## Offline dan penyimpanan

- **PWA yang dapat dipasang** — pasang ke layar utama; app shell dan dependensi
  format tersedia offline setelah dimuat sekali.
- **Kunjungan pertama** — tetap online sampai browser selesai menyimpan halaman
  dan aset utamanya. Library vendor dan ExifTool WASM diambil saat pertama
  dipakai lalu disimpan. Verifikasi integritas SHA-256 engine WASM memerlukan
  Web Crypto; tanpa `crypto.subtle` unduhan engine gagal, bukan memakai fallback
  validasi struktural. Ukuran unduhan engine dan paket opsional tercatat di
  [LIMITATIONS.md](LIMITATIONS.md).
- **Penyimpanan & Offline** — pilih *Hemat* (default), *Siap sebagian*, atau
  *Unduh semuanya*. MeInsert otomatis memakai mode hemat jika browser
  mengaktifkan Save-Data.
- **Preset metadata lokal** — preset yang disimpan atau diimpor dapat memuat
  nilai metadata lokal seperti nama kreator dan hak cipta; preset tetap di
  browser sampai dihapus lewat menu preset atau data situs dibersihkan.

## MeInsert 2.0

- **Preset metadata lokal** — mendukung penyimpanan dan impor/ekspor preset;
  lihat [Offline dan penyimpanan](#offline-dan-penyimpanan) dan batasan data
  sensitif di [LIMITATIONS.md](LIMITATIONS.md#meinsert-20).
- **Cari/ganti dan penomoran trek di Batch** — regex berjalan di worker sekali
  pakai dengan batas waktu; hasil disiapkan sebagai draf dan ditinjau sebelum
  ditulis. Padding trek berlaku untuk field teks seperti ID3; field Vorbis tetap
  numerik.
- **Proses langsung ke ZIP** — pada browser dengan Save File Picker, hasil
  terverifikasi disimpan satu per satu dan hasil gagal/tak terverifikasi
  dikecualikan. Membatalkan batch sebelum finalisasi membatalkan arsipnya.
- **Raw diff setelah verifikasi** — mencakup tag yang dilaporkan adapter setelah
  baca-ulang, termasuk nilai berulang; ekspor JSON dapat memuat nilai sensitif.
- **EPUB dan SVG** — EPUB mendukung satu rendition dengan entri OCF `mimetype`
  pertama yang valid dan hanya mengedit metadata OPF; buku bertanda tangan dan
  multi-rendition read-only, dan metadata wajib/tidak boleh dihapus. SVG
  mendukung judul, deskripsi, serta field creator dan rights RDF Dublin Core
  sederhana ber-UTF-8; markup vektor tidak dirender atau dijalankan di MeInsert.
- **AVIF** — metadata XMP gambar diam dengan pelestarian kontainer *best-effort*;
  sekuens AVIF tidak didukung.

Batas lengkap fitur 2.0 ada di
[LIMITATIONS.md](LIMITATIONS.md#meinsert-20).

### Terkait

[Peta dokumentasi](README.md) · [Keterbatasan](LIMITATIONS.md) ·
[Keamanan](security.md) · [Deployment](deployment.md)
