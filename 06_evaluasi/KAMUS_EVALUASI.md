# Kamus Hasil Evaluasi · Minggu ke-14

Dibuat oleh `05_evaluation.ipynb`. Masukan yang diperiksa checksum-nya: file bersih M11, `fitur_siap_model.csv` M12, `hasil_klaster.csv` M13.

## `ringkasan_evaluasi.json`
SHA-256: `d9189f098381a765fb0a9de364d277bcd282c2e59bfb4461af6b63dfecff4cda`

Angka utama uji E1–E6 (stabilitas seed, bootstrap, validasi temporal, baseline, kesalahan, keputusan label).

## `validasi_temporal_sel.csv` · 5.944 sel (model 2024)
SHA-256: `25e587fa87f97de74afb09cddce86e20b909d4c74e757fc1448c8b3ef9a411e1`

| Kolom | Arti |
|---|---|
| `gx`, `gy`, `provinsi_utama` | Lokasi sel 0,05° |
| `jumlah_titik` | Titik panas 2024 (data latih) |
| `nama_klaster`, `risiko` | Klaster K-Means yang dilatih hanya dengan data 2024 |
| `titik_2025` | Titik panas 2025 di sel itu (data uji) |
| `kesalahan` | `Terlewat` (risiko rendah, ≥ 10 titik 2025), `Alarm palsu` (risiko tinggi, 0 titik 2025), atau kosong |

Catatan: pada model 2024, fitur `berulang` diganti padanannya, yaitu aktif di ≥ 2 bulan berbeda dalam 2024.
