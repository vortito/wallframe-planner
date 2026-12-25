// WallFrame Planner — service worker (PWA offline)
// Estrategia: cache-first para estáticos; la red solo para lo no cacheado.

const CACHE = 'wfplanner-v1';
const ESTATICOS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/app.js',
  './js/core/modelo.js',
  './js/core/db.js',
  './js/core/exportar.js',
  './js/render/dibujo.js',
  './js/i18n/i18n.js',
  './js/ui/i18n-ui.js',
  './js/ui/pared.js',
  './manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ESTATICOS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(claves =>
      Promise.all(claves.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit =>
      hit || fetch(e.request).then(red => {
        const copia = red.clone();
        caches.open(CACHE).then(c => c.put(e.request, copia));
        return red;
      }).catch(() => caches.match('./index.html'))
    )
  );
});