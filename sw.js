// Conquest of Azeroth service worker — network-first so updates are immediate,
// with cache fallback so the game remains playable offline after a first visit.
// The registration URL carries GAME_VERSION (?v=0.76), so each release gets a
// fresh cache name without duplicating the version string here.
const SHELL_VERSION = new URL(self.location.href).searchParams.get('v') || '1';
const CACHE = `conquest-shell-v${SHELL_VERSION}`;
const CORE = [
  './',
  './index.html',
  './styles.css',
  './boot-guard.js',
  './manifest.webmanifest',
  './src/main.js',
  './src/app.js',
  './src/data.js',
  './src/rules.js',
  './src/ai.js',
  './src/save.js',
  './src/audio.js',
  './src/daily.js',
  './src/weekly.js',
  './src/draft.js',
  './src/bounty.js',
  './src/gauntlet.js',
  './src/bossrush.js',
  './src/worldboss.js',
  './src/battleView.js',
  './src/portraits.js',
  './assets/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => undefined);
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const shell = await caches.match('./index.html');
          if (shell) return shell;
        }
        return new Response('Offline — visit Conquest of Azeroth once while online to cache it.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
  );
});
