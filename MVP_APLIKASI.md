# Grooming MVP Aplikasi Web · Kelompok 2 Big Data

**Proyek:** Analisis Spasial dan Klasterisasi Titik Panas Karhutla di Pulau Kalimantan Menggunakan K-Means Berbasis Data Satelit NASA FIRMS
**Status dokumen:** disepakati 4 Desember 2026 (K1 opsi A: API JSON statis + web/PWA). MVP P1–P7 sudah dibangun. Ruang produk dipindah ke aplikasi terpisah **Bara** (Next.js + TypeScript, repo `karhutla-app`) yang membaca API; repo ini menjadi situs riset dan API.
**Acuan:** slide dosen *Target Pencapaian Proyek Big Data Menuju UAS* (M11–M15 dan 8 poin presentasi UAS), proposal/blueprint kelompok, dan hasil M11–M13 di repo ini.

Dokumen ini menjawab dua hal:
1. **Per pertemuan M11–M15:** apa yang diminta dosen, pertanyaan apa yang dijawab, bukti apa yang ditunjukkan, dan bagian aplikasi mana yang memperagakannya.
2. **MVP aplikasi web:** fitur minimum yang harus jadi untuk demo UAS, serta yang sengaja *tidak* dikerjakan.

---

## 0. Keputusan yang perlu disepakati dulu

| # | Masalah | Opsi | Rekomendasi |
|---|---|---|---|
| K1 | Rumusan masalah 3 dan batasan masalah menyebut **REST API Node.js/Express + aplikasi mobile Flutter**. Yang sedang dibangun adalah **web statis (GitHub Pages) yang nanti dijadikan PWA**. | **A.** API JSON statis *read-only* di `docs/api/v1/` + dokumentasi OpenAPI, frontend web/PWA. **B.** Backend Express sungguhan di hosting gratis (Render/Railway) + web/PWA. **C.** Tetap Flutter. | **A.** Blueprint memang membatasi backend pada penyajian data *read-only*, dan datanya tidak berubah (2024–2025), jadi file JSON yang disajikan sebagai endpoint sudah menjawab RM3 tanpa server yang bisa mati saat demo. PWA bisa dipasang di ponsel, jadi tetap menjawab sisi "mobile". Opsi B dikerjakan hanya jika dosen mewajibkan Express. |
| K2 | Proposal menyebut wilayah **Asia Tenggara** dan satelit **VIIRS S-NPP**. Yang dipakai: **Pulau Kalimantan**, **VIIRS NOAA-20**. | Perbarui teks proposal/laporan akhir. | Perbarui di Bab 1 laporan akhir dengan alasan: cakupan dipersempit agar analisis mendalam (keputusan saat UTS); NOAA-20 memakai sensor dan resolusi 375 m yang sama dengan S-NPP. |
| K3 | Target M13 dosen menyebut **training dan testing**, padahal klasterisasi tidak punya label. | Padanan yang dipakai: **validasi temporal** (model dibentuk dari data 2024, diuji pada kejadian 2025) + **uji stabilitas**. | Sudah disetujui sebelumnya; dikerjakan di M14. |
| K4 | Label risiko **Dominan malam = Sedang** adalah penilaian kelompok, bukan hasil hitungan. | Tetap Sedang, atau naikkan ke Tinggi. | Putuskan **setelah** validasi temporal M14: kalau sel Dominan malam 2024 banyak terbakar lagi di 2025, naikkan ke Tinggi. Keputusan jadi berbasis data. |

---

## 1. Benang merah: rumusan masalah → pertemuan → aplikasi

