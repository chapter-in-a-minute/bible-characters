(() => {
'use strict';
const $app = document.getElementById('app');
const store = {
  get(k, d) { try { const v = localStorage.getItem('bcx.' + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('bcx.' + k, JSON.stringify(v)); } catch (_) {} }
};
let DATA = null, BY = {}, ERA = {}, DOCS = [];
let fav = new Set(store.get('fav', [])), read = new Set(store.get('read', []));
let zoom = store.get('zoom', 1), theme = store.get('theme', 'auto');
let filter = 'all', query = '', swReady = false;

const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/\d/g, d => AR[d]);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = s => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();

function applyPrefs() {
  const r = document.documentElement;
  r.style.setProperty('--z', zoom);
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  r.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#0a2530' : '#0e3440';
}
const HUES = [[/فجر|البدايات/, 168], [/الآباء|إبراهيم|يعقوب/, 38], [/القضاة|الخروج|الدخول|البرية/, 14], [/ملوك|داود|صموئيل|المملكة/, 272], [/السبي|الرجوع/, 332], [/الأنبياء/, 214], [/نساء/, 346], [/أيوب/, 190], [/القانونية/, 84], [/البشارة|المسيح|الميلاد/, 352], [/الرسل|الكنيسة|العهد الجديد/, 24]];
const hue = id => { const t = (ERA[id] || {}).title || ''; for (const [re, h] of HUES) if (re.test(t)) return h; return 205; };
const initial = n => { const s = String(n).replace(/^ال/, '').replace(/^[^\u0621-\u064A]+/, ''); return s ? s[0] : '؟'; };
const av = c => `<span class="av" aria-hidden="true">${esc(initial(c.name))}</span>`;

async function load() {
  const r = await fetch('data/characters.json');
  DATA = await r.json();
  DATA.characters.forEach((c, i) => { c.n = i; BY[c.id] = c; });
  DATA.eras.forEach(e => ERA[e.id] = e);
  DOCS = DATA.characters.map(c => ({
    c,
    name: norm(c.name), alias: norm((c.aliases || []).join(' ')), books: norm(c.books),
    facts: norm((c.facts || []).map(f => f.join(' ')).join(' ')),
    events: norm((c.events || []).join(' ')),
    paras: norm((c.paras || []).join(' ')), lesson: norm(c.lesson),
    extra: norm((c.sections || []).map(s => [s.title].concat(s.items || s.paras || []).join(' ')).join(' ')),
    era: norm((ERA[c.era] || {}).title)
  }));
}

function search(q) {
  const toks = norm(q).split(/\s+/).filter(Boolean);
  if (!toks.length) return [];
  const out = [];
  for (const d of DOCS) {
    let score = 0, ok = true;
    for (const t of toks) {
      let s = 0;
      if (d.name.startsWith(t)) s = 130; else if (d.name.includes(t)) s = 100;
      else if (d.alias.includes(t)) s = 80;
      else if (d.books.includes(t)) s = 40;
      else if (d.era.includes(t)) s = 30;
      else if (d.facts.includes(t)) s = 25;
      else if (d.events.includes(t)) s = 14;
      else if (d.lesson.includes(t)) s = 8;
      else if (d.paras.includes(t)) s = 6;
      else if (d.extra.includes(t)) s = 4;
      if (!s) { ok = false; break; }
      score += s;
    }
    if (ok) out.push({c: d.c, score});
  }
  return out.sort((a, b) => b.score - a.score || a.c.n - b.c.n);
}
function tokRe(t) {
  const m = {'ا': '[اأإآ]', 'ي': '[يى]', 'ه': '[هة]'};
  return [...t].map(ch => (m[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) + '[\\u064B-\\u0652\\u0640]*').join('');
}
function hl(text, toks) {
  let h = esc(text);
  for (const t of toks) { try { h = h.replace(new RegExp('(' + tokRe(t) + ')', 'g'), '<mark>$1</mark>'); } catch (_) {} }
  return h;
}
function snippet(c, toks) {
  const pool = [].concat(c.paras || [], c.events || [], [c.lesson || ''], (c.facts || []).map(f => f[1]));
  const res = toks.map(t => new RegExp(tokRe(t)));
  for (const p of pool) {
    if (res.some(r => r.test(p))) {
      const sents = p.split(/(?<=[.؟!])\s+/);
      const s = sents.find(x => res.some(r => r.test(x))) || p;
      return s.length > 190 ? '…' + s.slice(Math.max(0, s.search(res.find(r => r.test(s))) - 60), 200 + Math.max(0, s.search(res.find(r => r.test(s))) - 60)) + '…' : s;
    }
  }
  return '';
}

/* ---------- views ---------- */
function header(withSearch) {
  return `<header class="top"><div class="wrap">
  <div class="row">
    <button class="logo" data-go="#/" aria-label="الرئيسية">شخصيات الكتاب المقدس</button>
    <button class="tbtn" data-z="-1" aria-label="تصغير الخط">أ−</button>
    <button class="tbtn" data-z="1" aria-label="تكبير الخط">أ+</button>
    <button class="tbtn" data-theme-toggle aria-label="تبديل الوضع الليلي">${document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'}</button>
  </div>
  ${withSearch ? `<div class="search${query ? ' has' : ''}">
    <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ابحث باسم أو حدث أو سفر أو معنى…" value="${esc(query)}" aria-label="بحث في كل الشخصيات">
    <button class="clr" aria-label="مسح البحث">×</button></div>` : ''}
  </div></header>`;
}
function card(c, toks) {
  const sn = toks ? snippet(c, toks) : '';
  return `<a class="card tn${read.has(c.id) ? ' read' : ''}" style="--h:${hue(c.era)}" href="#/c/${c.id}">${fav.has(c.id) ? '<span class="mk" aria-label="مفضلة">★</span>' : ''}${av(c)}
  <span class="nm">${toks ? hl(c.name, toks) : esc(c.name)}</span>
  <span class="bk">${toks ? hl(c.books, toks) : esc(c.books)}</span>${sn ? `<span class="snip">${hl(sn, toks)}</span>` : ''}</a>`;
}
function resultCard(c, toks) {
  const sn = snippet(c, toks);
  return `<a class="card tn${read.has(c.id) ? ' read' : ''}" style="--h:${hue(c.era)}" href="#/c/${c.id}">${av(c)}<span style="min-width:0"><span class="nm" style="display:block">${hl(c.name, toks)}</span>
  <span class="bk" style="display:block">${hl(c.books, toks)}</span>${sn ? `<span class="snip" style="display:block;margin-top:4px">${hl(sn, toks)}</span>` : ''}</span></a>`;
}
function passes(c) {
  if (filter === 'ot') return c.testament === 'ot';
  if (filter === 'nt') return c.testament === 'nt';
  if (filter === 'fav') return fav.has(c.id);
  if (filter === 'unread') return !read.has(c.id);
  return true;
}
function homeBody() {
  const toks = norm(query).split(/\s+/).filter(Boolean);
  if (toks.length) {
    const res = search(query).filter(r => passes(r.c));
    if (!res.length) return `<div class="empty">لا توجد نتائج لـ «${esc(query)}».<br>جرّب كلمة أقصر أو اسمًا آخر.</div>`;
    return `<p class="foot" style="margin:14px 0 10px;text-align:start">${ar(res.length)} نتيجة</p><div class="results">${res.map(r => resultCard(r.c, toks)).join('')}</div>`;
  }
  const list = DATA.characters.filter(passes);
  if (!list.length) return `<div class="empty">${filter === 'fav' ? 'لم تضف أي شخصية إلى المفضلة بعد.<br>افتح شخصية واضغط «★ مفضلة».' : 'لا توجد شخصيات هنا.'}</div>`;
  let k = 0;
  return DATA.eras.map(e => {
    const cs = list.filter(c => c.era === e.id);
    if (!cs.length) return '';
    k++;
    const nt = cs.filter(c => c.testament === 'nt').length > cs.length / 2 ? 'العهد الجديد' : 'العهد القديم';
    return `<section class="era tn" style="--h:${hue(e.id)}"><header class="eh"><span class="no">${ar(k)}</span><div><small>${nt} &nbsp;|&nbsp; ${ar(cs.length)} ${cs.length > 10 ? 'شخصية' : cs.length > 2 ? 'شخصيات' : 'شخصيتان'}</small><h2>${esc(e.title)}</h2>${e.intro ? `<p>${esc(e.intro)}</p>` : ''}</div></header><div class="grid">${cs.map(c => card(c)).join('')}</div></section>`;
  }).join('');
}
function filtersHtml() {
  const f = [['all', 'الكل'], ['ot', 'العهد القديم'], ['nt', 'العهد الجديد'], ['fav', '★ المفضلة'], ['unread', 'لم أقرأها']];
  return `<div class="filters" role="group" aria-label="تصفية">${f.map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${filter === k}">${l}</button>`).join('')}</div>`;
}
function renderHome(keepFocus) {
  const n = DATA.characters.length;
  $app.innerHTML = header(true) + `<div class="view"><section class="hero"><div class="wrap">
  <p class="kick">دليل الكتاب المقدس</p><h1>شخصيات الكتاب المقدس</h1>
  <p>سيرة كل شخصية بمراجعها: معنى الاسم، القصة، الأحداث، والدرس. ابحث في الكل فورًا، وتنقّل بين الشخصيات المرتبطة.</p>
  <div class="stats"><span class="pill">${ar(n)} شخصية</span><span class="pill">${ar(read.size)} مقروءة</span><span class="pill ok" id="offl" ${swReady ? '' : 'hidden'}>جاهز بدون إنترنت</span></div></div></section><main class="wrap">
  ${filtersHtml()}<div id="body">${homeBody()}</div>
  <p class="foot">يكبر الدليل مع استمرار البحث، وتُضاف الشخصيات الجديدة تلقائيًا عند التحديث.</p></main></div>`;
  wireCommon(); wireHome();
  if (keepFocus) { const q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
function wireHome() {
  const q = document.getElementById('q'), box = q.parentElement;
  q.addEventListener('input', () => {
    query = q.value; box.classList.toggle('has', !!query);
    document.getElementById('body').innerHTML = homeBody();
    history.replaceState(null, '', query ? '#/s/' + encodeURIComponent(query) : '#/');
  });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') q.blur(); });
  box.querySelector('.clr').onclick = () => { query = ''; q.value = ''; q.dispatchEvent(new Event('input')); q.focus(); };
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
    filter = b.dataset.f;
    document.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === filter));
    document.getElementById('body').innerHTML = homeBody();
  });
}
function renderChar(id) {
  const c = BY[id];
  if (!c) { location.hash = '#/'; return; }
  const e = ERA[c.era] || {}, list = DATA.characters.filter(x => x.era === c.era), i = list.indexOf(c);
  const prev = list[i - 1] || DATA.characters[c.n - 1], next = list[i + 1] || DATA.characters[c.n + 1];
  const rel = (c.related || []).map(r => BY[r]).filter(Boolean);
  const facts = (c.facts || []).map(f => `<div class="fact"><div class="l">${esc(f[0])}</div><div class="v">${esc(f[1])}</div></div>`).join('');
  const extra = (c.sections || []).map(s => `<section class="sec"><h2>${esc(s.title)}</h2>${(s.paras || []).map(p => `<p>${esc(p)}</p>`).join('')}${s.items ? `<ul>${s.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`).join('');
  $app.innerHTML = header(false) + `<main class="wrap tn view" style="--h:${hue(c.era)}"><div class="col">
  <a class="back" href="#/">→ كل الشخصيات</a>
  <div class="ch-hero"><span class="big" aria-hidden="true">${esc(initial(c.name))}</span><div class="era-tag">${c.testament === 'nt' ? 'العهد الجديد' : 'العهد القديم'}${e.title ? ' · ' + esc(e.title) : ''}</div><h1>${esc(c.name)}</h1><span class="scr">${esc(c.books)}</span></div>
  <div class="acts"><button class="act" id="fv" aria-pressed="${fav.has(c.id)}">${fav.has(c.id) ? '★ في المفضلة' : '☆ مفضلة'}</button>
  <button class="act" id="rd" aria-pressed="${read.has(c.id)}">${read.has(c.id) ? '✓ قرأتها' : 'علّم كمقروءة'}</button>
  ${navigator.share ? '<button class="act" id="sh">مشاركة</button>' : ''}</div>
  ${facts ? `<section class="sec"><h2>بطاقة التعريف</h2><div class="facts">${facts}</div></section>` : ''}
  ${(c.paras || []).length ? `<section class="sec"><h2>القصة</h2><div class="story">${c.paras.map(p => `<p>${esc(p)}</p>`).join('')}</div></section>` : ''}
  ${(c.events || []).length ? `<section class="sec"><h2>أهم الأحداث</h2><ol class="tl">${c.events.map((x, k) => `<li data-n="${ar(k + 1)}">${esc(x)}</li>`).join('')}</ol></section>` : ''}
  ${c.lesson ? `<section class="sec"><div class="lesson"><div class="l">الدرس والتطبيق</div>${esc(c.lesson)}</div></section>` : ''}
  ${extra}
  ${rel.length ? `<section class="sec"><h2>شخصيات مرتبطة</h2><div class="rel">${rel.map(r => `<a href="#/c/${r.id}">${av(r)}${esc(r.name)}</a>`).join('')}</div></section>` : ''}
  <nav class="pn" aria-label="التنقل">${prev ? `<a href="#/c/${prev.id}"><small>→ السابق</small><b>${esc(prev.name)}</b></a>` : '<span></span>'}${next ? `<a class="nx" href="#/c/${next.id}"><small>التالي ←</small><b>${esc(next.name)}</b></a>` : '<span></span>'}</nav>
  </div></main>`;
  wireCommon();
  document.getElementById('fv').onclick = () => { fav.has(id) ? fav.delete(id) : fav.add(id); store.set('fav', [...fav]); renderChar(id); };
  document.getElementById('rd').onclick = () => { read.has(id) ? read.delete(id) : read.add(id); store.set('read', [...read]); renderChar(id); };
  const sh = document.getElementById('sh'); if (sh) sh.onclick = () => navigator.share({title: c.name, text: c.name + ' | شخصيات الكتاب المقدس', url: location.href.split('#')[0] + '#/c/' + id}).catch(() => {});
  window.scrollTo(0, 0);
}
function wireCommon() {
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { query = ''; location.hash = b.dataset.go; if (location.hash === b.dataset.go || b.dataset.go === '#/') route(); });
  document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => {
    zoom = Math.min(1.6, Math.max(0.85, +(zoom + (+b.dataset.z) * 0.1).toFixed(2))); store.set('zoom', zoom); applyPrefs();
  });
  const t = document.querySelector('[data-theme-toggle]');
  if (t) t.onclick = () => { theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('theme', theme); applyPrefs(); t.textContent = theme === 'dark' ? '☀' : '☾'; };
}
function route() {
  const h = decodeURIComponent(location.hash || '#/');
  let m;
  if ((m = h.match(/^#\/c\/(\w+)/))) renderChar(m[1]);
  else { if ((m = h.match(/^#\/s\/(.*)/))) query = m[1]; else if (h === '#/' && !document.getElementById('q')) query = ''; renderHome(false); window.scrollTo(0, 0); }
}

/* ---------- install / offline / update ---------- */
let deferred = null;
function banner(html, id) {
  document.getElementById(id)?.remove();
  const d = document.createElement('div'); d.className = 'bar'; d.id = id; d.setAttribute('role', 'status'); d.innerHTML = html; document.body.appendChild(d); return d;
}
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferred = e;
  if (store.get('instdismiss', 0)) return;
  const b = banner('<span>ثبّت التطبيق على جهازك ليفتح مثل أي تطبيق وبدون إنترنت.</span><button id="inst">تثبيت</button><button class="x" id="no" aria-label="إغلاق">×</button>', 'ibar');
  b.querySelector('#inst').onclick = async () => { deferred.prompt(); await deferred.userChoice; b.remove(); };
  b.querySelector('#no').onclick = () => { store.set('instdismiss', 1); b.remove(); };
});
function iosHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ios || standalone || store.get('iosdismiss', 0)) return;
  const b = banner('<span>للتثبيت على الآيفون أو الآيباد: اضغط زر المشاركة <b>⎋</b> في سفاري، ثم «إضافة إلى الشاشة الرئيسية».</span><button class="x" aria-label="إغلاق">×</button>', 'ibar');
  b.querySelector('button').onclick = () => { store.set('iosdismiss', 1); b.remove(); };
}
function markReady() { swReady = true; const o = document.getElementById('offl'); if (o) o.hidden = false; }
async function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    if (navigator.serviceWorker.controller) markReady();
    navigator.serviceWorker.ready.then(markReady);
    const offer = w => { const b = banner('<span>يوجد تحديث للتطبيق.</span><button id="up">تحديث الآن</button>', 'ubar'); b.querySelector('#up').onclick = () => w.postMessage('skip'); };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || !navigator.serviceWorker.controller) return; if (document.getElementById('ubar')) { reloaded = true; location.reload(); } });
    reg.update().catch(() => {});
  } catch (_) {}
}
addEventListener('keydown', e => { if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { const q = document.getElementById('q'); if (q) { e.preventDefault(); q.focus(); } } });
addEventListener('hashchange', route);
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyPrefs);

applyPrefs();
$app.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
load().then(() => { route(); registerSW(); iosHint(); }).catch(() => { $app.innerHTML = '<div class="empty">تعذّر تحميل البيانات. افتح التطبيق مرة واحدة مع الإنترنت.</div>'; });
})();
