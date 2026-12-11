/* 도담 투어 비교표 — 오프라인에서도 열리고, 배포할 때마다 새 판으로 바뀌는 service worker */
const BUILD = '20261211-2307';
const CACHE = 'dodam-tour-' + BUILD;
const BUST = 'index.html?b=' + BUILD;
const SHELL = ['./', BUST, 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => fetch(u, {cache: 'reload'})
        .then((r) => r && r.ok ? c.put(u, r) : null).catch(() => null))))
      .catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(BUST, {cache: 'reload'});
        if (res && res.ok) {
          const c = await caches.open(CACHE);
          c.put(BUST, res.clone());
          return res;
        }
        throw new Error('bad response');
      } catch (err) {
        const hit = (await caches.match(BUST)) || (await caches.match('./')) || (await caches.match('index.html'));
        return hit || new Response('<h1>도담 투어 비교표</h1><p>오프라인이라 열 수 없습니다.</p>',
          {headers: {'Content-Type': 'text/html; charset=utf-8'}});
      }
    })());
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req, {cache: 'reload'}).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
    return res;
  }).catch(() => hit)));
});