| Rumusan masalah (proposal) | Dijawab di | Bukti untuk dosen | Halaman aplikasi |
|---|---|---|---|
| **RM1.** Bagaimana merancang *pipeline* Big Data untuk mengekstraksi dan membersihkan data satelit NASA FIRMS? | M11, M12 | Notebook bisa dijalankan ulang, checksum hasil, quality report, kamus data dan fitur | *Data bersih*, *Fitur*, **Simulasi cleansing** |
| **RM2.** Bagaimana mengimplementasikan klasterisasi (*unsupervised learning*) untuk mengelompokkan titik panas menjadi zona risiko? | M13, M14 | Pemilihan K, K-Means vs DBSCAN, uji stabilitas, validasi temporal | *Klaster*, **Simulasi klaster**, *Evaluasi* |
| **RM3.** Bagaimana menyajikan hasil analitik melalui API ke antarmuka aplikasi? | M15 | API JSON terdokumentasi, peta zona risiko, cek data terbaru, PWA di ponsel | **Peta zona risiko**, *Insight*, *Cek data terbaru*, *API* |

Alur yang diminta dosen: **DATA → MODEL → INSIGHT → SOLUSI**. Di aplikasi, alur ini menjadi dua wajah:

- **Ruang produk** (untuk pengguna akhir, misalnya BPBD atau Manggala Agni): peta zona risiko, insight, dan cek data terbaru. Inilah "solusi".
- **Ruang riset** (untuk dosen): progress M11–M15, hasil tiap tahap, dan simulasi yang bisa dijalankan ulang. Inilah "bukti proses".

---

## 2. Per pertemuan

Format setiap bagian: **target dosen** (dari slide) → **pertanyaan yang dijawab** → **hasil kita** → **bukti dan demo** → **pertanyaan yang mungkin muncul**.

### M11 · Data Preparation · ✅ selesai

- **Target dosen:** finalisasi pengumpulan data, cleaning dan validasi, dokumentasi kualitas data. *Luaran:* dataset bersih + laporan preprocessing.
- **Pertanyaan yang dijawab:** dari mana data berasal, apa saja masalahnya, dan bagaimana dibersihkan?
- **Hasil:** 210.498 titik mentah se-Indonesia (FIRMS VIIRS NOAA-20, 2024–2025, 15 kolom) menjadi **61.390 titik api vegetasi di Kalimantan** (11 kolom). Tahapannya: hapus duplikat, hapus nilai kosong, filter `type = 0` dan confidence `n`/`h`, cocokkan ke poligon provinsi, lalu ambil Kalimantan saja.
- **Bukti:** `02_clean_data/01_preprocessing.ipynb` (bisa dibuka di Colab), checksum SHA-256 file bersih, `03_quality_report/`.
- **Demo (2 menit), halaman *Sim. cleansing*:**
  1. Baca data → profil 15 kolom.
  2. *Sesuai notebook* → Eksekusi → ✓ identik dengan notebook.
  3. Ubah pilihan kolom → Terapkan → Eksekusi lagi → perubahannya terlihat di riwayat.
  4. Tambah confidence `l` → baris bertambah 1.973.
- **Pertanyaan yang mungkin muncul:**
  - *Kenapa confidence `l` dibuang?* Deteksi berkeyakinan rendah banyak berupa sinyal semu; dengan simulasi bisa ditunjukkan dampaknya hanya +3%.
  - *Kenapa kolom scan/track tidak dipakai?* Keduanya ukuran piksel sensor, bukan sifat api.

### M12 · Feature Engineering · ✅ selesai

- **Target dosen:** seleksi dan transformasi fitur, penyiapan representasi data, pembentukan label jika perlu. *Luaran:* dataset siap modeling + dokumentasi fitur.
- **Pertanyaan yang dijawab:** apa yang dimasukkan ke model, dan kenapa itu?
- **Hasil:**
  - Representasi: titik dikumpulkan ke **sel grid 0,05° (±5,6 km)**. Dengan 0,01°, 59% sel hanya berisi satu titik.
  - Dari 10 kandidat fitur terpilih **4**: jumlah titik, FRP median, berulang, dan porsi malam. Dasar pemilihannya korelasi Spearman (|rho| ≥ 0,85 dianggap sama), lalu transformasi `log1p` dan z-score.
  - Temuan: **32 sel sumber panas tetap** (diduga tambang/industri) dikeluarkan dari model.
  - Label tidak dibentuk, karena pendekatannya *unsupervised*.
