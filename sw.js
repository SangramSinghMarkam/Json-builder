const CACHE = 'word-image-association-v3';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((name) => name !== CACHE).map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      caches.open(CACHE).then(async (c) => {
        const cachedIndex = await c.match('./index.html', { ignoreSearch: true });
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) c.put('./index.html', res.clone());
            return res;
          })
          .catch(() => null);

        if (cachedIndex) {
          e.waitUntil(networkFetch);
          return cachedIndex;
        }
        return (await networkFetch) || new Response('Offline', { status: 503 });
      })
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            c.put(req, res.clone());
          }
          return res;
        })
        .catch(() => null);

      if (hit) {
        e.waitUntil(net);
        return hit;
      }

      const res = await net;
      if (res) return res;
      return new Response('', { status: 504, statusText: 'Offline' });
    })
  );
});
