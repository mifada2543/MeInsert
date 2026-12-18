<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Panduan gaya dokumentasi

[English](../en/STYLE-GUIDE.md)

> Cara Markdown ditulis di repositori ini agar setiap halaman tampil dan dibaca
> sama. Berlaku untuk semua file `*.md` yang ditulis MeInsert sendiri.

## Daftar isi

- [Prinsip](#prinsip)
- [Anatomi halaman](#anatomi-halaman)
- [Aturan format](#aturan-format)
- [Halaman dua bahasa](#halaman-dua-bahasa)
- [Batasan khusus file](#batasan-khusus-file)
- [Checklist sebelum commit](#checklist-sebelum-commit)

## Prinsip

1. **Jawab lebih dulu.** Layar pertama menyatakan apa isi halaman, untuk siapa,
   dan ke mana berikutnya.
2. **Satu ide per bagian.** Bagian pendek dengan judul deskriptif lebih baik
   daripada dinding teks panjang.
3. **Utamakan struktur daripada prosa saat pembaca memindai.** Pakai tabel untuk
   data acuan, daftar bernomor untuk prosedur, dan bullet untuk fakta tanpa urutan.
4. **Benar dulu, baru terdengar bagus.** Sebut batasan apa adanya; jangan pernah
   menggambarkan keterbatasan sebagai fitur. Hindari angka yang cepat basi (total
   tes, jumlah suite) kecuali ada skrip yang memverifikasinya.
5. **Jaga kesetaraan kedua bahasa.** Halaman Indonesia dan Inggris harus
   menyampaikan hal yang sama.

## Anatomi halaman

Setiap halaman mengikuti urutan ini:

1. Tiga baris komentar provenance di atas file (jika file sudah memilikinya —
   lihat catatan di bawah).
2. Satu judul `#`.
3. Satu kalimat pembuka atau blockquote singkat yang merangkum halaman.
4. Daftar `## Daftar isi` bila halaman punya lebih dari empat bagian.
5. Isi, memakai bagian `##` dan hanya bila perlu `###` serta `####`.
6. Tautan silang ke halaman terkait di akhir.

> [!NOTE]
> Komentar `reference build:` adalah penanda provenance non-fungsional. Pertahankan
> pada file yang sudah memilikinya; lihat
> [CONTRIBUTING.md](../../CONTRIBUTING.md#the-reference-build-marker).

## Aturan format

| Topik | Aturan |
|---|---|
| Judul | Satu H1 per file; jangan lewat level; kalimat huruf kecil awal; tanpa tanda baca di akhir. |
| Panjang baris | Bungkus prosa sekitar 80 kolom. Tabel dan URL dikecualikan. |
| Penekanan | **Tebal** untuk label UI dan peringatan utama, *miring* untuk istilah, `code` untuk identifier, jalur, perintah, dan nilai. |
| Blok kode | Selalu sertakan tag bahasa (`bash`, `text`, `js`, `mermaid`). |
| Daftar | `-` untuk bullet; `1.` untuk langkah berurutan. Jaga paralelisme grammar tiap butir. |
| Tabel | Pakai untuk data acuan dengan kolom sama di setiap baris. Rata kanan kolom angka. |
| Tautan | Jalur relatif untuk file di repo; teks tautan deskriptif, jangan pernah "klik di sini". Periksa anchor setelah mengganti judul. |
| Callout | Sintaks alert GitHub: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`. Pakai secukupnya, maksimal satu per bagian. |
| Emoji | Tidak di judul, tabel, atau teks isi. Satu-satunya pengecualian ☰ dan ✕ yang memang nama kontrol UI. |
| Badge | Satu baris, gaya `flat-square`, maksimal tiga. Badge versi memakai URL dinamis shields.io `github/package-json/v/...`; jangan menulis versi aplikasi statis. |
| Diagram | Utamakan blok Mermaid agar diff bersih. |

## Halaman dua bahasa

- **Pasangan seluruh halaman** (`README.md` / `README-en.md`, `TERMS.md` /
  `TERMS-en.md`, dan sebagainya): jaga kedua file tetap identik secara struktural
  dan saling menaut di atas.
- **Dokumen di direktori bahasa** (`docs/en/*.md` dan `docs/id/*.md`): simpan
  satu bahasa per file. Sertakan tautan ke versi bahasa lain tepat di bawah judul.
  Struktur, urutan bagian, tabel, dan daftar harus sama di kedua versi.
- Terjemahkan maknanya, bukan urutan katanya. Identifier, perintah, dan nama file
  tidak diterjemahkan.

## Batasan khusus file

Beberapa file dibaca kode atau disajikan apa adanya, sehingga punya aturan tambahan.

| File | Batasan | Diverifikasi oleh |
|---|---|---|
| `README.md`, `README-en.md` | Urutan level judul sama; kumpulan tautan `docs/*.md` sama setelah awalan `docs/en/` atau `docs/id/` dinormalisasi; badge versi dinamis; maksimal tiga badge; tautan relatif dan anchor valid; tidak ada nomor versi aplikasi, tanggal, atau ID audit; tidak ada kalimat yang menyajikan fitur yang sudah rilis sebagai rencana. | `tests/unit/readme-parity.test.js` |
| `PRIVACY*.md`, `TERMS*.md` | Dirender oleh `scripts/build-policies.mjs`. Hanya judul baris pertama `# MeInsert — …`, baris navigasi, `##`, paragraf, `-` dan `1.`, tautan, **tebal**, dan `code`. Tanpa tabel, blockquote, atau HTML. Regenerate dengan `npm run build:policies`. | `npm run check:policies` |
| `NOTICE*.md`, `assets/THIRD_PARTY_LICENSES.md` | Ditaut dari footer setiap halaman dan disajikan sebagai teks polos, jadi harus tetap enak dibaca mentah: tanpa HTML dan tanpa sintaks alert. | Tinjau manual |
| `LICENSE`, `NOTICE*.md` | Mengikat dan dua bahasa; ringkasan bahasa plain tidak boleh bertentangan dengan teks lisensi. Baris watermark kedua menyebut nama lisensi tanpa nomor versi; versi aktif mengikuti `LICENSE`. | Tinjau manual, `tests/unit/watermark.test.js` |
| `assets/vendor/licenses/*` | Teks lisensi upstream apa adanya. Jangan pernah diformat ulang. | Tinjau manual |
| `CHANGELOG.md` | Layout [Keep a Changelog](https://keepachangelog.com/), terbaru lebih dulu, bahasa Indonesia. | Tinjau manual |

## Checklist sebelum commit

- [ ] Satu H1, tidak ada level judul yang dilewat, dan setiap `#anchor` bisa resolusi.
- [ ] Tautan relatif menunjuk ke file yang ada.
- [ ] Blok kode punya tag bahasa; perintah sudah dijalankan minimal sekali.
- [ ] Versi Indonesia dan Inggris menyampaikan hal yang sama.
- [ ] Tidak ada angka, tanggal, atau nomor versi yang basi.
- [ ] `npm run test:fast` lolos (menjalankan tes parity README dan pengecekan policy).
