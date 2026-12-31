const CACHE = 'assoc-eadfe7b703';
const FILES = ['./', 'index.html', 'league.js', 'app.js', 'style.css', 'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'data/ru_adult.json', 'data/ru_kids.json', 'data/uk_adult.json', 'data/uk_kids.json', 'seven.html', 'seven.js', 'seven.css', 'data/seven_words.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // league server calls go straight to the network
  if (req.mode === 'navigate' || /\.(js|css|webmanifest)$|seven_words\.json$/.test(url.pathname)) {
    // App code: network first, so updates apply on the next open; cache when offline.
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
