<div align="center">

<img src="https://meinsert.my.id/assets/img/icon-512.webp" alt="Logo MeInsert" width="112" height="112" />

# MeInsert

**Edit metadata tanpa upload — 100% di browser.**

Baca dan tulis metadata gambar, PDF, audio, video, dan dokumen Office langsung di perangkat Anda.<br />
Tanpa server. Tanpa upload. Tanpa akun.

**Bahasa Indonesia** · [English](https://github.com/mifada2543/meinsert/blob/main/README-en.md)

[Demo langsung](https://meinsert.my.id/) · [Editor satu file](https://meinsert.my.id/single.html) · [Mode batch](https://meinsert.my.id/batch.html) · [Dokumentasi](#dokumentasi-lanjutan)

[![CI](https://github.com/mifada2543/meinsert/actions/workflows/ci.yml/badge.svg)](https://github.com/mifada2543/meinsert/actions/workflows/ci.yml)
[![Versi](https://img.shields.io/badge/version-v2.2.3-blue?style=flat-square)](https://github.com/mifada2543/meinsert/blob/main/package.json)
[![Lisensi](https://img.shields.io/badge/Lisensi-Source_Available-orange?style=flat-square)](https://github.com/mifada2543/meinsert/blob/main/LICENSE)
[![Client-side](https://img.shields.io/badge/100%25-client--side-lightgrey?style=flat-square)](#cara-memverifikasi-klaim-lokal)
[![PWA](https://img.shields.io/badge/PWA-offline--ready-7B3FF2?style=flat-square)](https://meinsert.my.id/)

![Pratinjau antarmuka MeInsert](https://meinsert.my.id/assets/img/og-image.jpg)

</div>

## Mulai cepat

**Baru di v2.0** · preset metadata lokal, cari/ganti dan penomoran trek di Batch,
proses langsung ke ZIP pada browser yang mendukung, raw diff setelah verifikasi,
serta metadata EPUB dan SVG. Lihat [catatan batas fitur](https://github.com/mifada2543/meinsert/blob/main/docs/id/LIMITATIONS.md#meinsert-20).

Semua mode berjalan di browser Anda, tanpa akun.

| Kebutuhan | Buka | Keterangan |
|---|---|---|
| Edit metadata **satu file** | [Editor satu file](https://meinsert.my.id/single.html) | Field dinamis sesuai format, tag kustom, dan tabel raw tag. |
| Edit **banyak file** sekaligus | [Mode batch](https://meinsert.my.id/batch.html) | Hasil berupa ZIP dan laporan JSON/CSV. |
| **Bersihkan metadata** dari berkas | [Bersihkan metadata](https://meinsert.my.id/index.html?clean=1) | Hapus GPS/EXIF sensitif atau pilih tag per kategori. |

Menjalankan salinan lokal? Lihat [Instalasi CLI (npm)](#instalasi-cli-npm) atau [Instalasi cepat](#instalasi-cepat-xampp). Halaman lokal: [`single.html`](https://meinsert.my.id/single.html) · [`batch.html`](https://meinsert.my.id/batch.html) · [`index.html?clean=1`](https://meinsert.my.id/index.html?clean=1).

## Daftar isi

- [Kenapa MeInsert?](#kenapa-meinsert)
- [Format didukung](#format-didukung)
- [Cara pakai](#cara-pakai)
- [Fitur unggulan](#fitur-unggulan)
- [Keterbatasan](#keterbatasan)
- [Bahasa antarmuka](#bahasa-antarmuka)
- [Instalasi CLI (npm)](#instalasi-cli-npm)
- [Instalasi cepat (XAMPP)](#instalasi-cepat-xampp)
- [Cara memverifikasi klaim lokal](#cara-memverifikasi-klaim-lokal)
- [Dokumentasi lanjutan](#dokumentasi-lanjutan)
- [Pengembangan](#pengembangan)
- [Lisensi](#lisensi)
- [Kebijakan penggunaan dan privasi](#kebijakan-penggunaan-dan-privasi)

## Kenapa MeInsert?

- **Privasi di perangkat.** Berkas dibaca dan ditulis di browser lewat WebAssembly dan Web Worker. Tidak ada upload ke server mana pun.
- **Ringan dipasang.** Situs statis: tanpa backend dan tanpa langkah build saat deploy. Bisa dijalankan langsung dari XAMPP/Apache.
- **Fokus editing.** Tag kustom tertutup secara default. Inspector Office menampilkan metadata, atribut, dan struktur paket; hanya metadata yang didukung dapat diedit atau dihapus.
- **Siap offline.** App shell tersedia offline setelah cache terpasang; engine format dan WASM tersedia offline setelah sekali dimuat.

Satu prinsip untuk tiga kebutuhan: edit satu file, proses massal per grup format, atau bersihkan metadata. Pada mode **bersihkan metadata** Anda dapat memilih profil Privasi, menghapus semua yang aman, atau mengatur sendiri per kategori. Hasilnya tetap ditinjau dan diverifikasi seperti biasa.

Teknologi: JavaScript ES2022 (tanpa framework), WebAssembly, Web Worker, dan Service Worker.

## Format didukung

Format dikenali dari **isi berkas**, bukan hanya ekstensi, sehingga berkas yang salah nama tetap terbaca dengan benar. Hanya field yang relevan yang ditampilkan.

| Kategori | Format | Metode penulisan |
|---|---|---|
| Gambar | JPEG, PNG, WebP, TIFF | XMP + EXIF; IPTC untuk JPEG/TIFF |
| Gambar | HEIC, HEIF | XMP (*best-effort*); pratinjau placeholder |
| Gambar RAW | DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF | XMP-only (*best-effort*); pratinjau placeholder |
| Video RAW | BRAW, R3D, ARRIRAW | **Read-only** — tidak bisa disimpan; pratinjau placeholder |
| PDF | PDF | Info Dictionary + XMP stream |
| Audio | MP3, FLAC, OGG Vorbis / Opus | ID3v2.3, Vorbis Comment (remux lossless) |
| Video | MP4 / M4A / MOV, MKV / WebM | ItemList + XMP (ExifTool); Matroska SimpleTag (remux lossless) |
| Office | DOCX, XLSX, PPTX, ODT, ODS, ODP | Hanya menambal bagian XML metadata; semua entri ZIP lain diverifikasi byte-for-byte |

Detail teknis dan batas tiap format ada di [dokumentasi keterbatasan](https://github.com/mifada2543/meinsert/blob/main/docs/id/LIMITATIONS.md).

### GPS & metadata IPTC/XMP

Field metadata gambar mencakup **GPS** — lintang, bujur, altitude, dan tanggal —
yang kini berada di tab **Metadata GPS** tersendiri, serta field **IPTC/XMP DAM**: Credit, Source, CaptionWriter, JobTitle,
CopyrightOwner, Rating, Label, Identifier, dan Location. Field muncul untuk
format gambar yang mendukung XMP; nilainya ditulis ke paket XMP dan diverifikasi
dengan membaca ulang hasil, seperti field lainnya. Hanya field yang diubah yang
ditulis, sehingga tag lain yang tidak didukung tidak dijamin tetap utuh.

### Format HEIC, RAW, dan RAW video

- **HEIC / HEIF** — hanya tag XMP diminta untuk ditulis secara *best-effort*.
  Struktur kontainer masih bisa berubah saat penulisan. Pratinjau
  memakai placeholder karena browser tidak merender format ini secara native.
- **Gambar RAW** (DNG, CR2, CR3, NEF, ARW, ORF, RW2, RAF) — **XMP-only**
  (*best-effort*) dengan pratinjau placeholder. Hanya tag XMP yang diminta
  untuk ditulis; engine dapat mengemas ulang kontainer RAW, sehingga preservasi
  semua data sensor/maker notes belum dijamin tanpa uji format asli.
- **Video RAW** (BRAW, R3D, ARRIRAW) — **read-only**: metadata dapat dibaca,
  tetapi berkas tidak bisa disimpan; guard save menolak penulisan. Pratinjau
  juga berupa placeholder.

Koordinat GPS yang tidak valid ditolak. Altitude negatif disimpan memakai
referensi *Below Sea Level*. Untuk RAW berbasis TIFF yang hanya dikenali dari
ekstensi, aplikasi menampilkan peringatan bahwa identitas format belum pasti.

CinemaDNG di dalam kontainer MOV/MKV tetap memakai adapter `mp4`/`mkv`, bukan
adapter RAW. Semua alur tetap berjalan di perangkat Anda dan berfungsi offline
setelah cache terpasang; tidak ada yang diunggah. Detail ada di
[dokumentasi keterbatasan](https://github.com/mifada2543/meinsert/blob/main/docs/id/LIMITATIONS.md).

### Sampul / thumbnail

Cover image (JPEG/PNG/WebP hingga 10 MB; GIF/BMP juga untuk MP3, FLAC, OGG/Opus, dan MKV) disematkan secara native per format. Sampul dapat diganti atau dihapus.

| Format | Struktur native |
|---|---|
| MP3 | `APIC` |
| FLAC, OGG, Opus | `METADATA_BLOCK_PICTURE` |
| MP4 / M4A | `covr` (hanya JPEG/PNG/WebP) |
| MKV / WebM | Matroska attachment |

### Lirik & subtitle tersinkron

Tombol **Lirik & Subtitle** di editor membuka editor dua kolom: pratinjau media di kiri dan daftar baris di kanan (mode video memakai tata letak lanskap). Pratinjau memakai media lokal Anda (`blob:`), tanpa upload.

- **Penyuntingan:** ketik teks, tandai waktu langsung di tiap baris, impor (`.lrc`, `.srt`, `.vtt`), dan ekspor teks berirama.
- **Tampilan teks (khusus subtitle/video):** tombol **gear** membuka kartu pengaturan warna teks, warna dan opacity latar, ukuran, tebal, bayang, posisi, dan perataan, termasuk preset **MEeL**. Format LRC tidak menyimpan warna atau latar, sehingga tombol ini tidak tersedia untuk lirik.
- **Perilaku kartu:** saat terbuka, toolbar **+ Baris** / gear ✕ / **Tampilkan: Subtitle** tetap terlihat, isi kartu dirapikan menjadi baris-baris kompak, editor meredup dengan overlay gelap (tanpa blur), dan tombol utama berubah menjadi **Simpan preferensi** (disimpan di `localStorage`); saat tertutup kembali menjadi **Terapkan**. Klik di luar kartu atau tekan gear ✕ untuk menutup; perubahan yang belum disimpan memunculkan pilihan **Batalkan** / **Simpan**.
- **Draf:** penyimpanan draf **mati secara default**. Aktifkan **Simpan draf di perangkat ini** agar baris tersimpan otomatis; mematikan opsi menghentikan simpan dan pulih otomatis. **Hapus semua draf** menghapus draf lama maupun baru, lalu mematikan opsi; teks yang sedang dibuka tetap ada di dialog.
- **Penyimpanan ke berkas:** teks disisipkan ke dalam kontainer, bukan ke piksel video. Lirik juga bisa menjadi track berlabel "Lirik". File asli tidak pernah ditimpa.

| Format | Tempat penyimpanan |
|---|---|
| MP3 | `SYLT` |
| FLAC, OGG, Opus | Komentar `LYRICS` |
| MP4 / M4A | `©lyr` + track WebVTT |
| MKV / WebM | Track WebVTT |

Blok `STYLE` dan cue settings ikut ditulis. Warna dan latar dijamin pada pratinjau dan file `.vtt`; pemutar internal mungkin berbeda. Detail ada di [dokumentasi keterbatasan](https://github.com/mifada2543/meinsert/blob/main/docs/id/LIMITATIONS.md).

### Potong audio/video

Tombol **Potong audio/video** tersedia di panel opsi action bar untuk MP3, FLAC, OGG/Opus, MP4/M4A, MOV, MKV, dan WebM. Dialog menampilkan pratinjau lokal, input waktu `mm:ss.mmm`, tombol tandai awal/akhir dari posisi putar, serta dua mode:

- **Salin** (default): stream-copy tanpa transcode bila keyframe mengizinkan.
- **Presisi**: batas waktu eksak; dapat melakukan transcode lokal.

Rentang disimpan sebagai perubahan `trim` di editor, ikut undo/redo, dan baru diproses saat Anda menekan **Simpan**. Hasil diverifikasi terhadap bukti rentang media sebelum bisa diunduh; file asli tidak pernah ditimpa. Guard offline memblokir tombol jika paket engine terkait belum ter-cache.

### Riwayat perubahan

Tombol **Riwayat** di kepala kartu editor, berdampingan dengan **Urungkan** / **Ulangkan**, membuka daftar semua aksi pada sesi ini: perubahan field, tag kustom, sampul, tag mentah, pembersihan metadata, lirik/subtitle, potong, dan nama hasil. Tiap entri memuat label dan waktu.

Memilih **Kembali ke versi ini** memunculkan konfirmasi. Setelah rollback, Anda masih bisa menekan **Urungkan** (Ctrl+Z) untuk membatalkan rollback tersebut. Riwayat tidak disimpan lintas reload atau pergantian berkas.

### Dokumen Office

- **Didukung penuh:** DOCX, XLSX, PPTX, serta ODT, ODS, ODP.
- **Best-effort:** varian makro `.docm`, `.xlsm`, `.pptm`. Makro dipertahankan apa adanya (byte-identik), tetapi periksa hasilnya setelah disimpan.
- **Tanda tangan:** mengubah metadata pada dokumen Office bertanda tangan membuat tanda tangannya tidak valid.
- **Tidak didukung:** Office terenkripsi dan format lama `.doc`, `.xls`, `.ppt`.
- Setiap penulisan hanya menambal bagian XML metadata dan memverifikasi semua entri ZIP lainnya byte-for-byte.

### Data Kamera

Data kamera foto (ISO, kecepatan rana, bukaan lensa, panjang fokus, kompensasi
eksposur, flash, dan white balance) default **hanya baca**. Hanya editor satu file
yang menawarkan edit, dengan konfirmasi saat membuka kunci dan sebelum menyimpan
perubahan. Membuka kunci saja tidak mengubah data; nilai yang diubah manual mungkin
tidak lagi mencerminkan pengambilan foto asli. Di batch, data kamera hanya
ditampilkan pada ringkasan detail bila tersedia, bukan sebagai input grup.

Field angka memakai pilihan nilai standar atau **Kustom** dengan validasi angka
ketat (ISO, bukaan, rana dalam pecahan/detik, panjang fokus, dan EV bertanda),
dengan satuan terpisah dan pesan kesalahan di field; nilai tidak valid memblokir
simpan. **Nilai dari file** dipertahankan apa adanya, bukan dibulatkan ke preset;
nilai kosong/tidak diketahui tidak diisi default. Kartu flash memisahkan seluruh
komponen EXIF, termasuk bit reserved, sedangkan white balance hanya menawarkan
kode otomatis/manual yang dilaporkan tag, bukan Kelvin atau perubahan warna piksel.
Kode bawaan yang tidak umum tetap dipertahankan. MakerNotes asli tidak disesuaikan
dengan perubahan manual.


## Cara pakai

### 1. Pilih file

Buka beranda, lalu pilih **Satu file** untuk edit satuan atau **Banyak file** untuk batch.

### 2. Edit metadata

Field muncul dinamis sesuai format. Ubah yang Anda butuhkan, tambah **tag kustom**, ganti sampul, atau kosongkan field untuk menghapus tag.

## Cara pakai

### 1. Pilih file

Buka beranda, lalu pilih **Satu file** untuk edit satuan atau **Banyak file** untuk batch.

### 2. Edit metadata

Field muncul dinamis sesuai format. Ubah yang Anda butuhkan, tambah **tag kustom**, ganti sampul, atau kosongkan field untuk menghapus tag.

### 3. Simpan dan unduh

Klik **Simpan**, tinjau seluruh perubahan, lalu konfirmasi. Hasil dibaca ulang dan diverifikasi otomatis sebelum Anda mengunduh file baru (atau ZIP untuk batch). File asli tidak pernah ditimpa.

> [!NOTE]
> **Pelacakan perubahan:** hanya perubahan field yang diminta yang dikirim untuk ditulis. Ini bukan jaminan bahwa seluruh tag yang tidak didukung tetap utuh. Ekstensi hasil secara default mengikuti isi terdeteksi; dialog mismatch juga menawarkan pilihan mempertahankan ekstensi asli. Mengganti nama bukan konversi format.

## Fitur unggulan

### Satu file vs batch

| | Satu file | Batch (massal) |
|---|---|---|
| Batas | Maks. 4 GB per file | Video maks. 10 file, audio maks. 20, gambar/PDF maks. 50 |
| Edit | Field dinamis, tag kustom, tabel raw tag + pencarian | Per grup format atau field standar lintas format, pilih file yang diproses, raw tag per file |
| Hasil | Satu file terverifikasi + rename aman | ZIP + laporan JSON/CSV |

### Alur kerja yang aman

- **Review sebelum tulis** — dialog menampilkan seluruh field, tag kustom, raw tag, dan sampul yang berubah; perubahan yang tidak mengubah nilai otomatis dilewati.
- **Verifikasi otomatis** — output dibaca ulang, lalu metadata di luar rencana perubahan dibandingkan sebelum vs sesudah.
- **Tag kustom dan raw tag** — tambah metadata non-standar per format dan cari tag mentah dengan cepat.
- **Undo/redo** — tersedia di editor satu file dan, terpisah, per grup format pada batch.
- **Pratinjau dokumen Office** — kartu ringkasan dari metadata dokumen (judul, pembuat, jumlah, status tanda tangan/makro) membantu memastikan Anda memilih file yang benar. Cuplikan isi terbatas bisa dibuka bila tersedia; ini bukan tampilan isi halaman penuh.

### Pengalaman pengguna

- **Tema gelap/terang** — ikut sistem atau manual, tanpa flicker saat memuat.
- **Pratinjau PDF** — tampilan inline memakai `<iframe>` tanpa atribut `sandbox` agar viewer PDF bawaan Chrome dapat berjalan. Jika pratinjau inline kosong, tautan **Buka di tab baru** tetap tersedia untuk membuka berkas di luar halaman.
- **Chip format & kartu unggah** — arahkan kursor ke chip format untuk melihat kategori penggunaannya; ringkasan di kartu unggah Single dan Batch memakai gaya chip yang sama.
- **Panel Pengaturan** — klik gear untuk membuka, klik lagi untuk menutup. Halaman di luar card sedikit blur dan gear berputar saat panel aktif.
- **Pratinjau media kontinu** — mengganti thumbnail atau membatalkan perubahan tidak menghentikan pratinjau audio/video.
- **Pratinjau beranimasi** — buka/tutup halus, tidak menghentikan putar media, dan menghormati pengaturan pengurangan gerak di sistem.
- **Nyaman di layar kecil** — tombol tema, bahasa, dan pengaturan masuk ke menu ☰ (berubah menjadi ✕ saat terbuka); tombol aksi utama tetap terlihat, pengaturan lain ada di panel **Opsi**.
- **Halaman Tentang** — ringkasan prinsip, format yang didukung, dan tautan kebijakan dalam satu halaman ([`about.html`](https://meinsert.my.id/about.html)).
- **Pemberitahuan kebijakan sekali konfirmasi** — cukup klik **Mengerti**; pilihan Anda disimpan di browser selama 30 hari.

### Offline dan penyimpanan

- **PWA yang dapat dipasang** — pasang ke layar utama; app shell dan dependensi format tersedia offline setelah dimuat sekali.
- **Penyimpanan & Offline** — pilih *Hemat* (default), *Siap sebagian*, atau *Unduh semuanya*. MeInsert otomatis memakai mode hemat jika browser mengaktifkan Save-Data.
- **Preset metadata lokal** — preset yang disimpan atau diimpor dapat memuat nilai metadata lokal seperti nama kreator dan hak cipta; preset tetap di browser sampai dihapus lewat menu preset atau data situs dibersihkan.

## Keterbatasan

MeInsert menulis ulang metadata secara lokal dan memverifikasi hasilnya, tetapi sebagian data tidak dapat dipertahankan. Laporan integritas setelah penulisan adalah hasil otoritatif per file.

- **Ukuran dan memori:** maks. 4 GB per file; estimasi memori puncak memunculkan peringatan. Bila masuk kategori blok, penulisan hanya bisa dilanjutkan lewat mode hemat memori (batch) atau konfirmasi risiko eksplisit (satu file); quick-save tidak bisa melewatinya.
- **Cakupan perubahan:** hanya field yang Anda ubah yang ditulis. Ini bukan janji bahwa semua tag yang tidak didukung tetap utuh.
- **Tanda tangan digital:** mengedit PDF atau dokumen Office bertanda tangan membuat tanda tangannya tidak valid.
- **Format tertentu:** chapter dan attachment MKV/WebM umumnya tidak ikut terbawa; FLAC-in-Ogg dan Speex tidak didukung; PDF terenkripsi tidak didukung dan Office terenkripsi ditolak.
- **Pemutar:** sebagian pemutar tidak menampilkan sampul Ogg/Opus atau warna subtitle yang tertanam.

Rincian lengkap per format: [docs/id/LIMITATIONS.md](https://github.com/mifada2543/meinsert/blob/main/docs/id/LIMITATIONS.md).

## Bahasa antarmuka

Pilih **ID** (Indonesia) atau **EN** (English) di header beranda, editor satu file, maupun batch. Di layar kecil (≤700px), tombolnya ada di dalam menu ☰ bersama tombol tema dan **Penyimpanan & Offline**.

- Pilihan disimpan secara lokal dengan kunci `meinsert-language`.
- Tanpa preferensi, bahasa browser Indonesia/Inggris dipakai; bahasa lain memakai Indonesia sebagai fallback.
- Pergantian bahasa tidak memuat ulang halaman dan tidak mengubah file, nilai metadata, atau skema laporan JSON/CSV.
- Dokumentasi: **[Indonesia](https://github.com/mifada2543/meinsert/blob/main/README.md)** · **[English](https://github.com/mifada2543/meinsert/blob/main/README-en.md)**.

## Instalasi CLI (npm)

Prasyarat: Node.js 18.3 atau lebih baru. CLI hanya menyajikan file situs statis yang sudah termasuk dalam paket; semua pemrosesan berkas tetap di browser. Paket npm diuji dari tarball hasil `npm pack`, bukan hanya dari source repository.

```bash
npm install -g @mifada2543/meinsert
meinsert
# MeInsert 2.2.3 siap di http://127.0.0.1:8000/
```

Instalasi lokal dalam proyek juga didukung:

```bash
npm install @mifada2543/meinsert
npx meinsert
```

```bash
meinsert -p 8080                                # port lain
meinsert -H 127.0.0.1                           # alamat bind (default)
meinsert -H 0.0.0.0                             # hanya bila ingin diakses dari jaringan
meinsert --cert fullchain.pem --key privkey.pem # HTTPS langsung
meinsert -h                                     # bantuan
meinsert -v                                     # versi
```

- Default `127.0.0.1:8000`; port divalidasi 1-65535 dan `--cert`/`--key` harus berpasangan.
- Hanya `GET` dan `HEAD`. `package.json`, `bin/`, dotfile (kecuali `.well-known/security.txt`), `tests/`, `scripts/`, `docs/`, dan `node_modules` selalu 404.
- `--host` kosong atau tidak valid ditolak. Bind ke `0.0.0.0` atau alamat non-loopback hanya bila diminta secara eksplisit; CLI memberi peringatan karena situs menjadi terbuka ke jaringan.
- Browser hanya menganggap `localhost` sebagai secure context. Tanpa HTTPS, akses dari perangkat lain membuat Web Crypto mati dan gambar gagal dibaca; CLI memperingatkan bila bind ke selain loopback tanpa TLS.
- File sertifikat dan private key divalidasi sebagai PEM. Isi private key tidak pernah dicetak ke log; pesan error hanya menyebut nama file.
- Header CSP server lokal menghapus origin beacon Cloudflare yang disuntikkan host produksi. Paket npm tidak memuat beacon tersebut, jadi tidak ada skrip analitik yang diizinkan.
- CLI tidak menyediakan autentikasi. Jalankan di localhost atau di belakang reverse proxy/TLS untuk akses jaringan; jangan mengeksposnya langsung ke internet.

### Reverse proxy HTTPS

Contoh nginx; ganti nama host dan path sertifikat sesuai milik Anda:

```nginx
server {
    listen 443 ssl;
    server_name meinsert.example.com;

    ssl_certificate     /etc/letsencrypt/live/meinsert.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/meinsert.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
    }
}
```

### Unit systemd

```ini
[Unit]
Description=MeInsert metadata editor
After=network-online.target

[Service]
Type=simple
DynamicUser=yes
ExecStart=/usr/local/bin/meinsert -H 127.0.0.1 -p 8000
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Simpan sebagai `/etc/systemd/system/meinsert.service`, lalu jalankan `systemctl enable --now meinsert`.

## Instalasi cepat (XAMPP)

Tidak perlu build. File HTML/CSS/JS statis dan library vendor sudah termasuk di repositori.

```bash
# 1. Letakkan salinan di folder htdocs XAMPP Anda, lalu buka di browser
git clone https://github.com/mifada2543/meinsert.git MeInsert
# http://localhost/MeInsert/
```

`npm install` **tidak** diperlukan untuk memakai aplikasi. Perintah `npm install` dan `npm run vendor` hanya dibutuhkan jika Anda **mengembangkan** atau memperbarui library (lihat [CONTRIBUTING.md](https://github.com/mifada2543/meinsert/blob/main/CONTRIBUTING.md)).

Gunakan menu browser **Install / Tambahkan ke layar utama** untuk memasang PWA.

> [!NOTE]
> Kunjungan pertama tetap online sampai browser selesai menyimpan halaman dan aset utamanya. Setelah itu halaman bisa dibuka offline. Library vendor dan ExifTool WASM (~27 MB) diambil saat pertama dipakai lalu disimpan. Verifikasi integritas SHA-256 engine WASM memerlukan Web Crypto; tanpa `crypto.subtle` unduhan engine gagal, bukan memakai fallback validasi struktural. Di pengaturan **Penyimpanan & Offline** Anda bisa memilih mode Hemat, Siap sebagian, atau Unduh semuanya.

Menjalankan server lokal tanpa XAMPP:

```bash
npm run serve  # http://localhost:8000
```

Catatan hosting: `.htaccess` untuk Apache/XAMPP, `_headers` untuk Netlify/Cloudflare Pages, dan GitHub Pages mengabaikan keduanya. Lihat [panduan deployment](https://github.com/mifada2543/meinsert/blob/main/docs/id/deployment.md).

## Cara memverifikasi klaim lokal

1. Buka DevTools → **Network**.
2. Buka file, ubah metadata, lalu simpan.
3. Seharusnya **tidak ada permintaan ke alamat lain**; semua proses terjadi di browser Anda.
4. Setelah kunjungan pertama, aktifkan mode pesawat: halaman dan editor tetap bisa dipakai.

Aturan keamanan konten (`Content-Security-Policy`) dikirim lewat tag meta di enam halaman (`index`, `single`, `batch`, `about`, `privacy`, `Terms`) dan dikonfigurasi pula di `_headers` / `.htaccess` untuk host; direktif seperti `connect-src 'self'` membatasi koneksi jaringan dari halaman, dan `script-src` mengizinkan beacon Cloudflare yang disuntikkan host. Konfigurasi di repo hanya berlaku pada host yang mendukungnya; GitHub Pages mengabaikan keduanya, sehingga header HTTP produksi ditentukan di edge. Cek 2026-12-06 masih menunjukkan CSP HTTP hanya `frame-ancestors 'none'` tanpa `Permissions-Policy`; SEC-003 (temuan audit: CSP HTTP produksi belum lengkap) tetap terbuka.

Panduan lengkap beserta penjelasan beacon analitik host produksi: [docs/id/security.md](https://github.com/mifada2543/meinsert/blob/main/docs/id/security.md). Pemeriksaan otomatis: `node tests/e2e/security.mjs`.

## Dokumentasi lanjutan

Detail teknis dipisahkan dari README agar halaman ini tetap ringkas.

| Dokumen | Isi |
|---|---|
| [Peta dokumentasi](https://github.com/mifada2543/meinsert/blob/main/docs/id/README.md) | Tempat mulai: dokumen, audiens, dan bahasanya. |
| [Pemecahan masalah](https://github.com/mifada2543/meinsert/blob/main/docs/id/TROUBLESHOOTING.md) | Gejala umum, penyebab, dan tindakan aman. |
| [Panduan pengujian](https://github.com/mifada2543/meinsert/blob/main/docs/id/TESTING.md) | Lapisan tes, perintah, dan variabel lingkungan. |
| [Checklist rilis](https://github.com/mifada2543/meinsert/blob/main/docs/id/RELEASING.md) | Sinkronisasi versi dan cache untuk maintainer. |
| [Arsitektur & struktur proyek](https://github.com/mifada2543/meinsert/blob/main/docs/id/ARCHITECTURE.md) | Alur kerja, modul, worker, dan WASM. |
| [Keterbatasan & temuan kompatibilitas](https://github.com/mifada2543/meinsert/blob/main/docs/id/LIMITATIONS.md) | Batas per format, verifikasi, dan bukti harness. |
| [Verifikasi klaim lokal](https://github.com/mifada2543/meinsert/blob/main/docs/id/security.md) | DevTools, mode pesawat, dan CSP. |
| [Deployment & header hosting](https://github.com/mifada2543/meinsert/blob/main/docs/id/deployment.md) | `.htaccess`, `_headers`, GitHub Pages, dan cache `/sw.js`. |
| [Halaman Tentang](https://meinsert.my.id/about.html) | Penjelasan singkat untuk pengguna baru. |
| [Catatan peluncuran](https://github.com/mifada2543/meinsert/blob/main/docs/id/launch-notes.md) | Ringkasan rilis. |
| [Panduan kontribusi](https://github.com/mifada2543/meinsert/blob/main/CONTRIBUTING.md) | Aturan proyek, skrip npm, dan cara menambah format. |
| [Catatan perubahan](https://github.com/mifada2543/meinsert/blob/main/CHANGELOG.md) | Riwayat perubahan. |

## Pengembangan

Prasyarat: Node.js 22. Instal dependensi pengembangan dengan `npm ci`. Aturan kontribusi lengkap ada di [CONTRIBUTING.md](https://github.com/mifada2543/meinsert/blob/main/CONTRIBUTING.md).

### Perintah utama

| Perintah | Fungsi |
|---|---|
| `npm run serve` | Server lokal di `http://localhost:8000`. |
| `npm run test:fast` | Gate cepat tanpa browser: unit + lint + CSS + kebijakan. |
| `npm test` | Unit test. |
| `npm run lint` | ESLint. |
| `npm run check:css` | Pastikan bundel CSS sinkron dengan sumber. |
| `npm run check:policies` | Pastikan halaman kebijakan sinkron dengan Markdown. |
| `npm run build:css` | Regenerasi `app.bundle.css`. |
| `npm run build:policies` | Regenerasi halaman kebijakan dari Markdown. |
| `npm run test:e2e` | Smoke test browser (satu suite). |
| `npm run test:e2e:all` | Seluruh suite E2E dalam satu proses Chrome (CDP). |
| `npm run test:compat` | Kasus kompatibilitas dengan fixture nyata. |

CI membagi suite E2E ke 4 runner: `MEINSERT_E2E_SHARD=1/4 npm run test:e2e:all`.

### Suite E2E per fitur

| Perintah | Cakupan |
|---|---|
| `npm run test:preview` | Animasi buka/tutup pratinjau. |
| `npm run test:action-bar` | Action bar dan panel Opsi. |
| `npm run test:about` | Halaman Tentang dan menu mobile. |
| `npm run test:offline` | Pengaturan Penyimpanan & Offline. |
| `npm run test:reveal` | Animasi muncul saat scroll. |
| `npm run test:i18n` | UI bilingual dan offline. |
| `npm run test:undo` · `npm run test:undo:batch` | Undo/redo satu file dan batch. |
| `npm run test:security` | CSP dan audit jaringan. |
| `npm run test:engine` | Unduh dan status engine WASM. |
| `npm run test:wasm-integrity` | E2E WASM dengan Service Worker aktif. |
| `npm run test:timed-text` | Editor lirik/subtitle dan preferensi tampilan. |
| `npm run test:quick-save` | Simpan cepat. |
| `npm run test:clean` | Bersihkan metadata (satu file dan batch). |
| `npm run test:office` | Dokumen Office OOXML/ODF. |

## Lisensi

**Kode aplikasi:** [MeInsert Source-Available License v1.0](https://github.com/mifada2543/meinsert/blob/main/LICENSE) — Copyright (C) 2026 mifada2543.

**Source:** [github.com/mifada2543/meinsert](https://github.com/mifada2543/meinsert). Tautan **Source** juga ada di footer setiap halaman.

**Pemberitahuan:** [NOTICE.md](https://github.com/mifada2543/meinsert/blob/main/NOTICE.md) (Indonesia) · [NOTICE-en.md](https://github.com/mifada2543/meinsert/blob/main/NOTICE-en.md) (English).

### Atribusi pihak ketiga

Library pihak ketiga yang dibundel tetap berada di bawah lisensi aslinya. Lihat [indeks atribusi](https://github.com/mifada2543/meinsert/blob/main/assets/THIRD_PARTY_LICENSES.md).

- **ExifTool 13.60** (Artistic/GPL), **@colorhythm/exiftool-wasm** (Apache-2.0) + **zeroperl** (MIT)
- **Mediabunny** (MPL-2.0), **pdf-lib**, **browser-id3-writer**, **fflate** (MIT)
- **Font IBM Plex** — SIL Open Font License 1.1
- **MEeL — editor LRC & helper teks berirama** (MeInsert Source-Available License v1.0, © 2026 Mifada) — kode adaptasi dari MEeL-HUB untuk editor lirik/subtitle; rilis asli MEeL tetap AGPL-3.0. Daftar file sumber dan tujuan ada di [NOTICE.md](https://github.com/mifada2543/meinsert/blob/main/NOTICE.md) dan [indeks atribusi](https://github.com/mifada2543/meinsert/blob/main/assets/THIRD_PARTY_LICENSES.md).
- **Gambar merek** — karya asli proyek; lihat [provenance](https://github.com/mifada2543/meinsert/blob/main/assets/img/PROVENANCE.md).

### Lisensi dan monetisasi

Lisensi ini bukan lisensi *open source*: Versi Asli boleh dipakai dan di-host untuk keperluan internal tanpa batas pengguna, sedangkan **Versi Modifikasi untuk penggunaan internal dibatasi maksimal tiga orang**. Hosting Publik boleh tanpa batas pengguna jika gratis, tanpa iklan, dan mematuhi kewajiban NOTICE. **Monetisasi hosting, akses, atau distribusi memerlukan izin tertulis terpisah** dari Pemegang Hak; pekerjaan jasa dengan MeInsert tetap diperbolehkan. Rilis sebelum lisensi ini tetap tunduk pada lisensi semula (§7 [LICENSE](https://github.com/mifada2543/meinsert/blob/main/LICENSE)). Teks LICENSE yang mengikat; ringkasan lengkap ada di [NOTICE.md](https://github.com/mifada2543/meinsert/blob/main/NOTICE.md) / [NOTICE-en.md](https://github.com/mifada2543/meinsert/blob/main/NOTICE-en.md).

### Catatan penggunaan yang pantas

MeInsert hanya menyediakan *alat* untuk membaca dan menulis tag standar. Anda bertanggung jawab atas file milik Anda: jangan menghapus atau memalsukan atribusi hak cipta, dan patuhi hukum setempat.

## Kebijakan penggunaan dan privasi

| Dokumen | Halaman | Sumber |
|---|---|---|
| Kebijakan Penggunaan | [Halaman ID/EN](https://meinsert.my.id/Terms.html) | [Indonesia](https://github.com/mifada2543/meinsert/blob/main/TERMS.md) · [English](https://github.com/mifada2543/meinsert/blob/main/TERMS-en.md) |
| Kebijakan Privasi | [Halaman ID/EN](https://meinsert.my.id/privacy.html) | [Indonesia](https://github.com/mifada2543/meinsert/blob/main/PRIVACY.md) · [English](https://github.com/mifada2543/meinsert/blob/main/PRIVACY-en.md) |
| Keamanan | [SECURITY.md](https://github.com/mifada2543/meinsert/blob/main/SECURITY.md) | [security.txt](https://meinsert.my.id/.well-known/security.txt) |

**Isi berkas, metadata yang diedit, sampul, dan hasil pemrosesan tidak dikirim atau diunggah ke server oleh engine aplikasi resmi.** Situs resmi menggunakan **Cloudflare Web Analytics** untuk statistik kunjungan halaman publik dan performa situs, bukan untuk membaca berkas atau perubahan metadata. Crawling mesin pencari tidak memerlukan analytics. Baca [Kebijakan Privasi](https://github.com/mifada2543/meinsert/blob/main/PRIVACY.md) dan [docs/id/security.md](https://github.com/mifada2543/meinsert/blob/main/docs/id/security.md) untuk rincian dan cara memverifikasi klaim pemrosesan lokal.

**Pemalsuan untuk menipu atau melakukan pelanggaran hukum dilarang.** Pelanggaran yang terbukti dapat dikenai sanksi sesuai hukum dan proses pihak berwenang; MeInsert tidak menjatuhkan hukuman otomatis. Kebijakan penggunaan tidak menambahkan pembatasan pada Lisensi MeInsert Source-Available v1.0.

---

<div align="center">

**MeInsert** — Dibuat untuk file yang ingin tetap privat.

Tidak ada backend · Tidak ada upload · 100% di perangkat Anda

[Kembali ke atas](#meinsert)

</div>
