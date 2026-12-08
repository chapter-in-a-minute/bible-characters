// Service worker: القشرة بتتثبت، وcharacters.json (٤ ميجا) بيتنزّل في الخلفية بعد الفتح.
const BUILD = '6a1b2c3d50';
const CACHE = 'bcx-' + BUILD;
const PREV = ['bcx-6a1b2c3d4f', 'bcx-6a1b2c3d4e']; /* نسختين لورا للصفحات المفتوحة */
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'appbar.css', 'appbar.js', 'manifest.webmanifest', 'data/portraits.json', 'data/charbooks.json', 'fonts/markazi.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png', '/boot-guard.js'];
const BIG = 'data/characters.json';

const OFFLINE_HTML = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>التطبيق ما فتحش</title><body style="margin:0;background:#f5efe3;color:#2b2118;font-family:system-ui,-apple-system,Tahoma,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100dvh;padding:24px"><div style="max-width:420px;text-align:center;background:#fff;border:1px solid #e2d6c3;border-radius:16px;padding:22px 18px"><div style="font-size:1.05rem;font-weight:700;margin-bottom:8px">التطبيق ما فتحش صح</div><p style="margin:0 0 16px;font-size:.9rem;line-height:1.7;color:#6b5d4d">دوس «حدّث» وهيتنضّف الكاش ويتحمّل من جديد.</p><button onclick="fix()" style="font:inherit;font-weight:700;padding:12px 28px;border:0;border-radius:12px;background:#0e3440;color:#fff">حدّث</button></div><script>function fix(){var j=[];try{j.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister()}))}))}catch(e){}try{j.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}))}catch(e){}Promise.all(j).then(function(){location.reload()},function(){location.reload()})}<\/script>';
const offline = () => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

async function shellOf(c) {
  return (await c.match('index.html', { ignoreSearch: true })) || (await c.match('./', { ignoreSearch: true })) || null;
}
async function fromCaches(req) {
  for (const name of [CACHE].concat(PREV)) {
    try { const c = await caches.open(name); const h = await c.match(req, { ignoreSearch: true }); if (h) return h; } catch (e) { }
  }
  return null;
}
async function fillBig() {
  const c = await caches.open(CACHE);
  try {
    if (await c.match(BIG, { ignoreSearch: true })) return;
    const r = await fetch(new Request(BIG));
    if (r && r.ok) await c.put(BIG, r.clone());
  } catch (e) { }
}
async function navigation(req) {
  const c = await caches.open(CACHE);
  const net = fetch(req, { cache: 'reload' }).then(r => { if (r && r.ok) c.put('index.html', r.clone()).catch(() => { }); return r; }).catch(() => null);
  const winner = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 3000))]);
  if (winner && winner.ok) return winner;
  const cached = await shellOf(c);
  if (cached) return cached;
  if (winner) return winner;
  return offline();
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'no-cache' })).catch(() => 0)));
    if (!(await shellOf(c))) throw new Error('shell incomplete');
    await self.skipWaiting();
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bcx-') && k !== CACHE && PREV.indexOf(k) < 0) await caches.delete(k);
    await self.clients.claim();
    await new Promise(r => setTimeout(r, 8000));
    await fillBig();
  })());
});
const NET_FIRST = /\/(app\.js|style\.css)$/;
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  // The split apps (men/, women/) have their own workers and caches: never intercept them.
  if (/^\/bible-characters\/(men|women)(\/|$)/.test(u.pathname)) return;
  if (r.mode === 'navigate') { e.respondWith(navigation(r)); return; }
  e.respondWith((async () => {
    if (NET_FIRST.test(u.pathname)) {
      try { const res = await fetch(r, { cache: 'no-cache' }); if (res && res.ok) { caches.open(CACHE).then(c => c.put(r, res.clone())).catch(() => { }); return res; } } catch (_) { }
      const h1 = await fromCaches(r);
      if (h1) return h1;
      return offline();
    }
    const hit = await fromCaches(r);
    if (hit) return hit;
    try {
      const res = await fetch(r);
      if (res && res.ok && res.type === 'basic') caches.open(CACHE).then(c => c.put(r, res.clone())).catch(() => { });
      return res;
    } catch (_) { return offline(); }
  })());
});
