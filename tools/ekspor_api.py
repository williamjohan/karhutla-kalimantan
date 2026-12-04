"""Membuat API JSON statis (read-only) di docs/api/v1/ dari hasil notebook M11–M14.
Jalankan dari akar repo:  python tools/ekspor_api.py
Dokumentasi endpoint: API.md
"""
import json, pathlib, re
from datetime import date
import pandas as pd

AKAR = pathlib.Path(__file__).resolve().parents[1]
API = AKAR / 'docs' / 'api' / 'v1'
(API / 'zona').mkdir(parents=True, exist_ok=True)

def simpan(rel, obj):
    p = API / rel
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')))
    print(f'{rel:32s} {p.stat().st_size / 1024:8.0f} KB')

slug = lambda s: re.sub(r'[^a-z]+', '-', s.lower()).strip('-')
META = {'versi_api': 'v1', 'dibuat': date.today().isoformat(), 'sumber_data': 'NASA FIRMS VIIRS NOAA-20 (375 m), 1 Jan 2024 – 31 Des 2025',
        'wilayah': 'Pulau Kalimantan (Indonesia)', 'ukuran_sel_derajat': 0.05, 'lisensi_data': 'NASA FIRMS, data terbuka',
        'repo': 'https://github.com/williamjohan/karhutla-kalimantan'}

KLASTER = [
  {'nama': 'Berulang', 'risiko': 'Tinggi', 'warna': '#b3261e',
   'arti': 'Terbakar pada 2024 dan 2025, dengan titik panas terbanyak.',
   'penanganan': 'Patroli dan pencegahan rutin sebelum musim kemarau; urutkan sel menurut jumlah titik.'},
  {'nama': 'Dominan malam', 'risiko': 'Sedang', 'warna': '#5b3f8c',
   'arti': 'Sebagian besar terdeteksi malam hari; api lemah tetapi bertahan lama (indikasi membara, kemungkinan gambut).',
   'penanganan': 'Pastikan pemadaman tuntas dan lakukan pemantauan lanjutan beberapa hari setelah api padam.'},
  {'nama': 'Sporadis kuat', 'risiko': 'Sedang', 'warna': '#e08a1e',
   'arti': 'Jarang terbakar, tetapi sekali terbakar apinya paling kuat (FRP tinggi).',
   'penanganan': 'Siapkan respons cepat begitu titik panas baru muncul di sel ini.'},
  {'nama': 'Sporadis kecil', 'risiko': 'Rendah', 'warna': '#9bb7c6',
   'arti': 'Jarang terbakar dan apinya kecil.',
   'penanganan': 'Pemantauan rutin melalui data FIRMS harian.'},
]
TETAP = {'nama': 'Sumber panas tetap', 'risiko': 'Bukan karhutla', 'warna': '#222222',
         'arti': 'Titik muncul hampir sepanjang tahun, kebanyakan malam, dengan api lemah; diduga area tambang atau industri.',
         'penanganan': 'Verifikasi lapangan atau citra satelit; tidak dihitung sebagai karhutla.'}

# --- data dasar ---
d = pd.read_csv(AKAR / '02_clean_data' / 'hotspot_kalimantan_clean.csv')
G = 0.05
d['gx'] = ((d.longitude / G).round() * G).round(2); d['gy'] = ((d.latitude / G).round() * G).round(2)
per_tahun = d.groupby(['gx', 'gy', 'tahun']).size().unstack(fill_value=0).rename(columns=lambda t: f'titik_{t}').reset_index()
fg = pd.read_csv(AKAR / '04_fitur' / 'fitur_grid.csv')
kl = pd.read_csv(AKAR / '05_model' / 'hasil_klaster.csv')[['id_sel', 'nama_klaster', 'risiko']]
z = fg.merge(kl, on='id_sel', how='left').merge(per_tahun, on=['gx', 'gy'], how='left')
z['nama_klaster'] = z.nama_klaster.fillna(TETAP['nama']); z['risiko'] = z.risiko.fillna(TETAP['risiko'])
dinilai = z.risiko != TETAP['risiko']
z['prioritas_kalimantan'] = z[dinilai].jumlah_titik.rank(method='first', ascending=False).astype('Int64')
z['prioritas_provinsi'] = z[dinilai].groupby('provinsi_utama').jumlah_titik.rank(method='first', ascending=False).astype('Int64')