- **Bukti:** `04_fitur/03_feature_engineering.ipynb`, `KAMUS_FITUR.md`, `parameter_fitur.json`, laporan M12.
- **Demo (1 menit), halaman *M12 · Fitur*:** ganti pewarnaan peta (jumlah titik → berulang → porsi malam), lalu klik satu sel sumber panas tetap.
- **Pertanyaan yang mungkin muncul:**
  - *Kenapa bukan lintang/bujur seperti UTS?* Lokasi saja hanya menghasilkan 3 wilayah besar. Karakter api menghasilkan tingkat risiko per sel, dan lokasi tetap dipakai untuk peta.
  - *Kenapa distandarkan?* Satuannya berbeda (jumlah, MW, proporsi). Tanpa penyetaraan, fitur bernilai besar mendominasi jarak.

### M13 · Model Building · ✅ selesai

- **Target dosen:** implementasi algoritma utama dan pembanding, eksperimen parameter, training dan testing. *Luaran:* source code + hasil eksperimen + model.
- **Pertanyaan yang dijawab:** bagaimana model dibangun, dan kenapa metode ini?
- **Hasil:**
  - **K-Means K = 4**: silhouette 0,473, DBI 0,767, ARI antar-seed ≥ 0,995. Klasternya Berulang (tinggi), Dominan malam (sedang), Sporadis kuat (sedang), dan Sporadis kecil (rendah).
  - **Berulang: 54% sel menampung 83% titik.**
  - DBSCAN pembanding pada fitur yang sama: dengan eps knee 0,265 terbentuk 18 klaster pecah; dengan eps 0,6 terbentuk 5 klaster yang menggabungkan Sporadis kuat dan Sporadis kecil.
  - Eksperimen parameter: K = 2–8 dan eps 0,2–0,8.
- **Bukti:** `05_model/04_model_building.ipynb`, `hasil_klaster.csv`, `model_kmeans.json`, laporan M13.
- **Demo (3 menit), halaman *Sim. klaster*:**
  1. Bantu pilih K.
  2. Eksekusi K = 4 → animasi iterasi → ✓ ARI 0,996.
  3. Coba K = 3.
  4. Lepas fitur "berulang" → ARI turun ke 0,418.
  5. DBSCAN dengan eps knee, lalu eps 0,6 → ✓ ARI 1,000.
- **Pertanyaan yang mungkin muncul:**
  - *Kenapa bukan K = 3 yang silhouette-nya tertinggi?* Bedanya hanya 0,022, sementara DBI terbaik di K = 4, dan K = 4 memisahkan api jarang tetapi kuat.
  - *DBSCAN angkanya lebih bagus, kenapa bukan itu?* Silhouette DBSCAN dihitung tanpa noise, dan DBSCAN tidak bisa memisahkan kelompok api kuat.
  - *Mana training dan testing-nya?* Dijawab di M14 lewat validasi temporal (K3).

### M14 · Evaluation · ✅ selesai

- **Target dosen:** evaluasi model, perbandingan hasil, analisis kesalahan dan interpretasi. *Luaran:* tabel evaluasi + grafik + pembahasan.
- **Pertanyaan yang dijawab:** apakah klasternya bisa dipercaya dan berguna?
- **Hasil (ringkas):** stabil (ARI bootstrap 0,990; Jaccard ≥ 0,96). Zona risiko tinggi dari data 2024 menangkap 56,7% titik 2025 pada 44,6% luas (lift 1,27), dan 83% selnya terbakar lagi. Urutan jumlah titik tahun lalu menangkap 65,1% pada luas yang sama, sehingga aplikasi memakai klaster untuk jenis penanganan dan jumlah titik untuk urutan prioritas. Label Dominan malam tetap Sedang (K4 terjawab).
- **Rencana uji** (semua dalam satu notebook `06_evaluasi/05_evaluation.ipynb`):

