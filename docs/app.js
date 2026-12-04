const APLIKASI = 'https://karhutla-app-livid.vercel.app/';
/* Aplikasi progress Kelompok 2 · Karhutla Kalimantan
   Data riset dibuat oleh tools/ekspor_web.py; data produk dibaca dari API (tools/ekspor_api.py). */

// Isi dengan alamat repo GitHub, misalnya 'https://github.com/nama-akun/karhutla-kalimantan'
const REPO = 'https://github.com/williamjohan/karhutla-kalimantan';

const BATAS = [[-4.3, 108.6], [4.4, 119.1]];
const WARNA = { ember: '#c2451a', biru: '#2b5f7a', abu: '#b9b1a5', hijau: '#3f7d4e' };
const ribu = n => Number(n).toLocaleString('id-ID');
const des = (n, d = 1) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const $ = s => document.querySelector(s);
const ambil = (() => { const c = {}; return f => (c[f] ??= fetch('data/' + f).then(r => r.json())); })();

/* ---------------- Progress ---------------- */
const TAHAP = [
  { m: 'M11', judul: 'Data preparation', status: 'selesai', tab: 'm11',
    isi: '210.498 titik mentah se-Indonesia dibersihkan menjadi 61.390 titik api vegetasi di Pulau Kalimantan.',
    artefak: ['Raw data + README', 'Clean data + kamus data (checksum SHA-256)', 'Quality report', 'Simulasi cleansing yang bisa dijalankan ulang di browser'],
    file: '02_clean_data/01_preprocessing.ipynb' },
  { m: 'M12', judul: 'Feature engineering', status: 'selesai', tab: 'm12',
    isi: 'Titik dikumpulkan ke sel grid 0,05° (±5,6 km). Setiap sel diberi fitur karakter api; 32 sel curiga sumber panas tetap ditandai.',
    artefak: ['Tabel fitur 7.316 sel', 'Fitur siap model 7.284 sel (terstandar)', 'Laporan seleksi fitur'],
    file: '04_fitur/03_feature_engineering.ipynb' },
  { m: 'M13', judul: 'Model building', status: 'selesai', tab: 'm13',
    isi: 'K-Means (K = 4) mengelompokkan 7.284 sel menjadi Berulang, Dominan malam, Sporadis kuat, dan Sporadis kecil. DBSCAN dengan fitur yang sama dipakai sebagai pembanding.',
    artefak: ['Pemilihan K (elbow, silhouette, DBI, konsistensi seed)', 'Hasil klaster per sel dan model K-Means (JSON)', 'Perbandingan K-Means vs DBSCAN dan sensitivitas eps', 'Simulasi klasterisasi yang bisa dijalankan ulang di browser'],
    file: '05_model/04_model_building.ipynb', sim: 'simklaster' },
  { m: 'M14', judul: 'Evaluation', status: 'selesai', tab: 'm14',
    isi: 'Klaster stabil (ARI bootstrap 0,990). Model dari data 2024 menangkap 56,7% titik 2025 pada 44,6% luas (lift 1,27). Untuk urutan prioritas, jumlah titik tahun lalu lebih baik (65,1%), sehingga aplikasi memakai keduanya.',
    artefak: ['Uji stabilitas seed dan bootstrap (ARI, Jaccard)', 'Validasi temporal 2024 → 2025 (padanan training–testing)', 'Perbandingan dengan baseline dan analisis kesalahan', 'Laporan evaluasi'],
    file: '06_evaluasi/05_evaluation.ipynb' },
  { m: 'M15', judul: 'Integrasi dan prototype', status: 'berikut', link: APLIKASI,
    isi: 'Hasil analitik disajikan sebagai API JSON read-only, lalu dibaca aplikasi Bara (Next.js, PWA) di repo terpisah: peta zona risiko, insight dan rekomendasi, serta cek titik FIRMS terbaru.',
    artefak: ['API v1 + dokumentasi (repo ini)', 'Aplikasi Bara (repo karhutla-app)', 'Draf laporan akhir dan slide UAS'] },
];
const LABEL = { selesai: 'Selesai', berikut: 'Berikutnya', rencana: 'Rencana' };

