/* Simulasi Klasterisasi M13: K-Means dan DBSCAN dijalankan ulang di browser, fase demi fase.
   Fase 1 data fitur → Fase 2 pilih fitur → Fase 3 metode dan parameter → Fase 4 eksekusi (animasi iterasi) → Fase 5 hasil.
   Hasil dibandingkan dengan klaster dari notebook 05_model/04_model_building.ipynb memakai Adjusted Rand Index (ARI). */

const SIMK = (() => {
  const FITUR = {
    log_jumlah_titik: ['Jumlah titik (log)', 'Seberapa sering sel terbakar'],
    log_frp_median: ['FRP median (log)', 'Seberapa kuat apinya'],
    berulang: ['Berulang (0/1)', 'Terbakar di 2024 dan 2025'],
    porsi_malam: ['Porsi deteksi malam', 'Api bertahan sampai malam (membara)'],
  };
  const NAMA_K4 = { Berulang: '#b3261e', 'Dominan malam': '#5b3f8c', 'Sporadis kuat': '#e08a1e', 'Sporadis kecil': '#9bb7c6' };
  const PALET = ['#b3261e', '#2b5f7a', '#e08a1e', '#5b3f8c', '#3f7d4e', '#d4a017', '#9bb7c6', '#8f877b'];
  const S = {
    D: null, fitur: new Set(Object.keys(FITUR)), metode: 'kmeans', K: 4, seed: 42, nInit: 10, eps: 0.6, minPts: 8,
    pelan: true, sibuk: false, riwayat: [], peta: null, lapis: null, hasil: null,
  };
  const tunggu = ms => new Promise(r => setTimeout(r, ms));
  const jeda = () => tunggu(0);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const d3 = v => (v == null || isNaN(v) ? '-' : des(v, 3));

  /* ---------- data ---------- */
  async function muat() {
    if (S.D) return;
    const [k, s] = await Promise.all([ambil('m13_klaster.json'), ambil('m12_sel.json')]);
    const pos = new Map(s.id.map((id, i) => [id, i]));
    const idx = k.id.map(id => pos.get(id));
    S.D = {
      n: k.id.length, id: k.id, nama: k.fitur, z: k.z.map(a => Float64Array.from(a)),
      gx: idx.map(i => s.gx[i]), gy: idx.map(i => s.gy[i]), ukuran: s.ukuran,
      jumlah: idx.map(i => s.jumlah[i]), frp: idx.map(i => s.frp_med[i]), berulang: idx.map(i => s.berulang[i]), malam: idx.map(i => s.malam[i]),
      nbKm: k.klaster.map(v => v - 1), nbDb: k.dbscan, model: k.model, pk: k.pemilihan_k,
    };
  }
  const matriks = () => { const D = S.D, f = D.nama.filter(n => S.fitur.has(n)); return { f, X: f.map(n => D.z[D.nama.indexOf(n)]) }; };

  /* ---------- algoritma ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const jarak2 = (X, i, c) => { let s = 0; for (let d = 0; d < X.length; d++) { const v = X[d][i] - c[d]; s += v * v; } return s; };
  function kmeansSekali(X, K, acak, maxIter = 100) {
    const n = X[0].length, dim = X.length;
    // inisialisasi k-means++
    const pusat = [], dmin = new Float64Array(n).fill(Infinity);
    const ambilTitik = i => X.map(a => a[i]);
    pusat.push(ambilTitik(Math.floor(acak() * n)));
    while (pusat.length < K) {
      let tot = 0; for (let i = 0; i < n; i++) { dmin[i] = Math.min(dmin[i], jarak2(X, i, pusat[pusat.length - 1])); tot += dmin[i]; }
      let r = acak() * tot, i = 0; for (; i < n - 1; i++) { r -= dmin[i]; if (r <= 0) break; }
      pusat.push(ambilTitik(i));
    }
    const lab = new Int32Array(n).fill(-1), riwayat = [];
    for (let it = 0; it < maxIter; it++) {
      let pindah = 0, inertia = 0;
      for (let i = 0; i < n; i++) {
        let b = 0, bd = Infinity; for (let k = 0; k < K; k++) { const dd = jarak2(X, i, pusat[k]); if (dd < bd) { bd = dd; b = k; } }
        if (lab[i] !== b) { pindah++; lab[i] = b; } inertia += bd;
      }
      riwayat.push({ lab: Int32Array.from(lab), pusat: pusat.map(p => [...p]), inertia, pindah });
      if (pindah === 0) break;
      const jum = Array.from({ length: K }, () => new Float64Array(dim)), cnt = new Int32Array(K);
      for (let i = 0; i < n; i++) { cnt[lab[i]]++; for (let d = 0; d < dim; d++) jum[lab[i]][d] += X[d][i]; }
      for (let k = 0; k < K; k++) if (cnt[k]) for (let d = 0; d < dim; d++) pusat[k][d] = jum[k][d] / cnt[k];
    }
    const akhir = riwayat[riwayat.length - 1];
    return { lab: akhir.lab, pusat: akhir.pusat, inertia: akhir.inertia, riwayat };
  }
  function kmeans(X, K, seed, nInit) {
    let terbaik = null;
    for (let r = 0; r < nInit; r++) { const h = kmeansSekali(X, K, rng(seed * 1000 + r)); if (!terbaik || h.inertia < terbaik.inertia) terbaik = h; }
    return terbaik;
  }
  function dbscan(X, eps, minPts) {
    const n = X[0].length, e2 = eps * eps, lab = new Int32Array(n).fill(-2);   // -2 belum, -1 noise
    const titik = i => X.map(a => a[i]);
    const tetanggaCepat = (i, p = titik(i)) => { const out = []; for (let j = 0; j < n; j++) { let s = 0; for (let d = 0; d < X.length; d++) { const v = X[d][j] - p[d]; s += v * v; if (s > e2) break; } if (s <= e2) out.push(j); } return out; };
    let c = 0;
    for (let i = 0; i < n; i++) {
      if (lab[i] !== -2) continue;
      const nb = tetanggaCepat(i);
      if (nb.length < minPts) { lab[i] = -1; continue; }
      lab[i] = c; const antre = nb.filter(j => j !== i);
      for (let q = 0; q < antre.length; q++) {
        const j = antre[q];
        if (lab[j] === -1) lab[j] = c;
        if (lab[j] !== -2) continue;
        lab[j] = c; const nb2 = tetanggaCepat(j);
        if (nb2.length >= minPts) for (const t of nb2) if (lab[t] === -2 || lab[t] === -1) antre.push(t);
      }
      c++;
    }
    return { lab, k: c };
  }
  function silhouette(X, lab) {
    const idx = []; for (let i = 0; i < lab.length; i++) if (lab[i] >= 0) idx.push(i);
    const K = Math.max(...lab) + 1; if (K < 2) return NaN;
    const cnt = new Int32Array(K); for (const i of idx) cnt[lab[i]]++;
    let tot = 0; const jum = new Float64Array(K);
    for (const i of idx) {
      jum.fill(0);
      for (const j of idx) { let s = 0; for (let d = 0; d < X.length; d++) { const v = X[d][i] - X[d][j]; s += v * v; } jum[lab[j]] += Math.sqrt(s); }
      const a = cnt[lab[i]] > 1 ? jum[lab[i]] / (cnt[lab[i]] - 1) : 0;
      let b = Infinity; for (let k = 0; k < K; k++) if (k !== lab[i] && cnt[k]) b = Math.min(b, jum[k] / cnt[k]);
      tot += cnt[lab[i]] > 1 ? (b - a) / Math.max(a, b) : 0;
    }
    return tot / idx.length;
  }
  function dbi(X, lab) {
    const K = Math.max(...lab) + 1; if (K < 2) return NaN;
    const dim = X.length, c = Array.from({ length: K }, () => new Float64Array(dim)), cnt = new Int32Array(K);
    for (let i = 0; i < lab.length; i++) if (lab[i] >= 0) { cnt[lab[i]]++; for (let d = 0; d < dim; d++) c[lab[i]][d] += X[d][i]; }
    c.forEach((p, k) => p.forEach((_, d) => p[d] /= cnt[k]));
    const s = new Float64Array(K);
    for (let i = 0; i < lab.length; i++) if (lab[i] >= 0) s[lab[i]] += Math.sqrt(jarak2(X, i, c[lab[i]]));
    s.forEach((_, k) => s[k] /= cnt[k]);
    let tot = 0;
    for (let i = 0; i < K; i++) { let m = 0; for (let j = 0; j < K; j++) if (i !== j) { let dd = 0; for (let d = 0; d < dim; d++) dd += (c[i][d] - c[j][d]) ** 2; m = Math.max(m, (s[i] + s[j]) / Math.sqrt(dd)); } tot += m; }
    return tot / K;
  }
  function ari(a, b) {
    const n = a.length, m = new Map(), ra = new Map(), rb = new Map(), C2 = x => x * (x - 1) / 2;
    for (let i = 0; i < n; i++) { const k = a[i] + ',' + b[i]; m.set(k, (m.get(k) || 0) + 1); ra.set(a[i], (ra.get(a[i]) || 0) + 1); rb.set(b[i], (rb.get(b[i]) || 0) + 1); }
    let sij = 0; for (const v of m.values()) sij += C2(v);
    let sa = 0; for (const v of ra.values()) sa += C2(v);
    let sb = 0; for (const v of rb.values()) sb += C2(v);
    const harap = sa * sb / C2(n), maks = (sa + sb) / 2;
    return maks === harap ? 1 : (sij - harap) / (maks - harap);
  }
  function kDistance(X, k) {
    const n = X[0].length, out = new Float64Array(n), buf = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) { let s = 0; for (let d = 0; d < X.length; d++) { const v = X[d][i] - X[d][j]; s += v * v; } buf[j] = s; }
      out[i] = Math.sqrt(buf.sort()[k - 1]);
    }
    out.sort();
    let best = 0, bi = 0; const lo = out[0], hi = out[n - 1];
    for (let i = 0; i < n; i++) { const v = i / (n - 1) - (out[i] - lo) / (hi - lo); if (v > best) { best = v; bi = i; } }
    return { kurva: out, knee: out[bi] };
  }

  /* ---------- penamaan klaster ---------- */
  function beriNama(lab, pusat, f, metode) {
    const D = S.D, K = Math.max(...lab) + 1;
    const anggota = Array.from({ length: K }, () => []); for (let i = 0; i < lab.length; i++) if (lab[i] >= 0) anggota[lab[i]].push(i);
    const lengkap = metode === 'kmeans' && K === 4 && f.length === 4;
    let nama = {};
    if (lengkap) {
      const sisa = [0, 1, 2, 3], col = n => f.indexOf(n);
      for (const [nm, kol] of [['Berulang', 'berulang'], ['Dominan malam', 'porsi_malam'], ['Sporadis kuat', 'log_frp_median']]) {
        const j = sisa.reduce((a, b) => (pusat[b][col(kol)] > pusat[a][col(kol)] ? b : a)); nama[j] = nm; sisa.splice(sisa.indexOf(j), 1);
      }
      nama[sisa[0]] = 'Sporadis kecil';
    }
    const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
    const urut = [...Array(K).keys()].sort((a, b) => lengkap
      ? Object.keys(NAMA_K4).indexOf(nama[a]) - Object.keys(NAMA_K4).indexOf(nama[b])
      : metode === 'dbscan' ? anggota[b].length - anggota[a].length
      : med(anggota[b].map(i => D.jumlah[i])) - med(anggota[a].map(i => D.jumlah[i])) || anggota[b].length - anggota[a].length);
    const pref = metode === 'kmeans' ? 'Klaster ' : 'D';
    return urut.map((k, r) => ({
      k, nama: lengkap ? nama[k] : pref + (r + 1), warna: lengkap ? NAMA_K4[nama[k]] : PALET[r % PALET.length], anggota: anggota[k],
      sel: anggota[k].length, titik: anggota[k].reduce((s, i) => s + D.jumlah[i], 0),
      medJumlah: med(anggota[k].map(i => D.jumlah[i])), medFrp: med(anggota[k].map(i => D.frp[i])),
      ulang: anggota[k].reduce((s, i) => s + D.berulang[i], 0) / Math.max(1, anggota[k].length),
      malam: anggota[k].reduce((s, i) => s + D.malam[i], 0) / Math.max(1, anggota[k].length),
    }));
  }

  /* ---------- peta ---------- */
  const LapisSel = L.Layer.extend({
    onAdd(map) { this._map = map; this._c = L.DomUtil.create('canvas', 'leaflet-zoom-hide'); map.getPanes().overlayPane.appendChild(this._c); map.on('moveend resize', this._g, this); this._g(); },
    onRemove(map) { this._c.remove(); map.off('moveend resize', this._g, this); },
    isi(warna) { this._w = warna; if (this._map) this._g(); },
    _g() {
      const m = this._map, s = m.getSize(), c = this._c, D = S.D; c.width = s.x; c.height = s.y;
      L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0]));
      if (!this._w) return;
      const ctx = c.getContext('2d'), h = D.ukuran / 2;
      for (let i = 0; i < D.n; i++) {
        const a = m.latLngToContainerPoint([D.gy[i] + h, D.gx[i] - h]), b = m.latLngToContainerPoint([D.gy[i] - h, D.gx[i] + h]);
        if (b.x < 0 || b.y < 0 || a.x > s.x || a.y > s.y) continue;
        ctx.fillStyle = this._w[i]; ctx.fillRect(a.x, a.y, Math.max(1, b.x - a.x), Math.max(1, b.y - a.y));
      }
    }
  });
  function siapkanPeta() {
    if (S.peta) { S.peta.invalidateSize(); return; }
    S.peta = L.map('simk-peta', { preferCanvas: true, zoomSnap: 0.25 }).fitBounds(BATAS);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 14, opacity: 0.45, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · NASA FIRMS' }).addTo(S.peta);
    S.lapis = new LapisSel().addTo(S.peta);
  }
  const warnaDari = (lab, kl) => { const w = new Map(kl.map(c => [c.k, c.warna])); return Array.from(lab, l => l < 0 ? '#111' : w.get(l) || '#ccc'); };

  /* ---------- grafik SVG sederhana ---------- */
  function garis(judul, xs, ys, sorot, baik) {
    const W = 260, H = 150, p = { l: 44, r: 10, t: 22, b: 26 }, lo = Math.min(...ys), hi = Math.max(...ys), r = hi - lo || 1;
    const X = i => p.l + (i / (xs.length - 1)) * (W - p.l - p.r), Y = v => p.t + (1 - (v - lo) / r) * (H - p.t - p.b);
    const titik = ys.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" class="grafik"><text x="4" y="14" class="g-judul">${judul}${baik ? ` <tspan class="g-ket">(${baik})</tspan>` : ''}</text>
      <polyline points="${titik}" fill="none" stroke="#8f877b" stroke-width="1.6"/>
      ${ys.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${xs[i] === sorot ? 5 : 3}" fill="${xs[i] === sorot ? '#c2451a' : '#8f877b'}"/>`).join('')}
      ${xs.map((x, i) => `<text x="${X(i)}" y="${H - 8}" class="g-sumbu" text-anchor="middle">${x}</text>`).join('')}
      <text x="${p.l - 4}" y="${Y(hi) + 4}" class="g-sumbu" text-anchor="end">${des(hi, hi > 100 ? 0 : 2)}</text>
      <text x="${p.l - 4}" y="${Y(lo) + 4}" class="g-sumbu" text-anchor="end">${des(lo, lo > 100 ? 0 : 2)}</text></svg>`;
  }
  function kurvaKdist(kurva, knee, eps) {
    const W = 520, H = 170, p = { l: 40, r: 10, t: 14, b: 22 }, n = kurva.length, hi = Math.min(kurva[n - 1], 2.5);
    const X = i => p.l + (i / (n - 1)) * (W - p.l - p.r), Y = v => p.t + (1 - Math.min(v, hi) / hi) * (H - p.t - p.b);
    const step = Math.ceil(n / 400), pts = []; for (let i = 0; i < n; i += step) pts.push(`${X(i)},${Y(kurva[i])}`);
    return `<svg viewBox="0 0 ${W} ${H}" class="grafik lebar"><polyline points="${pts.join(' ')}" fill="none" stroke="#8f877b" stroke-width="1.6"/>
      <line x1="${p.l}" x2="${W - p.r}" y1="${Y(knee)}" y2="${Y(knee)}" stroke="#2b5f7a"/><text x="${p.l + 6}" y="${Y(knee) - 4}" class="g-sumbu" fill="#2b5f7a">knee ${des(knee, 3)}</text>
      <line x1="${p.l}" x2="${W - p.r}" y1="${Y(eps)}" y2="${Y(eps)}" stroke="#c2451a"/><text x="${p.l + 120}" y="${Y(eps) - 4}" class="g-sumbu" fill="#c2451a">eps dipakai ${des(eps, 3)}</text>
      <text x="${p.l - 4}" y="${Y(hi) + 4}" class="g-sumbu" text-anchor="end">${des(hi, 1)}</text><text x="${p.l - 4}" y="${Y(0) + 4}" class="g-sumbu" text-anchor="end">0</text>
      <text x="${W / 2}" y="${H - 4}" class="g-sumbu" text-anchor="middle">sel, diurutkan menurut jarak ke tetangga ke-${S.minPts}</text></svg>`;
  }

  /* ---------- fase ---------- */
  async function bantuK() {
    if (S.sibuk) return; S.sibuk = true; tombol(false);
    const { X } = matriks(), el = $('#bantu-k'), hasil = [];
    try {
      for (let K = 2; K <= 8; K++) {
        el.innerHTML = `<p class="kecil">Menghitung K = ${K} dari 8…</p>`; await jeda();
        const h = kmeans(X, K, S.seed, Math.min(S.nInit, 10));
        hasil.push({ K, inertia: h.inertia, sil: silhouette(X, h.lab), dbi: dbi(X, h.lab) });
      }
      const xs = hasil.map(h => h.K), bS = hasil.reduce((a, b) => (b.sil > a.sil ? b : a)).K, bD = hasil.reduce((a, b) => (b.dbi < a.dbi ? b : a)).K;
      el.innerHTML = `<div class="grafik-baris">${garis('Inertia (elbow)', xs, hasil.map(h => h.inertia), S.K)}${garis('Silhouette', xs, hasil.map(h => h.sil), S.K, 'tinggi = baik')}${garis('Davies-Bouldin', xs, hasil.map(h => h.dbi), S.K, 'rendah = baik')}</div>
        <p class="kecil">Dengan fitur terpilih: silhouette terbaik di <b>K = ${bS}</b>, DBI terbaik di <b>K = ${bD}</b>. Titik merah = K yang sedang dipilih.</p>`;
    } finally { S.sibuk = false; tombol(true); }
  }
  async function bantuEps() {
    if (S.sibuk) return; S.sibuk = true; tombol(false);
    try {
      $('#bantu-eps').innerHTML = '<p class="kecil">Menghitung jarak ke tetangga terdekat…</p>'; await jeda();
      const { X } = matriks(), { kurva, knee } = kDistance(X, S.minPts);
      S.knee = knee;
      $('#bantu-eps').innerHTML = `${kurvaKdist(kurva, knee, S.eps)}
        <p class="kecil">Knee (lengkungan terbesar) ada di eps ≈ <b>${des(knee, 3)}</b>. <button class="tombol garis kecil-t" id="pakai-knee">Pakai eps knee</button></p>`;
      $('#pakai-knee').onclick = () => { S.eps = +knee.toFixed(3); $('#eps').value = S.eps; bantuEps(); };
    } finally { S.sibuk = false; tombol(true); }
  }

  async function eksekusi() {
    if (S.sibuk) return;
    const { f, X } = matriks();
    if (!f.length) return pesan('#f4k-info', 'Pilih minimal satu fitur di Fase 2.');
    S.sibuk = true; tombol(false); $('#f5k').hidden = true; siapkanPeta();
    const D = S.D, t0 = performance.now(), info = $('#f4k-info');
    try {
      let lab, pusat = null, inertia = null, iterasi = 0;
      if (S.metode === 'kmeans') {
        info.innerHTML = `<p class="kecil">Menjalankan K-Means ${S.nInit}× dengan titik awal berbeda…</p>`; await jeda();
        const h = kmeans(X, S.K, S.seed, S.nInit);
        const namaSementara = beriNama(h.lab, h.pusat, f, 'kmeans');
        for (let it = 0; it < h.riwayat.length; it++) {
          const r = h.riwayat[it];
          S.lapis.isi(warnaDari(r.lab, namaSementara));
          info.innerHTML = `<div class="iterasi"><b>Iterasi ${it + 1}</b> dari ${h.riwayat.length} · inertia ${des(r.inertia, 1)} · ${ribu(r.pindah)} sel ${it ? 'pindah klaster' : 'diberi klaster pertama kali'}</div>
            <div class="geser"><table class="mini"><tr><th>Pusat klaster</th>${f.map(n => `<th>${FITUR[n][0]}</th>`).join('')}</tr>
            ${namaSementara.map(c => `<tr><td><span class="kotak" style="background:${c.warna}"></span>${c.nama}</td>${r.pusat[c.k].map(v => `<td>${des(v, 2)}</td>`).join('')}</tr>`).join('')}</table></div>`;
          await tunggu(S.pelan ? 700 : 30);
        }
        lab = h.lab; pusat = h.pusat; inertia = h.inertia; iterasi = h.riwayat.length;
      } else {
        info.innerHTML = `<p class="kecil">Menjalankan DBSCAN (eps ${des(S.eps, 3)}, minPts ${S.minPts})…</p>`; await jeda();
        lab = dbscan(X, S.eps, S.minPts).lab;
      }
      const ms = Math.round(performance.now() - t0);
      const sisaInfo = info.innerHTML;
      info.innerHTML = sisaInfo + '<p class="kecil">Menghitung silhouette dan DBI…</p>'; await jeda();
      const kl = beriNama(lab, pusat || [], f, S.metode);
      S.lapis.isi(warnaDari(lab, kl));
      const sil = silhouette(X, lab), db = dbi(X, lab), noise = Array.from(lab).filter(v => v < 0).length;
      const ariKm = ari(Array.from(lab), D.nbKm), ariDb = ari(Array.from(lab), D.nbDb);
      const preset = f.length === 4 && (S.metode === 'kmeans' ? S.K === 4 : S.eps === D.model.dbscan_pembanding.eps && S.minPts === D.model.dbscan_pembanding.min_pts);
      S.hasil = { kl, sil, db, noise, inertia, iterasi, ms, ariKm, ariDb, preset, f };
      S.riwayat.push({ no: S.riwayat.length + 1, metode: S.metode === 'kmeans' ? `K-Means K=${S.K}, seed ${S.seed}, n_init ${S.nInit}` : `DBSCAN eps ${des(S.eps, 3)}, minPts ${S.minPts}`,
        fitur: f.length, klaster: kl.length, noise, sil, db, ariKm });
      info.innerHTML = (S.metode === 'kmeans' ? sisaInfo : '') + `<p class="kecil"><b>Selesai</b> dalam ${ribu(ms)} ms${iterasi ? ` (${iterasi} iterasi sampai tidak ada sel yang pindah)` : ''}.</p>`;
      hasil();
    } catch (e) { pesan('#f4k-info', 'Eksekusi berhenti: ' + e.message); }
    finally { S.sibuk = false; tombol(true); }
  }

  function hasil() {
    const H = S.hasil, D = S.D, totTitik = D.jumlah.reduce((a, b) => a + b, 0);
    $('#f5k').hidden = false;
    const isKm = S.riwayat[S.riwayat.length - 1].metode.startsWith('K-Means'), acuan = isKm ? H.ariKm : H.ariDb, nmAcuan = isKm ? 'K-Means' : 'DBSCAN';
    const vonis = H.preset
      ? (acuan >= 0.99 ? `<div class="vonis ok">✓ ${acuan >= 0.9995 ? 'Identik' : 'Praktis identik'} dengan ${nmAcuan} notebook (ARI ${d3(acuan)})</div>`
                       : `<div class="vonis beda">Berbeda dengan ${nmAcuan} notebook (ARI ${d3(acuan)}). ${isKm ? 'Coba n_init lebih besar.' : ''}</div>`)
      : `<p class="catatan">Pengaturan ini berbeda dari notebook (K-Means K = 4 atau DBSCAN eps ${des(D.model.dbscan_pembanding.eps, 1)}, dengan 4 fitur), jadi angka ARI di bawah menunjukkan seberapa mirip hasilnya dengan klaster notebook, bukan benar atau salah.</p>`;
    const R = S.riwayat;
    $('#f5k-isi').innerHTML = `
      <div class="angka empat">
        <div><b>${H.kl.length}</b><span>klaster</span></div>
        <div><b>${ribu(H.noise)}</b><span>sel noise</span></div>
        <div><b>${d3(H.sil)}</b><span>silhouette (tinggi = baik)</span></div>
        <div><b>${d3(H.db)}</b><span>Davies-Bouldin (rendah = baik)</span></div>
      </div>
      <h4>Kemiripan dengan hasil notebook</h4>${vonis}
      <table class="mini"><tr><th>Dibandingkan dengan</th><th>ARI (1 = identik)</th></tr>
        <tr><td>K-Means notebook (K = 4)</td><td>${d3(H.ariKm)}</td></tr><tr><td>DBSCAN notebook (eps ${des(D.model.dbscan_pembanding.eps, 1)})</td><td>${d3(H.ariDb)}</td></tr></table>
      <h4>Profil klaster</h4>
      <div class="geser"><table class="mini data"><tr><th>Klaster</th><th>Sel</th><th>% titik</th><th>Median titik</th><th>Median FRP (MW)</th><th>% berulang</th><th>Rata-rata porsi malam</th></tr>
        ${H.kl.map(c => `<tr><td><span class="kotak" style="background:${c.warna}"></span>${esc(c.nama)}</td><td>${ribu(c.sel)}</td><td>${des(c.titik / totTitik * 100, 1)}%</td>
          <td>${ribu(c.medJumlah)}</td><td>${des(c.medFrp, 2)}</td><td>${des(c.ulang * 100, 0)}%</td><td>${des(c.malam, 2)}</td></tr>`).join('')}
        ${H.noise ? `<tr><td><span class="kotak" style="background:#111"></span>noise</td><td>${ribu(H.noise)}</td><td colspan="5"></td></tr>` : ''}</table></div>
      <h4>Riwayat eksekusi</h4>
      <div class="geser"><table class="mini data"><tr><th>Run</th><th>Metode dan parameter</th><th>Fitur</th><th>Klaster</th><th>Noise</th><th>Silhouette</th><th>DBI</th><th>ARI vs notebook</th></tr>
        ${R.map((r, k) => `<tr${k === R.length - 1 ? ' class="terbaru"' : ''}><td>#${r.no}</td><td>${r.metode}</td><td>${r.fitur}</td><td>${r.klaster}</td><td>${ribu(r.noise)}</td><td>${d3(r.sil)}</td><td>${d3(r.db)}</td><td>${d3(r.ariKm)}</td></tr>`).reverse().join('')}</table></div>`;
    $('#f5k').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- tampilan ---------- */
  const pesan = (sel, t) => { const el = $(sel); if (el) el.innerHTML = `<p class="catatan">${esc(t)}</p>`; };
  const tombol = on => document.querySelectorAll('#simk .tombol-aksi').forEach(b => b.disabled = !on);
  function tampil() {
    const D = S.D, contoh = [0, 1, 2, 3, 4, 5].map(j => Math.floor(j * D.n / 6));
    if (S.peta) { S.peta.remove(); S.peta = null; }
    $('#simk').innerHTML = `
      <div class="sim-kepala">
        <h2>Simulasi Klasterisasi M13</h2>
        <p class="lead">K-Means dan DBSCAN dijalankan ulang di browser pada ${ribu(D.n)} sel grid hasil M12. Fitur, jumlah klaster, dan parameter bisa diubah lalu dieksekusi lagi. Hasilnya dibandingkan dengan klaster dari notebook M13.</p>
        <label class="kecil"><input type="checkbox" id="k-pelan" ${S.pelan ? 'checked' : ''}> Mode presentasi (iterasi K-Means ditampilkan pelan)</label>
      </div>
      <section class="fase"><h3><span>1</span>Data fitur per sel</h3>
        <div class="angka empat"><div><b>${ribu(D.n)}</b><span>sel grid (tanpa sumber panas tetap)</span></div><div><b>4</b><span>fitur terstandar (z-score)</span></div>
          <div><b>${ribu(D.jumlah.reduce((a, b) => a + b, 0))}</b><span>titik panas tercakup</span></div><div><b>0,05°</b><span>ukuran sel (±5,6 km)</span></div></div>
        <h4>Contoh 6 sel: nilai asli dan nilai terstandar</h4>
        <div class="geser"><table class="mini data"><tr><th>Sel</th><th>Jumlah titik</th><th>FRP median</th><th>Berulang</th><th>Porsi malam</th>${D.nama.map(n => `<th>z ${n}</th>`).join('')}</tr>
          ${contoh.map(i => `<tr><td>#${D.id[i]}</td><td>${D.jumlah[i]}</td><td>${des(D.frp[i], 2)}</td><td>${D.berulang[i]}</td><td>${des(D.malam[i], 2)}</td>${D.z.map(a => `<td>${des(a[i], 2)}</td>`).join('')}</tr>`).join('')}</table></div>
        <p class="kecil">Nilai z-score: 0 = rata-rata semua sel, +1 = satu simpangan baku di atas rata-rata. Penyetaraan ini dilakukan di M12 supaya tidak ada fitur yang mendominasi jarak.</p>
      </section>
      <section class="fase"><h3><span>2</span>Pilih fitur</h3>
        <div class="baris-aksi"><button class="tombol garis kecil-t" id="k-preset-f">Sesuai notebook M13 (4 fitur)</button></div>
        <div class="fitur-grid">${Object.entries(FITUR).map(([k, [nm, ket]]) => `<label class="kolom-item"><input type="checkbox" data-fk="${k}" ${S.fitur.has(k) ? 'checked' : ''}><span><b>${nm}</b><small>${ket}</small></span></label>`).join('')}</div>
      </section>
      <section class="fase"><h3><span>3</span>Metode dan parameter</h3>
        <div class="baris-aksi">
          <label><input type="radio" name="metode" value="kmeans" ${S.metode === 'kmeans' ? 'checked' : ''}> K-Means (utama)</label>
          <label><input type="radio" name="metode" value="dbscan" ${S.metode === 'dbscan' ? 'checked' : ''}> DBSCAN (pembanding)</label>
          <button class="tombol garis kecil-t" id="k-preset-p">Sesuai notebook M13</button>
        </div>
        <div id="par-km" ${S.metode === 'kmeans' ? '' : 'hidden'}>
          <div class="baris-aksi">
            <label>Jumlah klaster K <select id="K">${[2, 3, 4, 5, 6, 7, 8].map(k => `<option ${k === S.K ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
            <label>Seed <input type="number" id="seed" value="${S.seed}" style="width:70px"></label>
            <label>Ulangi dengan titik awal berbeda (n_init) <select id="ninit">${[1, 10, 30].map(k => `<option ${k === S.nInit ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
            <button class="tombol garis tombol-aksi" id="btn-bantu-k">Bantu pilih K (elbow, silhouette, DBI)</button>
          </div>
          <div id="bantu-k"></div>
        </div>
        <div id="par-db" ${S.metode === 'dbscan' ? '' : 'hidden'}>
          <div class="baris-aksi">
            <label>eps <input type="number" id="eps" step="0.05" min="0.05" value="${S.eps}" style="width:80px"></label>
            <label>minPts <input type="number" id="minpts" min="2" value="${S.minPts}" style="width:60px"></label>
            <button class="tombol garis tombol-aksi" id="btn-bantu-eps">Tampilkan grafik k-distance</button>
          </div>
          <div id="bantu-eps"></div>
        </div>
      </section>
      <section class="fase"><h3><span>4</span>Eksekusi</h3>
        <div class="baris-aksi"><button class="tombol tombol-aksi besar" id="k-eksekusi">▶ Eksekusi</button><span class="kecil">Memakai fitur di Fase 2 dan parameter di Fase 3.</span></div>
        <div class="f4-grid"><div id="f4k-info"><p class="kecil">Tekan <b>Eksekusi</b> untuk mulai. Pada K-Means, setiap iterasi ditampilkan: sel dikelompokkan ke pusat terdekat, lalu pusatnya digeser ke rata-rata anggotanya, sampai tidak ada sel yang pindah.</p></div><div id="simk-peta"></div></div>
      </section>
      <section class="fase" id="f5k" hidden><h3><span>5</span>Hasil</h3><div id="f5k-isi"></div></section>`;
    ikat();
  }
  function ikat() {
    $('#k-pelan').onchange = e => { S.pelan = e.target.checked; };
    document.querySelectorAll('[data-fk]').forEach(c => c.onchange = () => { c.checked ? S.fitur.add(c.dataset.fk) : S.fitur.delete(c.dataset.fk); });
    $('#k-preset-f').onclick = () => { S.fitur = new Set(Object.keys(FITUR)); document.querySelectorAll('[data-fk]').forEach(c => c.checked = true); };
    document.querySelectorAll('[name=metode]').forEach(r => r.onchange = () => { S.metode = r.value; $('#par-km').hidden = S.metode !== 'kmeans'; $('#par-db').hidden = S.metode !== 'dbscan'; });
    $('#K').onchange = e => { S.K = +e.target.value; };
    $('#seed').onchange = e => { S.seed = Math.max(0, +e.target.value | 0); };
    $('#ninit').onchange = e => { S.nInit = +e.target.value; };
    $('#eps').onchange = e => { S.eps = Math.max(0.01, +e.target.value || 0.6); };
    $('#minpts').onchange = e => { S.minPts = Math.max(2, +e.target.value | 0); };
    $('#k-preset-p').onclick = () => {
      if (S.metode === 'kmeans') { S.K = 4; S.seed = 42; S.nInit = 10; $('#K').value = 4; $('#seed').value = 42; $('#ninit').value = 10; }
      else { S.eps = S.D.model.dbscan_pembanding.eps; S.minPts = S.D.model.dbscan_pembanding.min_pts; $('#eps').value = S.eps; $('#minpts').value = S.minPts; }
    };
    $('#btn-bantu-k').onclick = bantuK;
    $('#btn-bantu-eps').onclick = bantuEps;
    $('#k-eksekusi').onclick = eksekusi;
  }

  return {
    tampil: async () => {
      if (!$('#simk').innerHTML) { $('#simk').innerHTML = '<p class="kecil" style="padding:24px">Memuat data…</p>'; await muat(); tampil(); }
      else if (S.peta) S.peta.invalidateSize();
    }
  };
})();
