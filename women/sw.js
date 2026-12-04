// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = 'p803c572235d7';
const CACHE = 'bcw-' + BUILD;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png', '../style.css?v=p803c572235d7', '../app.js?v=p803c572235d7', '../data/women.json', '../data/portraits.json', '../data/charbooks.json', '../fonts/naskh.woff', '../fonts/kufi.woff', '../img/c024.jpg', '../img/c025.jpg', '../img/c028.jpg', '../img/c031.jpg', '../img/c045.jpg', '../img/c046.jpg', '../img/c049.jpg', '../img/c169.jpg', '../img/c060.jpg', '../img/c079.jpg', '../img/c080.jpg', '../img/c081.jpg', '../img/c082.jpg', '../img/c083.jpg', '../img/c084.jpg', '../img/c085.jpg', '../img/c086.jpg', '../img/c087.jpg', '../img/c088.jpg', '../img/c089.jpg', '../img/c091.jpg', '../img/c092.jpg', '../img/c095.jpg', '../img/c096.jpg', '../img/c097.jpg', '../img/c110.jpg', '../img/c119.jpg', '../img/c120.jpg', '../img/c123.jpg', '../img/c127.jpg', '../img/c128.jpg', '../img/c135.jpg', '../img/c138.jpg', '../img/c146.jpg'];
self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bcw-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r, {ignoreSearch: true});
    if (hit) return hit;
    try { const res = await fetch(r); if (res.ok && /\/data\/bible\//.test(r.url)) c.put(r, res.clone()); return res; }
    catch (_) { return (r.mode === 'navigate' && await c.match('index.html')) || Response.error(); }
  })());
});
