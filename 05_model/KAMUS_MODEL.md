# Kamus Hasil Model · Minggu ke-13

Dibuat oleh `04_model_building.ipynb` dari `04_fitur/fitur_siap_model.csv` (SHA-256 `d688fd6d…a745c1`).

## `hasil_klaster.csv` · 7.284 sel

SHA-256: `ede660dad72bd9bd7abb40f36eb360c0f06aa30f25e3880efb4804c7079bc1aa`

| Kolom | Arti |
|---|---|
| `id_sel`, `gx`, `gy`, `provinsi_utama` | Identitas dan lokasi sel (sama dengan `fitur_grid.csv`) |
| `jumlah_titik`, `frp_median`, `berulang`, `porsi_malam` | Nilai asli empat fitur, untuk dibaca |
| `klaster` | Nomor klaster K-Means 1–4 (tetap, tidak bergantung urutan acak) |
| `nama_klaster` | 1 Berulang · 2 Dominan malam · 3 Sporadis kuat · 4 Sporadis kecil |
| `risiko` | Tinggi (Berulang) · Sedang (Dominan malam, Sporadis kuat) · Rendah (Sporadis kecil) |
| `dbscan` | Label DBSCAN pembanding (eps 0,6, minPts 8); -1 = noise |

## `model_kmeans.json`

SHA-256: `ef18ee774d745cee96efaae36526070ee26661a39fac577545364444988f6609`

Pusat klaster (z-score) dan parameter transformasi fitur dari M12. Untuk mengelompokkan sel baru: hitung empat fitur, ubah dengan `log1p` dan z-score memakai rata-rata/simpangan baku di file ini, lalu pilih pusat klaster dengan jarak Euclid terdekat.

## Aturan penamaan klaster
1. Pusat dengan nilai `berulang` tertinggi → Berulang
2. Dari sisanya, `porsi_malam` tertinggi → Dominan malam
3. Dari sisanya, `log_frp_median` tertinggi → Sporadis kuat
4. Sisanya → Sporadis kecil