def baris(r):
    return {'id_sel': int(r.id_sel), 'lat': float(r.gy), 'lon': float(r.gx), 'provinsi': r.provinsi_utama,
            'klaster': r.nama_klaster, 'risiko': r.risiko, 'titik_total': int(r.jumlah_titik),
            'titik_2024': int(r.titik_2024), 'titik_2025': int(r.titik_2025), 'hari_aktif': int(r.hari_aktif),
            'frp_median_mw': float(r.frp_median), 'porsi_malam': float(r.porsi_malam), 'porsi_kemarau': float(r.porsi_kemarau),
            'berulang': bool(r.berulang),
            'prioritas_provinsi': None if pd.isna(r.prioritas_provinsi) else int(r.prioritas_provinsi),
            'prioritas_kalimantan': None if pd.isna(r.prioritas_kalimantan) else int(r.prioritas_kalimantan)}
semua = [baris(r) for r in z.itertuples()]
catatan_zona = ('Satu objek = satu sel grid 0,05° (±5,6 × 5,6 km); lat/lon = pusat sel. '
                'prioritas_* = urutan menurut jumlah titik 2024–2025 (1 = paling banyak), sesuai hasil evaluasi M14; '
                'sel sumber panas tetap tidak diberi prioritas.')
simpan('zona.json', {'meta': {**META, 'jumlah': len(semua), 'catatan': catatan_zona}, 'data': semua})
provinsi = sorted(z.provinsi_utama.unique())
for p in provinsi:
    simpan(f'zona/{slug(p)}.json', {'meta': {**META, 'provinsi': p, 'jumlah': int((z.provinsi_utama == p).sum()), 'catatan': catatan_zona},
                                    'data': [s for s in semua if s['provinsi'] == p]})

# --- klaster ---
prof = pd.read_csv(AKAR / '05_model' / 'tabel' / 'tabel_2_profil_klaster.csv').set_index('nama_klaster')
ev = json.loads((AKAR / '06_evaluasi' / 'ringkasan_evaluasi.json').read_text())
val = {r['klaster']: r for r in ev['e3_temporal']['per_klaster']}
k_out = []
for k in KLASTER:
    p = prof.loc[k['nama']]
    k_out.append({**k, 'sel': int(p.sel), 'persen_sel': float(p.persen_sel), 'persen_titik': float(p.persen_titik),
                  'median_titik_per_sel': float(p.median_titik), 'median_frp_mw': float(p.frp_median),
                  'persen_sel_berulang': float(p.persen_berulang), 'rata2_porsi_malam': float(p.porsi_malam),
                  'validasi_2024_ke_2025': {'lift': val[k['nama']]['lift'], 'persen_sel_terbakar_lagi': val[k['nama']]['sel_terbakar_lagi']}})
k_out.append({**TETAP, 'sel': int((z.risiko == TETAP['risiko']).sum())})
simpan('klaster.json', {'meta': {**META, 'metode': 'K-Means, K = 4, 4 fitur (log jumlah titik, log FRP median, berulang, porsi malam)'}, 'data': k_out})

# --- ringkasan ---
tot = len(d)
bulanan = d.groupby(['tahun', 'bulan']).size().unstack(0, fill_value=0)
puncak = bulanan.sum(axis=1)
pp = []
for p in provinsi:
    s = z[z.provinsi_utama == p]; sd = s[dinilai[s.index]]
    pp.append({'provinsi': p, 'slug': slug(p), 'titik_2024': int((d.provinsi == p)[d.tahun == 2024].sum()), 'titik_2025': int((d.provinsi == p)[d.tahun == 2025].sum()),
               'titik_total': int((d.provinsi == p).sum()), 'persen_titik_kalimantan': round((d.provinsi == p).mean() * 100, 1),
               'sel': int(len(s)), 'sel_risiko_tinggi': int((s.risiko == 'Tinggi').sum()),
               'persen_sel_risiko_tinggi': round((sd.risiko == 'Tinggi').mean() * 100, 1),
               'sel_sumber_tetap': int((s.risiko == TETAP['risiko']).sum()),
               'sel_prioritas_teratas': [int(i) for i in sd.sort_values('jumlah_titik', ascending=False).id_sel.head(5)]})