| Uji | Cara | Ukuran | Menjawab |
|---|---|---|---|
| E1. Stabilitas seed | K-Means diulang dengan 20 seed | ARI terhadap model final | Apakah hasil bergantung pada keberuntungan titik awal? |
| E2. Stabilitas bootstrap | 100× sampel ulang 80% sel, model dilatih ulang, lalu dibandingkan pada sel yang sama | ARI rata-rata dan rentang | Apakah klaster tetap sama bila datanya sedikit berubah? |
| E3. Validasi temporal (*padanan training-testing*) | Fitur dihitung **hanya dari data 2024**, lalu K-Means dilatih. Diuji: ke mana jatuhnya titik panas **2025**? | % titik 2025 yang jatuh di sel risiko tinggi 2024; *lift* = % titik ÷ % luas sel | Apakah zona risiko tahun lalu benar-benar memperingatkan kebakaran tahun ini? |
| E4. Pembanding sederhana (*baseline*) | Bandingkan dengan aturan polos "sel dengan titik terbanyak di 2024" (luas sama) | % titik 2025 tertangkap | Apakah K-Means memberi nilai lebih dari sekadar mengurutkan jumlah titik? |
| E5. Analisis kesalahan | Sel risiko rendah 2024 yang ternyata banyak terbakar di 2025 (*kebakaran yang terlewat*), dan sel risiko tinggi yang tidak terbakar lagi (*alarm palsu*) | Jumlah, provinsi, ciri fiturnya | Di mana dan kenapa model meleset? |
| E6. Uji label Dominan malam | Tingkat terbakar ulang sel Dominan malam vs klaster lain di E3 | % sel terbakar lagi di 2025 | Menjawab keputusan K4 dengan data |

- **Bukti:** tabel evaluasi, grafik (distribusi ARI, grafik tangkapan titik 2025 per klaster, peta kesalahan), laporan M14.
- **Halaman aplikasi:** *M14 · Evaluasi*. Peta 2025 di atas zona risiko 2024 dengan penggeser bulan, kartu angka *lift*, dan peta kesalahan. Bisa ditambah tombol *Jalankan bootstrap* di halaman *Sim. klaster* (opsional, lihat MVP).
- **Pertanyaan yang mungkin muncul:**
  - *Model unsupervised kok diuji?* Yang diuji kegunaannya: apakah zona yang ditandai berisiko benar-benar terbakar lagi.
  - *Kalau K-Means kalah dari baseline?* Itu tetap hasil yang sah dan harus dilaporkan. Nilai tambah K-Means lalu dijelaskan dari sisi lain, misalnya klaster Dominan malam dan Sporadis kuat yang tidak terlihat dari jumlah titik saja.

### M15 · Integrasi & Prototype · ⏳ berjalan (MVP aplikasi selesai; tersisa laporan akhir dan slide UAS)

- **Target dosen:** dataset final → hasil analisis → temuan utama → dashboard/prototype. Prototype dapat dijalankan, visualisasi selesai, dan draf laporan akhir tersedia.
- **Pertanyaan yang dijawab:** apa makna hasilnya, keputusan apa yang didukung, dan bagaimana sistem dipakai?
- **Hasil yang direncanakan:**
  - MVP aplikasi web/PWA (bagian 3).
  - **Insight dan rekomendasi** dari M13–M14, misalnya: prioritas patroli per provinsi, musim siaga dari pola bulanan, dan sel Dominan malam sebagai kandidat pemantauan gambut.
  - Draf laporan akhir Bab 1–5.
  - Slide UAS.
- **Bukti:** demo langsung end-to-end dari ponsel dan laptop, API terdokumentasi, serta laporan akhir.

---

## 3. MVP aplikasi web

### 3.1 Pengguna dan kebutuhan

