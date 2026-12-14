// Cloud Hopper service worker.
// Online: always fetch the newest files from GitHub (and save a copy).
// Offline (or very slow connection): play from the saved copy.
// Bump VERSION when you change files so old saved copies get cleared out.
const VERSION = 'cloudhopper-v10';
const FILES = ['./', './index.html', './manifest.json', './icon.png'];
const TIMEOUT_MS = 3000; // after this long without an answer, use the saved copy

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(u => new Request(u, {cache: 'reload'})))) // skip the browser's HTTP cache
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const network = fetch(req, {cache: 'no-cache'}).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    });
    const timeout = new Promise(resolve => setTimeout(resolve, TIMEOUT_MS, null));
    try {
      const res = await Promise.race([network, timeout]);
      if (res) return res;
    } catch (_) { /* offline */ }
    const saved = await cache.match(req, {ignoreSearch: true});
    return saved || network;
  })());
});
