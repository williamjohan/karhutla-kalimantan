# Kamus Fitur · Minggu ke-12

Dibuat oleh `03_feature_engineering.ipynb` dari `02_clean_data/hotspot_kalimantan_clean.csv` (SHA-256 `8f6eedf6…dc57a`).
Satu baris = satu **sel grid 0,05° (±5,6 × 5,6 km)**. Malam = jam perekaman ≥ 12 UTC. Kemarau = Juli–Oktober.

## 1. `fitur_grid.csv` · 7.316 sel × 19 kolom (nilai asli, untuk dibaca dan untuk aplikasi)

SHA-256: `971b45e3d2e59fc99ce7ff0ead05c2e13628b86b9105114c655c4d1cb2518077`

| Kolom | Satuan | Arti | Dipakai model? |
|---|---|---|---|
| `id_sel` | - | Nomor sel, urut dari selatan ke utara lalu barat ke timur | kunci |
| `gx`, `gy` | derajat | Bujur dan lintang pusat sel | peta |
| `x_km`, `y_km` | km | Posisi pusat sel dalam kilometer | peta / DBSCAN spasial |
| `provinsi_utama` | - | Provinsi tempat sebagian besar titik di sel itu | keterangan |
| `jumlah_titik` | titik | Jumlah titik panas 2024–2025 | **ya** (log1p) |
| `hari_aktif` | hari | Jumlah tanggal berbeda yang ada titiknya | tidak (rho 0,95 dengan jumlah_titik) |
| `frp_total` | MW | Jumlah FRP semua titik | tidak (rho 0,90 dengan jumlah_titik) |
| `tahun_aktif` | 1 atau 2 | Berapa tahun sel itu ada titik | **ya**, sebagai `berulang` |
| `frp_rata` | MW | Rata-rata FRP | tidak (rho 0,88 dengan frp_median) |
| `frp_median` | MW | Median FRP, tahan nilai ekstrem | **ya** (log1p) |
| `frp_maks` | MW | FRP tertinggi | tidak (rho 0,90 dengan frp_rata) |
| `bt4_rata` | Kelvin | Rata-rata suhu kecerahan I-4 | tidak (tercampur suhu latar siang/malam, jenuh 367 K) |
| `porsi_malam` | 0–1 | Bagian titik yang terdeteksi malam | **ya** |
| `porsi_kemarau` | 0–1 | Bagian titik pada Juli–Oktober | keterangan |
| `berulang` | 0/1 | 1 bila sel aktif di 2024 dan 2025 | **ya** |
| `sumber_tetap` | 0/1 | 1 bila `hari_aktif` ≥ 30 dan `porsi_malam` ≥ 0,75 (curiga sumber panas tetap, bukan karhutla) | sel bernilai 1 **tidak ikut** model |

## 2. `fitur_siap_model.csv` · 7.284 sel × 9 kolom (masukan K-Means/DBSCAN Minggu ke-13)

SHA-256: `d688fd6dcdf00596c937e40acb69cfa7fbe67b029223d3915703fd27b3a745c1`

Kolom: `id_sel`, `gx`, `gy`, `x_km`, `y_km`, lalu empat fitur yang sudah **distandarkan (z-score)**:
`log_jumlah_titik`, `log_frp_median`, `berulang`, `porsi_malam`.

Rata-rata dan simpangan baku tiap fitur tersimpan di `parameter_fitur.json`. Data baru (misalnya data FIRMS 7 hari terakhir untuk aplikasi) **wajib** diubah memakai angka yang sama, bukan dihitung ulang.