function gambarTimeline() {
  $('#timeline').innerHTML = TAHAP.map(t => `
    <li class="${t.status}"><span class="titik"></span>
      <div class="kartu">
        <h3>${t.m} · ${t.judul} <span class="lencana">${LABEL[t.status]}</span></h3>
        <p>${t.isi}</p>
        ${t.artefak ? `<ul>${t.artefak.map(a => `<li>${a}</li>`).join('')}</ul>` : ''}
        ${t.tab || t.link || (REPO && t.file) ? `<div class="aksi">
          ${t.tab ? `<button class="tombol" data-buka="${t.tab}">${t.tab === 'peta' ? 'Buka aplikasi' : 'Lihat di peta'}</button>` : ''}
          ${t.m === 'M11' ? `<button class="tombol garis" data-buka="simulasi">Jalankan simulasi</button>` : ''}
          ${t.sim ? `<button class="tombol garis" data-buka="${t.sim}">Jalankan simulasi</button>` : ''}
          ${t.link ? `<a class="tombol" href="${t.link}">Buka aplikasi Bara</a>` : ''}
          ${REPO && t.file ? `<a class="tombol garis" target="_blank" rel="noopener" href="${REPO}/blob/main/${t.file}">Notebook</a>` : ''}
        </div>` : ''}
      </div></li>`).join('');
  $('#info-repo').innerHTML = REPO
    ? `Kode, data, dan riwayat pengerjaan: <a href="${REPO}" target="_blank" rel="noopener">${REPO.replace('https://', '')}</a>`
    : '';
}

/* ---------------- Peta dasar ---------------- */
let peta, lapisan;
function siapkanPeta() {
  if (peta) return;
  peta = L.map('peta', { preferCanvas: true, zoomSnap: 0.25 }).fitBounds(BATAS);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 14, opacity: 0.55,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Data titik panas: NASA FIRMS'
  }).addTo(peta);
  ambil('kalimantan.geojson').then(g => L.geoJSON(g, {
    style: { color: '#5b544a', weight: 1, fill: false }, interactive: false
  }).addTo(peta));
}
function memuat(teks) {
  let el = $('.memuat');
  if (!teks) { el && el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'memuat'; $('#peta').appendChild(el); }
  el.textContent = teks;
}
function ganti(lapisBaru) { if (lapisan) peta.removeLayer(lapisan); lapisan = lapisBaru.addTo(peta); }

/* ---------------- M11 ---------------- */
let m11Tahun = 'semua';
async function tampilM11() {
  memuat('Memuat 61.390 titik…');
  const [r, t] = await Promise.all([ambil('m11_ringkasan.json'), ambil('m11_titik.json')]);
  const awal = r.log[0].jumlah, akhir = r.log.at(-1).jumlah;
  const n24 = t.tahun.filter(x => x === 2024).length;
  $('#panel').innerHTML = `
    <h2>M11 · Data bersih</h2>
    <p class="kecil">Sumber: NASA FIRMS, VIIRS NOAA-20 (375 m), 1 Jan 2024 – 31 Des 2025.</p>
    <div class="angka">
      <div><b>${ribu(awal)}</b><span>titik mentah (Indonesia)</span></div>
      <div><b>${ribu(akhir)}</b><span>titik bersih (Kalimantan)</span></div>
    </div>
    <h4>Jejak pembersihan</h4>
    <div class="corong">${r.log.map((s, i) => `
      <div class="baris ${i === r.log.length - 1 ? 'akhir' : ''}">
        <div class="label"><span>${s.tahap}</span><span>${ribu(s.jumlah)}${s.dibuang ? ` <em>−${ribu(s.dibuang)}</em>` : ''}</span></div>
        <div class="bar"><i style="width:${(s.jumlah / awal * 100).toFixed(1)}%"></i></div>
      </div>`).join('')}</div>
    <h4>Tampilkan tahun</h4>
    <div class="pilih" id="pilih-tahun">
      ${[['semua', 'Semua'], ['2024', `2024 (${ribu(n24)})`], ['2025', `2025 (${ribu(t.tahun.length - n24)})`]]
        .map(([k, l]) => `<button data-k="${k}" aria-pressed="${k === m11Tahun}">${l}</button>`).join('')}
    </div>
    <div class="legenda" style="margin-top:10px">
      <div><i class="bulat" style="background:${WARNA.biru}"></i>2024</div>
      <div><i class="bulat" style="background:${WARNA.ember}"></i>2025</div>
    </div>
    <h4>Per provinsi</h4>
    <table class="mini"><tr><th>Provinsi</th><th>2024</th><th>2025</th><th>Total</th></tr>
      ${r.provinsi.map(p => `<tr><td>${p.provinsi.replace('Kalimantan', 'Kal.')}</td><td>${ribu(p['2024'])}</td><td>${ribu(p['2025'])}</td><td><b>${ribu(p.total)}</b></td></tr>`).join('')}
    </table>
    <h4>Bukti reprodusibilitas</h4>
    <p class="kecil">Checksum SHA-256 file bersih. Siapa pun yang menjalankan ulang notebook M11 akan mendapat angka yang sama:</p>
    <code>${r.sha256}</code>`;
  document.querySelectorAll('#pilih-tahun button').forEach(b => b.onclick = () => { m11Tahun = b.dataset.k; tampilM11(); });

  const kanvas = L.canvas({ padding: 0.3 });
  const g = L.layerGroup();
  for (let i = 0; i < t.lat.length; i++) {
    if (m11Tahun !== 'semua' && t.tahun[i] !== +m11Tahun) continue;
    L.circleMarker([t.lat[i], t.lon[i]], {
      renderer: kanvas, radius: 1.6, stroke: false, fillOpacity: 0.55,
      fillColor: t.tahun[i] === 2024 ? WARNA.biru : WARNA.ember, interactive: false
    }).addTo(g);
  }
  ganti(g); memuat();
}