| Pengguna | Kebutuhan | Dipenuhi oleh |
|---|---|---|
| **Petugas/perencana** (BPBD, Manggala Agni, dinas kehutanan) | "Wilayah mana yang harus diprioritaskan?" dan "Titik api minggu ini jatuh di zona apa?" | Peta zona risiko, Insight, Cek data terbaru |
| **Dosen penguji** | "Prosesnya benar dan bisa diulang?" dan "Apa buktinya?" | Ruang riset: progress, hasil per tahap, simulasi |
| **Pengembang lain** | "Bagaimana mengambil datanya?" | API JSON + dokumentasi |

### 3.2 Lingkup MVP (MoSCoW)

**Must (wajib jadi untuk demo UAS)**

| ID | Fitur | Kriteria selesai |
|---|---|---|
| P1 | **Peta zona risiko** (halaman utama ruang produk) | Sel diwarnai 4 klaster dan tingkat risikonya; filter provinsi dan tingkat risiko; klik sel menampilkan fitur, klaster, dan riwayat titik per tahun; legenda jelas; bisa dibuka di ponsel |
| P2 | **Insight dan rekomendasi** | Angka kunci (contoh: 54% sel = 83% titik); tabel prioritas per provinsi; pola bulanan (musim siaga); 3–5 rekomendasi dengan dasar angkanya; ditulis untuk orang awam |
| P3 | **Cek data terbaru** | Unggah CSV FIRMS 24 jam/7 hari → dibersihkan dengan aturan M11 → setiap titik diberi zona risiko sel tempatnya jatuh → daftar dan peta titik di zona risiko tinggi, bisa diunduh CSV. Titik di luar sel yang dikenal ditandai "zona belum dipetakan" |
| P4 | **API JSON read-only** (K1-A) | Endpoint statis: `/api/v1/zona.json`, `/api/v1/zona/{provinsi}.json`, `/api/v1/klaster.json`, `/api/v1/ringkasan.json`, `/api/v1/model.json`; dokumentasi `API.md` (OpenAPI singkat); aplikasi sendiri mengambil data lewat endpoint ini |
| P5 | **Ruang riset M11–M15** | Halaman progress dan hasil per tahap (sudah ada untuk M11–M13), ditambah halaman *M14 · Evaluasi* |
| P6 | **Simulasi** | *Sim. cleansing* dan *Sim. klaster* (sudah ada) |
| P7 | **PWA dasar** | Bisa "Tambahkan ke layar utama" di Android; ikon dan nama aplikasi; halaman produk tetap terbuka tanpa internet setelah kunjungan pertama (kecuali peta dasar) |

**Should (dikerjakan bila waktu cukup)**

| ID | Fitur |
|---|---|
| S1 | Tombol *Jalankan bootstrap* di Sim. klaster (stabilitas M14 di browser) |
| S2 | Unduh ringkasan per provinsi (CSV/PDF) |
| S3 | Halaman *Tentang dan metodologi* satu halaman untuk orang awam |
| S4 | Mode gelap / kontras tinggi |

**Won't (sengaja tidak dikerjakan, beserta alasannya)**

| Fitur | Alasan |
|---|---|
| Login dan akun pengguna | Data publik dan *read-only*; login butuh server dan tidak menambah nilai untuk demo |
| Ambil data FIRMS otomatis | Butuh MAP_KEY FIRMS yang tidak boleh disimpan di repo publik, plus server terjadwal. Diganti P3 (unggah manual), yang tetap menunjukkan alur data baru |
| Prediksi kebakaran (model supervised) | Di luar rumusan masalah; disebut sebagai saran pengembangan |
| Aplikasi Flutter native | Diganti PWA (K1); disebut sebagai pengembangan lanjutan |

### 3.3 Struktur navigasi

```
Beranda (ruang produk)
├── Peta zona risiko          P1  ← halaman pertama yang terbuka
├── Insight & rekomendasi     P2
├── Cek data terbaru          P3
└── Riset (ruang dosen)
    ├── Progress M11–M15      P5
    ├── M11 Data bersih · M12 Fitur · M13 Klaster · M14 Evaluasi
    ├── Simulasi cleansing · Simulasi klaster   P6
    └── API & metodologi      P4, S3
```

