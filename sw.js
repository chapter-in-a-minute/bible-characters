/* ═══════════════════════════════════════════════════════════════════
   shield v1 — طبقة الحماية والفصل المشتركة لكل service workers
   تتكتب أول الملف قبل أي كود تاني. وظيفتها ٤ حاجات:
   1) ممنوع أي SW يمسح كاش مش بتاعه (حتى لو الكود بتاعه غلط).
   2) ممنوع skipWaiting قبل ما التثبيت (تخزين القشرة) يخلص.
   3) الـSW بيتعامل مع طلبات نطاقه هو بس + تبعياته المسجّلة، ومش بيرجّع
      خطأ شبكة أبدًا للصفحة (لازم Response حقيقي دايمًا).
   4) أي صفحة HTML بتخرج من الـSW بتاخد هيدرز أمان (CSP وغيره).
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var APP = 'bible-characters';
  var PREFIXES = ["bcx-", "bcm-", "bcw-", "bc-"];
  var SCOPE_PATH = '/bible-characters/';
  var DEPS = ["/boot-guard.js"];
  var EXCLUDE = [];

  var CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob: data:; connect-src 'self' blob: data:; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'";
  var SEC = {
    'Content-Security-Policy': CSP,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'geolocation=(), camera=(), microphone=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin'
  };

  var OFFLINE_HTML = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>التطبيق ما فتحش</title><body style="margin:0;background:#f5efe3;color:#2b2118;font-family:system-ui,-apple-system,Tahoma,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100dvh;padding:24px"><div style="max-width:420px;text-align:center;background:#fff;border:1px solid #e2d6c3;border-radius:16px;padding:22px 18px"><div style="font-size:1.05rem;font-weight:700;margin-bottom:8px">التطبيق ما فتحش صح</div><p style="margin:0 0 16px;font-size:.9rem;line-height:1.7;color:#6b5d4d">جرّب تفتحه تاني بعد شوية. لو المشكلة فضلت، افتح التطبيق من النت مرة واحدة.</p></div></body></html>';

  function isOwn(name) {
    var n = String(name);
    for (var i = 0; i < PREFIXES.length; i++) if (n.indexOf(PREFIXES[i]) === 0) return true;
    return false;
  }
  function inScope(path) {
    if (path.indexOf(SCOPE_PATH) === 0) return true;
    for (var i = 0; i < DEPS.length; i++) if (path.indexOf(DEPS[i]) === 0) return true;
    return false;
  }
  function excluded(path) {
    for (var i = 0; i < EXCLUDE.length; i++) if (path.indexOf(EXCLUDE[i]) === 0) return true;
    return false;
  }

  /* (١) قفل المسح: أي كاش مش بتاع التطبيق ده مرفوض، والكود مايعرفش يمسحه */
  try {
    var _del = CacheStorage.prototype.delete;
    CacheStorage.prototype.delete = function (name) {
      if (!isOwn(name)) {
        try { console.warn('[shield:' + APP + '] blocked foreign cache delete: ' + name); } catch (e) { }
        return Promise.resolve(false);
      }
      return _del.call(this, name);
    };
  } catch (e) { }

  /* (٣-أ) شبكة أمان لنتيجة الطلب: مفيش Response.error ولا undefined للصفحة */
  function offlinePage() {
    return new Response(OFFLINE_HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  function failResponse(req) {
    if (req && req.mode === 'navigate') return offlinePage();
    return new Response('', { status: 504, statusText: 'offline' });
  }
  function withHeaders(res) {
    try {
      var ct = (res.headers.get('Content-Type') || '');
      if (ct.indexOf('text/html') === -1) return res;
      var h = new Headers(res.headers);
      /* الجسم هنا مفكوك بالفعل، فلازم نشيل هيدرز الضغط/الطول وإلا المتصفح يحاول يفكّه تاني */
      h.delete('Content-Encoding'); h.delete('Content-Length'); h.delete('Transfer-Encoding');
      for (var k in SEC) h.set(k, SEC[k]);
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    } catch (e) { return res; }
  }
  function harden(req, p) {
    return Promise.resolve(p).then(function (res) {
      if (!res || typeof res !== 'object' || !('headers' in res) || res.status === 0 || res.type === 'error') {
        return failResponse(req);
      }
      return withHeaders(res);
    }, function () { return failResponse(req); });
  }

  var _add = self.addEventListener.bind(self);
  var _skip = self.skipWaiting ? self.skipWaiting.bind(self) : null;
  var readyResolve;
  var ready = new Promise(function (r) { readyResolve = r; });
  setTimeout(function () { try { readyResolve(); } catch (e) { } }, 20000);

  /* (٢) skipWaiting محكوم بقاعدتين:
     - مايتنفذش قبل ما التثبيت (تخزين القشرة) يخلص.
     - لو فيه نسخة قديمة شغالة (تحديث)، مايتنفّذش لوحده: بيستنى رسالة 'skip'
       من الصفحة (زرار «حدّث الآن»). أول تثبيت أصلًا بيتفعّل عادي.
     وبكده النسخة الجديدة تفضل «مستنية» والكاش القديم مايتمسحش، والزرار يضوي. */
  var skipRequested = false;
  var hadController = false;
  try { hadController = !!(self.registration && self.registration.active); } catch (e) { }
  _add('message', function (ev) {
    try {
      var d = ev && ev.data;
      if (d === 'skip' || (d && typeof d === 'object' && d.type === 'SKIP_WAITING')) skipRequested = true;
    } catch (e) { }
  });
  if (_skip) {
    self.skipWaiting = function () {
      ready.then(function () {
        if (!skipRequested && hadController) return; /* استنى دورك */
        try { _skip(); } catch (e) { }
      });
      return Promise.resolve();
    };
  }

  self.addEventListener = function (type, fn, opts) {
    if (typeof fn !== 'function') return _add(type, fn, opts);

    if (type === 'install') {
      return _add(type, function (ev) {
        var waits = [];
        var _w = ev.waitUntil.bind(ev);
        ev.waitUntil = function (p) { waits.push(Promise.resolve(p)); return _w(p); };
        try { fn(ev); } catch (e) { try { console.error('[shield] install error', e); } catch (e2) { } }
        Promise.all(waits).then(function () { readyResolve(); }, function () { readyResolve(); });
      }, opts);
    }

    if (type !== 'fetch') return _add(type, fn, opts);

    return _add(type, function (ev) {
      var req = ev.request;
      if (!req || req.method !== 'GET') return;
      var url;
      try { url = new URL(req.url); } catch (e) { return; }
      if (url.origin !== self.location.origin) return;      /* مش أصلنا */
      if (!inScope(url.pathname)) return;                    /* مش نطاقنا */
      if (excluded(url.pathname)) return;                    /* تطبيق تاني على نفس الأصل */
      var _resp = ev.respondWith.bind(ev);
      ev.respondWith = function (p) { _resp(harden(req, p)); };
      try { fn(ev); } catch (e) {
        try { console.error('[shield] fetch error', e); } catch (e2) { }
        _resp(Promise.resolve(failResponse(req)));
      }
    }, opts);
  };
})();