/* ---------------- M12 ---------------- */
const LAPIS = {
  jumlah: { nama: 'Jumlah titik', nilai: s => s.jumlah,
    kelas: [[1, '1', '#fde9b4'], [2, '2–4', '#fbbf6a'], [5, '5–19', '#f0843a'], [20, '20–99', '#d2471f'], [100, '≥ 100', '#8e1b10']] },
  frp: { nama: 'FRP median (MW)', nilai: s => s.frp_med,
    kelas: [[0, '< 2', '#d8e4ea'], [2, '2–5', '#9fbdcc'], [5, '5–10', '#5f91ab'], [10, '10–20', '#2b5f7a'], [20, '≥ 20', '#173547']] },
  berulang: { nama: 'Api berulang', nilai: s => s.berulang,
    kelas: [[0, 'Hanya satu tahun', '#d6cfc4'], [1, 'Berulang 2024 dan 2025', WARNA.ember]] },
  malam: { nama: 'Porsi deteksi malam', nilai: s => s.malam,
    kelas: [[0, '0 (hanya siang)', '#e6e1d8'], [0.0001, 'sampai 25%', '#b9a7cf'], [0.25, '25–50%', '#7d64a8'], [0.5, '> 50%', '#3f2a6b']] },
};
let m12Lapis = 'jumlah', m12Tetap = true;
const kelasDari = (L_, v) => { let k = L_.kelas[0]; for (const c of L_.kelas) if (v >= c[0]) k = c; return k; };

