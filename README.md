# Daftar jenis kayu

Aplikasi web statis untuk mencari jenis kayu (nama dagang, nama botani, nama daerah) dan mencocokkan daftar nama dari Excel sekaligus. Data berasal dari `data/Daftar_Jenis_Kayu.xlsx` (sheet Indah I, Indah II, Komersial I, Komersial II).

Tidak ada server dan tidak ada proses build. Seluruh aplikasi adalah folder `public/`.

## Struktur

```
data/Daftar_Jenis_Kayu.xlsx   sumber data
scripts/convert.py            xlsx -> public/data/jenis.json
public/index.html             halaman
public/style.css
public/match.js               logika pencarian dan pencocokan
public/app.js                 tampilan
public/data/jenis.json        hasil konversi (di-commit)
public/_headers               aturan cache Cloudflare Pages
```

## Memperbarui data

```bash
pip install -r scripts/requirements.txt
python scripts/convert.py
```

Skrip membaca setiap sheet, menggabungkan baris lanjutan (baris tanpa Nama Dagang) ke jenis di atasnya, memecah nama daerah yang dipisah `;`, lalu menulis `public/data/jenis.json`. Di akhir, skrip mencetak jumlah jenis per kelompok dan nama dagang yang muncul lebih dari sekali. Commit file JSON-nya.

## Mencoba di komputer

```bash
cd public
python -m http.server 8000
```

Buka http://localhost:8000.

## GitHub

```bash
git init
git add .
git commit -m "Aplikasi daftar jenis kayu"
git branch -M main
git remote add origin https://github.com/USERNAME/jenis-kayu.git
git push -u origin main
```

## Cloudflare Pages

1. Di dashboard Cloudflare, buka Workers & Pages, buat proyek Pages, lalu hubungkan ke repo GitHub tadi.
2. Framework preset: None. Build command: kosongkan. Build output directory: `public`.
3. Simpan dan deploy. Setiap `git push` ke `main` otomatis memperbarui situsnya.

Alternatif tanpa Git: `npx wrangler pages deploy public --project-name jenis-kayu`.

## Catatan

- Halaman memuat font dari Google Fonts dan SheetJS dari cdnjs. Kalau salah satu gagal dimuat, pencarian tetap jalan; hanya impor dan unduh Excel yang bergantung pada SheetJS.
- Pencocokan di tab "Cek daftar nama": cocok persis (ejaan lama dan baru disamakan), lalu kemungkinan ejaan (selisih 1 sampai 2 huruf) untuk nama dagang. Kalau satu jenis bernama persis begitu sementara jenis lain hanya memakainya sebagai nama daerah, jenis yang bernama persis dipilih otomatis dan diberi catatan.
- Kelompok di data ini adalah Indah I/II dan Komersial I/II sesuai spreadsheet. Belum ada pemetaan ke kelompok harga patokan (Meranti, Rimba Campuran, dst.).
