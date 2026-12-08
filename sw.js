// Service worker: القشرة بتتثبت، وcharacters.json (٤ ميجا) بيتنزّل في الخلفية بعد الفتح.
const BUILD = '9d02f7ae41';
const CACHE = 'bcx-' + BUILD;
const PREV = ['bcx-6a1b2c3d50', 'bcx-6a1b2c3d4f']; /* نسختين لورا للصفحات المفتوحة */
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'appbar.css', 'appbar.js', 'manifest.webmanifest', 'data/portraits.json', 'data/charbooks.json', 'data/characters-lite.json', 'fonts/markazi.woff2', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', '/boot-guard.js'];

const OFFLINE_HTML = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>التطبيق ما فتحش</title><body style="margin:0;background:#f5efe3;color:#2b2118;font-family:system-ui,-apple-system,Tahoma,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100dvh;padding:24px"><div style="max-width:420px;text-align:center;background:#fff;border:1px solid #e2d6c3;border-radius:16px;padding:22px 18px"><div style="font-size:1.05rem;font-weight:700;margin-bottom:8px">التطبيق ما فتحش صح</div><p style="margin:0 0 16px;font-size:.9rem;line-height:1.7;color:#6b5d4d">دوس «حدّث» وهيتنضّف الكاش ويتحمّل من جديد.</p><button onclick="fix()" style="font:inherit;font-weight:700;padding:12px 28px;border:0;border-radius:12px;background:#0e3440;color:#fff">حدّث</button></div><script>function fix(){var j=[],B="/bible-characters/",P=["bcx-"];try{j.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.filter(function(r){return new URL(r.scope).pathname===B}).map(function(r){return r.unregister()}))}))}catch(e){}try{j.push(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return P.some(function(p){return k.indexOf(p)===0})}).map(function(k){return caches.delete(k)}))}))}catch(e){}Promise.all(j).then(function(){location.reload()},function(){location.reload()})}<\/script>';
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
async function navigation(req) {
  const c = await caches.open(CACHE);
  /* القشرة المحفوظة تظهر فورًا، والتحديث بيوصل في الخلفية للفتحة الجاية.
     قبل كده كان فيه سباق ٣ ثواني مع الشبكة = تأخير ثابت على أي نت ضعيف. */
  const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r && r.ok) c.put('index.html', r.clone()).catch(() => { }); return r; }).catch(() => null);
  const cached = await shellOf(c);
  if (cached) { net; return cached; }
  const res = await net;
  return (res && res.ok) ? res : offline();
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
  })());
});
const SWR = /\/(app\.js|style\.css)$/;   /* نسخة الـHTML بتغيّر ?v= فالمفتاح بيتغير مع كل تحديث */

/* إصلاح ذاتي للقشرة: iOS بيمسح الكاش من غير ما يمسح الـSW. لو التنقل لقى القشرة ناقصة،
   بنعيد تعبئتها مرة واحدة. العلامة بتتحفظ في كاش منفصل (sw-heal) وبتتشال بعد النجاح،
   فمفيش تكرار في كل تنقل — ولو الكاش اتمسح تاني، العلامة بتكون اتمسحت معاه فيشتغل تاني. */
let healing = false;
async function healShell() {
  if (healing) return;
  healing = true;
  try {
    const c = await caches.open(CACHE);
    const has = (await c.match('index.html', { ignoreSearch: true })) || (await c.match('./', { ignoreSearch: true }));
    if (has) return;
    const fc = await caches.open('sw-heal');
    const flag = 'bcx-9d02f7ae41';
    const prev = await fc.match(flag);
    const last = prev ? +(await prev.text() || 0) : 0;
    if (last && Date.now() - last < 6 * 3600e3) return;
    await fc.put(flag, new Response(String(Date.now())));
    try {
      const c2 = await caches.open(CACHE);
      await Promise.all(FILES.map(u => c2.add(new Request(u, { cache: 'no-cache' })).catch(() => 0)));
    } catch (e) { }
  } catch (e) { } finally { healing = false; }
}

self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  // The split apps (men/, women/) have their own workers and caches: never intercept them.
  if (/^\/bible-characters\/(men|women)(\/|$)/.test(u.pathname)) return;
  if (r.mode === 'navigate') { healShell(); e.respondWith(navigation(r)); return; }
  e.respondWith((async () => {
    if (SWR.test(u.pathname)) {
      const h0 = await fromCaches(r);
      const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res && res.ok) caches.open(CACHE).then(c => c.put(r, res.clone())).catch(() => { }); return res; }).catch(() => null);
      if (h0) { net; return h0; }
      const res = await net;
      return res || offline();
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