Perubahan dari versi sekarang: halaman pertama berganti dari *Progress* ke *Peta zona risiko*. Tab M11–M15 dan simulasi dipindah ke menu **Riset**, supaya aplikasi terlihat sebagai produk tetapi bukti prosesnya tetap satu klik.

### 3.4 Arsitektur (skala tugas kuliah, tanpa server)

```
Notebook Python (M11–M14)  →  tools/ekspor_web.py  →  docs/api/v1/*.json  →  Web/PWA (Leaflet)
        ↑ data FIRMS                                   (GitHub Pages)          ↑ CSV FIRMS baru (P3, diproses di browser)
```

- Satu sumber kebenaran: semua angka di aplikasi berasal dari notebook lewat skrip ekspor, bukan diketik manual.
- Biaya Rp0, tanpa server yang bisa mati saat demo.
- Jika K1 berubah menjadi B, cukup tambahkan Express yang menyajikan file JSON yang sama, tanpa perlu mengubah frontend.

---

## 4. Alur demo UAS (±10 menit, mengikuti 8 poin dosen)

| Poin dosen | Ditunjukkan di | Durasi |
|---|---|---|
| 01 Permasalahan & tujuan | Slide 1–2 | 1′ |
| 02 Sumber data & pengolahan | *Sim. cleansing*: eksekusi + ✓ identik | 1,5′ |
| 03 Metode & alasan algoritma | *M12 Fitur* + *Sim. klaster*: Bantu pilih K | 1,5′ |
| 04 Implementasi & eksperimen | *Sim. klaster*: animasi iterasi, K = 3 vs 4, DBSCAN | 1,5′ |
| 05 Evaluasi & perbandingan | *M14 Evaluasi*: lift validasi temporal, baseline, peta kesalahan | 1,5′ |
| 06 Insight & rekomendasi | *Insight & rekomendasi* | 1′ |
| 07 Demo prototype | *Peta zona risiko* di ponsel (PWA) + *Cek data terbaru* dengan CSV FIRMS minggu itu | 1,5′ |
| 08 Pembagian tugas | Slide penutup + riwayat commit GitHub | 0,5′ |

---

## 5. Rencana kerja dan pembagian tugas (usulan, perlu disepakati)

| Paket | Isi | Penanggung jawab (usulan) |
|---|---|---|
| M14 Evaluasi | Notebook E1–E6, laporan M14, halaman *M14 · Evaluasi* | William (teknis), anggota lain membaca dan memeriksa angka |
| P1–P4, P7 | Peta zona risiko, Insight, Cek data terbaru, API, PWA | William + satu anggota menguji di ponsel dan menulis teks insight |
| Laporan akhir | Bab 1–5, menyelaraskan K1 dan K2 | Fahrizal / Muhtar (dibagi per bab) |
| Slide & naskah UAS | 8 poin dosen, latihan demo | Seluruh anggota, masing-masing menguasai satu bagian demo |

Urutan pengerjaan: **M14 → P4 (API) → P1 → P3 → P2 → P7 → laporan akhir dan slide.**
API dikerjakan lebih dulu karena P1–P3 membaca data dari API. P2 ditulis setelah M14 supaya rekomendasinya memakai angka validasi.

---

## 6. Definisi "selesai" untuk UAS

- [ ] Semua notebook M11–M14 berjalan dari awal sampai akhir di Colab tanpa error, dengan checksum yang sesuai kamus.
- [ ] Setiap angka di aplikasi dan laporan berasal dari file hasil notebook.
- [ ] P1–P7 memenuhi kriteria selesai, diuji di Chrome laptop dan satu ponsel Android.
- [ ] Laporan akhir menjawab RM1–RM3 secara eksplisit, termasuk keterbatasan dan saran pengembangan.
- [ ] Setiap anggota bisa menjalankan minimal satu bagian demo tanpa bantuan.
