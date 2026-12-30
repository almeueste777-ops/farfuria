// Fișierele proprii: rețea întâi (cu revalidare), cache ca rezervă. Crește versiunea la fiecare publicare.
const CACHE = 'farfuria-v1';
const PROPRII = ['./', './index.html', './style.css', './app.js', './calcul.js', './ochi.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PROPRII.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// pe aceeași adresă stau și alte aplicații de-ale ei: șterg numai cache-urile mele
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('farfuria-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const cheie = u.origin + u.pathname;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) e.waitUntil(c.put(cheie, r.clone())); return r; }
    catch (err) { const r = await c.match(cheie) || (e.request.mode === 'navigate' && await c.match('./index.html')); if (r) return r; throw err; }
  })());
});