async function tampilM12() {
  memuat('Memuat sel grid…');
  const d = await ambil('m12_sel.json');
  const n = d.id.length, nTetap = d.tetap.filter(Boolean).length, nUlang = d.berulang.filter(Boolean).length;
  const def = LAPIS[m12Lapis];
  $('#panel').innerHTML = `
    <h2>M12 · Fitur per sel</h2>
    <p class="kecil">Titik dikumpulkan ke sel grid ${des(d.ukuran, 2)}° (±5,6 × 5,6 km). Klik sel untuk melihat fiturnya.</p>
    <div class="angka">
      <div><b>${ribu(n)}</b><span>sel grid</span></div>
      <div><b>${ribu(n - nTetap)}</b><span>sel masuk model M13</span></div>
      <div><b>${des(nUlang / n * 100, 0)}%</b><span>sel terbakar berulang</span></div>
      <div><b>${nTetap}</b><span>sel curiga sumber panas tetap</span></div>
    </div>
    <h4>Warnai peta menurut</h4>
    <div class="pilih" id="pilih-lapis">
      ${Object.entries(LAPIS).map(([k, v]) => `<button data-k="${k}" aria-pressed="${k === m12Lapis}">${v.nama}</button>`).join('')}
    </div>
    <h4>${def.nama}</h4>
    <div class="legenda">${def.kelas.map(c => `<div><i style="background:${c[2]}"></i>${c[1]}</div>`).join('')}
      <div><label><input type="checkbox" id="cek-tetap" ${m12Tetap ? 'checked' : ''}> Tandai sumber panas tetap (lingkaran hitam)</label></div>
    </div>
    <h4>Fitur yang masuk model</h4>
    <table class="mini">
      <tr><th>Fitur</th><th>Transformasi</th></tr>
      <tr><td>jumlah titik</td><td>log1p, z-score</td></tr>
      <tr><td>FRP median</td><td>log1p, z-score</td></tr>
      <tr><td>berulang (0/1)</td><td>z-score</td></tr>
      <tr><td>porsi malam</td><td>z-score</td></tr>
    </table>
    <h4>Temuan</h4>
    <p class="catatan">${nTetap} sel di Kalimantan Timur, Selatan, dan Tengah aktif hampir sepanjang tahun, kebanyakan malam, dengan api lemah. Polanya lebih mirip sumber panas menetap (tambang atau industri) daripada karhutla, sehingga tidak ikut model.</p>`;
  document.querySelectorAll('#pilih-lapis button').forEach(b => b.onclick = () => { m12Lapis = b.dataset.k; tampilM12(); });
  $('#cek-tetap').onchange = e => { m12Tetap = e.target.checked; tampilM12(); };

  const h = d.ukuran / 2, kanvas = L.canvas({ padding: 0.3 }), g = L.layerGroup();
  for (let i = 0; i < n; i++) {
    const s = { jumlah: d.jumlah[i], frp_med: d.frp_med[i], berulang: d.berulang[i], malam: d.malam[i] };
    const r = L.rectangle([[d.gy[i] - h, d.gx[i] - h], [d.gy[i] + h, d.gx[i] + h]], {
      renderer: kanvas, stroke: false, fillOpacity: 0.85, fillColor: kelasDari(def, def.nilai(s))[2]
    }).addTo(g);
    r.bindPopup(() => `<b>Sel #${d.id[i]}</b> · ${d.prov[i]}<br>
      <table>
        <tr><td>Jumlah titik</td><td><b>${ribu(d.jumlah[i])}</b> (${d.hari[i]} hari aktif)</td></tr>
        <tr><td>FRP median</td><td><b>${des(d.frp_med[i], 2)}</b> MW</td></tr>
        <tr><td>Berulang</td><td><b>${d.berulang[i] ? 'Ya (2024 & 2025)' : 'Tidak'}</b></td></tr>
        <tr><td>Deteksi malam</td><td><b>${des(d.malam[i] * 100, 0)}%</b></td></tr>
        <tr><td>Musim kemarau</td><td>${des(d.kemarau[i] * 100, 0)}%</td></tr>
      </table>${d.tetap[i] ? '<p style="color:#c2451a;margin:6px 0 0"><b>Curiga sumber panas tetap</b>, tidak ikut model.</p>' : ''}
      <span style="color:#6f675c">Pusat sel: ${des(d.gy[i], 2)}, ${des(d.gx[i], 2)}</span>`);
  }
  if (m12Tetap) for (let i = 0; i < n; i++) if (d.tetap[i])
    L.circleMarker([d.gy[i], d.gx[i]], { renderer: kanvas, radius: 6, color: '#000', weight: 1.5, fill: false, interactive: false }).addTo(g);
  ganti(g); memuat();
}


