// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = 'pf54eba786389';
const CACHE = 'bcm-' + BUILD;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png', '../style.css?v=pf54eba786389', '../app.js?v=pf54eba786389', '../data/men.json', '../data/portraits.json', '../data/charbooks.json', '../fonts/naskh.woff', '../fonts/kufi.woff', '../img/c001.jpg', '../img/c002.jpg', '../img/c003.jpg', '../img/c167.jpg', '../img/c004.jpg', '../img/c005.jpg', '../img/c006.jpg', '../img/c007.jpg', '../img/c008.jpg', '../img/c009.jpg', '../img/c178.jpg', '../img/c179.jpg', '../img/c180.jpg', '../img/c010.jpg', '../img/c011.jpg', '../img/c012.jpg', '../img/c013.jpg', '../img/c014.jpg', '../img/c185.jpg', '../img/c015.jpg', '../img/c181.jpg', '../img/c016.jpg', '../img/c017.jpg', '../img/c018.jpg', '../img/c019.jpg', '../img/c020.jpg', '../img/c021.jpg', '../img/c022.jpg', '../img/c023.jpg', '../img/c026.jpg', '../img/c027.jpg', '../img/c029.jpg', '../img/c030.jpg', '../img/c031.jpg', '../img/c032.jpg', '../img/c033.jpg', '../img/c034.jpg', '../img/c035.jpg', '../img/c036.jpg', '../img/c037.jpg', '../img/c038.jpg', '../img/c039.jpg', '../img/c040.jpg', '../img/c041.jpg', '../img/c042.jpg', '../img/c043.jpg', '../img/c044.jpg', '../img/c047.jpg', '../img/c048.jpg', '../img/c050.jpg', '../img/c051.jpg', '../img/c052.jpg', '../img/c053.jpg', '../img/c054.jpg', '../img/c055.jpg', '../img/c056.jpg', '../img/c057.jpg', '../img/c058.jpg', '../img/c059.jpg', '../img/c061.jpg', '../img/c062.jpg', '../img/c063.jpg', '../img/c064.jpg', '../img/c065.jpg', '../img/c183.jpg', '../img/c184.jpg', '../img/c066.jpg', '../img/c067.jpg', '../img/c068.jpg', '../img/c069.jpg', '../img/c070.jpg', '../img/c071.jpg', '../img/c072.jpg', '../img/c073.jpg', '../img/c074.jpg', '../img/c075.jpg', '../img/c076.jpg', '../img/c077.jpg', '../img/c078.jpg', '../img/c090.jpg', '../img/c093.jpg', '../img/c094.jpg', '../img/c098.jpg', '../img/c099.jpg', '../img/c100.jpg', '../img/c170.jpg', '../img/c171.jpg', '../img/c172.jpg', '../img/c173.jpg', '../img/c174.jpg', '../img/c175.jpg', '../img/c176.jpg', '../img/c177.jpg', '../img/c101.jpg', '../img/c168.jpg', '../img/c102.jpg', '../img/c103.jpg', '../img/c186.jpg', '../img/c104.jpg', '../img/c105.jpg', '../img/c106.jpg', '../img/c107.jpg', '../img/c108.jpg', '../img/c187.jpg', '../img/c109.jpg', '../img/c111.jpg', '../img/c112.jpg', '../img/c113.jpg', '../img/c114.jpg', '../img/c115.jpg', '../img/c116.jpg', '../img/c117.jpg', '../img/c118.jpg', '../img/c120.jpg', '../img/c121.jpg', '../img/c122.jpg', '../img/c123.jpg', '../img/c124.jpg', '../img/c125.jpg', '../img/c126.jpg', '../img/c128.jpg', '../img/c129.jpg', '../img/c130.jpg', '../img/c131.jpg', '../img/c132.jpg', '../img/c133.jpg', '../img/c134.jpg', '../img/c135.jpg', '../img/c136.jpg', '../img/c137.jpg', '../img/c139.jpg', '../img/c140.jpg', '../img/c141.jpg', '../img/c142.jpg', '../img/c143.jpg', '../img/c182.jpg', '../img/c144.jpg', '../img/c145.jpg', '../img/c147.jpg', '../img/c148.jpg', '../img/c149.jpg', '../img/c150.jpg', '../img/c151.jpg', '../img/c152.jpg', '../img/c153.jpg', '../img/c154.jpg', '../img/c155.jpg', '../img/c156.jpg', '../img/c157.jpg', '../img/c158.jpg', '../img/c159.jpg', '../img/c160.jpg', '../img/c161.jpg', '../img/c162.jpg', '../img/c163.jpg', '../img/c164.jpg', '../img/c165.jpg', '../img/c166.jpg'];
self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bcm-') && k !== CACHE) await caches.delete(k);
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
