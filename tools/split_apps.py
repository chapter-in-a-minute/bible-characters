#!/usr/bin/env python3
"""Regenerate the two split apps (men/, women/) from data/men.json, data/women.json.
Run after tools/build.py. Writes index.html, manifest.webmanifest and sw.js for each,
with a fresh BUILD and a precache list covering only that set's portraits.
"""
import json, os, secrets, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, *p)
APPS = [
    ('men', 'رجال الكتاب', 'رجال', 'دليل تفاعلي لرجال الكتاب: بحث فوري، سيرة كل شخصية، ومراجعها. يعمل بدون إنترنت.', 'bcm-'),
    ('women', 'نساء الكتاب', 'نساء', 'دليل تفاعلي لنساء الكتاب: بحث فوري، سيرة كل شخصية، ومراجعها. يعمل بدون إنترنت.', 'bcw-'),
]

HTML = """<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0e3440">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/favicon-16.png" sizes="16x16">
<link rel="icon" href="icons/favicon-32.png" sizes="32x32">
<link rel="icon" href="icons/favicon-48.png" sizes="48x48">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png" sizes="180x180">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="{title}">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="stylesheet" href="../style.css?v={v}">
</head>
<body>
<div id="app" aria-live="polite"></div>
<noscript>يحتاج التطبيق إلى تفعيل جافاسكربت.</noscript>
<script>window.BC = {{ title: '{title}', key: '{key}', data: '../data/{key}.json?v={v}', lite: '../data/{key}-lite.json?v={v}', portraits: '../data/portraits.json?v={v}', charbooks: '../data/charbooks.json?v={v}', bible: '../data/bible/', chars: '../data/k/{key}/{v}/', nchunks: {nch}, img: '../' }};</script>
<script>
/* إصلاح ذاتي: إن لم يظهر التطبيق (نسخة قديمة محفوظة أو بيانات لم تُحمّل) نمسح الكاش والعامل ونعيد التحميل مرة واحدة. */
(function(){{var tried=false;try{{tried=!!sessionStorage.getItem('bc-recover');}}catch(e){{}}
setTimeout(function(){{
  var a=document.getElementById('app');if(!a)return;
  var t=a.textContent||'';
  var ok=a.children.length>0&&t.indexOf('تعذّر')<0&&t.indexOf('جارٍ التحميل')<0;
  if(ok||tried)return;
  try{{sessionStorage.setItem('bc-recover','1');}}catch(e){{}}
  a.innerHTML='<div class="empty">جارٍ إصلاح النسخة المحفوظة…</div>';
  (async function(){{
    try{{var rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(function(r){{return r.unregister();}}));}}catch(e){{}}
    try{{var ks=await caches.keys();await Promise.all(ks.map(function(k){{return caches.delete(k);}}));}}catch(e){{}}
    location.reload();
  }})();
}},20000);}})();
</script>
<script src="../app.js?v={v}" defer></script>
</body>
</html>
"""

MANIFEST = """{{
  "name": "{title}",
  "short_name": "{short}",
  "description": "{desc}",
  "lang": "ar",
  "dir": "rtl",
  "start_url": "./",
  "scope": "./",
  "id": "./",
  "display": "standalone",
  "orientation": "any",
  "background_color": "#f6f1e7",
  "theme_color": "#0e3440",
  "icons": [
    {{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"}},
    {{"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}},
    {{"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}}
  ]
}}
"""

SW = """// Service worker: يخزّن التطبيق كله عند أول فتح ليعمل بدون إنترنت.
const BUILD = '{build}';
const CACHE = '{prefix}' + BUILD;
const FILES = {files};
const NET_FIRST = /\\/(app\\.js|style\\.css|data\\/({key}(-lite)?\\.json|portraits\\.json|charbooks\\.json))$/;
self.addEventListener('install', e => {{ self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f =>
    c.add(new Request(f, {{cache: 'reload'}})).catch(() => null)))));
}});
self.addEventListener('activate', e => {{
  e.waitUntil((async () => {{
    for (const k of await caches.keys()) if (k.startsWith('{prefix}') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  }})());
}});
self.addEventListener('message', e => {{ if (e.data === 'skip') self.skipWaiting(); }});
self.addEventListener('fetch', e => {{
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {{
    const c = await caches.open(CACHE);
    if (NET_FIRST.test(new URL(r.url).pathname)) {{
      try {{ const res = await fetch(r, {{cache: 'no-cache'}}); if (res && res.ok) {{ c.put(r, res.clone()); return res; }} }} catch (_) {{}}
      const h1 = await c.match(r, {{ignoreSearch: true}});
      if (h1) return h1;
      return (r.mode === 'navigate' && await c.match('index.html')) || Response.error();
    }}
    const hit = await c.match(r, {{ignoreSearch: true}});
    if (hit) return hit;
    try {{ const res = await fetch(r); if (res && res.ok && res.type === 'basic') c.put(r, res.clone()); return res; }}
    catch (_) {{ return (r.mode === 'navigate' && await c.match('index.html')) || Response.error(); }}
  }})());
}});
"""


def main():
    portraits = json.load(open(D('data', 'portraits.json'), encoding='utf-8'))
    for key, title, short, desc, prefix in APPS:
        data = json.load(open(D('data', key + '.json'), encoding='utf-8'))
        LITE = ('id', 'name', 'testament', 'era', 'books', 'related', 'aliases', 'gender')
        lite = {'build': data.get('build'), 'eras': data['eras'], 'characters': [{k: c[k] for k in LITE if k in c} for c in data['characters']]}
        json.dump(lite, open(D('data', key + '-lite.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        folder = D(key)
        os.makedirs(folder, exist_ok=True)
        build = 'p' + secrets.token_hex(6)
        # per-character files (open one person) and 20-person chunks (idle background fetch for search)
        kd = D('data', 'k', key)
        shutil.rmtree(kd, ignore_errors=True)
        cd = os.path.join(kd, build); os.makedirs(cd)
        dump = lambda path, o: json.dump(o, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        chars = data['characters']
        for c in chars: dump(os.path.join(cd, c['id'] + '.json'), c)
        nch = 0
        for i in range(0, len(chars), 20):
            dump(os.path.join(cd, 'chunk%d.json' % nch), chars[i:i + 20]); nch += 1
        open(os.path.join(folder, 'index.html'), 'w', encoding='utf-8').write(
            HTML.format(title=title, desc=desc, key=key, v=build, nch=nch))
        open(os.path.join(folder, 'manifest.webmanifest'), 'w', encoding='utf-8').write(
            MANIFEST.format(title=title, short=short, desc=desc))
        files = ['./', 'index.html', 'manifest.webmanifest',
                 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
                 'icons/apple-touch-icon.png', 'icons/favicon-16.png', 'icons/favicon-32.png',
                 'icons/favicon-48.png',
                 '../style.css?v=%s' % build, '../app.js?v=%s' % build,
                 '../data/%s-lite.json' % key, '../data/portraits.json', '../data/charbooks.json',
                 '../fonts/naskh.woff', '../fonts/kufi.woff']
        imgs = ['../img/%s.jpg' % c['id'] for c in data['characters'] if c['id'] in portraits]
        open(os.path.join(folder, 'sw.js'), 'w', encoding='utf-8').write(
            SW.format(build=build, prefix=prefix, key=key, files=json.dumps(files, ensure_ascii=False).replace('"', "'")))
        print('%s: %d cards, %d images, BUILD %s' % (key, len(data['characters']), len(imgs), build))


if __name__ == '__main__':
    main()
