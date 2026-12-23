// Kreslím roztomilo – online vždy čerstvá verzia, offline z cache
const VERSION = 'kresli-v1';
const ASSETS = ['./', './index.html', './style.css', './lekcie.js', './app.js', './manifest.webmanifest', './fonts/baloo-2-latin-wght-normal.woff2', './fonts/baloo-2-latin-ext-wght-normal.woff2', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// maže iba vlastné staré verzie (na tej istej adrese žije aj Mestopolis)
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(q => q.startsWith('kresli-') && q !== VERSION).map(q => caches.delete(q)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { const r = await c.match(e.request, { ignoreSearch: true }); if (r) return r; throw err; }
  })());
});
