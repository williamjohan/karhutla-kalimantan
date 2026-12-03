# Raw Data · Kelompok 2

File di folder ini adalah **file asli** dari sumbernya dan **tidak pernah diubah**. Semua perubahan dilakukan oleh notebook di `02_clean_data/`.

## 1. Data titik panas (utama)

| Item | Keterangan |
|---|---|
| Sumber | NASA FIRMS (Fire Information for Resource Management System) |
| Alamat unduh | https://firms.modaps.eosdis.nasa.gov/download/ → *Download yearly summary by country [.csv]* |
| Instrumen / satelit | VIIRS 375 m, satelit NOAA-20 (nama lain JPSS-1); kode produk VJ114IMG |
| Jenis pemrosesan | Standard Processing (SP), data final (bukan Near Real-Time) |
| Wilayah unduhan | Indonesia (satu negara penuh) |
| Periode | 1 Januari 2024 s.d. 31 Desember 2025 |
| Tanggal akses | 9 November 2026 |
| Format | CSV, 15 kolom |

| File | Baris | Ukuran (byte) | SHA-256 |
|---|---|---|---|
| `viirs-jpss1_2024_Indonesia.csv` | 116.040 | 9.408.241 | `f978dc06ac3d14c3852ab3a0410422346678a4f221179d8f2f891695caeeaaad` |
| `viirs-jpss1_2025_Indonesia.csv` | 94.458 | 7.646.219 | `3034d45ce3b106e9a507be3936f445df0e762d9d6cf4318244bb44b30a794b8e` |

**Ketentuan penggunaan.** NASA membagikan data FIRMS secara terbuka dan penuh. Pengguna yang menyalurkan data ke pihak lain diminta mencantumkan ucapan terima kasih berikut, dan data disediakan "apa adanya" sehingga tanggung jawab penggunaan ada pada pengguna.

> We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS) (https://earthdata.nasa.gov/firms), part of NASA's Land, Atmosphere Near real-time Capability for Earth observations (LANCE) (https://earthdata.nasa.gov/lance) and NASA's Earth Science Data and Information System (ESDIS).

Rujukan kebijakan: https://www.earthdata.nasa.gov/learn/find-data/near-real-time/firms

## 2. Batas provinsi (pendukung)

| Item | Keterangan |
|---|---|
| File | `prov.geojson` (728.012 byte) |
| Sumber | GitHub `ans-4175/peta-indonesia-geojson`, berkas `indonesia-prov.geojson` |
| Isi | 34 provinsi Indonesia; batas Kalimantan dari Dukcapil (Desember 2019) |
| Tanggal akses | 9 November 2026 |
| Ketentuan penggunaan | Lisensi MIT (boleh dipakai dan disebarkan dengan mencantumkan hak cipta) |
| SHA-256 | `a8819a6e953396b0f1be4d5be6ea7d9306db07160e1992122501aa0d0578b523` |

## 3. Cara memeriksa keaslian file

Di Anaconda Prompt:

```bash
certutil -hashfile viirs-jpss1_2024_Indonesia.csv SHA256
```

Di Linux/macOS: `sha256sum viirs-jpss1_2024_Indonesia.csv`. Hasilnya harus sama dengan tabel di atas.