pp.sort(key=lambda r: -r['titik_total'])
berulang = next(k for k in k_out if k['nama'] == 'Berulang')
e3, e4 = ev['e3_temporal'], {r['cara']: r for r in ev['e4_baseline']}
bulan_nama = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
musim = [bulan_nama[b - 1] for b in puncak.sort_values(ascending=False).index[:4].sort_values()]
persen_musim = round(puncak.sort_values(ascending=False).head(4).sum() / tot * 100, 1)
top = pp[0]
rekom = [
  {'judul': 'Fokuskan pencegahan pada sel Berulang',
   'isi': f"Sel Berulang hanya {berulang['persen_sel']:.0f}% dari sel, tetapi menampung {berulang['persen_titik']:.0f}% titik panas 2024–2025. Pada uji 2024 → 2025, {val["Berulang"]["sel_terbakar_lagi"]:.0f}% sel berisiko tinggi terbakar lagi pada tahun berikutnya.".replace('.', ',', 0)},
  {'judul': 'Urutkan patroli menurut jumlah titik',
   'isi': f"Dengan luas yang sama, urutan menurut jumlah titik tahun lalu menangkap {e4['Baseline: jumlah titik 2024']['persen_titik_2025_tertangkap']:.0f}% titik tahun berikutnya, lebih banyak dari urutan klaster saja ({e4['K-Means saja']['persen_titik_2025_tertangkap']:.0f}%). Klaster dipakai untuk jenis penanganan, jumlah titik untuk urutan."},
  {'judul': f"Prioritaskan {top['provinsi']}",
   'isi': f"{top['provinsi']} menyumbang {top['persen_titik_kalimantan']:.0f}% titik panas Kalimantan dan {top['persen_sel_risiko_tinggi']:.0f}% selnya berisiko tinggi."},
  {'judul': f"Siaga penuh {musim[0]}–{musim[-1]}",
   'isi': f"{persen_musim:.0f}% titik panas 2024–2025 terjadi pada {', '.join(musim)}. Persiapan sebaiknya dimulai sebelum bulan-bulan ini."},
  {'judul': 'Pantau data FIRMS harian, termasuk lokasi baru',
   'isi': f"{e3['persen_lokasi_baru']:.0f}% titik panas 2025 muncul di lokasi tanpa riwayat 2024, sehingga tidak bisa diperingatkan dari riwayat. Gunakan fitur Cek data terbaru."},
  {'judul': 'Verifikasi sumber panas tetap',
   'isi': f"{int((z.risiko == TETAP['risiko']).sum())} sel menunjukkan pola sumber panas menetap (diduga tambang/industri). Perlu verifikasi agar tidak dihitung sebagai karhutla."},
]
for r in rekom:   # angka desimal Indonesia
    r['isi'] = re.sub(r'(\d)\.(\d)', r'\1,\2', r['isi'])
simpan('ringkasan.json', {'meta': META, 'total_titik': tot, 'titik_2024': int((d.tahun == 2024).sum()), 'titik_2025': int((d.tahun == 2025).sum()),
    'sel_dinilai': int(dinilai.sum()), 'sel_sumber_tetap': int((~dinilai).sum()),
    'angka_kunci': {'persen_sel_berulang': berulang['persen_sel'], 'persen_titik_di_sel_berulang': berulang['persen_titik'],
                    'lift_zona_tinggi_2024_ke_2025': val['Berulang']['lift'], 'persen_sel_tinggi_terbakar_lagi': val['Berulang']['sel_terbakar_lagi'],
                    'persen_titik_2025_lokasi_baru': e3['persen_lokasi_baru'], 'bulan_puncak': musim, 'persen_titik_bulan_puncak': persen_musim},
    'per_provinsi': pp,
    'bulanan': {'bulan': bulan_nama, **{str(t): [int(bulanan.loc[b, t]) if b in bulanan.index else 0 for b in range(1, 13)] for t in bulanan.columns}},
    'rekomendasi': rekom})

# --- model, evaluasi, indeks ---
simpan('model.json', json.loads((AKAR / '05_model' / 'model_kmeans.json').read_text()))
simpan('evaluasi.json', {'meta': META, **ev})
simpan('index.json', {'meta': META, 'endpoint': [
  {'path': 'api/v1/ringkasan.json', 'isi': 'Angka kunci, per provinsi, pola bulanan, rekomendasi'},
  {'path': 'api/v1/zona.json', 'isi': 'Semua sel grid beserta klaster, risiko, dan prioritas'},
  *[{'path': f'api/v1/zona/{slug(p)}.json', 'isi': f'Sel grid di {p}'} for p in provinsi],
  {'path': 'api/v1/klaster.json', 'isi': 'Definisi, profil, saran penanganan, dan hasil validasi tiap klaster'},
  {'path': 'api/v1/model.json', 'isi': 'Pusat klaster K-Means dan parameter fitur untuk mengelompokkan data baru'},
  {'path': 'api/v1/evaluasi.json', 'isi': 'Hasil uji stabilitas dan validasi temporal (M14)'}]})
