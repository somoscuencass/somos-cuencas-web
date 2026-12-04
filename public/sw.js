// Service Worker · Somos Cuencas Participa (PWA Offline-First)
const CACHE_NAME = 'somoscuencas-participa-v1';
const APP_SHELL = [
  '/participa.html',
  '/manifest.webmanifest',
  '/logo-somos-cuencas-horizontal-color.svg',
  '/curvas-nivel.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca interceptar llamadas de escritura/API ni servicios de Firebase Auth/Firestore
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebaseapp.com') ||
    url.hostname.includes('gstatic.com')
  ) {
    return;
  }

  // Navegación HTML: red primero con respaldo en caché para abrir sin señal en campo
  if (req.mode === 'navigate' || url.pathname === '/participa.html') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/participa.html'))
    );
    return;
  }

  // Recursos estáticos del mismo origen o cartografía base: caché con actualización en segundo plano
  if (url.origin === self.location.origin || url.hostname.endsWith('.r2.dev')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
