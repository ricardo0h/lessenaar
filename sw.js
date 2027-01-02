// Lessenaar offline: de app-schil en pdf.js blijven in de cache, zodat de app
// op de iPad ook zonder wifi start. Je bibliotheek zelf staat in IndexedDB.
// pdf.js staat in vendor/ (ADR-3): eigen host, geen CDN meer.
const VERSION = '67dfa6cca9a7';
const SHELL = 'lessenaar-shell-' + VERSION;
const RUNTIME = 'lessenaar-runtime';
const FILES = ['./', './index.html', './demo-oefenboek.pdf', './manifest.webmanifest', './icon-180.png', './icon-512.png',
  './vendor/pdfjs-3.11.174/pdf.min.js', './vendor/pdfjs-3.11.174/pdf.worker.min.js'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await shell.addAll(FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('lessenaar-shell-') && key !== SHELL) await caches.delete(key);
    // De runtime-cache hield alleen bestanden van andere hosts vast (pdf.js van een CDN tot R3, lettertypen tot #261).
    // De app haalt daar niets meer op, dus de hele cache gaat weg.
    // Opruimen is niet nodig om te laden: mislukt het, dan neemt de nieuwe versie toch de pagina over.
    try { await caches.delete(RUNTIME); } catch (e) {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // De pagina zelf: eerst netwerk (zodat updates binnenkomen), anders de cache.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(r => {
      const copy = r.clone(); caches.open(SHELL).then(c => c.put('./index.html', copy));
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
  }
});
