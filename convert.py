#!/usr/bin/env python3
"""Ubah data/Daftar_Jenis_Kayu.xlsx menjadi public/data/jenis.json.

Struktur sheet sumber:
  - Satu baris dengan kolom "Nama Dagang" terisi = awal satu jenis kayu.
  - Baris di bawahnya yang kolom "Nama Dagang"-nya kosong = tambahan nama botani,
    sinonim, nama daerah, dst. untuk jenis yang sama (fill down).

Pemakaian:
  python scripts/convert.py
  python scripts/convert.py --src data/Daftar_Jenis_Kayu.xlsx --out public/data/jenis.json
"""
import argparse
import json
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

import openpyxl

# awal judul sheet (huruf kecil) -> (label kelompok, kode id)
KELOMPOK = [
    ("indah satu", "Indah I", "i1"),
    ("indah dua", "Indah II", "i2"),
    ("komersial satu", "Komersial I", "k1"),
    ("komersial dua", "Komersial II", "k2"),
]

# nama kolom di sheet (huruf kecil) -> kunci di JSON
KOLOM = {
    "nama dagang": "dagang",
    "nama botani": "botani",
    "nama botani (sinonim)": "sinonim",
    "famili": "famili",
    "nama daerah": "daerah",
    "nama dagang internasional": "internasional",
    "nama negara lain": "negara_lain",
}
# kolom yang berisi daftar dipisah ; (atau koma)
KOLOM_DAFTAR = ["daerah", "internasional", "negara_lain"]
KOLOM_TEKS = ["botani", "sinonim", "famili"]


def bersihkan(v):
    """Ubah sel jadi teks rapi, atau None kalau kosong."""
    if v is None:
        return None
    s = str(v).replace("\xa0", " ")
    s = re.sub(r"\s*\n\s*", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s or None


def bersihkan_nama(s, ilmiah=False):
    """Buang penanda * dan backslash di ujung nama.
    Nama ilmiah (ilmiah=True) tidak dibuang titiknya: 'Warb.' dan 'spp.' harus utuh."""
    s = s.strip().replace("\\*", "*")
    s = s.rstrip("*").strip(" ,;\\" if ilmiah else " .,;\\")
    return s


def pecah_nama(teks):
    """Pecah sel berisi banyak nama. Pemisah utama ';'.
    Kalau tidak ada ';' tapi ada >=2 koma, koma dipakai sebagai pemisah."""
    if not teks:
        return []
    if ";" in teks:
        bagian = teks.split(";")
    elif teks.count(",") >= 2:
        bagian = teks.split(",")
    else:
        bagian = [teks]
    return [b for b in (bersihkan_nama(x) for x in bagian) if b]


def tambah_unik(daftar, item):
    kunci = item.lower()
    if all(x.lower() != kunci for x in daftar):
        daftar.append(item)


def cari_header(ws):
    """Kembalikan (nomor baris header, {kunci json: indeks kolom})."""
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        peta = {}
        for j, v in enumerate(row):
            k = bersihkan(v)
            if k and k.lower() in KOLOM:
                peta[KOLOM[k.lower()]] = j
        if "dagang" in peta and "botani" in peta:
            return i, peta
        if i > 10:
            break
    return None, None


def label_kelompok(judul):
    t = judul.lower().strip()
    for awal, label, kode in KELOMPOK:
        if t.startswith(awal):
            return label, kode
    return judul.strip(), re.sub(r"\W+", "", t)[:3] or "x"


def baca_sheet(ws, peringatan):
    label, kode = label_kelompok(ws.title)
    idx_header, peta = cari_header(ws)
    if idx_header is None:
        peringatan.append(f"Sheet '{ws.title}': header tidak ketemu, dilewati")
        return []

    hasil, cur = [], None
    for n, row in enumerate(ws.iter_rows(values_only=True)):
        if n <= idx_header:
            continue

        def sel(k):
            j = peta.get(k)
            return bersihkan(row[j]) if j is not None and j < len(row) else None

        dagang = sel("dagang")
        if dagang:
            dagang = bersihkan_nama(dagang)
            cur = {
                "id": f"{kode}-{len(hasil) + 1:03d}",
                "dagang": dagang,
                "kelompok": label,
                "botani": [], "sinonim": [], "famili": [],
                "daerah": [], "internasional": [], "negara_lain": [],
            }
            hasil.append(cur)
        elif cur is None:
            if any(sel(k) for k in peta):
                peringatan.append(f"Sheet '{ws.title}' baris {n + 1}: ada isi sebelum nama dagang pertama, dilewati")
            continue

        for k in KOLOM_TEKS:
            v = sel(k)
            if v:
                tambah_unik(cur[k], bersihkan_nama(v, ilmiah=(k != "famili")))
        for k in KOLOM_DAFTAR:
            for nama in pecah_nama(sel(k)):
                tambah_unik(cur[k], nama)
    return hasil


def main():
    akar = Path(__file__).resolve().parent.parent
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", default=str(akar / "data" / "Daftar_Jenis_Kayu.xlsx"))
    ap.add_argument("--out", default=str(akar / "public" / "data" / "jenis.json"))
    a = ap.parse_args()

    src, out = Path(a.src), Path(a.out)
    if not src.exists():
        sys.exit(f"File sumber tidak ada: {src}")

    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
    peringatan, semua = [], []
    for ws in wb.worksheets:
        semua += baca_sheet(ws, peringatan)

    per_kel = Counter(j["kelompok"] for j in semua)
    nama_ganda = [n for n, c in Counter(j["dagang"].lower() for j in semua).items() if c > 1]
    tanpa_botani = [j["dagang"] for j in semua if not j["botani"]]

    data = {
        "meta": {
            "sumber": src.name,
            "dibuat": date.today().isoformat(),
            "jumlah_jenis": len(semua),
            "per_kelompok": dict(per_kel),
        },
        "jenis": semua,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"Selesai: {len(semua)} jenis -> {out} ({out.stat().st_size / 1024:.0f} KB)")
    for k, v in per_kel.items():
        print(f"  {k}: {v}")
    if nama_ganda:
        print(f"Nama dagang yang muncul lebih dari sekali ({len(nama_ganda)}): {', '.join(sorted(nama_ganda)[:15])}"
              + (" ..." if len(nama_ganda) > 15 else ""))
    if tanpa_botani:
        print(f"Tanpa nama botani ({len(tanpa_botani)}): {', '.join(tanpa_botani[:10])}" + (" ..." if len(tanpa_botani) > 10 else ""))
    for p in peringatan:
        print("PERINGATAN:", p)


if __name__ == "__main__":
    main()
