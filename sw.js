// Service Worker Mimbar Digital v2.2
// Tujuan: aplikasi SELALU bisa dibuka (juga saat sinyal jelek/offline) dan tetap mendapat pembaruan.
//  - Halaman: coba internet dulu, tapi bila lebih dari 4 detik langsung pakai salinan tersimpan.
//  - Aset (ikon, bonus, font): pakai salinan tersimpan, diperbarui di belakang layar.
//  - Semua path relatif, jadi tetap jalan walau situs ditaruh di subfolder.
var CACHE = 'mimbar-digital-v5';
var PRECACHE = [
  './', './index.html', './manifest.json',
  './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './doa-pilihan.html', './perangkat-jumat.html', './bekal-ramadhan.html'
];
var NET_TIMEOUT = 4000;

function scopeUrl(path){ return new URL(path, self.registration.scope).href; }
function pageKey(req){ var u = new URL(req.url); u.search = ''; u.hash = ''; if (u.pathname.slice(-1) === '/') u.pathname += 'index.html'; return u.href; }

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    // satu per satu: bila ada satu berkas gagal, yang lain tetap tersimpan
    return Promise.all(PRECACHE.map(function (p) {
      return cache.add(new Request(scopeUrl(p), { cache: 'reload' })).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

function pageResponse(req) {
  var key = pageKey(req);
  return new Promise(function (resolve) {
    var settled = false;
    function finish(r) { if (!settled && r) { settled = true; resolve(r); } }
    function fromCache() {
      return caches.match(key).then(function (r) { return r || caches.match(scopeUrl('./index.html')); });
    }
    var timer = setTimeout(function () { fromCache().then(finish); }, NET_TIMEOUT);
    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(key, copy); });
      }
      if (res && (res.ok || res.status === 404)) { finish(res); return; }
      // 5xx / gangguan server -> pakai salinan bila ada
      fromCache().then(function (r) { finish(r || res); });
    }).catch(function () {
      clearTimeout(timer);
      fromCache().then(function (r) { finish(r || new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;padding:28px;background:#1E4D35;color:#fff"><h2>Mimbar Digital</h2><p>Tidak ada koneksi dan aplikasi belum tersimpan di HP ini. Sambungkan internet lalu muat ulang halaman ini satu kali.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })); });
    });
  });
}

function assetResponse(req) {
  return caches.match(req).then(function (cached) {
    var net = fetch(req).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () { return cached; });
    return cached || net;
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (req.mode === 'navigate') { e.respondWith(pageResponse(req)); return; }
  e.respondWith(assetResponse(req));
});
