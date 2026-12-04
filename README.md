# Proyek Big Data · Kelompok 2

**Analisis Spasial dan Klasterisasi Titik Panas Karhutla di Pulau Kalimantan Menggunakan K-Means Berbasis Data Satelit NASA FIRMS**

Fahrizal · Muhtar · William Johan Pakpahan · S1 Sistem Informasi, Universitas Dinamika

## Status: Minggu ke-14 (Evaluation)

Rencana M14–M15 dan lingkup MVP aplikasi web: lihat [`MVP_APLIKASI.md`](MVP_APLIKASI.md).

| Artefak wajib | Lokasi |
|---|---|
| 1. Raw data (file asli, sumber, periode, tanggal akses, ketentuan penggunaan) | `01_raw_data/` dan `01_raw_data/README_RAW_DATA.md` |
| 2. Clean data (dataset hasil cleaning dan notebook preprocessing) | `02_clean_data/hotspot_kalimantan_clean.csv`, `02_clean_data/01_preprocessing.ipynb`, `02_clean_data/KAMUS_DATA.md` |
| 3. Quality report (profil sebelum/sesudah, tabel masalah, keputusan cleaning) | `03_quality_report/Quality_Report_M11_Kelompok2.docx` beserta tabel CSV dan grafik |

| Artefak Minggu ke-12 | Lokasi |
|---|---|
| Notebook feature engineering | `04_fitur/03_feature_engineering.ipynb` |
| Tabel fitur per sel grid (nilai asli) | `04_fitur/fitur_grid.csv` |
| Tabel fitur siap model (terstandar) | `04_fitur/fitur_siap_model.csv` dan `04_fitur/parameter_fitur.json` |
| Kamus fitur | `04_fitur/KAMUS_FITUR.md` |
| Laporan fitur (ukuran grid, seleksi, standardisasi, keputusan) | `04_fitur/Laporan_Fitur_M12_Kelompok2.docx` beserta tabel dan grafik |

| Artefak Minggu ke-13 | Lokasi |
|---|---|
| Notebook model (pemilihan K, K-Means, DBSCAN pembanding) | `05_model/04_model_building.ipynb` |
| Hasil klaster per sel | `05_model/hasil_klaster.csv` |
| Model K-Means untuk data baru | `05_model/model_kmeans.json` |
| Kamus hasil model | `05_model/KAMUS_MODEL.md` |
| Laporan model | `05_model/Laporan_Model_M13_Kelompok2.docx` beserta tabel dan grafik |
| Simulasi klasterisasi di browser | `docs/simklaster.js` (halaman *Sim. klaster*) |

| Artefak Minggu ke-14 | Lokasi |
|---|---|
| Notebook evaluasi (E1–E6: stabilitas, validasi temporal, baseline, kesalahan) | `06_evaluasi/05_evaluation.ipynb` |
| Ringkasan angka evaluasi | `06_evaluasi/ringkasan_evaluasi.json` |
| Hasil validasi temporal per sel | `06_evaluasi/validasi_temporal_sel.csv` |
| Kamus hasil evaluasi | `06_evaluasi/KAMUS_EVALUASI.md` |
| Laporan evaluasi | `06_evaluasi/Laporan_Evaluasi_M14_Kelompok2.docx` beserta tabel dan grafik |

## Struktur folder

```
Kelompok2_BigData_Karhutla/
├── README.md
├── environment.yml
├── 01_raw_data/          file asli, tidak pernah diubah
├── 02_clean_data/        notebook preprocessing + dataset bersih
├── 03_quality_report/    laporan kualitas data + tabel + grafik
├── 04_fitur/             notebook fitur + tabel fitur + laporan fitur
├── 05_model/             notebook model + hasil klaster + laporan model
├── 06_evaluasi/          notebook evaluasi + validasi temporal + laporan evaluasi
```

Folder untuk minggu berikutnya (model, evaluasi, prototype) ditambahkan bertahap dengan pola yang sama.

## Cara mengulang (reproduksi)

1. Buka **Anaconda Prompt**, masuk ke folder ini, lalu buat environment sekali saja:

   ```bash
   conda env create -f environment.yml
   conda activate karhutla
   ```

2. Jalankan notebook dari folder `02_clean_data`:

   ```bash
   cd 02_clean_data
   jupyter lab
   ```

3. Buka `01_preprocessing.ipynb`, lalu pilih **Run → Run All Cells** (±1–2 menit).

Notebook membaca file di `01_raw_data/` dan menulis ulang `hotspot_kalimantan_clean.csv` serta isi `03_quality_report/`. Hasilnya harus **61.390 baris**. Checksum file bersih tercatat di `KAMUS_DATA.md` untuk pembanding.

4. Setelah itu jalankan `04_fitur/03_feature_engineering.ipynb` dengan cara yang sama (±10 detik). Hasilnya harus **7.316 sel** di `fitur_grid.csv` dan **7.284 sel** di `fitur_siap_model.csv`; checksum keduanya tercatat di `04_fitur/KAMUS_FITUR.md`.

## Aplikasi web progress (`docs/`)

Halaman web statis yang menampilkan hasil tiap pertemuan di peta (Leaflet). Setiap minggu ada bagian baru: M11 data bersih, M12 fitur per sel, lalu M13 klaster, dan seterusnya.

**Simulasi cleansing** (`docs/simulasi.js`) menjalankan ulang pembersihan M11 di browser dalam 5 fase: (1) baca data mentah dan profil 15 kolom, (2) pilih kolom yang dipakai, (3) atur filter baris (type, confidence, wilayah, jarak pantai), (4) eksekusi tahap demi tahap dengan peta, (5) hasil, unduhan, dan riwayat eksekusi. Pilihan kolom dan filter bisa diubah lalu dieksekusi ulang. Dengan pengaturan *Sesuai notebook M11*, jumlah per tahap, jumlah per provinsi, dan checksum SHA-256 file bersih identik dengan notebook. Bisa juga dipakai untuk CSV FIRMS baru yang diunggah sendiri.

**Tanpa install:** kedua notebook bisa dibuka di Google Colab. Sel pertama otomatis mengambil repo ini bila dijalankan di Colab.

- **Memperbarui data aplikasi** setelah notebook dijalankan ulang:
  `python tools/ekspor_web.py` (membuat ulang file di `docs/data/`).
- **Mencoba di komputer sendiri:** `cd docs` lalu `python -m http.server 8000`, buka `http://localhost:8000`.
  (Membuka `index.html` langsung dengan klik dua kali tidak akan memuat data karena dibatasi browser.)
- **Online:** GitHub Pages dengan sumber cabang `main`, folder `/docs`.
5. Setelah itu jalankan `05_model/04_model_building.ipynb` (±15 detik). Checksum `hasil_klaster.csv` dan `model_kmeans.json` tercatat di `05_model/KAMUS_MODEL.md`.
6. Setelah itu jalankan `06_evaluasi/05_evaluation.ipynb` (±1 menit, termasuk 100 bootstrap). Checksum hasilnya tercatat di `06_evaluasi/KAMUS_EVALUASI.md`.
