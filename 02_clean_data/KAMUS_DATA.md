# Kamus Data · `hotspot_kalimantan_clean.csv`

Dataset bersih hasil notebook `01_preprocessing.ipynb`. **61.390 baris × 11 kolom**, satu baris = satu titik panas api vegetasi di Pulau Kalimantan, periode 2024–2025.

SHA-256: `8f6eedf6c1a0f4ed30b73557c7cc9d83cf131c58cda7733d1fda5139501dc57a`

| Kolom | Tipe | Satuan / nilai | Asal | Keterangan |
|---|---|---|---|---|
| `id_titik` | integer | 1–61.390 | dibuat | Nomor unik, urut menurut tanggal dan jam |
| `latitude` | desimal | derajat (−4,17 s.d. 4,35) | FIRMS | Lintang pusat piksel 375 m |
| `longitude` | desimal | derajat (108,68 s.d. 118,98) | FIRMS | Bujur pusat piksel 375 m |
| `bright_ti4` | desimal | Kelvin (295,0 s.d. 367,0) | FIRMS | Suhu kecerahan kanal I-4; 367 K berarti sensor jenuh |
| `frp` | desimal | megawatt (0,09 s.d. 550,26) | FIRMS | Fire Radiative Power, energi panas api |
| `acq_date` | tanggal | YYYY-MM-DD | FIRMS | Tanggal perekaman |
| `acq_time_utc` | teks | HH:MM (UTC) | diperbaiki | Dari `acq_time` angka (mis. 424) menjadi "04:24" |
| `confidence` | kategori | n, h | FIRMS | Keyakinan deteksi; l sudah dibuang |
| `provinsi` | kategori | 5 provinsi Kalimantan | dibuat | Hasil spatial join dengan `prov.geojson` |
| `tahun` | integer | 2024, 2025 | dibuat | Diturunkan dari `acq_date` |
| `bulan` | integer | 1–12 | dibuat | Diturunkan dari `acq_date` |

**Kolom FIRMS yang tidak dibawa:** `bright_ti5`, `scan`, `track`, `daynight` (tidak dipakai analisis), `satellite`, `instrument`, `version` (nilainya sama di semua baris), `type` (semuanya 0 setelah disaring), `acq_time` asli (diganti `acq_time_utc`).

**Jumlah per provinsi**

| Provinsi | 2024 | 2025 | Total |
|---|---|---|---|
| Kalimantan Barat | 16.320 | 18.704 | 35.024 |
| Kalimantan Timur | 8.120 | 3.980 | 12.100 |
| Kalimantan Tengah | 4.510 | 3.607 | 8.117 |
| Kalimantan Selatan | 2.278 | 1.365 | 3.643 |
| Kalimantan Utara | 1.574 | 932 | 2.506 |
| **Total** | **32.802** | **28.588** | **61.390** |
