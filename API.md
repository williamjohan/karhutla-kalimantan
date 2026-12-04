# API Zona Risiko Karhutla Kalimantan · v1

API **read-only** berupa file JSON statis yang disajikan GitHub Pages. Semua isi dibuat otomatis dari hasil notebook M11–M14 oleh `tools/ekspor_api.py`, jadi angkanya selalu sama dengan notebook dan laporan.

**Base URL:** `https://williamjohan.github.io/karhutla-kalimantan/api/v1/`

- Metode: `GET` saja. Tidak perlu API key.
- Format: JSON UTF-8. Desimal memakai titik (format JSON).
- CORS: diizinkan dari domain mana pun (bawaan GitHub Pages), jadi bisa dipanggil dari web, PWA, Flutter, atau Postman.
- Setiap respons punya objek `meta`: versi API, sumber data, wilayah, ukuran sel, dan tanggal dibuat.

## Daftar endpoint

| Endpoint | Isi | Ukuran ± |
|---|---|---|
| `GET /index.json` | Daftar semua endpoint | 1 KB |
| `GET /ringkasan.json` | Angka kunci, per provinsi, pola bulanan, rekomendasi | 3 KB |
| `GET /zona.json` | Semua sel grid (7.316) beserta klaster, risiko, dan prioritas | 2,1 MB (±300 KB terkompresi) |
| `GET /zona/{provinsi}.json` | Sel grid satu provinsi: `kalimantan-barat`, `kalimantan-tengah`, `kalimantan-selatan`, `kalimantan-timur`, `kalimantan-utara` | 130–890 KB |
| `GET /klaster.json` | Definisi, profil, saran penanganan, dan hasil validasi tiap klaster | 2 KB |
| `GET /model.json` | Pusat klaster K-Means dan parameter fitur untuk mengelompokkan data baru | 1 KB |
| `GET /evaluasi.json` | Hasil uji stabilitas dan validasi temporal (M14) | 2 KB |

## Skema `zona.json` dan `zona/{provinsi}.json`

```json
{
  "meta": { "versi_api": "v1", "ukuran_sel_derajat": 0.05, "jumlah": 7316, "catatan": "..." },
  "data": [
    {
      "id_sel": 6559, "lat": 1.45, "lon": 109.15, "provinsi": "Kalimantan Barat",
      "klaster": "Berulang", "risiko": "Tinggi",
      "titik_total": 214, "titik_2024": 122, "titik_2025": 92, "hari_aktif": 40,
      "frp_median_mw": 5.87, "porsi_malam": 0.2944, "porsi_kemarau": 0.9112, "berulang": true,
      "prioritas_provinsi": 1, "prioritas_kalimantan": 1
    }
  ]
}
```

*(Contoh di atas adalah sel dengan titik panas terbanyak di Kalimantan.)*

| Field | Tipe | Arti |
|---|---|---|
| `id_sel` | int | Nomor sel, sama dengan `fitur_grid.csv` M12 |
| `lat`, `lon` | float | Pusat sel (derajat). Sel = kotak ±0,025° di sekeliling titik ini |
| `klaster` | string | `Berulang`, `Dominan malam`, `Sporadis kuat`, `Sporadis kecil`, atau `Sumber panas tetap` |
| `risiko` | string | `Tinggi`, `Sedang`, `Rendah`, atau `Bukan karhutla` (sumber panas tetap) |
| `titik_total`, `titik_2024`, `titik_2025` | int | Jumlah titik panas VIIRS di sel itu |
| `hari_aktif` | int | Jumlah tanggal berbeda yang ada titik panasnya |
| `frp_median_mw` | float | Median Fire Radiative Power (MW) |
| `porsi_malam`, `porsi_kemarau` | float 0–1 | Bagian titik yang terdeteksi malam / pada Juli–Oktober |
| `berulang` | bool | Terbakar pada 2024 **dan** 2025 |
| `prioritas_provinsi`, `prioritas_kalimantan` | int / null | Urutan menurut jumlah titik (1 = terbanyak). `null` untuk sumber panas tetap. Dipakai untuk urutan patroli sesuai hasil evaluasi M14 |

## Skema ringkas endpoint lain

- **`ringkasan.json`**: `total_titik`, `titik_2024`, `titik_2025`, `sel_dinilai`, `sel_sumber_tetap`, `angka_kunci{...}`, `per_provinsi[ ]` (titik, sel, sel risiko tinggi, 5 sel prioritas teratas), `bulanan{bulan[12], "2024"[12], "2025"[12]}`, `rekomendasi[ ]{judul, isi}`.
- **`klaster.json`**: `data[ ]{nama, risiko, warna, arti, penanganan, sel, persen_sel, persen_titik, median_titik_per_sel, median_frp_mw, persen_sel_berulang, rata2_porsi_malam, validasi_2024_ke_2025{lift, persen_sel_terbakar_lagi}}`.
- **`model.json`**: `fitur[4]`, `transformasi_fitur[ ]{nama, transformasi, rata_rata, simpangan_baku}`, `pusat_klaster[ ]{klaster, nama, risiko, pusat_z[4]}`.
- **`evaluasi.json`**: `e1_seed`, `e2_bootstrap`, `e3_temporal`, `e4_baseline`, `e5_kesalahan`, `e6_label_dominan_malam`.

## Contoh pemakaian

```bash
curl https://williamjohan.github.io/karhutla-kalimantan/api/v1/ringkasan.json
```

```js
const r = await fetch('https://williamjohan.github.io/karhutla-kalimantan/api/v1/zona/kalimantan-barat.json');
const { data } = await r.json();
const prioritas = data.filter(s => s.risiko === 'Tinggi').sort((a, b) => a.prioritas_provinsi - b.prioritas_provinsi).slice(0, 10);
```

```dart
// Flutter (package http)
final res = await http.get(Uri.parse('https://williamjohan.github.io/karhutla-kalimantan/api/v1/klaster.json'));
final klaster = jsonDecode(res.body)['data'];
```

## Mengelompokkan sel baru dengan `model.json`

1. Hitung empat fitur sel: jumlah titik, FRP median, berulang (0/1), dan porsi malam.
2. Ubah `jumlah_titik` dan `frp_median` dengan `log(1 + x)`.
3. Standarkan setiap fitur: `z = (x − rata_rata) / simpangan_baku`, memakai angka di `transformasi_fitur`.
4. Pilih pusat klaster dengan jarak Euclid terdekat ke vektor `z`.

## Memperbarui API

```bash
python tools/ekspor_web.py   # data untuk halaman riset
python tools/ekspor_api.py   # API v1
```

Perubahan yang tidak kompatibel (nama field berubah atau dihapus) akan dirilis sebagai `v2`, sementara `v1` tetap tersedia.
