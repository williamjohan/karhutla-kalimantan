/* Simulasi Cleansing M11: menjalankan ulang langkah notebook 02_clean_data/01_preprocessing.ipynb
   langsung di browser, lalu mencocokkan hasilnya dengan hasil notebook (jumlah per tahap,
   per provinsi, dan checksum SHA-256 file bersih). */

const SIM = (() => {
  const RAW_GH = 'https://raw.githubusercontent.com/williamjohan/karhutla-kalimantan/main/01_raw_data/';
  const FILES = ['viirs-jpss1_2024_Indonesia.csv', 'viirs-jpss1_2025_Indonesia.csv'];
  const KALIMANTAN = ['Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara'];
  const MAKS_JARAK_PANTAI_M = 20000;
  const KOLOM = ['id_titik', 'latitude', 'longitude', 'bright_ti4', 'frp', 'acq_date', 'acq_time_utc', 'confidence', 'provinsi', 'tahun', 'bulan'];

  let sumber = 'proyek', fileUnggah = null, lapis = null, hasilCsv = null, berjalan = false;

  /* ---------- utilitas ---------- */
  let pelan = true;   // mode demo: beri jeda antartahap agar mudah diikuti saat presentasi
  const jeda = () => new Promise(r => setTimeout(r, 0));
  const jedaDemo = () => new Promise(r => setTimeout(r, pelan ? 700 : 0));
  const title = s => s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  // meniru cara pandas.to_csv menulis float (repr Python): 367 -> "367.0", 0.00003 -> "3e-05"
  const fmtFloat = v => {
    if (Number.isInteger(v)) return v + '.0';
    if (v !== 0 && Math.abs(v) < 1e-4) return v.toExponential().replace(/e([+-])(\d)$/, 'e$10$2');
    return String(v);
  };
  async function ambilTeks(nama) {
    for (const url of ['../01_raw_data/' + nama, RAW_GH + nama]) {
      try { const r = await fetch(url); if (r.ok) return await r.text(); } catch (e) { /* coba sumber berikutnya */ }
    }
    throw new Error('Tidak bisa memuat ' + nama);
  }
  async function sha256(teks) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- membaca CSV FIRMS ke bentuk kolom ---------- */
  function bacaCsv(teks, gabung) {
    const baris = teks.split(/\r?\n/).filter(b => b.length);
    const kepala = baris[0].split(',');
    const ix = Object.fromEntries(kepala.map((k, i) => [k.trim(), i]));
    for (const k of ['latitude', 'longitude', 'bright_ti4', 'frp', 'acq_date', 'acq_time', 'confidence'])
      if (!(k in ix)) throw new Error(`Kolom "${k}" tidak ditemukan. Pastikan file berasal dari NASA FIRMS (VIIRS).`);
    gabung.adaType = gabung.adaType ?? ('type' in ix);
    if (gabung.adaType && !('type' in ix)) gabung.adaType = false;
    for (let i = 1; i < baris.length; i++) {
      const s = baris[i], f = s.split(',');
      gabung.baris.push(s);
      gabung.kosong.push(f.length !== kepala.length || f.some(x => x.trim() === ''));
      gabung.lat.push(+f[ix.latitude]); gabung.lon.push(+f[ix.longitude]);
      gabung.bt4.push(+f[ix.bright_ti4]); gabung.frp.push(+f[ix.frp]);
      gabung.tgl.push(f[ix.acq_date]); gabung.jam.push(+f[ix.acq_time]);
      gabung.conf.push(f[ix.confidence]); gabung.type.push('type' in ix ? +f[ix.type] : NaN);
    }
  }

  /* ---------- indeks poligon provinsi (ray casting per pita lintang) ---------- */
  const PITA = 0.05;
  function siapkanProvinsi(gj) {
    return gj.features.map(ft => {
      const g = ft.geometry, poli = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      const sisi = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of poli) for (const cincin of p) for (let i = 0; i < cincin.length - 1; i++) {
        const [ax, ay] = cincin[i], [bx, by] = cincin[i + 1];
        sisi.push([ax, ay, bx, by]);
        x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); y0 = Math.min(y0, ay); y1 = Math.max(y1, ay);
      }
      const n = Math.ceil((y1 - y0) / PITA) + 1, pita = Array.from({ length: n }, () => []);
      for (const e of sisi) {
        const a = Math.floor((Math.min(e[1], e[3]) - y0) / PITA), b = Math.floor((Math.max(e[1], e[3]) - y0) / PITA);
        for (let k = a; k <= b; k++) pita[k].push(e);
      }
      return { nama: ft.properties.Propinsi, x0, y0, x1, y1, pita, sisi };
    });
  }
  function didalam(P, x, y) {
    if (x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) return false;
    const daftar = P.pita[Math.floor((y - P.y0) / PITA)] || [];
    let dalam = false;
    for (const [ax, ay, bx, by] of daftar)
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) dalam = !dalam;
    return dalam;
  }
  // jarak di proyeksi Web Mercator (EPSG:3857), sama seperti notebook
  const R = 6378137, merc = (lon, lat) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
  function jarakKeSisi(px, py, e) {
    const [ax, ay] = merc(e[0], e[1]), [bx, by] = merc(e[2], e[3]);
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function provinsiTerdekat(provs, lon, lat) {
    const [px, py] = merc(lon, lat), m = 0.3;   // 20 km < 0,3 derajat
    let terbaik = null, dMin = Infinity;
    for (const P of provs) {
      if (lon < P.x0 - m || lon > P.x1 + m || lat < P.y0 - m || lat > P.y1 + m) continue;
      for (const e of P.sisi) {
        if (Math.max(e[0], e[2]) < lon - m || Math.min(e[0], e[2]) > lon + m || Math.max(e[1], e[3]) < lat - m || Math.min(e[1], e[3]) > lat + m) continue;
        const d = jarakKeSisi(px, py, e);
        if (d < dMin) { dMin = d; terbaik = P.nama; }
      }
    }
    return dMin <= MAKS_JARAK_PANTAI_M ? terbaik : null;
  }

  /* ---------- lapisan titik ringan untuk peta (satu kanvas) ---------- */
  const LapisTitik = L.Layer.extend({
    onAdd(map) {
      this._map = map; this._c = L.DomUtil.create('canvas', 'leaflet-zoom-hide');
      map.getPanes().overlayPane.appendChild(this._c);
      map.on('moveend resize', this._gambar, this); this._gambar();
    },
    onRemove(map) { this._c.remove(); map.off('moveend resize', this._gambar, this); },
    isi(kelompok) { this._k = kelompok; if (this._map) this._gambar(); },
    _gambar() {
      const m = this._map, s = m.getSize(), c = this._c;
      c.width = s.x; c.height = s.y; L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0]));
      const ctx = c.getContext('2d');
      for (const { lat, lon, idx, warna, ukuran } of this._k || []) {
        ctx.fillStyle = warna; const h = ukuran / 2;
        for (const i of idx) { const p = m.latLngToContainerPoint([lat[i], lon[i]]); if (p.x >= 0 && p.y >= 0 && p.x <= s.x && p.y <= s.y) ctx.fillRect(p.x - h, p.y - h, ukuran, ukuran); }
      }
    }
  });

  /* ---------- panel ---------- */
  function panel() {
    $('#panel').innerHTML = `
      <h2>Simulasi Cleansing</h2>
      <p class="kecil">Panel operator: menjalankan ulang langkah pembersihan M11 di browser ini, tahap demi tahap, lalu mencocokkan hasilnya dengan notebook.</p>
      <h4>Sumber data</h4>
      <div class="pilihan-sumber">
        <label><input type="radio" name="sumber" value="proyek" ${sumber === 'proyek' ? 'checked' : ''}> Data mentah proyek (2024 + 2025, ±16 MB)</label>
        <label><input type="radio" name="sumber" value="unggah" ${sumber === 'unggah' ? 'checked' : ''}> Unggah CSV FIRMS sendiri</label>
        <input type="file" id="berkas" accept=".csv" ${sumber === 'unggah' ? '' : 'hidden'}>
      </div>
      <label class="kecil" style="display:block;margin-top:8px"><input type="checkbox" id="pelan" ${pelan ? 'checked' : ''}> Mode presentasi (jeda antartahap)</label>
      <div class="aksi-sim">
        <button class="tombol" id="jalankan">▶ Jalankan cleansing</button>
        <a class="tombol garis" target="_blank" rel="noopener" href="https://colab.research.google.com/github/williamjohan/karhutla-kalimantan/blob/main/02_clean_data/01_preprocessing.ipynb">Buka notebook di Colab</a>
      </div>
      <h4>Tahapan</h4>
      <ol class="tahapan" id="tahapan"><li class="kecil" style="list-style:none">Tekan <b>Jalankan</b> untuk mulai.</li></ol>
      <div id="verifikasi"></div>`;
    document.querySelectorAll('[name=sumber]').forEach(r => r.onchange = () => {
      sumber = r.value; $('#berkas').hidden = sumber !== 'unggah';
    });
    $('#pelan').onchange = e => { pelan = e.target.checked; };
    $('#berkas').onchange = e => { fileUnggah = e.target.files[0] || null; };
    $('#jalankan').onclick = jalankan;
  }

  function tulisTahap(daftar) {
    $('#tahapan').innerHTML = daftar.map((t, i) => `
      <li class="tahap ${t.status}">
        <div class="tahap-kepala"><span>${t.nama}</span>
          <span class="tahap-angka">${t.sisa != null ? ribu(t.sisa) : ''}${t.dibuang ? ` <em>−${ribu(t.dibuang)}</em>` : ''}</span></div>
        <div class="tahap-ket">${t.ket || ''}${t.ms != null ? ` · ${t.ms < 1000 ? t.ms + ' ms' : des(t.ms / 1000) + ' dtk'}` : ''}</div>
        ${t.contoh && t.contoh.length ? `<details><summary>Contoh ${t.contoh.length} baris yang dibuang</summary>
          <table class="mini contoh"><tr>${t.kolomContoh.map(k => `<th>${k}</th>`).join('')}</tr>
          ${t.contoh.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table></details>` : ''}
      </li>`).join('');
  }

  /* ---------- proses utama ---------- */
  async function jalankan() {
    if (berjalan) return;
    if (sumber === 'unggah' && !fileUnggah) { alertPanel('Pilih file CSV FIRMS dulu.'); return; }
    berjalan = true; $('#jalankan').disabled = true; $('#verifikasi').innerHTML = ''; hasilCsv = null;
    const T = [
      { nama: 'Memuat data mentah' }, { nama: 'Hapus duplikat' }, { nama: 'Hapus nilai kosong' },
      { nama: 'Hanya type 0 (api vegetasi)' }, { nama: 'Hanya confidence n dan h' },
      { nama: 'Berada di wilayah daratan Indonesia' }, { nama: 'Hanya Pulau Kalimantan' }, { nama: 'Urutkan dan tulis file bersih' }
    ].map(t => ({ ...t, status: 'tunggu' }));
    const D = { baris: [], kosong: [], lat: [], lon: [], bt4: [], frp: [], tgl: [], jam: [], conf: [], type: [], adaType: null };
    let idx, prevIdx;
    const mulai = async k => { T[k].status = 'jalan'; tulisTahap(T); await jeda(); return performance.now(); };
    const selesai = (k, t0, ket, contoh, kolomContoh) => {
      Object.assign(T[k], { status: 'selesai', ms: Math.round(performance.now() - t0), sisa: idx.length,
        dibuang: k ? prevIdx.length - idx.length : 0, ket, contoh, kolomContoh });
      tulisTahap(T); gambar(prevIdx, idx);
      return jedaDemo();
    };
    const contohDari = (buang, fn) => buang.slice(0, 3).map(fn);
    const filter = async (k, uji, ket, kolomContoh, isiContoh) => {
      const t0 = await mulai(k); prevIdx = idx;
      const simpan = [], buang = [];
      for (const i of idx) (uji(i) ? simpan : buang).push(i);
      idx = simpan; await selesai(k, t0, ket(buang), contohDari(buang, isiContoh), kolomContoh);
    };
    const tampilBaris = i => [D.tgl[i], D.lat[i], D.lon[i], D.conf[i], isNaN(D.type[i]) ? '-' : D.type[i]];
    const kolomUmum = ['tanggal', 'lat', 'lon', 'conf', 'type'];

    try {
      if (!lapis) { lapis = new LapisTitik(); }
      ganti(lapis);
      // 0. muat
      let t0 = await mulai(0);
      if (sumber === 'proyek') { for (const f of FILES) bacaCsv(await ambilTeks(f), D); }
      else bacaCsv(await fileUnggah.text(), D);
      idx = D.baris.map((_, i) => i); prevIdx = idx;
      await selesai(0, t0, sumber === 'proyek' ? '2 file FIRMS VIIRS NOAA-20, seluruh Indonesia' : fileUnggah.name);
      peta.fitBounds([[-11.5, 94.5], [6.5, 141.5]]);

      // 1. duplikat (seluruh kolom sama persis)
      const lihat = new Set();
      await filter(1, i => { const k = D.baris[i]; if (lihat.has(k)) return false; lihat.add(k); return true; },
        b => b.length ? 'baris yang isinya sama persis' : 'tidak ada baris kembar', kolomUmum, tampilBaris);
      // 2. nilai kosong
      await filter(2, i => !D.kosong[i], b => b.length ? 'ada kolom yang kosong' : 'tidak ada nilai kosong', kolomUmum, tampilBaris);
      // 3. type 0
      if (D.adaType) await filter(3, i => D.type[i] === 0,
        () => 'type 1 = gunung api, 2 = sumber panas tetap, 3 = lepas pantai', kolomUmum, tampilBaris);
      else { const t = await mulai(3); prevIdx = idx; await selesai(3, t, 'dilewati: file tidak punya kolom type (data NRT)'); }
      // 4. confidence
      await filter(4, i => D.conf[i] === 'n' || D.conf[i] === 'h', () => 'confidence l (rendah) dibuang', kolomUmum, tampilBaris);

      // 5. provinsi (titik di dalam poligon; titik pantai -> provinsi terdekat maks. 20 km)
      t0 = await mulai(5); prevIdx = idx;
      const provs = siapkanProvinsi(JSON.parse(await ambilTeks('prov.geojson')));
      const prov = new Map(); let luar = 0, n = 0;
      const simpan = [], buang = [];
      for (const i of idx) {
        let nama = null;
        for (const P of provs) if (didalam(P, D.lon[i], D.lat[i])) { nama = P.nama; break; }
        if (!nama) { luar++; nama = provinsiTerdekat(provs, D.lon[i], D.lat[i]); }
        if (nama) { prov.set(i, title(nama)); simpan.push(i); } else buang.push(i);
        if (++n % 20000 === 0) { T[5].ket = `memeriksa ${ribu(n)} dari ${ribu(idx.length)} titik…`; tulisTahap(T); await jeda(); }
      }
      idx = simpan;
      await selesai(5, t0, `${ribu(luar)} titik di luar poligon dicocokkan ke provinsi terdekat (≤ 20 km)`,
        contohDari(buang, tampilBaris), kolomUmum);

      // 6. Kalimantan
      await filter(6, i => KALIMANTAN.includes(prov.get(i)), () => 'titik di provinsi lain dibuang',
        ['tanggal', 'lat', 'lon', 'provinsi'], i => [D.tgl[i], D.lat[i], D.lon[i], prov.get(i)]);

      // 7. urutkan + tulis CSV persis seperti notebook
      t0 = await mulai(7); prevIdx = idx;
      const jamUtc = i => { const s = String(D.jam[i]).padStart(4, '0'); return s.slice(0, 2) + ':' + s.slice(2); };
      const urut = [...idx].sort((a, b) =>
        D.tgl[a] < D.tgl[b] ? -1 : D.tgl[a] > D.tgl[b] ? 1 :
        jamUtc(a) < jamUtc(b) ? -1 : jamUtc(a) > jamUtc(b) ? 1 :
        D.lat[a] - D.lat[b] || D.lon[a] - D.lon[b]);
      const keluar = [KOLOM.join(',')];
      urut.forEach((i, k) => keluar.push([k + 1, fmtFloat(D.lat[i]), fmtFloat(D.lon[i]), fmtFloat(D.bt4[i]), fmtFloat(D.frp[i]),
        D.tgl[i], jamUtc(i), D.conf[i], prov.get(i), +D.tgl[i].slice(0, 4), +D.tgl[i].slice(5, 7)].join(',')));
      hasilCsv = keluar.join('\n') + '\n';
      const sha = await sha256(hasilCsv);
      await selesai(7, t0, `${KOLOM.length} kolom, ${des(hasilCsv.length / 1048576)} MB`);
      gambar([], urut, true); peta.flyToBounds(BATAS, { duration: 1 });

      // per provinsi
      const perProv = {};
      for (const i of urut) { const p = prov.get(i); perProv[p] = perProv[p] || { 2024: 0, 2025: 0 }; perProv[p][D.tgl[i].slice(0, 4)] = (perProv[p][D.tgl[i].slice(0, 4)] || 0) + 1; }
      await verifikasi(T, sha, perProv);
    } catch (e) {
      alertPanel('Simulasi berhenti: ' + e.message);
    } finally { berjalan = false; $('#jalankan').disabled = false; }

    function gambar(lama, baru, akhir) {
      const setBaru = new Set(baru), dibuang = lama.filter(i => !setBaru.has(i));
      lapis.isi([
        { lat: D.lat, lon: D.lon, idx: baru, warna: akhir ? WARNA.ember : 'rgba(43,95,122,.55)', ukuran: 2 },
        { lat: D.lat, lon: D.lon, idx: dibuang, warna: 'rgba(194,69,26,.85)', ukuran: 3 }]);
    }
  }

  async function verifikasi(T, sha, perProv) {
    const unduh = `<button class="tombol garis" id="unduh">Unduh file bersih (.csv)</button>`;
    if (sumber !== 'proyek') {
      $('#verifikasi').innerHTML = `<h4>Hasil</h4><p class="catatan">Data unggahan tidak punya pembanding dari notebook, jadi hanya hasil prosesnya yang ditampilkan.</p>${tabelProv(perProv)}<p>${unduh}</p>`;
    } else {
      const r = await ambil('m11_ringkasan.json');
      const urutan = [0, 1, 2, 3, 4, 5, 6];
      const cocokTahap = urutan.map(k => T[k].sisa === r.log[k].jumlah);
      const cocokProv = r.provinsi.every(p => perProv[p.provinsi] && perProv[p.provinsi][2024] === p['2024'] && perProv[p.provinsi][2025] === p['2025']);
      const cocokSha = sha === r.sha256;
      const semua = cocokTahap.every(Boolean) && cocokProv && cocokSha;
      const tanda = b => b ? '<span class="ok">✓ cocok</span>' : '<span class="beda">✗ berbeda</span>';
      $('#verifikasi').innerHTML = `
        <h4>Pencocokan dengan notebook M11</h4>
        <div class="vonis ${semua ? 'ok' : 'beda'}">${semua ? '✓ Hasil browser identik dengan hasil notebook' : '✗ Ada perbedaan dengan hasil notebook'}</div>
        <table class="mini">
          <tr><th>Pemeriksaan</th><th>Notebook</th><th>Browser</th><th></th></tr>
          ${urutan.map(k => `<tr><td>${r.log[k].tahap}</td><td>${ribu(r.log[k].jumlah)}</td><td>${ribu(T[k].sisa)}</td><td>${tanda(cocokTahap[k])}</td></tr>`).join('')}
          <tr><td>Jumlah per provinsi dan tahun</td><td colspan="2">5 provinsi × 2 tahun</td><td>${tanda(cocokProv)}</td></tr>
        </table>
        <p class="kecil" style="margin-top:10px">Checksum SHA-256 file bersih ${tanda(cocokSha)}</p>
        <p class="kecil">Notebook: <code>${r.sha256}</code><br>Browser: <code>${sha}</code></p>
        <p>${unduh}</p>`;
    }
    $('#unduh').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([hasilCsv], { type: 'text/csv' }));
      a.download = 'hotspot_kalimantan_clean.csv'; a.click(); URL.revokeObjectURL(a.href);
    };
  }
  function tabelProv(pp) {
    const n = Object.entries(pp).sort((a, b) => (b[1][2024] + b[1][2025] || 0) - (a[1][2024] + a[1][2025] || 0));
    return `<table class="mini"><tr><th>Provinsi</th><th>2024</th><th>2025</th></tr>${n.map(([p, v]) => `<tr><td>${p}</td><td>${ribu(v[2024] || 0)}</td><td>${ribu(v[2025] || 0)}</td></tr>`).join('')}</table>`;
  }
  function alertPanel(t) { $('#verifikasi').innerHTML = `<p class="catatan">${t}</p>`; }

  return { tampil: async () => { panel(); if (lapis) ganti(lapis); } };
})();
