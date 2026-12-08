// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = '6a1b2c3d4f';
const CACHE = 'bcx-' + BUILD;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'appbar.css', 'appbar.js', 'manifest.webmanifest', 'data/portraits.json', 'data/charbooks.json', 'fonts/markazi.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png'];
self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, {cache: 'no-cache'})).catch(() => null)))));
});
/* characters.json (٤ ميجا) بقى بره التثبيت: بيتنزّل في الخلفية بعد فتح الصفحة، ولو التطبيق طلبه قبل كده
   بيجي من الشبكة ويتخزن في نفس الـfetch handler. */
async function fillBig() {
  const c = await caches.open(CACHE);
  try {
    const hit = await c.match('data/characters.json', { ignoreSearch: true });
    if (hit) return;
    const r = await fetch(new Request('data/characters.json'));
    if (r && r.ok) await c.put('data/characters.json', r.clone());
  } catch (err) { }
}
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bcx-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    await new Promise(r => setTimeout(r, 8000));
    await fillBig();
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
const NET_FIRST = /\/(app\.js|style\.css)$/;
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  // The split apps (men/, women/) have their own workers and caches: never intercept them.
  if (/^\/bible-characters\/(men|women)(\/|$)/.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (NET_FIRST.test(u.pathname)) {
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
