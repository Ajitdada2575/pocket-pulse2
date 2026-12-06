const VERSION = 'pocket-pulse-v2';
const ASSETS = ['/', '/styles.css','/app.js','/haptics.js','/stories.js','/player.js',
  '/narration-fallback.js','/fonts/barlow-700.woff2','/fonts/barlow-800.woff2','/manifest.json','/icons/pulse.svg','/icons/pulse-192.png','/icons/pulse-512.png','/data/match.json'];
self.addEventListener('install',event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(ASSETS)));
});
self.addEventListener('activate',event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('pocket-pulse-') && key !== VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match('/')));
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then(cached => cached || fetch(event.request)));
  }
});
