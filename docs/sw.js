/* Service worker PWA: aplikasi tetap bisa dibuka tanpa internet setelah kunjungan pertama.
   VERSI diperbarui otomatis oleh tools/set_versi.py setiap rilis. */
const VERSI = '202612041101';
const CACHE = 'karhutla-' + VERSI;
const INTI = [
  './', './index.html', './manifest.webmanifest',
  './style.css?v=' + VERSI, './simulasi.js?v=' + VERSI, './simklaster.js?v=' + VERSI, './produk.js?v=' + VERSI, './app.js?v=' + VERSI,
  './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css',
  './ikon/ikon-192.png', './ikon/ikon-512.png',
  './api/v1/index.json', './api/v1/ringkasan.json', './api/v1/klaster.json', './api/v1/zona.json', './api/v1/evaluasi.json',
  './data/kalimantan.geojson',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(INTI)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('karhutla-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;          // peta dasar OSM tidak di-cache
  if (req.mode === 'navigate') {                                                 // halaman: jaringan dulu, cadangan cache
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // data dan aset: pakai cache bila ada, sambil memperbarui di latar belakang
  e.respondWith(caches.open(CACHE).then(async c => {
    const lama = await c.match(req);
    const baru = fetch(req).then(r => { if (r.ok && !url.pathname.includes('/01_raw_data/')) c.put(req, r.clone()); return r; }).catch(() => lama);
    return lama || baru;
  }));
});
