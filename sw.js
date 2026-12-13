const CACHE = 'cola-no-bumbo-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Abre na hora com o que está guardado e atualiza a cópia em segundo plano.
    const net = fetch(req).then(async r => {
      if (r && r.ok) { const c = await caches.open(CACHE); await c.put(req, r.clone()); }
      return r;
    }).catch(() => null);
    e.waitUntil(net.then(() => undefined));
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req, {ignoreSearch: true});
      if (hit) return hit;
      const r = await net;
      if (r) return r;
      if (req.mode === 'navigate') {
        const page = (await c.match('./index.html')) || (await c.match('./'));
        if (page) return page;
      }
      return Response.error();
    })());
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    // Fontes: guarda na primeira vez para funcionar sem internet depois.
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r && (r.ok || r.type === 'opaque')) await c.put(req, r.clone());
        return r;
      } catch (err) {
        return Response.error();
      }
    })());
  }
});
