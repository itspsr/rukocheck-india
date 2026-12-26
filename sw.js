/* RukoCheck India service worker — app shell cache.
   HTML/CSS/JS: network-first (naya design turant mile, offline par cache).
   Icons/manifest: cache-first. CDN libs (OCR/QR) cache nahi hote. */
var CACHE = 'rukocheck-v0.2.1';
var SHELL = [
  './',
  'index.html',
  'styles.css?v=0.2.1',
  'engine.js?v=0.2.1',
  'app.js?v=0.2.1',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return fetch(url, { cache: 'reload' }).then(function (res) {
          if (res.ok) return cache.put(url, res);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  if (url.origin !== location.origin) return; // CDN etc: network only
  var isCode = event.request.mode === 'navigate' ||
    /\.(html|css|js)$/.test(url.pathname);
  if (isCode) {
    // Network-first: online ho to hamesha fresh, offline ho to cache.
    event.respondWith(
      fetch(event.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        return res;
      }).catch(function () {
        return caches.match(event.request, { ignoreSearch: true });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request);
    })
  );
});
