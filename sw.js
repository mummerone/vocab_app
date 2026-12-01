/* Word Wizard offline cache. Bump CACHE when files change so phones get the update. */
var CACHE = 'word-wizard-v3';
var ASSETS = [
  './',
  './index.html',
  './styles.css?v=3',
  './app.js?v=3',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
].concat([
  'audio/ancient-m.mp3',
  'audio/ancient-s.mp3',
  'audio/ancient.mp3',
  'audio/brave-m.mp3',
  'audio/brave-s.mp3',
  'audio/brave.mp3',
  'audio/cautious-m.mp3',
  'audio/cautious-s.mp3',
  'audio/cautious.mp3',
  'audio/curious-m.mp3',
  'audio/curious-s.mp3',
  'audio/curious.mp3',
  'audio/enormous-m.mp3',
  'audio/enormous-s.mp3',
  'audio/enormous.mp3',
  'audio/fragile-m.mp3',
  'audio/fragile-s.mp3',
  'audio/fragile.mp3',
  'audio/frequent-m.mp3',
  'audio/frequent-s.mp3',
  'audio/frequent.mp3',
  'audio/generous-m.mp3',
  'audio/generous-s.mp3',
  'audio/generous.mp3',
  'audio/habitat-m.mp3',
  'audio/habitat-s.mp3',
  'audio/habitat.mp3',
  'audio/observe-m.mp3',
  'audio/observe-s.mp3',
  'audio/observe.mp3',
  'audio/predict-m.mp3',
  'audio/predict-s.mp3',
  'audio/predict.mp3',
  'audio/recycle-m.mp3',
  'audio/recycle-s.mp3',
  'audio/recycle.mp3'
].map(function (f) { return './' + f; }));

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(ASSETS); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Network first for pages (so updates show up), cache first for everything else.
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    })
  );
});
