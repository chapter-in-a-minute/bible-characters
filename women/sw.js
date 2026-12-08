// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = 'tpl28c1';
const CACHE = 'bcw-' + BUILD;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', '../style.css?v=tpl28c0', '../app.js?v=tpl28c1', '../data/women-lite.json', '../data/portraits.json', '../data/charbooks.json', '../fonts/markazi.woff2'];
const SWR = /\/(app\.js|style\.css|data\/(women-lite|portraits|charbooks)\.json)$/;
const OFFLINE_HTML = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>التطبيق ما فتحش</title><body style="margin:0;background:#f5efe3;color:#2b2118;font-family:system-ui,-apple-system,Tahoma,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100dvh;padding:24px"><div style="max-width:420px;text-align:center;background:#fff;border:1px solid #e2d6c3;border-radius:16px;padding:22px 18px"><div style="font-size:1.05rem;font-weight:700;margin-bottom:8px">التطبيق ما فتحش صح</div><p style="margin:0 0 16px;font-size:.9rem;line-height:1.7;color:#6b5d4d">دوس «حدّث» وهيتنضّف الكاش ويتحمّل من جديد.</p><button onclick="fix()" style="font:inherit;font-weight:700;padding:12px 28px;border:0;border-radius:12px;background:#0e3440;color:#fff">حدّث</button></div><script>function fix(){var j=[],B="/bible-characters/women/",P=["bcw-"];try{j.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.filter(function(r){return new URL(r.scope).pathname===B}).map(function(r){return r.unregister()}))}))}catch(e){}try{j.push(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return P.some(function(p){return k.indexOf(p)===0})}).map(function(k){return caches.delete(k)}))}))}catch(e){}Promise.all(j).then(function(){location.reload()},function(){location.reload()})}<\/script>';
const offline = () => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

async function shellOf(c) {
  return (await c.match('index.html', { ignoreSearch: true })) || (await c.match('./', { ignoreSearch: true })) || null;
}
async function precache() {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'no-cache' })).catch(() => null)));
}
/* إصلاح ذاتي: لو الكاش اتمسح (iOS)، نعيد التعبئة مرة واحدة، ومش أكتر من محاولة كل ٦ ساعات لنفس النسخة. */
let healing = false;
async function healShell() {
  if (healing) return;
  healing = true;
  try {
    const c = await caches.open(CACHE);
    if (await shellOf(c)) return;
    const fc = await caches.open('sw-heal');
    const flag = 'bcw-tpl28c1';
    const prev = await fc.match(flag);
    const last = prev ? +(await prev.text() || 0) : 0;
    if (last && Date.now() - last < 6 * 3600e3) return;
    await fc.put(flag, new Response(String(Date.now())));
    await precache();
  } catch (e) { } finally { healing = false; }
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await precache();
    if (!(await shellOf(await caches.open(CACHE)))) throw new Error('shell incomplete');
    await self.skipWaiting();
  })());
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
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (r.mode === 'navigate') {
      healShell();
      /* القشرة المحفوظة تظهر فورًا، والتحديث في الخلفية للفتحة الجاية */
      const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put('index.html', res.clone()).catch(() => { }); return res; }).catch(() => null);
      const hit = await shellOf(c);
      if (hit) { net; return hit; }
      const res = await net;
      return (res && res.ok) ? res : offline();
    }
    if (SWR.test(u.pathname)) {
      const hit = await c.match(r, { ignoreSearch: true });
      const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put(r, res.clone()).catch(() => { }); return res; }).catch(() => null);
      if (hit) { net; return hit; }
      const res = await net;
      return res || offline();
    }
    const hit = await c.match(r, { ignoreSearch: true });
    if (hit) return hit;
    try { const res = await fetch(r); if (res && res.ok && res.type === 'basic') c.put(r, res.clone()); return res; }
    catch (_) { return offline(); }
  })());
});
