/**
 * Service Worker — Asset Caching for Fast Repeat Loads
 */
const CACHE_NAME = 'ar-portfolio-store-v14';
const APP_SHELL = [
  './',
  './index.html',
  './ahmed-rabie.jpg?v=7',
  './assets/mizan-logo.svg?v=7',
  './css/tokens.css?v=7',
  './css/styles.css?v=7',
  './js/app.js?v=7',
  './js/scene-3d.js',
  './js/i18n.js',
  './js/firebase-config.js',
  './js/store-service.js',
  './js/admin.js',
  './manifest.json',
  './assets/favicon.svg',
  './assets/icon-512.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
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
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.hostname.includes('firestore.googleapis.com') || url.hostname.includes('identitytoolkit.googleapis.com')) {
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const net = fetch(event.request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
