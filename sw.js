// Service Worker Mimbar Digital — offline support
// Strategi: network-first untuk halaman (biar dapat update kalau online),
// cache-first untuk aset (icon/manifest). Offline → pakai cache.
var CACHE = 'mimbar-digital-v1';
var ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function(cache){
      return cache.addAll(ASSETS).catch(function(){ /* abaikan yg gagal */ });
    })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        if(k !== CACHE) return caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;

  var url = new URL(req.url);
  var isPage = req.mode === 'navigate' ||
               url.pathname === '/' ||
               url.pathname.endsWith('/index.html');

  if(isPage){
    // Network-first: coba online dulu (dapat update), gagal → cache
    e.respondWith(
      fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put('/', copy); });
        return res;
      }).catch(function(){
        return caches.match(req).then(function(r){ return r || caches.match('/'); });
      })
    );
  } else {
    // Cache-first untuk aset
    e.respondWith(
      caches.match(req).then(function(r){
        return r || fetch(req).then(function(res){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
          return res;
        }).catch(function(){ return r; });
      })
    );
  }
});
