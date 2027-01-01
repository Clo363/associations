/* Made by content/tools/build_web.py: don't edit here. */
const CACHE = 'assoc-55ec3d8330';
const FILES = {
 "index.html": "abf218c2297233d0",
 "league.js": "a652ebb32fa2a6c3",
 "update.js": "0d393074a421c16d",
 "app.js": "bfb594e5bd9866a8",
 "style.css": "444971a4209962c3",
 "manifest.webmanifest": "cdb979c5d0ecf4f1",
 "icons/apple-touch-icon.png": "51503bba64de481a",
 "icons/icon-192.png": "ba63d972ea62d573",
 "icons/icon-512.png": "6e7e17f4c65ee32d",
 "icons/maskable-512.png": "c06a6c1eaa27512c",
 "data/ru_adult.json": "2e6ac758db4483b5",
 "data/ru_kids.json": "e61be21bc2a67cd8",
 "data/uk_adult.json": "1916d9a0a94ed734",
 "data/uk_kids.json": "3c078cccf4363c40",
 "seven.html": "a98782dacb56ed11",
 "seven.js": "d0d79e0ab1c11db5",
 "seven.css": "d64bccc24d80267f",
 "data/seven_words.json": "f7e20f16ebb93c93",
 "data/seven_words_uk.json": "cca69d3c07ffac3b"
};
const sum = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(buf).filter(b => b !== 13)))]
  .slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

/** Take a file from the version already on the phone if it has not changed, otherwise download it. */
async function store(cache, file) {
  const old = await caches.match(file);
  if (old && await sum(await old.clone().arrayBuffer()) === FILES[file]) return cache.put(file, old);
  const res = await fetch(`${file}?v=${FILES[file]}`, { cache: 'no-store' });
  // A half-updated server or a cut connection: give up, the old version stays and the next check tries again.
  if (!res.ok || await sum(await res.clone().arrayBuffer()) !== FILES[file]) throw new Error('not ready: ' + file);
  return cache.put(file, res);
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.keys(FILES).map(f => store(c, f))))
    .catch(err => caches.delete(CACHE).then(() => { throw err; })));
});
self.addEventListener('message', e => { if (e.data === 'apply') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('assoc-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), scope = new URL('./', location.href);
  if (!url.href.startsWith(scope.href)) return; // league server calls go straight to the network
  const path = url.pathname.slice(scope.pathname.length) || 'index.html';
  if (!FILES[path]) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(path)).then(r => r || fetch(req)));
});
