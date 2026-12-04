// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = 'p076f6a4bb7bc';
const CACHE = 'bcw-' + BUILD;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png', '../style.css?v=p076f6a4bb7bc', '../app.js?v=p076f6a4bb7bc', '../data/women-lite.json', '../data/portraits.json', '../data/charbooks.json', '../fonts/naskh.woff', '../fonts/kufi.woff'];
const NET_FIRST = /\/(app\.js|style\.css|data\/(women(-lite)?\.json|portraits\.json|charbooks\.json))$/;
self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f =>
    c.add(new Request(f, {cache: 'reload'})).catch(() => null)))));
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
    if (NET_FIRST.test(new URL(r.url).pathname)) {
      try { const res = await fetch(r, {cache: 'no-cache'}); if (res && res.ok) { c.put(r, res.clone()); return res; } } catch (_) {}
      const h1 = await c.match(r, {ignoreSearch: true});
      if (h1) return h1;
      return (r.mode === 'navigate' && await c.match('index.html')) || Response.error();
    }
    const hit = await c.match(r, {ignoreSearch: true});
    if (hit) return hit;
    try { const res = await fetch(r); if (res && res.ok && res.type === 'basic') c.put(r, res.clone()); return res; }
    catch (_) { return (r.mode === 'navigate' && await c.match('index.html')) || Response.error(); }
  })());
});
