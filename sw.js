// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = 'pd8e5eecf291';
const CACHE = 'bcx-' + BUILD;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'data/characters.json', 'data/portraits.json', 'img/c001.jpg', 'fonts/naskh.woff', 'fonts/kufi.woff',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bcx-') && k !== CACHE) await caches.delete(k);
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
