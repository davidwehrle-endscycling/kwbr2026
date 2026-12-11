// Start Here app service worker: keeps the app usable offline.
// Bump VERSION whenever app files change so phones pick up the new design.
var VERSION = 'start-here-v1';
var SHELL = [
  './', 'index.html', 'styles.css', 'app.js', 'config.js', 'data.json', 'manifest.webmanifest',
  'img/banner.jpg', 'img/footer.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== 'fonts'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // Google Fonts: keep a copy for offline use.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('fonts').then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }

  // Only our own files from here on; the live feed is handled by the page itself.
  if (url.origin !== self.location.origin) return;

  // Pages and data: network first so edits show up, cached copy when offline.
  if (req.mode === 'navigate' || url.pathname.endsWith('data.json') || url.pathname.endsWith('config.js')) {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(req.mode === 'navigate' ? 'index.html' : req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req.mode === 'navigate' ? 'index.html' : req);
    }));
    return;
  }

  // Everything else (images, CSS, JS): cache first.
  e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
});
