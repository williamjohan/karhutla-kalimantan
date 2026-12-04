/* Ruang produk MVP: Peta zona risiko, Insight & rekomendasi, Cek data terbaru, dan halaman API.
   Semua data dibaca dari API JSON statis di api/v1/ (dibuat tools/ekspor_api.py). */

const ambilApi = (() => { const c = {}; return f => (c[f] ??= fetch('api/v1/' + f).then(r => { if (!r.ok) throw new Error(f + ' tidak ditemukan'); return r.json(); })); })();
const RISIKO_URUT = ['Tinggi', 'Sedang', 'Rendah', 'Bukan karhutla'];
const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ======================= P1 · Peta zona risiko ======================= */
const PR = { risiko: new Set(['Tinggi', 'Sedang', 'Rendah']), prov: 'semua', rect: new Map(), layer: null };
async function tampilPetaRisiko() {
  memuat('Memuat zona risiko…');
  const [z, k] = await Promise.all([ambilApi('zona.json'), ambilApi('klaster.json')]);
  const K = Object.fromEntries(k.data.map(c => [c.nama, c]));
  const provs = [...new Set(z.data.map(s => s.provinsi))].sort();
  const lolos = s => PR.risiko.has(s.risiko) && (PR.prov === 'semua' || s.provinsi === PR.prov);
  const terpilih = z.data.filter(lolos);
  const hitung = r => z.data.filter(s => s.risiko === r && (PR.prov === 'semua' || s.provinsi === PR.prov)).length;
  const prioritas = terpilih.filter(s => s.risiko !== 'Bukan karhutla').sort((a, b) => b.titik_total - a.titik_total).slice(0, 15);
  $('#panel').innerHTML = `
    <h2>Peta zona risiko karhutla</h2>
    <p class="kecil">Setiap kotak = satu sel ±5,6 × 5,6 km di Pulau Kalimantan, dinilai dari ${ribu(61390)} titik panas satelit 2024–2025. Ketuk kotak untuk melihat rinciannya.</p>
    <h4>Tampilkan risiko</h4>
    <div class="pilih" id="f-risiko">${RISIKO_URUT.map(r => `<button data-r="${r}" aria-pressed="${PR.risiko.has(r)}">${r} <span class="hitung">${ribu(hitung(r))}</span></button>`).join('')}</div>
    <h4>Provinsi</h4>
    <select id="f-prov" class="pilih-prov"><option value="semua">Semua provinsi</option>${provs.map(p => `<option ${p === PR.prov ? 'selected' : ''}>${p}</option>`).join('')}</select>
    <h4>Arti warna</h4>
    <div class="legenda">${k.data.map(c => `<div><i style="background:${c.warna}"></i><span><b>${c.nama}</b> · risiko ${c.risiko.toLowerCase()}<br><span class="kecil">${c.arti}</span></span></div>`).join('')}</div>
    <h4>Prioritas teratas ${PR.prov === 'semua' ? 'di Kalimantan' : 'di ' + PR.prov}</h4>
    <p class="kecil">Diurutkan menurut jumlah titik 2024–2025. Hasil evaluasi menunjukkan urutan ini menangkap kebakaran tahun berikutnya paling banyak.</p>
    <ol class="daftar-prioritas">${prioritas.map(s => `<li data-id="${s.id_sel}"><span class="kotak" style="background:${K[s.klaster].warna}"></span>
      <span class="dp-nama">Sel #${s.id_sel} · ${s.provinsi.replace('Kalimantan ', 'Kal. ')}<small>${s.klaster} · ${des(s.lat, 2)}, ${des(s.lon, 2)}</small></span><b>${ribu(s.titik_total)}</b></li>`).join('') || '<li class="kecil">Tidak ada sel untuk filter ini.</li>'}</ol>
    <p class="kecil">Data: <a href="#api">API v1</a> · Metode dan bukti: menu <a href="#progress">Riset</a>.</p>`;
  document.querySelectorAll('#f-risiko button').forEach(b => b.onclick = () => { PR.risiko.has(b.dataset.r) ? PR.risiko.delete(b.dataset.r) : PR.risiko.add(b.dataset.r); tampilPetaRisiko(); });
  $('#f-prov').onchange = e => { PR.prov = e.target.value; tampilPetaRisiko().then(() => fitTerpilih()); };
  document.querySelectorAll('.daftar-prioritas li[data-id]').forEach(li => li.onclick = () => {
    const r = PR.rect.get(+li.dataset.id); if (!r) return;
    peta.flyTo(r.getCenter(), 10, { duration: 0.8 }); setTimeout(() => r.openPopup(), 850);
    if (window.matchMedia('(max-width: 760px)').matches) $('#peta').scrollIntoView({ behavior: 'smooth' });
  });

  const h = z.meta.ukuran_sel_derajat / 2, kanvas = L.canvas({ padding: 0.3 }), g = L.layerGroup();
  PR.rect.clear();
  for (const s of terpilih) {
    const c = K[s.klaster] || { warna: '#222' };
    const r = L.rectangle([[s.lat - h, s.lon - h], [s.lat + h, s.lon + h]], { renderer: kanvas, stroke: false, fillOpacity: 0.85, fillColor: c.warna })
      .bindPopup(() => `<b>Sel #${s.id_sel}</b> · ${s.provinsi}<br>
        <b style="color:${c.warna}">${s.klaster}</b> · risiko ${s.risiko.toLowerCase()}
        ${s.prioritas_provinsi ? `<br>Prioritas <b>#${s.prioritas_provinsi}</b> di provinsi` : ''}
        <table><tr><td>Titik panas</td><td><b>${ribu(s.titik_total)}</b> (2024: ${ribu(s.titik_2024)}, 2025: ${ribu(s.titik_2025)})</td></tr>
        <tr><td>Hari aktif</td><td>${ribu(s.hari_aktif)}</td></tr><tr><td>FRP median</td><td>${des(s.frp_median_mw, 2)} MW</td></tr>
        <tr><td>Deteksi malam</td><td>${des(s.porsi_malam * 100, 0)}%</td></tr></table>
        <p class="saran"><b>Saran:</b> ${c.penanganan || ''}</p>
        <span class="kecil">Pusat sel ${des(s.lat, 2)}, ${des(s.lon, 2)}</span>`, { maxWidth: 300 }).addTo(g);
    PR.rect.set(s.id_sel, r);
  }
  ganti(g); memuat();
  if (PR.fit) { PR.fit = false; fitTerpilih(); }
}
function fitTerpilih() {
  const b = L.latLngBounds([]); PR.rect.forEach(r => b.extend(r.getBounds()));
  if (b.isValid()) peta.flyToBounds(b, { padding: [20, 20], duration: 0.8 });
}

/* ======================= P2 · Insight & rekomendasi ======================= */
async function tampilInsight() {
  const [r, k, ev] = await Promise.all([ambilApi('ringkasan.json'), ambilApi('klaster.json'), ambilApi('evaluasi.json')]);
  const a = r.angka_kunci, b = r.bulanan, maks = Math.max(...b['2024'], ...b['2025']);
  const bar = (v, w) => `<i style="height:${(v / maks * 100).toFixed(1)}%;background:${w}" title="${ribu(v)} titik"></i>`;
  $('#insight').innerHTML = `
    <div class="sim-kepala"><h2>Insight dan rekomendasi</h2>
      <p class="lead">Ringkasan temuan dari ${ribu(r.total_titik)} titik panas satelit di Pulau Kalimantan selama 2024–2025, ditulis untuk perencana pencegahan karhutla.</p></div>
    <div class="angka kpi">
      <div><b>${des(a.persen_titik_di_sel_berulang, 0)}%</b><span>titik panas terkumpul di ${des(a.persen_sel_berulang, 0)}% wilayah (sel Berulang)</span></div>
      <div><b>${des(a.persen_sel_tinggi_terbakar_lagi, 0)}%</b><span>sel risiko tinggi 2024 terbakar lagi pada 2025</span></div>
      <div><b>${a.bulan_puncak[0]}–${a.bulan_puncak.at(-1)}</b><span>musim puncak: ${des(a.persen_titik_bulan_puncak, 0)}% titik panas</span></div>
      <div><b>${des(a.persen_titik_2025_lokasi_baru, 0)}%</b><span>titik 2025 muncul di lokasi baru</span></div>
    </div>
    <section class="fase"><h3>Rekomendasi</h3>
      <div class="rekom">${r.rekomendasi.map((x, i) => `<div><span class="no">${i + 1}</span><b>${escH(x.judul)}</b><p>${escH(x.isi)}</p></div>`).join('')}</div>
    </section>
    <section class="fase"><h3>Pola bulanan titik panas</h3>
      <div class="bulanan">${b.bulan.map((m, i) => `<div class="bln"><div class="batang">${bar(b['2024'][i], '#9bb7c6')}${bar(b['2025'][i], '#c2451a')}</div><span>${m}</span></div>`).join('')}</div>
      <div class="legenda baris"><div><i style="background:#9bb7c6"></i>2024 (${ribu(r.titik_2024)})</div><div><i style="background:#c2451a"></i>2025 (${ribu(r.titik_2025)})</div></div>
    </section>
    <section class="fase"><h3>Per provinsi</h3>
      <div class="geser"><table class="mini data"><tr><th>Provinsi</th><th>Titik 2024</th><th>Titik 2025</th><th>% titik Kalimantan</th><th>Sel risiko tinggi</th><th>% sel risiko tinggi</th><th></th></tr>
      ${r.per_provinsi.map(p => `<tr><td><b>${p.provinsi}</b></td><td>${ribu(p.titik_2024)}</td><td>${ribu(p.titik_2025)}</td><td>${des(p.persen_titik_kalimantan, 1)}%</td>
        <td>${ribu(p.sel_risiko_tinggi)}</td><td>${des(p.persen_sel_risiko_tinggi, 0)}%</td><td><a href="#peta" data-prov="${p.provinsi}">Lihat peta</a></td></tr>`).join('')}</table></div>
    </section>
    <section class="fase"><h3>Jenis zona dan penanganannya</h3>
      <div class="klaster-kartu">${k.data.map(c => `<div style="border-top:4px solid ${c.warna}"><b>${c.nama}</b> <span class="lencana-k">risiko ${c.risiko.toLowerCase()}</span>
        <p>${c.arti}</p><p><b>Penanganan:</b> ${c.penanganan}</p>
        <p class="kecil">${ribu(c.sel)} sel${c.persen_titik != null ? ` · ${des(c.persen_titik, 1)}% titik panas` : ''}${c.validasi_2024_ke_2025 ? ` · ${des(c.validasi_2024_ke_2025.persen_sel_terbakar_lagi, 0)}% terbakar lagi tahun berikutnya` : ''}</p></div>`).join('')}</div>
    </section>
    <section class="fase"><h3>Seberapa bisa dipercaya?</h3>
      <p>Klaster diuji di Minggu ke-14. Hasilnya hampir sama bila diulang dengan titik awal berbeda (ARI ≥ ${des(ev.e1_seed.ari_min_ninit10, 3)}) atau dengan data yang diambil ulang (ARI rata-rata ${des(ev.e2_bootstrap.ari_rata2, 3)}).
      Saat model dibentuk hanya dari data 2024, zona risiko tingginya menampung ${des(ev.e3_temporal.per_klaster[0].persen_titik_2025, 1)}% titik panas 2025 dengan luas ${des(ev.e3_temporal.per_klaster[0].persen_luas, 1)}% wilayah.
      Batasannya: ${des(ev.e3_temporal.persen_lokasi_baru, 1)}% titik muncul di lokasi baru yang tidak bisa diperingatkan dari riwayat, dan model belum memakai data gambut, kanal, atau tutupan lahan.</p>
      <p class="kecil">Rincian: menu Riset → <a href="#m14">M14 · Evaluasi</a>.</p>
    </section>`;
  document.querySelectorAll('#insight [data-prov]').forEach(x => x.onclick = () => { PR.prov = x.dataset.prov; PR.risiko = new Set(['Tinggi', 'Sedang', 'Rendah']); PR.fit = true; });
}

/* ======================= P3 · Cek data terbaru ======================= */
const CEK = { berkas: [], hasil: null, peta: null, lapis: null };
function kalPoligon(gj) {
  return gj.features.map(f => ({ nama: f.properties.nama, poli: f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates }));
}
function diPoligon(P, x, y) {
  for (const poli of P.poli) {
    let d = false;
    for (const cincin of poli) for (let i = 0, j = cincin.length - 1; i < cincin.length; j = i++) {
      const [xi, yi] = cincin[i], [xj, yj] = cincin[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
    }
    if (d) return true;
  }
  return false;
}
async function tampilCek() {
  if ($('#cek').innerHTML) { if (CEK.peta) CEK.peta.invalidateSize(); return; }
  $('#cek').innerHTML = `
    <div class="sim-kepala"><h2>Cek data titik panas terbaru</h2>
      <p class="lead">Unggah file CSV titik panas terbaru dari NASA FIRMS. Setiap titik dibersihkan dengan aturan yang sama seperti M11, lalu diberi tahu jatuh di zona risiko apa. Semua proses berjalan di perangkat ini; file tidak dikirim ke mana pun.</p></div>
    <section class="fase"><h3><span>1</span>Ambil data FIRMS</h3>
      <ol class="langkah">
        <li>Buka <a href="https://firms.modaps.eosdis.nasa.gov/active_fire/" target="_blank" rel="noopener">firms.modaps.eosdis.nasa.gov/active_fire</a>.</li>
        <li>Di bagian <b>VIIRS NOAA-20</b>, baris <b>South East Asia</b>, unduh file <b>CSV</b> untuk <b>24 jam</b> atau <b>7 hari</b>.</li>
        <li>Unggah file itu di bawah. Tidak punya file? Pakai <b>contoh data</b>.</li>
      </ol>
      <div class="baris-aksi">
        <input type="file" id="cek-berkas" accept=".csv" multiple>
        <button class="tombol tombol-aksi" id="cek-jalan">Periksa file</button>
        <button class="tombol garis tombol-aksi" id="cek-contoh">Pakai contoh data</button>
      </div>
      <p class="kecil">Contoh data diambil dari arsip FIRMS 25–31 Agustus 2025 (seluruh Indonesia), hanya untuk memperagakan alurnya. Data itu sudah termasuk data pembentuk model.</p>
      <div id="cek-info"></div>
    </section>
    <section class="fase" id="cek-hasil" hidden><h3><span>2</span>Hasil</h3><div id="cek-isi"></div>
      <div id="cek-peta"></div><div id="cek-tabel"></div></section>`;
  $('#cek-berkas').onchange = e => { CEK.berkas = [...e.target.files]; };
  $('#cek-jalan').onclick = async () => {
    if (!CEK.berkas.length) { $('#cek-info').innerHTML = '<p class="catatan">Pilih file CSV FIRMS dulu.</p>'; return; }
    await periksa(await Promise.all(CEK.berkas.map(async f => ({ nama: f.name, teks: await f.text() }))));
  };
  $('#cek-contoh').onclick = async () => {
    $('#cek-info').innerHTML = '<p class="kecil">Memuat contoh data…</p>';
    const t = await fetch('contoh/firms_viirs_noaa20_contoh_7hari.csv').then(r => r.text());
    await periksa([{ nama: 'Contoh FIRMS 25–31 Agustus 2025', teks: t }]);
  };
}
async function periksa(berkas) {
  const tombol = document.querySelectorAll('#cek .tombol-aksi'); tombol.forEach(b => b.disabled = true);
  try {
    const [z, k, gj] = await Promise.all([ambilApi('zona.json'), ambilApi('klaster.json'), ambil('kalimantan.geojson')]);
    const K = Object.fromEntries(k.data.map(c => [c.nama, c]));
    const sel = new Map(z.data.map(s => [s.lat.toFixed(2) + ',' + s.lon.toFixed(2), s]));
    const provs = kalPoligon(gj), G = z.meta.ukuran_sel_derajat;
    const log = [], titik = [];
    let mentah = 0;
    for (const { nama, teks } of berkas) {
      const baris = teks.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean), kepala = baris[0].split(',').map(s => s.trim());
      const ix = Object.fromEntries(kepala.map((h, i) => [h, i]));
      for (const w of ['latitude', 'longitude', 'acq_date', 'acq_time', 'confidence', 'frp'])
        if (!(w in ix)) throw new Error(`${nama}: kolom "${w}" tidak ada. Pastikan file CSV VIIRS dari NASA FIRMS.`);
      for (let i = 1; i < baris.length; i++) { const f = baris[i].split(','); mentah++; titik.push({ baris: baris[i], f, ix }); }
    }
    log.push(['Titik di file', mentah]);
    const lihat = new Set(); let p = titik.filter(t => !lihat.has(t.baris) && lihat.add(t.baris));
    log.push(['Setelah hapus duplikat', p.length]);
    p = p.filter(t => t.f.length === Object.keys(t.ix).length && t.f.every(v => v.trim() !== ''));
    log.push(['Setelah hapus baris tidak lengkap', p.length]);
    if ('type' in p[0]?.ix) { p = p.filter(t => +t.f[t.ix.type] === 0); log.push(['Hanya type 0 (vegetasi)', p.length]); }
    else log.push(['Filter type dilewati (file NRT tidak punya kolom type)', p.length]);
    p = p.filter(t => ['n', 'h', 'nominal', 'high'].includes(t.f[t.ix.confidence].toLowerCase()));
    log.push(['Hanya confidence nominal dan tinggi', p.length]);
    const hasil = [];
    for (const t of p) {
      const lat = +t.f[t.ix.latitude], lon = +t.f[t.ix.longitude];
      if (lon < 108 || lon > 119.5 || lat < -4.6 || lat > 4.6) continue;
      const pv = provs.find(P => diPoligon(P, lon, lat)); if (!pv) continue;
      const kunci = (Math.round(lat / G) * G).toFixed(2) + ',' + (Math.round(lon / G) * G).toFixed(2), s = sel.get(kunci);
      const jam = String(parseInt(t.f[t.ix.acq_time], 10)).padStart(4, '0');
      hasil.push({ tanggal: t.f[t.ix.acq_date], jam_utc: jam.slice(0, 2) + ':' + jam.slice(2), lat, lon, provinsi: pv.nama, frp: +t.f[t.ix.frp],
        confidence: t.f[t.ix.confidence], id_sel: s ? s.id_sel : '', klaster: s ? s.klaster : 'Lokasi baru', risiko: s ? s.risiko : 'Belum dipetakan',
        prioritas_provinsi: s?.prioritas_provinsi ?? '' });
    }
    log.push(['Berada di daratan Pulau Kalimantan', hasil.length]);
    const urut = ['Tinggi', 'Sedang', 'Rendah', 'Belum dipetakan', 'Bukan karhutla'];
    hasil.sort((a, b) => urut.indexOf(a.risiko) - urut.indexOf(b.risiko) || b.frp - a.frp);
    CEK.hasil = hasil;
    const n = r => hasil.filter(h => h.risiko === r).length;
    $('#cek-info').innerHTML = `<table class="mini"><tr><th>Tahap</th><th>Titik</th></tr>${log.map(([a, b]) => `<tr><td>${a}</td><td>${ribu(b)}</td></tr>`).join('')}</table>`;
    $('#cek-hasil').hidden = false;
    $('#cek-isi').innerHTML = hasil.length ? `
      <div class="angka kpi">
        <div><b>${ribu(hasil.length)}</b><span>titik panas di Kalimantan</span></div>
        <div class="merah"><b>${ribu(n('Tinggi'))}</b><span>di zona risiko tinggi</span></div>
        <div><b>${ribu(n('Sedang'))}</b><span>di zona risiko sedang</span></div>
        <div><b>${ribu(n('Belum dipetakan'))}</b><span>di lokasi baru (belum ada riwayat)</span></div>
      </div>
      <p class="kecil">Titik di lokasi baru tetap perlu dicek: pada uji 2024 → 2025, 12% kebakaran muncul di lokasi tanpa riwayat. ${n('Bukan karhutla') ? `${ribu(n('Bukan karhutla'))} titik jatuh di sel sumber panas tetap (kemungkinan bukan karhutla).` : ''}</p>
      <div class="baris-aksi"><button class="tombol garis" id="cek-unduh">Unduh hasil (.csv)</button></div>`
      : '<p class="catatan">Tidak ada titik panas yang lolos pembersihan di daratan Pulau Kalimantan pada file ini.</p>';
    if (!hasil.length) { $('#cek-tabel').innerHTML = ''; return; }
    $('#cek-unduh').onclick = () => {
      const kol = Object.keys(hasil[0]), csv = [kol.join(','), ...hasil.map(h => kol.map(c => h[c]).join(','))].join('\n') + '\n';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'cek_titik_panas_zona_risiko.csv'; a.click();
    };
    const warna = h => h.risiko === 'Belum dipetakan' ? '#111' : (K[h.klaster]?.warna || '#888');
    $('#cek-tabel').innerHTML = `<h4>Titik panas, diurutkan dari zona risiko tertinggi lalu FRP terbesar (${hasil.length > 50 ? '50 teratas' : 'semua'})</h4>
      <div class="geser"><table class="mini data"><tr><th>Tanggal</th><th>Jam UTC</th><th>Provinsi</th><th>Lat, lon</th><th>FRP (MW)</th><th>Zona</th><th>Saran</th></tr>
      ${hasil.slice(0, 50).map(h => `<tr><td>${h.tanggal}</td><td>${h.jam_utc}</td><td>${h.provinsi.replace('Kalimantan ', 'Kal. ')}</td><td>${des(h.lat, 3)}, ${des(h.lon, 3)}</td><td>${des(h.frp, 1)}</td>
        <td><span class="kotak" style="background:${warna(h)}"></span>${h.klaster}${h.prioritas_provinsi ? ` <span class="kecil">#${h.prioritas_provinsi}</span>` : ''}</td>
        <td class="saran-sel">${h.risiko === 'Belum dipetakan' ? 'Lokasi tanpa riwayat: cek lapangan' : (K[h.klaster]?.penanganan || '')}</td></tr>`).join('')}</table></div>`;
    if (!CEK.peta) {
      CEK.peta = L.map('cek-peta', { preferCanvas: true, zoomSnap: 0.25 }).fitBounds(BATAS);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 14, opacity: 0.55, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · NASA FIRMS' }).addTo(CEK.peta);
      L.geoJSON(gj, { style: { color: '#5b544a', weight: 1, fill: false }, interactive: false }).addTo(CEK.peta);
    } else CEK.peta.invalidateSize();
    if (CEK.lapis) CEK.peta.removeLayer(CEK.lapis);
    CEK.lapis = L.layerGroup(hasil.slice().reverse().map(h => L.circleMarker([h.lat, h.lon], { radius: 5, color: '#fff', weight: 1, fillColor: warna(h), fillOpacity: 0.95 })
      .bindPopup(`<b>${h.tanggal} ${h.jam_utc} UTC</b><br>${h.provinsi}<br>Zona: <b>${h.klaster}</b> (${h.risiko.toLowerCase()})<br>FRP ${des(h.frp, 1)} MW`))).addTo(CEK.peta);
    const batas = L.latLngBounds(hasil.map(h => [h.lat, h.lon])).pad(0.15);
    setTimeout(() => { CEK.peta.invalidateSize(); CEK.peta.fitBounds(batas); }, 60);
    $('#cek-hasil').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) { $('#cek-info').innerHTML = `<p class="catatan">${escH(e.message)}</p>`; }
  finally { tombol.forEach(b => b.disabled = false); }
}

/* ======================= Halaman API ======================= */
async function tampilApi() {
  const idx = await ambilApi('index.json');
  const base = new URL('api/v1/', location.href).href;
  $('#api').innerHTML = `
    <div class="sim-kepala"><h2>API v1 (read-only)</h2>
      <p class="lead">Hasil analitik disajikan sebagai file JSON statis yang bisa dipanggil dari aplikasi web, PWA, Flutter, atau Postman, tanpa API key. Aplikasi ini sendiri membaca datanya dari endpoint yang sama.</p>
      <p class="kecil">Base URL: <code>${base}</code> · Dokumentasi lengkap: <a href="${REPO}/blob/main/API.md" target="_blank" rel="noopener">API.md</a></p></div>
    ${idx.endpoint.map((e, i) => `<section class="fase api-ep"><div class="baris-aksi"><code class="metode">GET</code><code>${e.path.replace('api/v1/', '/')}</code>
      <span class="kecil">${e.isi}</span><button class="tombol garis kecil-t" data-coba="${i}">Coba</button></div><pre id="coba-${i}" hidden></pre></section>`).join('')}`;
  document.querySelectorAll('[data-coba]').forEach(b => b.onclick = async () => {
    const e = idx.endpoint[+b.dataset.coba], pre = $('#coba-' + b.dataset.coba);
    pre.hidden = false; pre.textContent = 'Memuat…';
    const t0 = performance.now(), r = await fetch(e.path.replace('api/v1/', 'api/v1/')), teks = await r.text();
    const obj = JSON.parse(teks); if (Array.isArray(obj.data) && obj.data.length > 2) obj.data = [...obj.data.slice(0, 2), `… ${obj.data.length - 2} objek lagi`];
    pre.textContent = `HTTP ${r.status} · ${(teks.length / 1024).toFixed(0)} KB · ${Math.round(performance.now() - t0)} ms\n\n` + JSON.stringify(obj, null, 2).slice(0, 2500);
  });
}