/* ---------------- M13 ---------------- */
const KLASTER = [
  { nama: 'Berulang', risiko: 'Tinggi', warna: '#b3261e', ket: 'Terbakar pada 2024 dan 2025, titiknya banyak' },
  { nama: 'Dominan malam', risiko: 'Sedang', warna: '#5b3f8c', ket: 'Sebagian besar terdeteksi malam, api lemah tetapi bertahan' },
  { nama: 'Sporadis kuat', risiko: 'Sedang', warna: '#e08a1e', ket: 'Jarang terbakar, tetapi apinya kuat (FRP tinggi)' },
  { nama: 'Sporadis kecil', risiko: 'Rendah', warna: '#9bb7c6', ket: 'Jarang terbakar dan apinya kecil' },
];
const WARNA_DB = ['#2b5f7a', '#e08a1e', '#5b3f8c', '#3f7d4e', '#b3261e', '#8f877b', '#d4a017', '#6aa3b5'];
let m13Mode = 'kmeans';
async function tampilM13() {
  memuat('Memuat hasil klaster…');
  const [s, k] = await Promise.all([ambil('m12_sel.json'), ambil('m13_klaster.json')]);
  const posisi = new Map(s.id.map((id, i) => [id, i]));
  const nDb = Math.max(...k.dbscan) + 1, nNoise = k.dbscan.filter(v => v < 0).length;
  const b = Object.fromEntries(k.banding.map(r => [r.metode.startsWith('K-Means') ? 'km' : r.metode.includes('knee') ? 'knee' : 'db', r]));
  const pk = k.pemilihan_k;
  $('#panel').innerHTML = `
    <h2>M13 · Klaster</h2>
    <p class="kecil">K-Means dengan K = 4 pada empat fitur karakter api per sel: jumlah titik, FRP median, berulang, dan porsi malam. Klik sel untuk melihat rinciannya.</p>
    <h4>Tampilkan</h4>
    <div class="pilih" id="pilih-mode">
      <button data-k="kmeans" aria-pressed="${m13Mode === 'kmeans'}">K-Means (utama)</button>
      <button data-k="dbscan" aria-pressed="${m13Mode === 'dbscan'}">DBSCAN (pembanding)</button>
    </div>
    ${m13Mode === 'kmeans' ? `
    <h4>Klaster dan tingkat risiko</h4>
    <table class="mini"><tr><th>Klaster</th><th>Sel</th><th>Titik</th></tr>
      ${k.profil.map((p, i) => `<tr><td><span class="kotak" style="background:${KLASTER[i].warna}"></span>${p.nama_klaster} <span class="kecil">(${p.risiko.toLowerCase()})</span></td><td>${ribu(p.sel)}</td><td>${des(p.persen_titik, 0)}%</td></tr>`).join('')}
    </table>
    <p class="kecil">${KLASTER.map(c => `<b>${c.nama}</b>: ${c.ket}.`).join(' ')}</p>
    <p class="catatan">Klaster <b>Berulang</b> hanya 54% dari sel, tetapi menampung 83% titik panas 2024–2025.</p>` : `
    <h4>DBSCAN (eps = ${des(k.model.dbscan_pembanding.eps, 1)}, minPts = ${k.model.dbscan_pembanding.min_pts})</h4>
    <div class="legenda">${Array.from({ length: nDb }, (_, i) => `<div><i style="background:${WARNA_DB[i % WARNA_DB.length]}"></i>D${i + 1} (${ribu(k.dbscan.filter(v => v === i).length)} sel)</div>`).join('')}
      <div><i style="background:#000"></i>noise (${ribu(nNoise)} sel)</div></div>
    <p class="catatan">DBSCAN menggabungkan Sporadis kuat dan Sporadis kecil ke satu klaster, lalu memecah Dominan malam menjadi beberapa klaster kecil. Struktur utamanya (berulang vs tidak) sama dengan K-Means.</p>`}
    <h4>Mengapa K = 4?</h4>
    <table class="mini"><tr><th>K</th><th>Silhouette ↑</th><th>DBI ↓</th></tr>
      ${pk.filter(r => r.K <= 6).map(r => `<tr${r.K === 4 ? ' style="font-weight:700"' : ''}><td>${r.K}</td><td>${des(r.silhouette, 3)}</td><td>${des(r.dbi, 3)}</td></tr>`).join('')}</table>
    <p class="kecil">Silhouette tertinggi di K = 3, DBI terbaik di K = 4. K = 4 dipilih karena memisahkan kelompok api jarang tetapi kuat.</p>
    <h4>K-Means vs DBSCAN</h4>
    <table class="mini"><tr><th></th><th>K-Means</th><th>DBSCAN</th><th>DBSCAN knee</th></tr>
      <tr><td>Klaster</td><td>${b.km.jumlah_klaster}</td><td>${b.db.jumlah_klaster}</td><td>${b.knee.jumlah_klaster}</td></tr>
      <tr><td>Noise</td><td>0%</td><td>${des(b.db.noise_persen)}%</td><td>${des(b.knee.noise_persen)}%</td></tr>
      <tr><td>Silhouette</td><td>${des(b.km.silhouette, 3)}</td><td>${des(b.db.silhouette, 3)}</td><td>${des(b.knee.silhouette, 3)}</td></tr>
      <tr><td>DBI</td><td>${des(b.km.dbi, 3)}</td><td>${des(b.db.dbi, 3)}</td><td>${des(b.knee.dbi, 3)}</td></tr></table>
    <div class="aksi-sim"><button class="tombol garis" data-buka="simklaster">Coba sendiri di Simulasi klaster</button></div>`;
  document.querySelectorAll('#pilih-mode button').forEach(x => x.onclick = () => { m13Mode = x.dataset.k; tampilM13(); });
  const h = s.ukuran / 2, kanvas = L.canvas({ padding: 0.3 }), g = L.layerGroup();
  k.id.forEach((id, j) => {
    const i = posisi.get(id), kl = k.klaster[j], db = k.dbscan[j];
    const warna = m13Mode === 'kmeans' ? KLASTER[kl - 1].warna : db < 0 ? '#000' : WARNA_DB[db % WARNA_DB.length];
    L.rectangle([[s.gy[i] - h, s.gx[i] - h], [s.gy[i] + h, s.gx[i] + h]], { renderer: kanvas, stroke: false, fillOpacity: 0.85, fillColor: warna })
      .bindPopup(() => `<b>Sel #${id}</b> · ${s.prov[i]}<br><b style="color:${KLASTER[kl - 1].warna}">${KLASTER[kl - 1].nama}</b> (risiko ${KLASTER[kl - 1].risiko.toLowerCase()})
        <table><tr><td>Jumlah titik</td><td><b>${ribu(s.jumlah[i])}</b></td></tr><tr><td>FRP median</td><td><b>${des(s.frp_med[i], 2)}</b> MW</td></tr>
        <tr><td>Berulang</td><td>${s.berulang[i] ? 'Ya' : 'Tidak'}</td></tr><tr><td>Deteksi malam</td><td>${des(s.malam[i] * 100, 0)}%</td></tr>
        <tr><td>DBSCAN</td><td>${db < 0 ? 'noise' : 'D' + (db + 1)}</td></tr></table>`).addTo(g);
  });
  ganti(g); memuat();
}


