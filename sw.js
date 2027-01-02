// LIFT Service Worker (Block 3, 28.11.2026)
// index.html: immer zuerst aus dem Netz (Updates kommen sofort an), offline aus dem Speicher.
// Icons/Manifest: aus dem Speicher. Google-Schriften: aus dem Speicher, im Hintergrund auffrischen.
var C = 'lift-v2';
var CORE = ["./","./index.html","./manifest.json","./lift-25-180.png","./lift-25-32.png","./lift-25-192.png","./lift-25-512.png","./lift-25-maskable.png"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(CORE.map(function (path) { return new Request(path, {cache: "reload"}); })); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('lift-v') === 0 && k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function put(req, res) {
  if (res && (res.ok || res.type === 'opaque')) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(req, cp); }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.origin === location.origin && !u.pathname.startsWith(new URL('./', location.href).pathname)) return;
  var page = r.mode === 'navigate' || (u.origin === location.origin && /\/(index\.html)?$/.test(u.pathname));
  if (page) {
    e.respondWith(fetch(r, { cache: 'no-store' }).then(function (res) { return put('./index.html', res); })
      .catch(function () { return caches.match('./index.html', {cacheName: C}); }));
    return;
  }
  if (u.origin === location.origin) {
    e.respondWith(caches.match(r, {cacheName: C}).then(function (m) { return m || fetch(r).then(function (res) { return put(r, res); }); }));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(r, {cacheName: C}).then(function (m) {
      var net = fetch(r).then(function (res) { return put(r, res); }).catch(function () { return m; });
      return m || net;
    }));
  }
});