/* ===== كود التطبيق الأصلي كما هو ===== */
// Service worker: القشرة بتتثبت، وcharacters.json (٤ ميجا) بيتنزّل في الخلفية بعد الفتح.
const BUILD = 'bcx-6d6b86a8e2-tpl36ae54';
const CACHE = 'bcx-' + BUILD;
const PREV = ['bcx-c4063c5946-tpl36ae53', 'bcx-c4063c5946-tpl36ae52', 'bcx-bc8282501e-tpl36ae51', 'bcx-c1ed7e9fae-tpl28e8', 'bcx-09ebab4b7e-tpl28e8', 'bcx-09ebab4b7e', 'bcx-dfdc07e84f', 'bcx-bba2d934f9', 'bcx-2c1d8e0a4e', 'bcx-cc22d261ae', 'bcx-f24cf7f28e', 'bcx-0076d45276', 'bcx-b407ff4fd2', 'bcx-a677b25166', 'bcx-57a5bfcf8e-rb1', 'bcx-e9811c8f9c', 'bcx-d36a25f192', 'bcx-23a27ab3b6', 'bcx-10792580a0', 'bcx-afd2d26560', 'bcx-c4f81d67be', 'bcx-3d9eb87eb2', 'bcx-a8481a38a7', 'bcx-93dce1ffa9', 'bcx-3929d5e78b', 'bcx-b766a8a033', 'bcx-0eddda24b2', 'bcx-9d02f7ae41']; /* نسختين لورا للصفحات المفتوحة */
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'appbar.css', 'appbar.js', 'manifest.webmanifest', 'data/portraits.json', 'data/charbooks.json', 'data/characters-lite.json', 'data/kin.json', 'fonts/markazi.woff2', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png', '/boot-guard.js', '/update-pill.js'];

const OFFLINE_HTML = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>التطبيق ما فتحش</title><body style="margin:0;background:#f5efe3;color:#2b2118;font-family:system-ui,-apple-system,Tahoma,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100dvh;padding:24px"><div style="max-width:420px;text-align:center;background:#fff;border:1px solid #e2d6c3;border-radius:16px;padding:22px 18px"><div style="font-size:1.05rem;font-weight:700;margin-bottom:8px">التطبيق ما فتحش صح</div><p style="margin:0 0 16px;font-size:.9rem;line-height:1.7;color:#6b5d4d">دوس «حدّث» وهيتنضّف الكاش ويتحمّل من جديد.</p><button onclick="fix()" style="font:inherit;font-weight:700;padding:12px 28px;border:0;border-radius:12px;background:#0e3440;color:#fff">حدّث</button></div><script>function fix(){var j=[],B="/bible-characters/",P=["bcx-", "bcm-", "bcw-", "bc-"];try{j.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.filter(function(r){try{return new URL(r.scope).pathname===B}catch(e){return false}}).map(function(r){return r.unregister()}))}))}catch(e){}try{j.push(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return P.some(function(p){return k.indexOf(p)===0})}).map(function(k){return caches.delete(k)}))}))}catch(e){}Promise.all(j).then(function(){location.reload()},function(){location.reload()})}</script>';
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
