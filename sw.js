// Offline-first service worker: precache everything, then stale-while-revalidate.
const VERSION = 'rainy-v1.1.0';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './fonts/quicksand-latin.woff2',
  './fonts/quicksand-latin-ext.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './src/main.js',
  './src/game.js',
  './src/world.js',
  './src/renderer.js',
  './src/shaders.js',
  './src/gl.js',
  './src/ui.js',
  './src/audio.js',
  './src/biomes.js',
  './src/storage.js',
  './src/i18n.js',
  './src/util.js',
  './src/artworker.js',
  './src/art/atlas.js',
  './src/art/common.js',
  './src/art/shared.js',
  './src/art/sky.js',
  './src/art/tropical.js',
  './src/art/jungle.js',
  './src/art/cave.js',
  './src/art/crystal.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
