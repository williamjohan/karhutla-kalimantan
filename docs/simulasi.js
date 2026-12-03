/* Simulasi Cleansing M11, dijalankan fase demi fase di browser.
   Fase 1 baca data mentah → Fase 2 pilih kolom → Fase 3 atur filter baris → Fase 4 eksekusi → Fase 5 hasil.
   Dengan pengaturan "Sesuai notebook M11", hasilnya identik byte demi byte dengan
   02_clean_data/hotspot_kalimantan_clean.csv (dicek lewat checksum SHA-256). */

const SIM = (() => {
  const RAW_GH = 'https://raw.githubusercontent.com/williamjohan/karhutla-kalimantan/main/01_raw_data/';
  const FILES = ['viirs-jpss1_2024_Indonesia.csv', 'viirs-jpss1_2025_Indonesia.csv'];
  const KALIMANTAN = ['KALIMANTAN BARAT', 'KALIMANTAN TENGAH', 'KALIMANTAN SELATAN', 'KALIMANTAN TIMUR', 'KALIMANTAN UTARA'];

  // keterangan kolom FIRMS VIIRS dan alasan keputusan di notebook M11
  const INFO = {
    latitude:   ['Lintang titik panas (derajat)', 'Dipakai: lokasi titik'],
    longitude:  ['Bujur titik panas (derajat)', 'Dipakai: lokasi titik'],
    bright_ti4: ['Suhu kecerahan kanal I-4 (Kelvin)', 'Dipakai: penanda panas api'],
    scan:       ['Lebar piksel arah pindai (km)', 'Tidak dipakai: ukuran geometri sensor, bukan sifat api'],
    track:      ['Panjang piksel arah lintasan (km)', 'Tidak dipakai: ukuran geometri sensor, bukan sifat api'],
    acq_date:   ['Tanggal perekaman', 'Dipakai: waktu kejadian'],
    acq_time:   ['Jam perekaman UTC (HHMM)', 'Dipakai: disimpan sebagai acq_time_utc (HH:MM)'],
    satellite:  ['Kode satelit (N20 = NOAA-20)', 'Tidak dipakai: nilainya sama di semua baris'],
    instrument: ['Nama sensor (VIIRS)', 'Tidak dipakai: nilainya sama di semua baris'],
    confidence: ['Keyakinan deteksi: l rendah, n nominal, h tinggi', 'Dipakai: filter dan keterangan mutu'],
    version:    ['Versi algoritma deteksi', 'Tidak dipakai: nilainya sama di semua baris'],
    bright_ti5: ['Suhu kecerahan kanal I-5 (Kelvin)', 'Tidak dipakai: tidak dibutuhkan analisis klaster'],
    frp:        ['Fire Radiative Power, kekuatan api (MW)', 'Dipakai: intensitas api'],
    daynight:   ['Siang (D) atau malam (N)', 'Tidak dipakai: bisa diturunkan dari jam perekaman'],
    type:       ['Jenis titik: 0 vegetasi, 1 gunung api, 2 sumber statis, 3 lepas pantai', 'Hanya untuk filter: setelah difilter semua bernilai 0'],
  };
  const TURUNAN = {
    id_titik: 'Nomor urut titik (1, 2, 3, …)',
    provinsi: 'Nama provinsi hasil pencocokan dengan peta batas provinsi',
    tahun: 'Tahun, diambil dari acq_date',
    bulan: 'Bulan, diambil dari acq_date',
  };
  // urutan kolom output; urutan default sama persis dengan notebook
  const URUTAN = ['id_titik', 'latitude', 'longitude', 'bright_ti4', 'bright_ti5', 'scan', 'track', 'frp', 'acq_date', 'acq_time',
    'satellite', 'instrument', 'version', 'confidence', 'daynight', 'type', 'provinsi', 'tahun', 'bulan'];
  const PRESET_KOLOM = ['id_titik', 'latitude', 'longitude', 'bright_ti4', 'frp', 'acq_date', 'acq_time', 'confidence', 'provinsi', 'tahun', 'bulan'];
  const PRESET_FILTER = { type: ['0'], conf: ['n', 'h'], wilayah: KALIMANTAN, km: 20 };

  /* ---------- keadaan ---------- */
  const S = {
    sumber: 'proyek', berkas: [], pelan: true, sibuk: false,
    data: null, kolom: new Set(PRESET_KOLOM),
    filter: structuredClone(PRESET_FILTER),
    provs: null, riwayat: [], hasil: null, peta: null, lapis: null,
  };

  /* ---------- utilitas ---------- */
  const tunggu = ms => new Promise(r => setTimeout(r, ms));
  const jeda = () => tunggu(0);
  const jedaDemo = () => tunggu(S.pelan ? 650 : 0);
  const title = s => s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // menulis angka seperti pandas.to_csv (repr Python): 367 -> "367.0", 0.00003 -> "3e-05"
  const fmtFloat = v => {
    if (Number.isInteger(v)) return v + '.0';
    if (v !== 0 && Math.abs(v) < 1e-4) return v.toExponential().replace(/e([+-])(\d)$/, 'e$10$2');
    return String(v);
  };
  async function ambilTeks(nama) {
    for (const url of ['../01_raw_data/' + nama, RAW_GH + nama]) {
      try { const r = await fetch(url); if (r.ok) return await r.text(); } catch (e) { /* coba sumber lain */ }
    }
    throw new Error('Tidak bisa memuat ' + nama);
  }
  async function sha256(teks) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const sama = (a, b) => a.length === b.length && [...a].every(x => b.includes(x));
  const jamUtc = v => { const s = String(parseInt(v, 10)).padStart(4, '0'); return s.slice(0, 2) + ':' + s.slice(2); };
  const namaOutput = k => (k === 'acq_time' ? 'acq_time_utc' : k);

  /* ---------- geometri provinsi ---------- */
  const PITA = 0.05;
  function siapkanProvinsi(gj) {
    return gj.features.map(ft => {
      const g = ft.geometry, poli = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      const sisi = []; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of poli) for (const c of p) for (let i = 0; i < c.length - 1; i++) {
        const [ax, ay] = c[i], [bx, by] = c[i + 1]; sisi.push([ax, ay, bx, by]);
        x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); y0 = Math.min(y0, ay); y1 = Math.max(y1, ay);
      }
      const pita = Array.from({ length: Math.ceil((y1 - y0) / PITA) + 1 }, () => []);
      for (const e of sisi) {
        const a = Math.floor((Math.min(e[1], e[3]) - y0) / PITA), b = Math.floor((Math.max(e[1], e[3]) - y0) / PITA);
        for (let k = a; k <= b; k++) pita[k].push(e);
      }
      return { nama: String(ft.properties.Propinsi).toUpperCase(), x0, y0, x1, y1, pita, sisi };
    });
  }
  function didalam(P, x, y) {
    if (x < P.x0 || x > P.x1 || y < P.y0 || y > P.y1) return false;
    let d = false;
    for (const [ax, ay, bx, by] of P.pita[Math.floor((y - P.y0) / PITA)] || [])
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) d = !d;
    return d;
  }
  const RB = 6378137, merc = (lon, lat) => [RB * lon * Math.PI / 180, RB * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
  function terdekat(provs, lon, lat, maksM) {      // jarak di Web Mercator (EPSG:3857), sama seperti notebook
    const [px, py] = merc(lon, lat), m = Math.max(0.3, maksM / 60000);
    let nama = null, dMin = Infinity;
    for (const P of provs) {
      if (lon < P.x0 - m || lon > P.x1 + m || lat < P.y0 - m || lat > P.y1 + m) continue;
      for (const e of P.sisi) {
        if (Math.max(e[0], e[2]) < lon - m || Math.min(e[0], e[2]) > lon + m || Math.max(e[1], e[3]) < lat - m || Math.min(e[1], e[3]) > lat + m) continue;
        const [ax, ay] = merc(e[0], e[1]), [bx, by] = merc(e[2], e[3]);
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
        let t = L2 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
        if (d < dMin) { dMin = d; nama = P.nama; }
      }
    }
    return dMin <= maksM ? nama : null;
  }

  /* ---------- lapisan titik ringan (satu kanvas) ---------- */
  const LapisTitik = L.Layer.extend({
    onAdd(map) { this._map = map; this._c = L.DomUtil.create('canvas', 'leaflet-zoom-hide'); map.getPanes().overlayPane.appendChild(this._c); map.on('moveend resize', this._g, this); this._g(); },
    onRemove(map) { this._c.remove(); map.off('moveend resize', this._g, this); },
    isi(k) { this._k = k; if (this._map) this._g(); },
    _g() {
      const m = this._map, s = m.getSize(), c = this._c; c.width = s.x; c.height = s.y;
      L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0]));
      const ctx = c.getContext('2d');
      for (const { lat, lon, idx, warna, uk } of this._k || []) {
        ctx.fillStyle = warna; const h = uk / 2;
        for (const i of idx) { const p = m.latLngToContainerPoint([lat[i], lon[i]]); if (p.x >= 0 && p.y >= 0 && p.x <= s.x && p.y <= s.y) ctx.fillRect(p.x - h, p.y - h, uk, uk); }
      }
    }
  });

  /* ================= FASE 1: baca data mentah ================= */
  function bacaCsv(teks, namaFile, D) {
    if (teks.charCodeAt(0) === 0xfeff) teks = teks.slice(1);
    const baris = teks.split(/\r?\n/).filter(Boolean);
    const kepala = baris[0].split(',').map(s => s.trim());
    if (!D.kepala) D.kepala = kepala;
    else if (kepala.join() !== D.kepala.join()) throw new Error(`Kolom ${namaFile} berbeda dengan file pertama.`);
    for (const k of ['latitude', 'longitude', 'acq_date', 'acq_time'])
      if (!kepala.includes(k)) throw new Error(`Kolom "${k}" tidak ada di ${namaFile}. Pastikan file dari NASA FIRMS (VIIRS).`);
    for (let i = 1; i < baris.length; i++) { D.baris.push(baris[i]); D.sel.push(baris[i].split(',')); }
    D.file.push({ nama: namaFile, baris: baris.length - 1 });
  }
  function profilKolom(D) {
    return D.kepala.map((k, j) => {
      let kosong = 0, angka = true, desimal = false; const unik = new Set();
      for (const r of D.sel) {
        const v = r[j]; if (v === undefined || v.trim() === '') { kosong++; continue; }
        if (unik.size < 50001) unik.add(v);
        if (angka) { if (isNaN(+v)) angka = false; else if (v.includes('.') || v.includes('e')) desimal = true; }
      }
      return { nama: k, tipe: angka ? (desimal ? 'desimal' : 'bulat') : 'teks', kosong, unik: unik.size, konstan: unik.size === 1, contoh: D.sel[0][j] };
    });
  }
  async function fase1() {
    if (S.sibuk) return;
    if (S.sumber === 'unggah' && !S.berkas.length) return pesan('#f1-hasil', 'Pilih minimal satu file CSV FIRMS.');
    S.sibuk = true; tombol(false);
    $('#f1-hasil').innerHTML = '<p class="kecil">Membaca data…</p>';
    try {
      const D = { kepala: null, baris: [], sel: [], file: [] }, t0 = performance.now();
      if (S.sumber === 'proyek') for (const f of FILES) bacaCsv(await ambilTeks(f), f, D);
      else for (const f of S.berkas) bacaCsv(await f.text(), f.name, D);
      const ix = Object.fromEntries(D.kepala.map((k, i) => [k, i]));
      D.ix = ix; D.n = D.sel.length;
      D.lat = D.sel.map(r => +r[ix.latitude]); D.lon = D.sel.map(r => +r[ix.longitude]);
      D.prof = profilKolom(D); D.ms = Math.round(performance.now() - t0);
      if (!S.provs) S.provs = siapkanProvinsi(JSON.parse(await ambilTeks('prov.geojson')));
      S.data = D; S.hasil = null;
      S.kolom = new Set(PRESET_KOLOM.filter(k => k in TURUNAN || k in ix));
      if (!('type' in ix)) S.filter.type = [];
      S.sibuk = false; tampil();
    } catch (e) { pesan('#f1-hasil', e.message); }
    finally { S.sibuk = false; tombol(true); }
  }

  /* ================= FASE 2: pilih kolom ================= */
  const kolomOutput = () => {
    const D = S.data, ada = k => k in TURUNAN || k in D.ix;
    const ekstra = D.kepala.filter(k => !URUTAN.includes(k));
    return [...URUTAN, ...ekstra].filter(k => ada(k) && S.kolom.has(k));
  };
  function fase2Terapkan() {
    const cols = kolomOutput(), D = S.data, contoh = D.sel.slice(0, 5);
    const nilai = (r, k, i) => k === 'id_titik' ? i + 1 : k === 'provinsi' ? '(diisi saat eksekusi)' :
      k === 'tahun' ? r[D.ix.acq_date].slice(0, 4) : k === 'bulan' ? +r[D.ix.acq_date].slice(5, 7) :
      k === 'acq_time' ? jamUtc(r[D.ix.acq_time]) : r[D.ix[k]];
    const dibuang = D.kepala.filter(k => !S.kolom.has(k));
    $('#f2-hasil').innerHTML = cols.length ? `
      <div class="ringkas-kolom"><b>${D.kepala.length} kolom mentah</b> → <b class="aksen">${cols.length} kolom dipakai</b>
        <span class="kecil">(${cols.filter(k => !(k in TURUNAN)).length} kolom mentah + ${cols.filter(k => k in TURUNAN).length} kolom turunan)</span>
        ${dibuang.length ? `<span class="kecil">Tidak dipakai: ${dibuang.join(', ')}</span>` : ''}</div>
      <div class="geser"><table class="mini data"><tr>${cols.map(k => `<th>${namaOutput(k)}</th>`).join('')}</tr>
        ${contoh.map((r, i) => `<tr>${cols.map(k => `<td>${esc(nilai(r, k, i))}</td>`).join('')}</tr>`).join('')}</table></div>
      <p class="kecil">Pratinjau 5 baris pertama data mentah dengan kolom terpilih. Ubah centang lalu tekan <b>Terapkan</b> lagi untuk mencoba kombinasi lain.</p>`
      : '<p class="catatan">Belum ada kolom yang dipilih.</p>';
  }

  /* ================= FASE 4: eksekusi ================= */
  async function fase4() {
    if (S.sibuk || !S.data) return;
    if (!S.kolom.size) return pesan('#f4-hasil', 'Pilih minimal satu kolom di Fase 2.');
    S.sibuk = true; tombol(false); fase2Terapkan();
    const D = S.data, ix = D.ix, F = structuredClone(S.filter), cols = kolomOutput();
    const T = [
      ['Hapus duplikat', 'baris yang isinya sama persis di semua kolom mentah'],
      ['Hapus nilai kosong', 'baris yang punya kolom kosong'],
      ['Filter type', 'type' in ix ? `hanya type ${F.type.join(', ') || '(tidak ada yang dipilih)'}` : 'dilewati: tidak ada kolom type'],
      ['Filter confidence', 'confidence' in ix ? `hanya confidence ${F.conf.join(', ') || '(tidak ada yang dipilih)'}` : 'dilewati: tidak ada kolom confidence'],
      ['Berada di daratan Indonesia', `di dalam poligon provinsi, atau provinsi terdekat ≤ ${F.km} km`],
      ['Filter wilayah studi', `${F.wilayah.length} provinsi dipilih`],
      ['Pilih kolom, urutkan, tulis file', `${cols.length} kolom: ${cols.map(namaOutput).join(', ')}`],
    ].map(([nama, ket]) => ({ nama, ket, status: 'tunggu' }));
    let idx = [...Array(D.n).keys()], prev = idx;
    const gambarT = () => {
      $('#f4-tahap').innerHTML = `<li class="tahap selesai"><div class="tahap-kepala"><span>Data mentah</span><span class="tahap-angka">${ribu(D.n)}</span></div></li>` +
        T.map(t => `<li class="tahap ${t.status}"><div class="tahap-kepala"><span>${t.nama}</span>
          <span class="tahap-angka">${t.sisa != null ? ribu(t.sisa) : ''}${t.dibuang ? ` <em>−${ribu(t.dibuang)}</em>` : ''}</span></div>
          <div class="tahap-ket">${t.ket}${t.ms != null ? ` · ${t.ms} ms` : ''}</div>
          ${t.contoh && t.contoh.length ? `<details><summary>Contoh baris yang dibuang</summary><div class="geser"><table class="mini contoh">
            <tr><th>tanggal</th><th>lat</th><th>lon</th><th>${t.kolomAlasan}</th></tr>
            ${t.contoh.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div></details>` : ''}</li>`).join('');
    };
    const mulai = async k => { T[k].status = 'jalan'; gambarT(); await jeda(); prev = idx; return performance.now(); };
    const selesai = async (k, t0, buang = [], kolomAlasan = '', alasan = () => '') => {
      Object.assign(T[k], { status: 'selesai', ms: Math.round(performance.now() - t0), sisa: idx.length, dibuang: prev.length - idx.length,
        kolomAlasan, contoh: buang.slice(0, 3).map(i => [D.sel[i][ix.acq_date], D.lat[i], D.lon[i], alasan(i)]) });
      gambarT(); gambarPeta(prev, idx); await jedaDemo();
    };
    const saring = async (k, uji, kolomAlasan, alasan) => {
      const t0 = await mulai(k), simpan = [], buang = [];
      for (const i of idx) (uji(i) ? simpan : buang).push(i);
      idx = simpan; await selesai(k, t0, buang, kolomAlasan, alasan);
    };
    const val = (i, k) => D.sel[i][ix[k]];
    try {
      $('#f4-hasil').innerHTML = ''; $('#f5').hidden = true;
      siapkanPeta(); gambarT(); gambarPeta([], idx); S.peta.fitBounds([[-11.5, 94.5], [6.5, 141.5]]);
      const lihat = new Set();
      await saring(0, i => { const b = D.baris[i]; if (lihat.has(b)) return false; lihat.add(b); return true; }, 'keterangan', () => 'kembar');
      await saring(1, i => D.sel[i].length === D.kepala.length && D.sel[i].every(v => v.trim() !== ''), 'keterangan', () => 'ada kolom kosong');
      if ('type' in ix) await saring(2, i => F.type.includes(String(+val(i, 'type'))), 'type', i => val(i, 'type'));
      else { const t = await mulai(2); await selesai(2, t); }
      if ('confidence' in ix) await saring(3, i => F.conf.includes(val(i, 'confidence')), 'confidence', i => val(i, 'confidence'));
      else { const t = await mulai(3); await selesai(3, t); }
      // provinsi: titik di dalam poligon, titik pantai ke provinsi terdekat
      let t0 = await mulai(4); const prov = new Map(), simpan = [], buang = []; let n = 0;
      for (const i of idx) {
        let nm = null; for (const P of S.provs) if (didalam(P, D.lon[i], D.lat[i])) { nm = P.nama; break; }
        if (!nm) nm = terdekat(S.provs, D.lon[i], D.lat[i], F.km * 1000);
        if (nm) { prov.set(i, nm); simpan.push(i); } else buang.push(i);
        if (++n % 25000 === 0) { T[4].ket = `memeriksa ${ribu(n)} dari ${ribu(idx.length)} titik…`; gambarT(); await jeda(); }
      }
      T[4].ket = `di dalam poligon provinsi, atau provinsi terdekat ≤ ${F.km} km`;
      idx = simpan; await selesai(4, t0, buang, 'keterangan', () => `lebih dari ${F.km} km dari daratan`);
      await saring(5, i => F.wilayah.includes(prov.get(i)), 'provinsi', i => title(prov.get(i)));
      // pilih kolom, urutkan, tulis
      t0 = await mulai(6);
      const urut = [...idx].sort((a, b) => {
        const da = val(a, 'acq_date'), db = val(b, 'acq_date'); if (da !== db) return da < db ? -1 : 1;
        const ja = jamUtc(val(a, 'acq_time')), jb = jamUtc(val(b, 'acq_time')); if (ja !== jb) return ja < jb ? -1 : 1;
        return D.lat[a] - D.lat[b] || D.lon[a] - D.lon[b];
      });
      const tipe = Object.fromEntries(D.prof.map(p => [p.nama, p.tipe]));
      const tulis = (i, k, no) => {
        if (k === 'id_titik') return no;
        if (k === 'provinsi') return title(prov.get(i));
        if (k === 'tahun') return +val(i, 'acq_date').slice(0, 4);
        if (k === 'bulan') return +val(i, 'acq_date').slice(5, 7);
        if (k === 'acq_time') return jamUtc(val(i, 'acq_time'));
        const v = val(i, k);
        return tipe[k] === 'desimal' ? fmtFloat(+v) : tipe[k] === 'bulat' ? String(+v) : v;
      };
      const out = [cols.map(namaOutput).join(',')];
      urut.forEach((i, no) => out.push(cols.map(k => tulis(i, k, no + 1)).join(',')));
      const csv = out.join('\n') + '\n', sha = await sha256(csv);
      const tanpaId = cols.filter(k => k !== 'id_titik'), kunci = new Set();
      let kembar = 0;
      if (tanpaId.length) for (const i of urut) { const b = tanpaId.map(k => tulis(i, k, 0)).join(','); if (kunci.has(b)) kembar++; else kunci.add(b); }
      idx = urut; await selesai(6, t0);
      gambarPeta([], urut, true);
      if (urut.length) {
        let a = 90, b = 180, c = -90, d = -180;
        for (const i of urut) { a = Math.min(a, D.lat[i]); c = Math.max(c, D.lat[i]); b = Math.min(b, D.lon[i]); d = Math.max(d, D.lon[i]); }
        S.peta.flyToBounds([[a, b], [c, d]], { duration: 1, padding: [10, 10] });
      }
      const perProv = {};
      for (const i of urut) { const p = title(prov.get(i)), th = val(i, 'acq_date').slice(0, 4); (perProv[p] ??= {})[th] = (perProv[p][th] || 0) + 1; }
      const presetSama = S.sumber === 'proyek' && sama(cols, PRESET_KOLOM) && sama(F.type, PRESET_FILTER.type) &&
        sama(F.conf, PRESET_FILTER.conf) && sama(F.wilayah, PRESET_FILTER.wilayah) && F.km === PRESET_FILTER.km;
      S.hasil = { csv, sha, cols: cols.map(namaOutput), baris: urut.length, perProv, T, presetSama, kembar };
      S.riwayat.push({ no: S.riwayat.length + 1, waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        cols: S.hasil.cols, baris: urut.length, sha, ukuran: csv.length });
      await fase5();
    } catch (e) { pesan('#f4-hasil', 'Eksekusi berhenti: ' + e.message); }
    finally { S.sibuk = false; tombol(true); }
  }

  /* ================= FASE 5: hasil ================= */
  async function fase5() {
    const H = S.hasil, D = S.data; $('#f5').hidden = false;
    const contoh = H.csv.split('\n').slice(0, 11).map(b => b.split(','));
    let cek;
    if (H.presetSama) {
      const r = await ambil('m11_ringkasan.json'), log = r.log.slice(1);
      const ok = H.T.slice(0, 6).map((t, k) => t.sisa === log[k].jumlah);
      const okProv = r.provinsi.every(p => H.perProv[p.provinsi] && H.perProv[p.provinsi][2024] === p['2024'] && H.perProv[p.provinsi][2025] === p['2025']);
      const okSha = H.sha === r.sha256, semua = ok.every(Boolean) && okProv && okSha;
      const tanda = b => b ? '<span class="ok">✓ cocok</span>' : '<span class="beda">✗ berbeda</span>';
      cek = `<h4>Pencocokan dengan notebook M11</h4>
        <div class="vonis ${semua ? 'ok' : 'beda'}">${semua ? '✓ Hasil identik dengan file bersih buatan notebook' : '✗ Ada perbedaan dengan hasil notebook'}</div>
        <div class="geser"><table class="mini"><tr><th>Tahap</th><th>Notebook</th><th>Browser</th><th></th></tr>
        ${log.map((l, k) => `<tr><td>${l.tahap}</td><td>${ribu(l.jumlah)}</td><td>${ribu(H.T[k].sisa)}</td><td>${tanda(ok[k])}</td></tr>`).join('')}
        <tr><td>Jumlah per provinsi dan tahun</td><td></td><td></td><td>${tanda(okProv)}</td></tr>
        <tr><td>Checksum SHA-256 file</td><td><code>${r.sha256.slice(0, 12)}…</code></td><td><code>${H.sha.slice(0, 12)}…</code></td><td>${tanda(okSha)}</td></tr></table></div>`;
    } else {
      cek = `<h4>Pencocokan dengan notebook M11</h4><p class="catatan">Pengaturan eksekusi ini berbeda dari notebook M11${S.sumber === 'unggah' ? ' (data unggahan)' : ''}, jadi hasilnya tidak dibandingkan dengan file notebook. Tekan <b>Sesuai notebook M11</b> di Fase 2 dan Fase 3 lalu eksekusi lagi untuk melihat pencocokan.</p>`;
    }
    const R = S.riwayat, baris = R.map((r, k) => {
      const p = R[k - 1];
      const tambah = p ? r.cols.filter(c => !p.cols.includes(c)) : [], kurang = p ? p.cols.filter(c => !r.cols.includes(c)) : [];
      const beda = !p ? 'eksekusi pertama' : [tambah.length && `kolom +${tambah.join(', +')}`, kurang.length && `kolom −${kurang.join(', −')}`,
        r.baris !== p.baris && `baris ${r.baris > p.baris ? '+' : '−'}${ribu(Math.abs(r.baris - p.baris))}`].filter(Boolean).join('; ') || 'tidak berubah';
      return `<tr${k === R.length - 1 ? ' class="terbaru"' : ''}><td>#${r.no}</td><td>${r.waktu}</td><td>${r.cols.length}</td><td>${ribu(r.baris)}</td>
        <td>${des(r.ukuran / 1048576)} MB</td><td><code>${r.sha.slice(0, 8)}</code></td><td>${esc(beda)}</td></tr>`;
    }).reverse().join('');
    $('#f5-isi').innerHTML = `
      <div class="angka empat">
        <div><b>${ribu(D.n)}</b><span>baris mentah</span></div>
        <div><b>${ribu(H.baris)}</b><span>baris bersih</span></div>
        <div><b>${D.kepala.length} → ${H.cols.length}</b><span>kolom</span></div>
        <div><b>${des(H.csv.length / 1048576)} MB</b><span>ukuran file</span></div>
      </div>
      <h4>Pratinjau dataset bersih (10 baris pertama)</h4>
      <div class="geser"><table class="mini data"><tr>${contoh[0].map(k => `<th>${esc(k)}</th>`).join('')}</tr>
        ${contoh.slice(1).map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>
      ${H.kembar ? `<p class="catatan">Dengan kolom yang dipilih, ${ribu(H.kembar)} baris terlihat kembar karena kolom pembedanya tidak ikut disimpan. Barisnya tetap dipertahankan karena tiap baris adalah deteksi yang berbeda di data mentah.</p>` : ''}
      <p><button class="tombol garis" id="unduh">Unduh hotspot_kalimantan_clean.csv</button></p>
      ${cek}
      <h4>Riwayat eksekusi</h4>
      <p class="kecil">Setiap eksekusi dicatat di sini. Kolom terakhir menunjukkan perubahan dibanding eksekusi sebelumnya.</p>
      <div class="geser"><table class="mini"><tr><th>Run</th><th>Jam</th><th>Kolom</th><th>Baris</th><th>Ukuran</th><th>SHA-256</th><th>Perubahan</th></tr>${baris}</table></div>`;
    $('#unduh').onclick = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([H.csv], { type: 'text/csv' }));
      a.download = 'hotspot_kalimantan_clean.csv'; a.click(); URL.revokeObjectURL(a.href);
    };
    $('#f5').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ================= peta fase 4 ================= */
  function siapkanPeta() {
    if (S.peta) { S.peta.invalidateSize(); return; }
    S.peta = L.map('sim-peta', { preferCanvas: true, zoomSnap: 0.25 }).fitBounds([[-11.5, 94.5], [6.5, 141.5]]);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 14, opacity: 0.55, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · NASA FIRMS' }).addTo(S.peta);
    S.lapis = new LapisTitik().addTo(S.peta);
  }
  function gambarPeta(lama, baru, akhir) {
    const D = S.data, setB = new Set(baru), buang = lama.filter(i => !setB.has(i));
    S.lapis.isi([{ lat: D.lat, lon: D.lon, idx: baru, warna: akhir ? WARNA.ember : 'rgba(43,95,122,.5)', uk: 2 },
                 { lat: D.lat, lon: D.lon, idx: buang, warna: 'rgba(194,69,26,.9)', uk: 3 }]);
  }

  /* ================= tampilan ================= */
  const pesan = (sel, t) => { const el = $(sel); if (el) el.innerHTML = `<p class="catatan">${esc(t)}</p>`; };
  const tombol = on => document.querySelectorAll('#sim .tombol-aksi').forEach(b => b.disabled = !on);

  function tampil() {
    const D = S.data;
    if (S.peta) { S.peta.remove(); S.peta = null; }
    $('#sim').innerHTML = `
      <div class="sim-kepala">
        <h2>Simulasi Cleansing M11</h2>
        <p class="lead">Proses pembersihan data dijalankan ulang di browser ini, fase demi fase. Setiap pilihan bisa diubah lalu dieksekusi lagi untuk melihat pengaruhnya. Dengan pengaturan <b>Sesuai notebook M11</b>, hasilnya identik dengan file bersih buatan notebook.</p>
        <label class="kecil"><input type="checkbox" id="pelan" ${S.pelan ? 'checked' : ''}> Mode presentasi (jeda antartahap saat eksekusi)</label>
      </div>

      <section class="fase" id="f1"><h3><span>1</span>Baca data mentah</h3>
        <div class="baris-aksi">
          <label><input type="radio" name="sumber" value="proyek" ${S.sumber === 'proyek' ? 'checked' : ''}> Data proyek: FIRMS VIIRS NOAA-20 2024 + 2025 (±16 MB)</label>
          <label><input type="radio" name="sumber" value="unggah" ${S.sumber === 'unggah' ? 'checked' : ''}> Unggah CSV FIRMS sendiri</label>
          <input type="file" id="berkas" accept=".csv" multiple ${S.sumber === 'unggah' ? '' : 'hidden'}>
        </div>
        <div class="baris-aksi">
          <button class="tombol tombol-aksi" id="baca">Baca data</button>
          <a class="tombol garis" target="_blank" rel="noopener" href="https://colab.research.google.com/github/williamjohan/karhutla-kalimantan/blob/main/02_clean_data/01_preprocessing.ipynb">Buka notebook di Colab</a>
        </div>
        <div id="f1-hasil">${D ? hasilF1(D) : '<p class="kecil">Belum ada data yang dibaca.</p>'}</div>
      </section>

      <section class="fase ${D ? '' : 'mati'}" id="f2"><h3><span>2</span>Pilih kolom yang dipakai</h3>
        ${D ? isiF2(D) : '<p class="kecil">Aktif setelah data dibaca.</p>'}
      </section>

      <section class="fase ${D ? '' : 'mati'}" id="f3"><h3><span>3</span>Atur filter baris</h3>
        ${D ? isiF3(D) : '<p class="kecil">Aktif setelah data dibaca.</p>'}
      </section>

      <section class="fase ${D ? '' : 'mati'}" id="f4"><h3><span>4</span>Eksekusi cleansing</h3>
        ${D ? `<div class="baris-aksi"><button class="tombol tombol-aksi besar" id="eksekusi">▶ Eksekusi</button>
          <span class="kecil">Memakai pilihan kolom di Fase 2 dan filter di Fase 3.</span></div>
          <div class="f4-grid"><ol class="tahapan" id="f4-tahap"><li class="kecil" style="list-style:none">Tekan <b>Eksekusi</b> untuk mulai.</li></ol><div id="sim-peta"></div></div><div id="f4-hasil"></div>`
          : '<p class="kecil">Aktif setelah data dibaca.</p>'}
      </section>

      <section class="fase" id="f5" hidden><h3><span>5</span>Hasil</h3><div id="f5-isi"></div></section>`;
    ikat();
    if (D) fase2Terapkan();
  }

  function hasilF1(D) {
    return `<div class="angka empat">
        ${D.file.map(f => `<div><b>${ribu(f.baris)}</b><span>${esc(f.nama)}</span></div>`).join('')}
        <div><b>${ribu(D.n)}</b><span>total baris</span></div>
        <div><b>${D.kepala.length}</b><span>kolom</span></div>
      </div>
      <h4>Profil ${D.kepala.length} kolom mentah</h4>
      <div class="geser"><table class="mini data profil"><tr><th>#</th><th>Kolom</th><th>Tipe</th><th>Contoh</th><th>Nilai unik</th><th>Kosong</th><th>Keterangan</th></tr>
        ${D.prof.map((p, i) => `<tr><td>${i + 1}</td><td><b>${p.nama}</b></td><td>${p.tipe}</td><td>${esc(p.contoh)}</td>
          <td>${p.unik > 50000 ? '> 50.000' : ribu(p.unik)}</td><td>${ribu(p.kosong)}</td>
          <td>${INFO[p.nama] ? INFO[p.nama][0] : '-'}${p.konstan ? ' <span class="lencana-k">nilai sama semua</span>' : ''}</td></tr>`).join('')}</table></div>
      <p class="kecil">Dibaca dalam ${ribu(D.ms)} ms.</p>`;
  }

  function isiF2(D) {
    const turunan = Object.keys(TURUNAN), sel = k => S.kolom.has(k) ? 'checked' : '';
    const prof = Object.fromEntries(D.prof.map(p => [p.nama, p]));
    return `<p class="kecil">Centang kolom yang dibawa ke dataset bersih. Filter di Fase 3 tetap boleh membaca kolom yang tidak dicentang, sama seperti <code>SELECT a, c FROM data WHERE type = 0</code>.</p>
      <div class="baris-aksi">
        <button class="tombol garis kecil-t" data-preset="notebook">Sesuai notebook M11</button>
        <button class="tombol garis kecil-t" data-preset="semua">Pilih semua</button>
        <button class="tombol garis kecil-t" data-preset="kosong">Kosongkan</button>
      </div>
      <div class="kolom-grid">
        <div><h4>Kolom mentah (${D.kepala.length})</h4>
          ${D.kepala.map(k => `<label class="kolom-item"><input type="checkbox" data-kol="${k}" ${sel(k)}>
            <span><b>${k === 'acq_time' ? 'acq_time → acq_time_utc' : k}</b>${prof[k].konstan ? ' <span class="lencana-k">nilai sama semua</span>' : ''}
            <small>${INFO[k] ? INFO[k][1] : 'Kolom tambahan'}</small></span></label>`).join('')}</div>
        <div><h4>Kolom turunan (${turunan.length})</h4>
          ${turunan.map(k => `<label class="kolom-item"><input type="checkbox" data-kol="${k}" ${sel(k)}><span><b>${k}</b><small>${TURUNAN[k]}</small></span></label>`).join('')}</div>
      </div>
      <div class="baris-aksi"><button class="tombol tombol-aksi" id="terapkan">Terapkan pilihan kolom</button></div>
      <div id="f2-hasil"></div>`;
  }

  function isiF3(D) {
    const F = S.filter, ix = D.ix;
    const nilaiType = 'type' in ix ? [...new Set(D.sel.map(r => r[ix.type]))].sort() : [];
    const nilaiConf = 'confidence' in ix ? [...new Set(D.sel.map(r => r[ix.confidence]))].sort() : [];
    const LT = { 0: 'vegetasi', 1: 'gunung api', 2: 'sumber statis', 3: 'lepas pantai' }, LC = { l: 'low', n: 'nominal', h: 'high' };
    const cek = (grup, v, on, label) => `<label><input type="checkbox" data-f="${grup}" value="${v}" ${on ? 'checked' : ''}> ${label}</label>`;
    return `<div class="baris-aksi"><button class="tombol garis kecil-t" id="filter-notebook">Sesuai notebook M11</button></div>
      <div class="filter-grid">
        <div><h4>Type</h4>${nilaiType.length ? nilaiType.map(v => cek('type', v, F.type.includes(v), `${v} ${LT[v] || ''}`)).join('') : '<p class="kecil">Tidak ada kolom type.</p>'}</div>
        <div><h4>Confidence</h4>${nilaiConf.map(v => cek('conf', v, F.conf.includes(v), `${v} ${LC[v] || ''}`)).join('')}</div>
        <div><h4>Titik di garis pantai</h4><label>Cocokkan ke provinsi terdekat maks. <input type="number" id="km" min="0" max="100" value="${F.km}" style="width:60px"> km</label></div>
      </div>
      <h4>Wilayah studi</h4>
      <div class="baris-aksi"><button class="tombol garis kecil-t" data-wil="kal">Kalimantan saja</button><button class="tombol garis kecil-t" data-wil="semua">Semua provinsi</button></div>
      <div class="prov-grid">${S.provs.map(p => p.nama).sort().map(n => cek('wilayah', n, F.wilayah.includes(n), title(n))).join('')}</div>`;
  }

  function ikat() {
    $('#pelan').onchange = e => { S.pelan = e.target.checked; };
    document.querySelectorAll('[name=sumber]').forEach(r => r.onchange = () => { S.sumber = r.value; $('#berkas').hidden = S.sumber !== 'unggah'; });
    $('#berkas').onchange = e => { S.berkas = [...e.target.files]; };
    $('#baca').onclick = fase1;
    if (!S.data) return;
    document.querySelectorAll('[data-kol]').forEach(c => c.onchange = () => { c.checked ? S.kolom.add(c.dataset.kol) : S.kolom.delete(c.dataset.kol); });
    document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
      const semua = [...Object.keys(TURUNAN), ...S.data.kepala];
      S.kolom = new Set(b.dataset.preset === 'semua' ? semua : b.dataset.preset === 'kosong' ? [] : PRESET_KOLOM);
      document.querySelectorAll('[data-kol]').forEach(c => c.checked = S.kolom.has(c.dataset.kol));
      fase2Terapkan();
    });
    $('#terapkan').onclick = fase2Terapkan;
    const bacaFilter = () => {
      S.filter.type = [...document.querySelectorAll('[data-f=type]:checked')].map(c => c.value);
      S.filter.conf = [...document.querySelectorAll('[data-f=conf]:checked')].map(c => c.value);
      S.filter.wilayah = [...document.querySelectorAll('[data-f=wilayah]:checked')].map(c => c.value);
      S.filter.km = Math.max(0, +$('#km').value || 0);
    };
    document.querySelectorAll('#f3 input').forEach(i => i.onchange = bacaFilter);
    const setWil = daftar => { document.querySelectorAll('[data-f=wilayah]').forEach(c => c.checked = daftar.includes(c.value)); bacaFilter(); };
    document.querySelectorAll('[data-wil]').forEach(b => b.onclick = () => setWil(b.dataset.wil === 'kal' ? KALIMANTAN : S.provs.map(p => p.nama)));
    $('#filter-notebook').onclick = () => {
      document.querySelectorAll('[data-f=type]').forEach(c => c.checked = PRESET_FILTER.type.includes(c.value));
      document.querySelectorAll('[data-f=conf]').forEach(c => c.checked = PRESET_FILTER.conf.includes(c.value));
      $('#km').value = PRESET_FILTER.km; setWil(KALIMANTAN);
    };
    $('#eksekusi').onclick = fase4;
  }

  return {
    tampil: async () => {
      if (!$('#sim').innerHTML) tampil();
      else if (S.peta) S.peta.invalidateSize();
    }
  };
})();
