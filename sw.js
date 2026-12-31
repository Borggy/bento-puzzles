// Bento Offline-First Service Worker (iOS Safari PWA + Airplane Mode Ready)

const CACHE_NAME = 'bento-puzzles-v1.4.1';

// Every runtime asset MUST be listed here (verified by automated tests!)
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './styles/themes.css',
  './styles/app.css',
  './styles/games.css',
  './js/main.js',
  './js/core/audio.js',
  './js/core/confetti.js',
  './js/core/parodyAds.js',
  './js/core/prng.js',
  './js/core/share.js',
  './js/core/storage.js',
  './js/core/ui.js',
  './js/core/words.js',
  './js/games/registry.js',
  './js/games/zip/engine.js',
  './js/games/zip/view.js',
  './js/games/zip/index.js',
  './js/games/queens/engine.js',
  './js/games/queens/view.js',
  './js/games/queens/index.js',
  './js/games/tango/engine.js',
  './js/games/tango/view.js',
  './js/games/tango/index.js',
  './js/games/bridges/engine.js',
  './js/games/bridges/view.js',
  './js/games/bridges/index.js',
  './js/games/arrows/engine.js',
  './js/games/arrows/view.js',
  './js/games/arrows/index.js',
  './js/games/solitaire/engine.js',
  './js/games/solitaire/view.js',
  './js/games/solitaire/index.js',
  './js/games/ballsort/engine.js',
  './js/games/ballsort/view.js',
  './js/games/ballsort/index.js',
  './js/games/tetris/engine.js',
  './js/games/tetris/view.js',
  './js/games/tetris/index.js',
  './js/games/golf/engine.js',
  './js/games/golf/view.js',
  './js/games/golf/index.js',
  './js/games/hive/engine.js',
  './js/games/hive/view.js',
  './js/games/hive/index.js',
  './js/views/hub.js',
  './js/views/daily.js',
  './js/views/stats.js',
  './js/views/settings.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: serve cached app shell immediately, fall back cleanly offline
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => {
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // Static app assets: Cache-first with silent background refresh when online
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