/* ---------------- M14 ---------------- */
let m14Mode = 'tangkapan';
function kurvaSvg(k) {
  const W = 320, H = 210, p = { l: 34, r: 8, t: 10, b: 30 }, X = v => p.l + v / 100 * (W - p.l - p.r), Y = v => p.t + (1 - v / 100) * (H - p.t - p.b);
  const garis = (arr, w, lebar) => `<polyline fill="none" stroke="${w}" stroke-width="${lebar}" points="${arr.map((v, i) => `${X(k.x[i])},${Y(v)}`).join(' ')}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="grafik">
    ${[0, 25, 50, 75, 100].map(v => `<line x1="${p.l}" x2="${W - p.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ece7df"/><text x="${p.l - 4}" y="${Y(v) + 3}" class="g-sumbu" text-anchor="end">${v}</text>`).join('')}
    <line x1="${X(0)}" y1="${Y(0)}" x2="${X(100)}" y2="${Y(k.baseline.at(-1))}" stroke="#ccc"/>
    ${garis(k.kmeans, '#8f877b', 1.8)}${garis(k.kmeans_jumlah, '#c2451a', 2)}${garis(k.baseline, '#2b5f7a', 2)}
    <text x="${W / 2}" y="${H - 6}" class="g-sumbu" text-anchor="middle">% sel diperiksa (prioritas tertinggi dulu)</text></svg>
    <div class="legenda baris"><div><i style="background:#2b5f7a"></i>Urut jumlah titik</div><div><i style="background:#c2451a"></i>K-Means + jumlah</div><div><i style="background:#8f877b"></i>K-Means saja</div></div>`;
}
async function tampilM14() {
  memuat('Memuat hasil evaluasi…');
  const [e, z] = await Promise.all([ambil('m14_evaluasi.json'), ambilApi('zona.json')]);
  const r = e.ringkasan, t = r.e3_temporal, b4 = Object.fromEntries(r.e4_baseline.map(x => [x.cara, x]));
  $('#panel').innerHTML = `
    <h2>M14 · Evaluasi</h2>
    <p class="kecil">Apakah klaster stabil dan berguna? Model dibentuk ulang hanya dari data 2024, lalu diuji dengan titik panas 2025 (padanan training–testing).</p>
    <h4>Stabilitas</h4>
    <div class="angka"><div><b>${des(r.e1_seed.ari_min_ninit10, 3)}</b><span>ARI terendah antar 20 seed (n_init 10)</span></div>
      <div><b>${des(r.e2_bootstrap.ari_rata2, 3)}</b><span>ARI rata-rata 100 bootstrap</span></div></div>
    <p class="kecil">Tanpa pengulangan (n_init = 1), ARI bisa turun ke ${des(r.e1_seed.ari_min_ninit1, 3)}: inilah alasan n_init = 50 di M13. Jaccard per klaster: ${Object.entries(r.e2_bootstrap.jaccard).map(([k, v]) => `${k} ${des(v, 2)}`).join(', ')}.</p>
    <h4>Validasi 2024 → 2025</h4>
    <table class="mini"><tr><th>Klaster 2024</th><th>% luas</th><th>% titik 2025</th><th>Lift</th><th>Terbakar lagi</th></tr>
      ${t.per_klaster.map(k => `<tr><td>${k.klaster}</td><td>${des(k.persen_luas, 1)}%</td><td>${des(k.persen_titik_2025, 1)}%</td><td><b>${des(k.lift, 2)}</b></td><td>${des(k.sel_terbakar_lagi, 0)}%</td></tr>`).join('')}
      <tr><td>Lokasi baru</td><td>-</td><td>${des(t.persen_lokasi_baru, 1)}%</td><td>-</td><td>-</td></tr></table>
    <h4>Dibanding cara sederhana</h4>
    ${kurvaSvg(e.kurva)}
    <p class="catatan">Pada luas yang sama (${des(b4['K-Means saja'].persen_luas, 1)}%), urutan jumlah titik 2024 menangkap <b>${des(b4['Baseline: jumlah titik 2024'].persen_titik_2025_tertangkap, 1)}%</b> titik 2025, sedangkan klaster K-Means ${des(b4['K-Means saja'].persen_titik_2025_tertangkap, 1)}%. Karena itu aplikasi memakai klaster untuk <b>jenis penanganan</b> dan jumlah titik untuk <b>urutan prioritas</b>.</p>
    <h4>Tampilkan di peta</h4>
    <div class="pilih" id="pilih-m14"><button data-k="tangkapan" aria-pressed="${m14Mode === 'tangkapan'}">Zona 2024 vs kebakaran 2025</button><button data-k="kesalahan" aria-pressed="${m14Mode === 'kesalahan'}">Peta kesalahan</button></div>
    <div class="legenda" style="margin-top:8px">${m14Mode === 'tangkapan'
      ? `${Object.entries(KLASTER.reduce((o, c) => (o[c.nama] = c.warna, o), {})).map(([n, w]) => `<div><i style="background:${w}"></i>${n} (zona 2024)</div>`).join('')}<div class="kecil">Warna pekat = sel terbakar lagi di 2025; pudar = tidak.</div>`
      : `<div><i style="background:#c2451a"></i>Terlewat: risiko rendah, ≥ 10 titik 2025 (${r.e5_kesalahan.terlewat} sel)</div><div><i style="background:#6aa3c8"></i>Alarm palsu: risiko tinggi, 0 titik 2025 (${r.e5_kesalahan.alarm_palsu} sel)</div><div><i style="background:#5b3f8c"></i>Lokasi baru 2025 (${ribu(r.e5_kesalahan.sel_lokasi_baru)} sel)</div>`}</div>
    <h4>Keputusan label</h4><p class="kecil">Dominan malam tetap risiko <b>${r.e6_label_dominan_malam.toLowerCase()}</b>: tingkat terbakar ulangnya tidak lebih tinggi dari klaster sedang lain.</p>`;
  document.querySelectorAll('#pilih-m14 button').forEach(x => x.onclick = () => { m14Mode = x.dataset.k; tampilM14(); });
  const s = e.sel, h = 0.025, kanvas = L.canvas({ padding: 0.3 }), g = L.layerGroup();
  const W = Object.fromEntries(KLASTER.map(c => [c.nama, c.warna]));
  for (let i = 0; i < s.gx.length; i++) {
    let w, op;
    if (m14Mode === 'tangkapan') { w = W[s.klaster[i]]; op = s.titik_2025[i] > 0 ? 0.9 : 0.18; }
    else { w = s.kesalahan[i] === 'Terlewat' ? '#c2451a' : s.kesalahan[i] === 'Alarm palsu' ? '#6aa3c8' : '#d9d3c9'; op = s.kesalahan[i] ? 0.95 : 0.6; }
    L.rectangle([[s.gy[i] - h, s.gx[i] - h], [s.gy[i] + h, s.gx[i] + h]], { renderer: kanvas, stroke: false, fillOpacity: op, fillColor: w })
      .bindPopup(`<b>${s.klaster[i]}</b> (risiko ${s.risiko[i].toLowerCase()}, model 2024)<br>Titik 2024: <b>${ribu(s.titik_2024[i])}</b> · titik 2025: <b>${ribu(s.titik_2025[i])}</b>${s.kesalahan[i] ? `<br><b>${s.kesalahan[i]}</b>` : ''}`).addTo(g);
  }
  if (m14Mode === 'kesalahan') for (const c of z.data) if (c.titik_2024 === 0 && c.titik_2025 > 0)
    L.rectangle([[c.lat - h, c.lon - h], [c.lat + h, c.lon + h]], { renderer: kanvas, stroke: false, fillOpacity: 0.9, fillColor: '#5b3f8c' })
      .bindPopup(`<b>Lokasi baru 2025</b><br>${c.provinsi}<br>${ribu(c.titik_2025)} titik 2025, tanpa riwayat 2024`).addTo(g);
  ganti(g); memuat();
}

