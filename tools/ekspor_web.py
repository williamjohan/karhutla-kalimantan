"""Mengekspor hasil notebook (M11, M12) menjadi data ringkas untuk aplikasi web di folder docs/.
Jalankan dari akar repo:  python tools/ekspor_web.py
"""
import json, pathlib
import pandas as pd, geopandas as gpd

AKAR = pathlib.Path(__file__).resolve().parents[1]
OUT = AKAR / 'docs' / 'data'; OUT.mkdir(parents=True, exist_ok=True)
QR = AKAR / '03_quality_report'

def simpan(nama, obj):
    p = OUT / nama
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')))
    print(f'{nama:24s} {p.stat().st_size / 1024:8.0f} KB')

# Batas provinsi Kalimantan (disederhanakan agar ringan)
prov = gpd.read_file(AKAR / '01_raw_data' / 'prov.geojson')
prov = prov[prov.Propinsi.str.upper().str.startswith('KALIMANTAN')].copy()
prov['nama'] = prov.Propinsi.str.title()
prov['geometry'] = prov.geometry.simplify(0.01, preserve_topology=True)
simpan('kalimantan.geojson', json.loads(prov[['nama', 'geometry']].to_json(drop_id=True)))

# M11: titik bersih dalam format kolom (hemat ukuran)
d = pd.read_csv(AKAR / '02_clean_data' / 'hotspot_kalimantan_clean.csv')
simpan('m11_titik.json', {
    'lat': d.latitude.round(4).tolist(), 'lon': d.longitude.round(4).tolist(),
    'frp': d.frp.round(1).tolist(), 'tahun': d.tahun.tolist(), 'bulan': d.bulan.tolist(),
    'malam': (d.acq_time_utc.str[:2].astype(int) >= 12).astype(int).tolist()})

# M11: ringkasan cleaning
log = pd.read_csv(QR / 'tabel_log_cleaning.csv')
prv = pd.read_csv(QR / 'tabel_per_provinsi.csv')
simpan('m11_ringkasan.json', {
    'log': log.to_dict('records'), 'provinsi': prv.to_dict('records'),
    'sha256': '8f6eedf6c1a0f4ed30b73557c7cc9d83cf131c58cda7733d1fda5139501dc57a'})

# M12: fitur per sel
f = pd.read_csv(AKAR / '04_fitur' / 'fitur_grid.csv')
param = json.loads((AKAR / '04_fitur' / 'parameter_fitur.json').read_text())
simpan('m12_sel.json', {
    'ukuran': param['ukuran_sel_derajat'],
    'id': f.id_sel.tolist(), 'gx': f.gx.tolist(), 'gy': f.gy.tolist(), 'prov': f.provinsi_utama.str.replace('Kalimantan ', 'Kal. ').tolist(),
    'jumlah': f.jumlah_titik.tolist(), 'hari': f.hari_aktif.tolist(), 'frp_med': f.frp_median.round(2).tolist(),
    'berulang': f.berulang.tolist(), 'malam': f.porsi_malam.round(3).tolist(), 'kemarau': f.porsi_kemarau.round(3).tolist(),
    'tetap': f.sumber_tetap.tolist()})

# M13: hasil klaster per sel + fitur terstandar (untuk simulasi klasterisasi di browser)
M = AKAR / '05_model'
k = pd.read_csv(M / 'hasil_klaster.csv')
z = pd.read_csv(AKAR / '04_fitur' / 'fitur_siap_model.csv').set_index('id_sel').loc[k.id_sel]
model = json.loads((M / 'model_kmeans.json').read_text())
tab = lambda n: pd.read_csv(M / 'tabel' / n)
simpan('m13_klaster.json', {
    'id': k.id_sel.tolist(), 'klaster': k.klaster.tolist(), 'dbscan': k.dbscan.tolist(),
    'fitur': model['fitur'], 'z': [z[c].round(5).tolist() for c in model['fitur']],
    'model': model,
    'pemilihan_k': tab('tabel_1_pemilihan_k.csv').to_dict('records'),
    'profil': tab('tabel_2_profil_klaster.csv').to_dict('records'),
    'sensitivitas_dbscan': tab('tabel_3_sensitivitas_dbscan.csv').to_dict('records'),
    'banding': tab('tabel_4_kmeans_vs_dbscan.csv').rename(columns={'Unnamed: 0': 'metode'}).to_dict('records')})

# M14: ringkasan evaluasi, kurva tangkapan, dan sel validasi temporal
E = AKAR / '06_evaluasi'
ring = json.loads((E / 'ringkasan_evaluasi.json').read_text())
v = pd.read_csv(E / 'validasi_temporal_sel.csv', keep_default_na=False)
import numpy as np
tot25 = ring['e3_temporal']['titik_uji_2025']
tingkat = v.risiko.map({'Tinggi': 0, 'Sedang': 1, 'Rendah': 2})
acak = np.random.default_rng(42).random(len(v))
urutan = {'baseline': v.jumlah_titik.sort_values(ascending=False, kind='mergesort').index,
          'kmeans': pd.DataFrame({'t': tingkat, 'a': acak}).sort_values(['t', 'a'], kind='mergesort').index,
          'kmeans_jumlah': pd.DataFrame({'t': tingkat, 'j': -v.jumlah_titik}).sort_values(['t', 'j'], kind='mergesort').index}
titik = v.titik_2025.to_numpy()
pos = np.linspace(0, len(v), 51).astype(int)
kurva = {n: [0.0] + [round(float(titik[list(ix)][:p].sum() / tot25 * 100), 2) for p in pos[1:]] for n, ix in urutan.items()}
tab = lambda n: pd.read_csv(E / 'tabel' / n)
simpan('m14_evaluasi.json', {
    'ringkasan': ring, 'kurva': {'x': [round(p / len(v) * 100, 1) for p in pos], **kurva},
    'seed': tab('tabel_1_stabilitas_seed.csv').to_dict('records'),
    'bootstrap': tab('tabel_2_stabilitas_bootstrap.csv').rename(columns={'Unnamed: 0': 'klaster'}).to_dict('records'),
    'kesalahan': tab('tabel_5_analisis_kesalahan.csv').rename(columns={'Unnamed: 0': 'provinsi'}).to_dict('records'),
    'sel': {'gx': v.gx.tolist(), 'gy': v.gy.tolist(), 'risiko': v.risiko.tolist(), 'klaster': v.nama_klaster.tolist(),
            'titik_2024': v.jumlah_titik.tolist(), 'titik_2025': v.titik_2025.astype(int).tolist(), 'kesalahan': v.kesalahan.tolist()}})
