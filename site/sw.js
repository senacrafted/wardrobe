/* The offline copy is switched off. This file removes the one that earlier versions saved.
   It touches only saved app files, never the wardrobe itself. Keep it online so every device picks it up. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); }).then(function () { return self.registration.unregister(); }));
});