/* ---------------- Navigasi ---------------- */
// Ruang produk (peta, insight, cek) sudah pindah ke aplikasi Bara; tautan lama diteruskan ke sana.
const PINDAH = { peta: '', insight: 'insight/', cek: 'cek/' };
const RUTE = {
  peta:       { sec: 'tab-peta', ruang: 'peta', tampil: () => tampilPetaRisiko() },
  insight:    { sec: 'tab-insight', ruang: 'insight', tampil: () => tampilInsight() },
  cek:        { sec: 'tab-cek', ruang: 'cek', tampil: () => tampilCek() },
  progress:   { sec: 'tab-progress', ruang: 'riset', tampil: () => {} },
  m11:        { sec: 'tab-peta', ruang: 'riset', tampil: () => tampilM11() },
  m12:        { sec: 'tab-peta', ruang: 'riset', tampil: () => tampilM12() },
  m13:        { sec: 'tab-peta', ruang: 'riset', tampil: () => tampilM13() },
  m14:        { sec: 'tab-peta', ruang: 'riset', tampil: () => tampilM14() },
  simulasi:   { sec: 'tab-sim', ruang: 'riset', tampil: () => SIM.tampil() },
  simklaster: { sec: 'tab-simk', ruang: 'riset', tampil: () => SIMK.tampil() },
  api:        { sec: 'tab-api', ruang: 'riset', tampil: () => tampilApi() },
};
function buka(tab) {
  if (tab in PINDAH) { location.replace(APLIKASI + PINDAH[tab]); return; }
  if (!RUTE[tab]) tab = 'progress';
  const R = RUTE[tab];
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('aktif', s.id === R.sec));
  document.querySelectorAll('#nav-utama button').forEach(b => b.setAttribute('aria-selected', (b.dataset.tab === 'api' ? tab === 'api' : R.ruang === 'riset' && tab !== 'api') || b.dataset.tab === R.ruang));
  document.querySelectorAll('#subnav button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  $('#subnav').hidden = R.ruang !== 'riset';
  if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab);
  if (R.sec === 'tab-peta') { siapkanPeta(); peta.invalidateSize(); }
  Promise.resolve(R.tampil()).catch(e => { memuat(); const p = $('#panel'); if (p && R.sec === 'tab-peta') p.innerHTML = `<p class="catatan">Gagal memuat data: ${e.message}</p>`; console.error(e); });
}
document.querySelectorAll('#nav-utama button, #subnav button').forEach(b => b.onclick = () => buka(b.dataset.tab));
document.addEventListener('click', e => { const t = e.target.closest('[data-buka]'); if (t) { e.preventDefault(); buka(t.dataset.buka); } });
gambarTimeline();
buka(location.hash.slice(1) || 'progress');
window.addEventListener('hashchange', () => buka(location.hash.slice(1)));

/* ---------------- PWA ---------------- */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
let tawaranPasang = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); tawaranPasang = e;
  const b = $('#pasang'); if (b) b.hidden = false;
});
document.addEventListener('click', async e => {
  if (!e.target.closest('#pasang') || !tawaranPasang) return;
  tawaranPasang.prompt(); await tawaranPasang.userChoice; tawaranPasang = null; $('#pasang').hidden = true;
});
window.addEventListener('offline', () => document.body.classList.add('luring'));
window.addEventListener('online', () => document.body.classList.remove('luring'));
