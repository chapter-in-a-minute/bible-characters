(() => {
'use strict';
const HOME = '/' + (location.pathname.split('/')[1] || '') + '/';
const CHAP = '/chapter/';
const HUB = 'بيت أبويا';
const AT_ROOT = HOME === location.pathname;

const CFG = window.BC || {};
const TITLE = CFG.title || 'شخصيات الكتاب';
const DATA_URL = CFG.data || 'data/characters.json';
const PORTRAITS_URL = CFG.portraits || 'data/portraits.json';
const CBOOKS_URL = CFG.charbooks || 'data/charbooks.json';
const BIBLE_BASE = CFG.bible || 'data/bible/';
const KIN_URL = CFG.kin || DATA_URL.replace(/[^/]*$/, '') + 'kin.json';
const IMG_BASE = CFG.img || '';
const SK = 'bcx.' + (CFG.key ? CFG.key + '.' : '');
const $app = document.getElementById('app');
const store = {
  get(k, d) { try { const v = localStorage.getItem(SK + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(SK + k, JSON.stringify(v)); } catch (_) {} }
};
let PORT = {}, DATA = null, BY = {}, ERA = {}, DOCS = [], CBOOKS = {}, KIN = {};
let fav = new Set(store.get('fav', [])), read = new Set(store.get('read', []));
let zoom = store.get('zoom', 1), theme = store.get('theme', 'auto');
const LM = [.7, .8, .9, 1, 1.15, 1.3], LD = 3; let lhi = store.get('lh', LD); if (!(lhi >= 0 && lhi < LM.length)) lhi = LD;
const zp = () => Math.round(zoom * 100).toLocaleString('ar-EG') + '٪';
let filter = 'all', query = '', swReady = false, mode = store.get('homeMode', 'time'), sub = '';

const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/\d/g, d => AR[d]);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const norm = s => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();

/* ---------- المراجع: أرقام علوية وقائمة في نهاية الصفحة ---------- */
const BK = {'تك':1,'خر':2,'لا':3,'عد':4,'تث':5,'يش':6,'قض':7,'را':8,'١ صم':9,'٢ صم':10,'١ مل':11,'٢ مل':12,'١ أخ':13,'٢ أخ':14,'عز':15,'نح':16,'أس':17,'أي':18,'مز':19,'أم':20,'جا':21,'نش':22,'إش':23,'إر':24,'مرا':25,'حز':26,'دا':27,'هو':28,'يؤ':29,'عا':30,'عو':31,'يون':32,'مي':33,'نا':34,'حب':35,'صف':36,'حج':37,'زك':38,'مل':39,'ملا':39,'مت':40,'مر':41,'لو':42,'يو':43,'أع':44,'رو':45,'١ كو':46,'٢ كو':47,'غل':48,'غلا':48,'أف':49,'فيل':50,'كو':51,'١ تس':52,'٢ تس':53,'١ تي':54,'٢ تي':55,'تي':56,'فل':57,'عب':58,'يع':59,'١ بط':60,'٢ بط':61,'١ يو':62,'٢ يو':63,'٣ يو':64,'يه':65,'رؤ':66};
const BKN = {1:'تكوين',2:'خروج',3:'لاويين',4:'عدد',5:'تثنية',6:'يشوع',7:'القضاة',8:'راعوث',9:'١ صموئيل',10:'٢ صموئيل',11:'١ ملوك',12:'٢ ملوك',13:'١ أخبار الأيام',14:'٢ أخبار الأيام',15:'عزرا',16:'نحميا',17:'أستير',18:'أيوب',19:'المزامير',20:'الأمثال',21:'الجامعة',22:'نشيد الأنشاد',23:'إشعياء',24:'إرميا',25:'مراثي إرميا',26:'حزقيال',27:'دانيال',28:'هوشع',29:'يوئيل',30:'عاموس',31:'عوبديا',32:'يونان',33:'ميخا',34:'ناحوم',35:'حبقوق',36:'صفنيا',37:'حجي',38:'زكريا',39:'ملاخي',40:'متى',41:'مرقس',42:'لوقا',43:'يوحنا',44:'أعمال الرسل',45:'رومية',46:'١ كورنثوس',47:'٢ كورنثوس',48:'غلاطية',49:'أفسس',50:'فيلبي',51:'كولوسي',52:'١ تسالونيكي',53:'٢ تسالونيكي',54:'١ تيموثاوس',55:'٢ تيموثاوس',56:'تيطس',57:'فليمون',58:'العبرانيين',59:'يعقوب',60:'١ بطرس',61:'٢ بطرس',62:'١ يوحنا',63:'٢ يوحنا',64:'٣ يوحنا',65:'يهوذا',66:'الرؤيا'};
const ONE = new Set([31, 57, 63, 64, 65]);
const num = s => +String(s).replace(/[٠-٩]/g, d => AR.indexOf(d));
const CITE_RE = /[ \u00A0]*\(([^()]*[٠-٩][^()]*)\)/g;
const BKRE = /^\s*(?:(?:من|انظر|و)\s+)?((?:[١٢٣]\s)?[^\s٠-٩:،؛\-–]+)\s*(?=[٠-٩])/;
function parseRef(s) {
  const out = [];
  for (const part of s.split('؛')) {
    const m = part.match(BKRE);
    if (!m) return null;
    const b = BK[m[1].trim()]; if (!b) return null;
    const rest = part.slice(m[0].length).trim();
    let ctx = 0;
    const segs = [];
    for (const raw of rest.split('،')) {
      const p = raw.trim().replace(/\s+/g, ' ');
      const x = p.match(/^(?:([٠-٩]+) ?: ?)?([٠-٩]+)(?: ?[–-] ?(?:([٠-٩]+) ?: ?)?([٠-٩]+))?$/);
      if (!x) return null;
      let c1, v1, c2, v2;
      if (x[1]) { c1 = num(x[1]); v1 = num(x[2]); c2 = x[3] ? num(x[3]) : c1; v2 = x[4] ? num(x[4]) : v1; ctx = c1; }
      else if (ctx || ONE.has(b)) { c1 = ctx || 1; ctx = c1; v1 = num(x[2]); c2 = c1; v2 = x[4] ? num(x[4]) : v1; }
      else { c1 = num(x[2]); c2 = x[4] ? num(x[4]) : c1; v1 = 1; v2 = 0; ctx = 0; }
      segs.push([c1, v1, c2, v2]);
    }
    out.push({b, segs});
  }
  return out.length ? out : null;
}
const isCite = s => parseRef(s) || /[٠-٩]+ ?: ?[٠-٩]/.test(s) || /القمص|تفسير|عظة|كتاب |ص ?[٠-٩]|مجلد|الجزء/.test(s) && !/^[٠-٩]+$/.test(s.trim());
const BIB = {};
async function bookData(b) {
  if (BIB[b]) return BIB[b];
  try { BIB[b] = await (await fetch(BIBLE_BASE + b + '.json')).json(); } catch (_) { BIB[b] = null; }
  return BIB[b];
}
const SRC_RE = /ملطي|كلاين|Klein|قاموس|معجم|سيفاريا|BDB|Strong|سترونغ|بايبل هاب|الأنبا تكلا|شنود|الكرازة|spsa|stmaryztn|popeshen|تفسير|القمص|الموقع|موقع|محاضرة|عظة|كتاب|مقال|بحث آلي|الفيديو|مطبعة|ملخص/;
function groups(s) {
  const out = []; let d = 0, st = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') { if (d === 0) st = i; d++; }
    else if (c === ')' && d > 0) { d--; if (d === 0) out.push([st, i + 1]); }
  }
  return out;
}
const isRef = g => isCite(g) || SRC_RE.test(g);
function splitRefs(text) {
  const s = String(text == null ? '' : text), parts = []; let i = 0;
  for (const [a, b] of groups(s)) {
    const g = s.slice(a + 1, b - 1);
    if (!isRef(g)) continue;
    parts.push({t: s.slice(i, a).replace(/[ \u00A0]+$/, '')}, {r: g});
    i = b;
  }
  parts.push({t: s.slice(i)});
  return parts;
}
function stripRefs(t) { return splitRefs(t).map(p => p.r ? '' : p.t).join(''); }
let REFS = [], VERSES = [];

/* ---------- أسماء الشخصيات داخل النص: روابط ملوّنة ---------- */
const NAME_STOP = new Set(['متي', 'الكبير', 'الصغير', 'العذراء', 'اللاهوتي', 'حنان', 'العشار', 'ابن', 'ابو', 'ملك']);
let NAME_RE = null, NAME_IDS = new Map(), CURID = null;
function buildNames() {
  const idOf = new Map(), form = new Map();
  const add = (raw, id) => {
    const t = String(raw || '').replace(/\([^)]*\)/g, ' ').replace(/[«»"'’]/g, ' ').trim();
    if (t.replace(/[^\u0621-\u064A]/g, '').length < 3) return;
    const k = norm(t);
    if (!k || NAME_STOP.has(k)) return;
    if (idOf.has(k) && idOf.get(k) !== id) { idOf.set(k, null); return; }
    idOf.set(k, id);
    if (!form.has(k)) form.set(k, t);
  };
  for (const c of DATA.characters) { add(c.name, c.id); (c.aliases || []).forEach(a => add(a, c.id)); }
  const names = DATA.characters.map(c => norm(c.name));
  const keys = [...form.keys()].filter(k => idOf.get(k))
    .filter(k => k.includes(' ') || names.filter(n => n.startsWith(k)).length <= 1)
    .sort((a, b) => form.get(b).length - form.get(a).length);
  NAME_IDS = new Map(keys.map(k => [k, idOf.get(k)]));
  if (!keys.length) { NAME_RE = null; return; }
  try { NAME_RE = new RegExp('(^|[^\\u0621-\\u064A])((?:' + keys.map(k => tokRe(form.get(k))).join('|') + '))(?![\\u0621-\\u064A])', 'g'); } catch (_) { NAME_RE = null; }
}
function linkNames(html) {
  if (!NAME_RE) return html;
  const seen = new Set();
  NAME_RE.lastIndex = 0;
  return html.replace(NAME_RE, (m, pre, word) => {
    const id = NAME_IDS.get(norm(word));
    if (!id || id === CURID || seen.has(id)) return m;
    seen.add(id);
    return pre + `<a class="chr" href="#/c/${id}" style="--h:${hue((BY[id] || {}).era)}">${word}</a>`;
  });
}
function cite(text) {
  return splitRefs(text).map(p => {
    if (!p.r) return linkNames(esc(p.t));
    const g = p.r, pr = parseRef(g);
    if (pr) {                       /* شاهد كتابي: يبقى داخل النص ولا يُرقّم */
      VERSES.push({t: g, p: pr});
      const v = VERSES.length - 1;
      return ` <button class="rv" data-v="${v}" aria-label="النص الكتابي: ${esc(g)}">(${esc(g)})</button>`;
    }
    let i = REFS.findIndex(r => r.t === g);
    if (i < 0) { REFS.push({t: g, p: null}); i = REFS.length - 1; }
    const n = ar(i + 1);
    return `<sup class="rn" id="rn${i + 1}"><button class="rb" data-r="${i}" aria-label="المرجع ${n}: ${esc(g)}">${n}</button></sup>`;
  }).join('');
}
function refList() {
  if (!REFS.length) return '';
  return `<ol class="rl">${REFS.map((r, i) => {
    const lab = esc(r.t);
    return `<li id="rf${i + 1}" data-n="${ar(i + 1)}"><button class="rb rl-b" data-r="${i}">${lab}</button></li>`;
  }).join('')}</ol>`;
}
async function openPassage(r, n) {
  if (!r || !r.t) return;
  document.getElementById('rpop')?.remove();
  const title = r.p ? r.t : 'المرجع ' + ar(n || 0);
  const o = document.createElement('div'); o.id = 'rpop'; o.className = 'rpop';
  o.innerHTML = `<div class="rbox" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><div class="rhd"><b>${esc(title)}</b><button class="rx" aria-label="إغلاق">×</button></div><div class="rbd"><p class="rld">جارٍ التحميل…</p></div></div>`;
  document.body.appendChild(o);
  const box = o.querySelector('.rbox'), body = o.querySelector('.rbd');
  const close = () => { o.remove(); document.removeEventListener('keydown', kd); prev && prev.focus && prev.focus(); };
  const kd = e => { if (e.key === 'Escape') close(); };
  const prev = document.activeElement;
  document.addEventListener('keydown', kd);
  o.onclick = e => { if (e.target === o) close(); };
  o.querySelector('.rx').onclick = close; box.focus();
  if (!r.p) { body.innerHTML = `<p class="srcline">${esc(r.t)}</p><p class="rld">مصدر مكتوب.</p>`; return; }
  let html = '';
  for (const part of r.p) {
    const bd = await bookData(part.b);
    if (!bd) { html += `<p class="rld">تعذّر تحميل ${esc(BKN[part.b])}. جرّب مرة أخرى بالاتصال بالإنترنت.</p>`; continue; }
    for (const [c1, v1, c2, v2] of part.segs) {
      let n = 0, head = '', rows = '';
      for (let c = c1; c <= c2; c++) {
        const vs = bd[c]; if (!vs) continue;
        const a = c === c1 ? v1 : 1, z = (c === c2 && v2) ? Math.min(v2, vs.length) : vs.length;
        for (let v = a; v <= z; v++) { if (n++ >= 80) break; rows += `<p class="vs"><span class="vn">${ar(v)}</span>${esc(vs[v - 1])}</p>`; }
        if (n > 80) break;
      }
      if (!rows) rows = '<p class="rld">لم يوجد هذا النص في الكتاب.</p>';
      head = `<h3>${esc(BKN[part.b])} ${ar(c1)}${c2 !== c1 ? ' – ' + ar(c2) : ''}</h3>`;
      html += head + rows + (n > 80 ? '<p class="rld">… ويكمل النص في الكتاب المقدس.</p>' : '');
    }
  }
  body.innerHTML = html + '<p class="rsrc">ترجمة فان دايك</p>';
}
const openRef = i => openPassage(REFS[i], i + 1);
const openVerse = v => openPassage(VERSES[v], 0);
/* نص الكتاب كامل (~١٦ ميجا، ٦٦ سفر) للاستخدام أوفلاين: كان بينزل مع كل فتحة للتطبيق،
   فبقى مرة واحدة كل ٣ أيام، بعد ما التطبيق يهدى، وعلى شبكة مش ضعيفة. */
setTimeout(() => {
  const cn = navigator.connection || {};
  if (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || '')) return;
  const K = SK + 'biblefull';
  try { if (+localStorage.getItem(K) > Date.now() - 3 * 86400e3) return; } catch (_) { }
  try { localStorage.setItem(K, String(Date.now())); } catch (_) { }
  (async () => { for (let b = 1; b <= 66; b++) { await bookData(b); await new Promise(r => setTimeout(r, 400)); } })();
}, 30000);
document.addEventListener('click', e => { const b = e.target.closest('.rb'); if (b) { e.preventDefault(); openRef(+b.dataset.r); return; } const v = e.target.closest('.rv'); if (v) { e.preventDefault(); openVerse(+v.dataset.v); } });

function applyPrefs() {
  const r = document.documentElement;
  r.style.setProperty('--z', zoom); r.style.setProperty('--lm', LM[lhi]);
  document.querySelectorAll('.zv').forEach(e => e.textContent = zp());
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  r.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#0a2530' : '#0e3440';
}
const HUES = [[/فجر|البدايات/, 168], [/الآباء|إبراهيم|يعقوب/, 38], [/القضاة|الخروج|الدخول|البرية/, 14], [/ملوك|داود|صموئيل|المملكة/, 272], [/السبي|الرجوع/, 332], [/الأنبياء/, 214], [/نساء/, 346], [/أيوب/, 190], [/القانونية/, 84], [/البشارة|المسيح|الميلاد/, 352], [/الرسل|الكنيسة|العهد الجديد/, 24]];
const ES = {'498e72':[168,'rings'],'8788a8':[156,'rings'],'cac1a9':[38,'dunes'],'663774':[30,'dunes'],'17e59c':[46,'dunes'],'4ccee7':[14,'waves'],'8d2046':[22,'waves'],'b52021':[6,'waves'],'98c09c':[64,'grid'],'4312de':[74,'grid'],'4ab37b':[86,'grid'],'637ccb':[272,'zigzag'],'a1e7d6':[262,'zigzag'],'ced35f':[282,'zigzag'],'28c3fd':[292,'zigzag'],'f12012':[252,'zigzag'],'019465':[214,'lines'],'7ec325':[226,'lines'],'1b2b5b':[332,'dots'],'de82ad':[322,'dots'],'390cd0':[310,'dots'],'82ac5c':[346,'dots'],'e5ed53':[190,'lines'],'dee01f':[100,'rings'],'5b3bb0':[352,'diamond'],'be3ba3':[358,'diamond'],'be5025':[2,'diamond'],'bf26a5':[24,'diamond'],'058420':[36,'diamond'],'c66bb3':[16,'diamond']};
const hue = id => (ES[id] ? ES[id][0] : 205);
const motif = id => (ES[id] ? ES[id][1] : 'dots');
const initial = n => { const s = String(n).replace(/^ال/, '').replace(/^[^\u0621-\u064A]+/, ''); return s ? s[0] : '؟'; };
const av = c => { const p = PORT[c.id]; return p
  ? `<span class="av avi" data-i="${esc(initial(c.name))}"><img src="${IMG_BASE + p.f}" alt="" width="46" height="46" loading="lazy" decoding="async"></span>`
  : `<span class="av" aria-hidden="true">${esc(initial(c.name))}</span>`; };
/* أي صورة شخصية ما بتحمّلش تتحوّل دايرة بالحرف الأول بدل أيقونة مكسورة */
addEventListener('error', e => {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || !img.closest) return;
  const w = img.closest('.av');
  if (!w) return;
  w.classList.remove('avi');
  w.textContent = w.dataset.i || '؟';
  w.removeAttribute('data-i');
}, true);

async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
function recoverOnce() {
  try { if (sessionStorage.getItem('bc-recover')) return false; sessionStorage.setItem('bc-recover', '1'); } catch (_) { return false; }
  (async () => {
    try { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } catch (_) {}
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (_) {}
    location.reload();
  })();
  return true;
}
const bust = u => u + (u.indexOf('?') < 0 ? '?' : '&') + '_=' + Date.now();
let FULL = false, FULLERR = false, PENDING = null;
function setup() {
  DATA.characters.forEach((c, i) => { c.n = i; BY[c.id] = c; });
  DATA.eras.forEach(e => ERA[e.id] = e);
  buildDocs();
  buildNames();
}
function buildDocs() {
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
async function getData(url) {
  try { return await getJSON(url); } catch (e) { return await getJSON(bust(url)); }
}
async function load() {
  const side = Promise.all([
    getJSON(PORTRAITS_URL).then(x => { PORT = x; }, () => { PORT = {}; }),
    getJSON(CBOOKS_URL).then(x => { CBOOKS = x; }, () => { CBOOKS = {}; }),
    getJSON(KIN_URL).then(x => { KIN = x; }, () => { KIN = {}; })
  ]);
  if (CFG.lite) {
    try { DATA = await getData(CFG.lite); }
    catch (_) { DATA = null; }
    if (DATA) { await side; setup(); return; }
  }
  DATA = await getData(DATA_URL);
  FULL = true;
  await side;
  setup();
}
const mergeChar = f => { const c = BY[f.id]; if (c) { const n = c.n; Object.assign(c, f); c.n = n; c._f = 1; } return c; };
async function fetchRetry(url, tries) {
  for (let k = 0; k < tries; k++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch (_) {}
    await new Promise(z => setTimeout(z, 800 * (k + 1)));
  }
  throw new Error('net');
}
function loadChar(id) {
  const c = BY[id] || {};
  const base = (c.gender === 'f' && CFG.charsF) ? CFG.charsF : (CFG.chars || CFG.charsM);
  if (!base) return Promise.reject(new Error('nochars'));
  return fetchRetry(base + id + '.json', 3).then(mergeChar);
}
let bgStarted = false; const FAILED = {};
function startFull() {
  if (FULL || bgStarted || !CFG.lite) return;
  bgStarted = true;
  const run = async () => {
    try {
      if (CFG.chars && CFG.nchunks) {
        for (let i = 0; i < CFG.nchunks; i++) {
          const part = await fetchRetry(CFG.chars + 'chunk' + i + '.json', 3);
          part.forEach(mergeChar); buildDocs();
          await new Promise(z => setTimeout(z, 1500));
        }
      } else {
        const full = await getData(DATA_URL); full.characters.forEach(mergeChar); buildDocs();
      }
      FULL = true;
      if (query && document.getElementById('q')) renderHome(true);
    } catch (_) { bgStarted = false; }
  };
  const cn = navigator.connection || {};
  /* على شبكة ضعيفة أو وضع توفير البيانات منعبّاش بيانات في الخلفية: كل شخصية بتتحمّل لوحدها عند فتحها */
  if (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || '')) { bgStarted = false; return; }
  setTimeout(() => { (window.requestIdleCallback || (f => setTimeout(f, 0)))(run); }, 20000);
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
  const pool = [].concat(c.paras || [], c.events || [], [c.lesson || ''], (c.facts || []).map(f => f[1])).map(stripRefs);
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
/* الرجوع خطوة واحدة لورا جوه التطبيق: من السيرة أو النتايج يرجع للستة اللي جه منها،
   ومن جوه حرف/عصر يرجع للترتيب، ومن الترتيب نفسه يرجع لبره (بيت أبويا أو الرئيسية). */
function upHref() {
  const h = decodeURIComponent(location.hash || '');
  const list = '#/' + ((typeof mode === 'string' && mode) ? mode : (store.get('homeMode', 'time') || 'time'));
  if (/^#\/c\//.test(h)) return list;
  if (/^#\/s\//.test(h)) return list;
  if (/^#\/(time|alpha)\/.+/.test(h)) return '#/' + h.split('/')[1];
  return '/';   /* الجذر: الرجوع لبيت أبويا */
}
/* يحدّث زر الرجوع في الشريط العلوي بعد أي تغيير في المسار (بحث/سيرة) من غير إعادة رسم الهيدر */
function syncBack() {
  const a = document.querySelector('header .bk[data-back]');
  if (!a) return;
  const t = upHref(), has = t.charAt(0) === '#';
  a.setAttribute('href', t);
  a.classList.toggle('plain', !has);
  if (has) { a.removeAttribute('aria-hidden'); a.removeAttribute('tabindex'); }
  else { a.setAttribute('aria-hidden', 'true'); a.setAttribute('tabindex', '-1'); }
}
const ICON_THEME = '<svg class="thmico" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="i-sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/></g><g class="i-moon"><path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7Z"/></g></svg>';
function header(withSearch) {
  return `<header class="top"${(typeof CURID !== "undefined" && CURID && BY[CURID]) ? ` data-chip="${esc(BY[CURID].name)}"` : (query ? ' data-chip="نتايج البحث"' : '')}><div class="wrap">
    <div class="tplhead">
    <button class="moon" data-theme-toggle aria-label="${document.documentElement.dataset.theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}">${ICON_THEME}</button>
    ${(() => { const t = upHref(); return `<span class="appicon" aria-hidden="true"><img src="${(window.BC && window.BC.key ? '../' : '') + 'icons/apple-touch-icon.png'}" width="84" height="84" alt=""></span><a class="bk" href="${t}" data-back aria-label="رجوع"><span class="bl">رجوع</span></a>`; })()}
    <h1>${esc(TITLE)}</h1>
    <p class="sub">${(window.BC && window.BC.key === 'men') ? 'رجال الكتاب المقدس' : (window.BC && window.BC.key === 'women') ? 'نساء الكتاب المقدس' : 'دليل شخصيات الكتاب المقدس'}</p>
  </div>
  <div class="row tools"><div class="tgroup">
    <button class="tbtn" data-z="-1" aria-label="تصغير الخط">أ−</button>
    <button class="tbtn zv" data-z="0" aria-label="إعادة الحجم الأصلي">${zp()}</button>
    <button class="tbtn" data-z="1" aria-label="تكبير الخط">أ+</button>
    <button class="tbtn" data-lh aria-label="تباعد الأسطر"><svg class="lhic" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5.5h12M9 12h12M9 18.5h12"/><path d="M4 7v10"/><path d="M1.8 9 4 6.8 6.2 9"/><path d="M1.8 15 4 17.2 6.2 15"/></svg></button>
  </div></div>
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
const AR_LETTERS = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('');
function anName(n) { return String(n).replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/^\u0627\u0644/, ''); }
function alphaGroups(list) {
  const m = new Map();
  list.forEach(c => { const l = anName(c.name)[0] || '؟'; if (!m.has(l)) m.set(l, []); m.get(l).push(c); });
  return m;
}
function alphaIndex(list) {
  const m = alphaGroups(list);
  const letters = AR_LETTERS.slice(); if (m.has('؟')) letters.push('؟');
  return `<p class="lead">اختر حرفًا لعرض شخصياته.</p><div class="agrid" role="list">${letters.map(l => {
    const n = (m.get(l) || []).length;
    return n
      ? `<a class="lg" role="listitem" href="#/alpha/${encodeURIComponent(l)}"><b>${esc(l)}</b><small>${ar(n)}</small></a>`
      : `<span class="lg off" role="listitem" aria-disabled="true"><b>${esc(l)}</b><small>—</small></span>`;
  }).join('')}</div>`;
}
function alphaLetter(list, L) {
  const cs = list.filter(c => anName(c.name)[0] === L);
  if (!cs.length) return `<div class="empty">لا توجد شخصيات بهذا الحرف.</div>`;
  return `<div class="grid">${cs.map(c => card(c)).join('')}</div>`;
}
function timeIndex(list) {
  let k = 0; const out = [];
  DATA.eras.forEach(e => {
    const cs = list.filter(c => c.era === e.id); if (!cs.length) return;
    k++;
    out.push(`<a class="ecard tn" style="--h:${hue(e.id)}" href="#/time/${encodeURIComponent(e.id)}"><span class="no">${ar(k)}</span><span class="ec"><b>${esc(e.title)}</b>${e.intro ? `<span>${esc(e.intro)}</span>` : ''}</span><small>${ar(cs.length)}</small><i class="cgo" aria-hidden="true">‹</i></a>`);
  });
  return `<p class="lead">اختر مجموعة زمنية لعرض شخصياتها.</p><div class="eras">${out.join('')}</div>`;
}
function timeEra(list, id) {
  const e = DATA.eras.find(x => String(x.id) === String(id));
  const cs = list.filter(c => String(c.era) === String(id));
  if (!e || !cs.length) return `<div class="empty">لا توجد شخصيات في هذه المجموعة.</div>`;
  return `<div class="grid">${cs.map(c => card(c)).join('')}</div>`;
}
function subInfo(list) {
  if (mode === 'alpha') { const n = list.filter(c => anName(c.name)[0] === sub).length; return { t: 'حرف ' + sub, n }; }
  const e = DATA.eras.find(x => String(x.id) === String(sub));
  return { t: e ? e.title : '', n: list.filter(c => String(c.era) === String(sub)).length };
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
  if (mode === 'alpha') return sub ? alphaLetter(list, sub) : alphaIndex(list);
  return sub ? timeEra(list, sub) : timeIndex(list);
}

function filtersHtml() {
  const f = [['all', 'الكل'], ['ot', 'العهد القديم'], ['nt', 'العهد الجديد'], ['fav', '★ المفضلة'], ['unread', 'لم أقرأها']];
  return `<div class="filters" role="group" aria-label="تصفية">${f.map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${filter === k}">${l}</button>`).join('')}</div>`;
}
/* ===== تبديل طريقتي العرض في نفس الصفحة ===== */
function picksHtml(active) {
  const one = (k, t, d) => `<a class="pick${active === k ? ' on' : ''}" href="#/${k}"${active === k ? ' aria-current="true"' : ''}><span class="pt">${t}</span><span class="pd">${d}</span></a>`;
  return `<div class="picks${active ? ' has' : ''}" role="group" aria-label="طريقة العرض">${one('time', 'ترتيب زمني', 'حسب عصور القصة، من الخليقة إلى الكنيسة الأولى')}${one('alpha', 'ترتيب أبجدي', 'كل الشخصيات حسب الحرف الأول من الاسم')}</div>`;
}
function wirePicks() {
  const box = document.getElementById('pickbody');
  if (!box) return;
  const cards = [...document.querySelectorAll('.picks .pick')];
  const list = DATA.characters;
  let cur = '';
  const draw = m => {
    cur = m;
    cards.forEach(a => { const on = a.getAttribute('href') === '#/' + m; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    const p = document.querySelector('.picks'); if (p) p.classList.toggle('has', !!m);
    box.innerHTML = m === 'alpha' ? alphaIndex(list) : m === 'time' ? timeIndex(list) : '';
    if (!m) return;
    const hd = document.querySelector('header.top');
    const off = (hd ? hd.offsetHeight : 64) + 10;
    if (box.getBoundingClientRect().top > innerHeight * 0.5)
      scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + scrollY - off), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };
  cards.forEach(a => a.addEventListener('click', ev => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
    ev.preventDefault();
    const m = a.getAttribute('href').slice(2);
    const was = (location.hash === '#/alpha' || location.hash === '#/time');
    draw(cur === m ? '' : m);
    try { if (cur) { was ? history.replaceState(null, '', '#/' + cur) : history.pushState(null, '', '#/' + cur); } else history.replaceState(null, '', '#/'); } catch (_) { }
  }));
}
function renderPick() {
  document.body.className = ''; window.onscroll = null; query = ''; filter = 'all';
  const n = DATA.characters.length;
  $app.innerHTML = header(false) + `<div class="view"><section class="hero"><div class="wrap">
  <p class="kick">دليل الكتاب المقدس</p>
  <p>سيرة كل شخصية بمراجعها: معنى الاسم، القصة، الأحداث، والدرس. اختر طريقة العرض:</p>
  <div class="stats"><span class="pill">${ar(n)} شخصية</span><span class="pill">${ar(read.size)} مقروءة</span></div></div></section><main class="wrap">
  ${picksHtml('')}
  <div id="pickbody"></div>
  <p class="foot">يكبر الدليل مع استمرار البحث، وتُضاف الشخصيات الجديدة تلقائيًا عند التحديث.</p></main></div>`;
  wireCommon(); wirePicks();
}
function renderHome(keepFocus) {
  document.body.className = (sub || query) ? '' : 'idx'; window.onscroll = null;
  store.set('homeMode', mode);
  const n = DATA.characters.length;
  const lastId = store.get('last', null), lastC = lastId ? BY[lastId] : null;
  $app.innerHTML = header(true) + `<div class="view"><section class="hero"><div class="wrap">
  <p class="kick">دليل الكتاب المقدس</p>
  <p>سيرة كل شخصية بمراجعها: معنى الاسم، القصة، الأحداث، والدرس. ابحث في الكل فورًا، وتنقّل بين الشخصيات المرتبطة.</p>
  <div class="stats"><span class="pill">${ar(n)} شخصية</span><span class="pill">${ar(read.size)} مقروءة</span></div></div></section><main class="wrap">
  ${lastC && !sub ? `<a class="cont tn" style="--h:${hue(lastC.era)}" href="#/c/${lastC.id}">${av(lastC)}<span class="cx"><b>تابع من حيث توقفت</b><span>${esc(lastC.name)} · ${esc(lastC.books)}</span></span><i class="cgo" aria-hidden="true">‹</i></a>` : ''}
  ${(!sub && !query) ? `<div class="subhead"><h2>${mode === 'alpha' ? 'الترتيب الأبجدي' : 'الترتيب الزمني'}</h2><span>${mode === 'alpha' ? 'كل الشخصيات حسب الحرف الأول' : 'حسب عصور القصة'}</span></div>` : ''}
  ${sub && !query ? (() => { const si = subInfo(DATA.characters.filter(passes)); return `<div class="subhead"><h2>${esc(si.t)}</h2><span>${ar(si.n)} ${si.n > 10 ? 'شخصية' : si.n > 2 ? 'شخصيات' : 'شخصيتان'}</span></div>`; })() : ''}
  ${(sub || query) ? filtersHtml() : ''}<div id="body">${homeBody()}</div>
  <p class="foot">يكبر الدليل مع استمرار البحث، وتُضاف الشخصيات الجديدة تلقائيًا عند التحديث.</p></main></div>`;
  wireCommon(); wireHome();
  requestAnimationFrame(() => { const t = document.querySelector('.top'); if (t) document.documentElement.style.setProperty('--top', (t.offsetHeight - 1) + 'px'); });
  if (keepFocus) { const q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
function wireHome() {
  const q = document.getElementById('q'), box = q.parentElement;
  const wireJumps = () => document.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
    const sec = [...document.querySelectorAll('#body section.era')].find(x => { const nn = x.querySelector('.eh .no'); return nn && nn.textContent.trim() === b.dataset.j; });
    if (sec) scrollTo({ top: sec.getBoundingClientRect().top + scrollY - ((document.querySelector('.top') || {}).offsetHeight || 64) - 54, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  });
  wireJumps();
  q.addEventListener('input', () => {
    query = q.value; box.classList.toggle('has', !!query);
    const hd = document.querySelector('header.top');
    if (hd) { if (query) hd.setAttribute('data-chip', 'نتايج البحث'); else hd.removeAttribute('data-chip'); }
    document.getElementById('body').innerHTML = homeBody();
    wireJumps();
    history.replaceState(null, '', query ? '#/s/' + encodeURIComponent(query) : '#/' + mode + (sub ? '/' + encodeURIComponent(sub) : ''));
    syncBack();
  });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') q.blur(); });
  document.getElementById('body').addEventListener('click', ev => {
    const b = ev.target.closest('.eh'); if (!b || b.classList.contains('as')) return;
    const s = b.closest('.era'), open = s.dataset.open === '0';
    if (open) s.removeAttribute('data-open'); else s.dataset.open = '0';
    b.setAttribute('aria-expanded', String(open));
    const m = store.get('eras', {}); m[s.dataset.era] = open; store.set('eras', m);
  });
  box.querySelector('.clr').onclick = () => { query = ''; q.value = ''; q.dispatchEvent(new Event('input')); q.focus(); };
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
    filter = b.dataset.f;
    document.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === filter));
    document.getElementById('body').innerHTML = homeBody();
    wireJumps();
  });
}
function renderChar(id) {
  const c = BY[id];
  if (!c) { location.hash = '#/'; return; }
  if (!FULL && !c._f) {
    PENDING = id;
    FULLERR = !!FAILED[id];
    if (!FULLERR) loadChar(id).then(() => { PENDING = null; if (location.hash === '#/c/' + id) renderChar(id); }).catch(() => { FAILED[id] = 1; if (location.hash === '#/c/' + id) renderChar(id); });
    $app.innerHTML = header(false) + (FULLERR ? '<div class="view"><div class="empty">تعذّر تحميل السيرة.<br><button id="retry">إعادة المحاولة</button></div></div>' : '<div class="view"><div class="empty">جارٍ تحميل السيرة…</div></div>');
    const b = document.getElementById('retry'); if (b) b.onclick = () => { FAILED[id] = 0; FULLERR = false; renderChar(id); };
    return;
  }
  store.set('last', id);
  const e = ERA[c.era] || {}, list = DATA.characters.filter(x => x.era === c.era), i = list.indexOf(c);
  const prev = list[i - 1] || DATA.characters[c.n - 1], next = list[i + 1] || DATA.characters[c.n + 1];
  const rel = (c.related || []).map(r => BY[r]).filter(Boolean);
  REFS = []; VERSES = [];
  CURID = c.id;
  const FIELD = {'معنى الاسم': 'f-name', 'الموضع والزمن': 'f-time', 'كل المواضع': 'f-refs'};
  const fx = f => /المراجع/.test(f[0]) ? esc(f[1]) : cite(f[1]);
  const facts = (c.facts || []).map(f => `<div class="fact ${FIELD[f[0]] || 'f-other'}"><button class="fl" aria-expanded="true"><span>${esc(f[0])}</span><i class="chev" aria-hidden="true"></i></button><div class="v">${fx(f)}</div></div>`).join('')
    + (c.books ? `<div class="fact f-books"><button class="fl" aria-expanded="true"><span>الأسفار</span><i class="chev" aria-hidden="true"></i></button><div class="v">${esc(c.books)}</div></div>` : '');
  const secOpen = store.get('secs', {});
  const mins = t => { const w = stripRefs(t).split(/\s+/).filter(Boolean).length; return Math.max(1, Math.round(w / 170)); };
  const paras = c.paras || [];
  const parts = Array.isArray(c.parts) && c.parts.length === paras.length ? c.parts : null;
  const clean = t => String(t).trim().replace(/^[،\s]+/, '').replace(/[،\s]+$/, '');
  const lab = t => { const k = t.indexOf(':'); return k > 0 && k <= 24 ? [t.slice(0, k).trim(), t.slice(k + 1).trim()] : ['', t]; };
  const sg = (x, i, j, text) => `<span class="sg" data-sg="${i}.${j}">${cite(text)}</span>`;
  const hasS = i => parts ? parts[i].some(x => x.k === 's') : true;
  const mvIdx = paras.map((p, i) => i).filter(hasS);
  const wIdx = parts ? paras.map((p, i) => i).filter(i => parts[i].some(x => x.to === undefined)) : mvIdx;
  const jumpBtn = (mode, i) => parts && hasS(i) ? `<button class="jmp" data-jump="${mode === 's' ? 'w' : 's'}${i}" aria-label="${mode === 's' ? 'اقرأ هذا المقطع مع التأمل' : 'ارجع إلى هذا المقطع في القصة وحدها'}">${mode === 's' ? 'مع التأمل ↓' : '↑ القصة وحدها'}</button>` : '';
  const mvHead = (i, h, mode) => `<header class="mh"><span class="mn">${ar(i + 1)}</span>${h ? `<h3>${esc(h)}</h3>` : ''}${jumpBtn(mode, i)}</header>`;
  const sBody = (i, segs) => { let h = ''; const html = segs.map(([x, j], n) => { let t = clean(x.t); if (n === 0 && j === 0) { const [hh, b] = lab(t); h = hh; t = b; } return sg(x, i, j, t); }).join(' '); return [h, html]; };
  const mvStory = (i, mode) => {
    if (!parts) { const [h, b] = lab(paras[i]); return `<article class="mv" id="${mode}${i}">${mvHead(i, h, mode)}<p>${cite(b)}</p></article>`; }
    const segs = parts[i].map((x, j) => [x, j]).filter(([x]) => x.k === 's'); const [h, html] = sBody(i, segs);
    return `<article class="mv" id="${mode}${i}">${mvHead(i, h, mode)}<p>${html}</p></article>`; };
  const storyHtml = () => mvIdx.map(i => mvStory(i, 's')).join('');
  const rbox = (inner, who, id) => `<aside class="rf"${id ? ` id="${id}"` : ''}><span class="rt">تأمل${who ? ' · ' + esc(who) : ''}</span><p>${inner}</p></aside>`;
  let nRef = 0;
  const weaveMv = i => {
    const segs = parts[i]; let out = `<article class="mv" id="w${i}">${mvHead(i, lab(clean(segs[0].t))[0], 'w')}`; let first = true, run = [];
    const flush = () => { if (!run.length) return; const k = run[0][0].k;
      if (k === 's') { const html = run.map(([x, j], n) => { let t = clean(x.t); if (first && n === 0) { t = lab(t)[1]; } return sg(x, i, j, t); }).join(' '); out += `<p>${html}</p>`; first = false; }
      else { nRef++; out += rbox(run.map(([x, j], n) => { let t = clean(x.t); if (first && n === 0 && j === 0) t = lab(t)[1]; return sg(x, i, j, t); }).join(' '), ''); first = false; }
      run = []; };
    segs.forEach((x, j) => { if (run.length && run[0][0].k !== x.k) flush(); run.push([x, j]); }); flush();
    out += '</article>';
    parts.forEach((pp, pi) => pp.forEach((x, j) => { if (x.k === 'r' && x.to === i) { nRef++; let t = clean(x.t); if (x.lab) t = lab(t)[1]; out += rbox(sg(x, pi, j, t), x.src); } }));
    return out; };
  const noteRbox = (inner, who) => rbox(inner, who).replace('>تأمل', '>ملاحظة');
  const noteBox = () => { if (!parts) return ''; const ns = []; parts.forEach((pp, pi) => pp.forEach((x, j) => { if (x.k === 'r' && x.to === -1) ns.push([x, pi, j]); })); if (!ns.length) return ''; nRef++;
    return `<article class="mv mnote" id="wnote"><header class="mh"><h3>ملاحظة عن المصدر</h3></header>${noteRbox(ns.map(([x, pi, j]) => { let t = clean(x.t); if (x.lab) t = lab(t)[1]; return sg(x, pi, j, t); }).join(' '), ns[0][0].src)}</article>`; };
  const weaveHtml = () => wIdx.map(i => weaveMv(i)).join('') + noteBox();
  const nMv = mvIdx.length, tStory = mvIdx.reduce((n, i) => n + (parts ? mins(parts[i].filter(x => x.k === 's').map(x => x.t).join(' ')) : mins(paras[i])), 0);
  const sec = (key, title, inner, info) => `<section class="sec" id="s-${esc(key)}" data-sec="${esc(key)}"${secOpen[key] === false ? ' data-open="0"' : ''}><h2><button class="sech" aria-expanded="${secOpen[key] === false ? 'false' : 'true'}"><span class="st">${title}</span>${info ? `<small class="si">${info}</small>` : ''}<i class="chev" aria-hidden="true"></i></button></h2><div class="secb">${inner}</div></section>`;
  const extraF = () => (c.sections || []).map(s => sec('x-' + s.title, esc(s.title), (s.paras || []).map(p => `<p>${cite(p)}</p>`).join('') + (s.items ? `<ul>${s.items.map(x => `<li>${cite(x)}</li>`).join('')}</ul>` : ''))).join('');

  /* ---------- خريطة القرابة: علاقات مؤكدة فقط، وكل صلة بآية سندها ---------- */
  const KGRP = [['p', 'الأب والأم', ['أب', 'أم']], ['k', 'الأبناء', ['ابن', 'بنت']], ['s', 'الإخوة', ['أخ', 'أخت']], ['z', 'الزوجية', ['زوج', 'زوجة']], ['o', 'قرابة أخرى', []]];
  const kRels = (KIN[c.id] || []).map(x => ({t: x[0], o: x[1], v: x[2] || '', byName: x[3] === 'n'})).filter(x => BY[x.o]);
  const kGroups = KGRP.map(([k, title, types]) => ({k, title, list: kRels.filter(x => types.indexOf(x.t) >= 0 || (k === 'o' && ['أب', 'أم', 'ابن', 'بنت', 'أخ', 'أخت', 'زوج', 'زوجة'].indexOf(x.t) < 0))})).filter(g => g.list.length);
  const kMentions = rel.filter(r => !kRels.some(x => x.o === r.id));
  const kChip = x => {
    let vb = '';
    if (x.v) { const pr = parseRef(x.v); if (pr) { VERSES.push({t: x.v, p: pr}); vb = `<button class="rv kv" data-v="${VERSES.length - 1}" aria-label="النص الكتابي: ${esc(x.v)}">${esc(x.v)}</button>`; } }
    if (!vb) vb = `<span class="kv2">${x.byName ? 'من اسم الشخصية' : 'بلا آية في السيرة'}</span>`;
    return `<div class="kchip"><span class="kr">${esc(x.t)}</span><a class="kn" href="#/c/${x.o}">${av(BY[x.o])}${esc(BY[x.o].name)}</a>${vb}</div>`;
  };
  const kinHtml = () => (kGroups.length
    ? `<div class="kgrid">${kGroups.map(g => `<div class="kg"><h3 class="kgt">${g.title}</h3><div class="kc">${g.list.map(kChip).join('')}</div></div>`).join('')}</div>`
    : '<p class="kempty">مفيش قرابة مذكورة في سيرته.</p>')
    + (kMentions.length ? `<div class="km"><span class="kmt">مذكور معه <i>ورود في نفس السياق، مش قرابة</i></span><div class="rel">${kMentions.map(r => `<a href="#/c/${r.id}">${av(r)}${esc(r.name)}</a>`).join('')}</div></div>` : '');

  /* ---------- رحلة الشخصية: كل آية في السيرة، بترتيب أسفار الكتاب، على مراحل ---------- */
  const jStage = () => {
    const out = [];
    if (parts) parts.forEach((pp, i) => {
      let h = '';
      const t = pp.filter(x => x.k === 's').map((x, n) => { let s = clean(x.t); if (n === 0) { const l = lab(s); h = l[0]; s = l[1]; } return s; })
        .concat(pp.filter(x => x.k === 'r' && x.to === i).map(x => clean(x.t)));
      out.push({h, t});
    });
    else paras.forEach(p => { const l = lab(clean(p)); out.push({h: l[0], t: [l[1]]}); });
    return out;
  };
  const jRefs = t => splitRefs(t).filter(p => p.r).map(p => { const pr = parseRef(p.r); return pr ? {t: p.r, p: pr} : null; }).filter(Boolean);
  const jKey = r => r.p.map(x => x.b + '.' + x.segs.map(g => g.join('-')).join('_')).join('|');
  const jCmp = (a, b) => {
    const x = [a.p[0].b, a.p[0].segs[0][0], a.p[0].segs[0][1]], y = [b.p[0].b, b.p[0].segs[0][0], b.p[0].segs[0][1]];
    for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return x[k] - y[k];
    return 0;
  };
  const jRows = (() => {
    const seen = new Set(), rows = [];
    jStage().forEach(st => {
      const rr = [];
      st.t.forEach(t => jRefs(t).forEach(r => { const k = jKey(r); if (seen.has(k)) return; seen.add(k); rr.push(r); }));
      rr.sort(jCmp);
      if (rr.length) rows.push({h: st.h || 'المرحلة ' + ar(rows.length + 1), rr});
    });
    return rows;
  })();
  const jCount = jRows.reduce((n, r) => n + r.rr.length, 0);
  const jNum = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 ? ar(n) + ' ' + few : ar(n) + ' ' + many;
  const jHtml = () => jRows.map((r, i) => `<li class="js"><div class="jh"><span class="jn" aria-hidden="true">${ar(i + 1)}</span><h3>${esc(r.h)}</h3><small class="jc">${jNum(r.rr.length, 'آية واحدة', 'آيتان', 'آيات', 'آية')}</small></div><div class="jvs">${r.rr.map(x => { VERSES.push({t: x.t, p: x.p}); return `<button class="rv jv" data-v="${VERSES.length - 1}" aria-label="النص الكتابي: ${esc(x.t)}">${esc(x.t)}</button>`; }).join('')}</div></li>`).join('');
  const kSum = kRels.length
    ? `${jNum(kRels.length, 'صلة واحدة', 'صلتان', 'صلات', 'صلة')} مؤكدة بآية سند${kGroups.length ? ' · ' + kGroups.map(g => g.title).join('، ') : ''}`
    : 'مفيش قرابة مؤكدة في السيرة';
  const kCard = `<button class="kcard" id="kcard" type="button"><span class="kico" aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="4.6" r="2.3"/><circle cx="4.9" cy="19" r="2.3"/><circle cx="19.1" cy="19" r="2.3"/><path d="M12 6.9v3.9M12 10.8 6.5 17.1M12 10.8 17.5 17.1"/></svg></span><span class="ktx"><b>خريطة القرابة</b><small>${esc(kSum)}</small></span><i class="chev" aria-hidden="true"></i></button>`;
  $app.innerHTML = header(false) + `<div class="prog" id="prog" aria-hidden="true"></div><main class="wrap tn view" style="--h:${hue(c.era)}"><div class="col">
  <a class="back" href="#/${store.get('homeMode', 'time')}">→ كل الشخصيات</a>
  ${PORT[c.id] ? `<figure class="pt"><img src="${IMG_BASE + PORT[c.id].f}" alt="${esc(c.name)}" width="880" height="440" loading="eager" decoding="async"></figure>` : ''}
  <div class="ch-hero">${PORT[c.id] ? '' : `<span class="big" aria-hidden="true">${esc(initial(c.name))}</span>`}<div class="era-tag">${c.testament === 'nt' ? 'العهد الجديد' : 'العهد القديم'}${e.title ? ' · ' + esc(e.title) : ''}</div><h1>${esc(c.name)}</h1><span class="scr">${esc(c.books)}</span>${(CBOOKS[c.id] || []).length ? `<span class="cbl">${CBOOKS[c.id].map(([bid, lbl]) => `<a class="cbchip" href="${CHAP}#/b/${bid}">${esc(lbl)}</a>`).join('')}</span>` : ''}${PORT[c.id] && PORT[c.id].a && PORT[c.id].w ? `<a class="cr"${PORT[c.id].u ? ` href="${PORT[c.id].u}" target="_blank" rel="noopener"` : ''}>${esc(PORT[c.id].a)}، ${esc(PORT[c.id].w)}</a>` : ''}</div>
  <div class="acts"><button class="act" id="fv" aria-pressed="${fav.has(c.id)}">${fav.has(c.id) ? '★ في المفضلة' : '☆ مفضلة'}</button>
  <button class="act" id="rd" aria-pressed="${read.has(c.id)}">${read.has(c.id) ? '✓ قرأتها' : 'علّم كمقروءة'}</button>
  <button class="act" id="cmpb">⇄ قارن</button>
  ${navigator.share ? '<button class="act" id="sh">مشاركة</button>' : ''}</div>
  <nav class="tabs" id="tabs" aria-label="أقسام الصفحة"></nav>
  ${kCard}
  ${facts ? sec('facts', 'بطاقة التعريف', `<div class="facts">${facts}</div>`, esc((c.facts || []).map(f => f[0]).join(' · '))) : ''}
  ${paras.length ? sec('story', 'القصة', `<div class="story">${storyHtml()}</div>`, parts ? `${ar(nMv)} مقاطع · نحو ${ar(tStory)} دقيقة قراءة · السيرة مروية بالترتيب بلا تفسير` : `${ar(nMv)} مقاطع · نحو ${ar(tStory)} دقيقة قراءة`) : ''}
  ${parts ? sec('weave', 'القصة مع التأمل', `<div class="story weave">${weaveHtml()}</div>`, `${ar(nRef)} تأملات بجانب المقاطع التي تشرحها · القصة نفسها بالترتيب`) : ''}
  ${(c.events || []).length ? sec('events', 'أهم الأحداث', `<ol class="tl">${c.events.map((x, k) => `<li data-n="${ar(k + 1)}">${cite(x)}</li>`).join('')}</ol>`, `${ar(c.events.length)} أحداث: من «${esc(stripRefs(c.events[0]))}» إلى «${esc(stripRefs(c.events[c.events.length - 1]))}»`) : ''}
  ${jRows.length ? sec('journey', 'رحلة الشخصية', `<ol class="jr">${jHtml()}</ol>`, `${jNum(jRows.length, 'مرحلة واحدة', 'مرحلتان', 'مراحل', 'مرحلة')} · ${jNum(jCount, 'آية واحدة', 'آيتان', 'آيات', 'آية')} بترتيب أسفار الكتاب · اضغط أي آية لتقرأها`) : ''}
  ${sec('kin', 'خريطة القرابة', kinHtml(), kRels.length ? `${jNum(kRels.length, 'صلة واحدة', 'صلتان', 'صلات', 'صلة')} مؤكدة بآية سند · اضغط الاسم تروح لسيرته` : 'مفيش قرابة مؤكدة في السيرة · اللي مذكور معه تحت')}
  ${c.lesson ? sec('lesson', 'الدرس والتطبيق', `<div class="lesson">${cite(c.lesson)}</div>`, `خلاصة السيرة في فقرة واحدة · نحو ${ar(mins(c.lesson))} دقيقة`) : ''}
  ${extraF()}
  ${REFS.length ? sec('refs', 'المراجع', refList()) : ''}
  ${rel.length ? sec('related', 'شخصيات مرتبطة', `<div class="rel">${rel.map(r => `<a href="#/c/${r.id}">${av(r)}${esc(r.name)}</a>`).join('')}</div>`) : ''}
  <nav class="pn" aria-label="التنقل">${prev ? `<a href="#/c/${prev.id}"><small>→ السابق</small><b>${esc(prev.name)}</b></a>` : '<span></span>'}${next ? `<a class="nx" href="#/c/${next.id}"><small>التالي ←</small><b>${esc(next.name)}</b></a>` : '<span></span>'}</nav>
  </div></main>`;
  wireCommon();
  document.getElementById('fv').onclick = () => { fav.has(id) ? fav.delete(id) : fav.add(id); store.set('fav', [...fav]); renderChar(id); };
  document.getElementById('rd').onclick = () => { read.has(id) ? read.delete(id) : read.add(id); store.set('read', [...read]); renderChar(id); };
  const cmpb = document.getElementById('cmpb'); if (cmpb) cmpb.onclick = () => cmpPick(c.id, id2 => { location.hash = '#/cmp/' + c.id + '/' + id2; });
  const sh = document.getElementById('sh'); if (sh) sh.onclick = () => navigator.share({title: c.name, text: c.name + ' | ' + TITLE, url: location.href.split('#')[0] + '#/c/' + id}).catch(() => {});
  window.scrollTo(0, 0);
  /* لون العصر وخلفيته على الصفحة كلها */
  document.documentElement.style.setProperty('--top', (document.querySelector('.top').offsetHeight - 1) + 'px'); document.body.className = 'mo mo-' + motif(c.era); document.body.style.setProperty('--h', hue(c.era));
  /* شريط الأقسام: ثابت، يبيّن القسم الحالي، ويفتح القسم المطوي */
  const tabsEl = document.getElementById('tabs');
  const secs = [...document.querySelectorAll('.sec[data-sec]')].filter(s => !['refs', 'related'].includes(s.dataset.sec) && !s.dataset.sec.startsWith('x-'));
  const TT = {facts: 'التعريف', story: 'القصة', weave: 'القصة مع التأمل', events: 'الأحداث', journey: 'الرحلة', kin: 'القرابة', lesson: 'الدرس'};
  tabsEl.innerHTML = secs.map(s => `<button class="tab" data-t="${s.dataset.sec}" aria-current="false">${TT[s.dataset.sec] || s.querySelector('.st').textContent}</button>`).join('');
  const openSec = s => { if (s.getAttribute('data-open') === '0') { s.setAttribute('data-open', '1'); s.querySelector('.sech').setAttribute('aria-expanded', 'true'); const st = store.get('secs', {}); st[s.dataset.sec] = true; store.set('secs', st); } };
  const topPad = () => (document.querySelector('.top').offsetHeight || 64) + tabsEl.offsetHeight + 8;
  const goto = (el, smooth) => { const y = el.getBoundingClientRect().top + scrollY - topPad(); scrollTo({top: y, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
  tabsEl.querySelectorAll('.tab').forEach(b => b.onclick = () => { const s = document.getElementById('s-' + b.dataset.t); openSec(s); goto(s); });
  const kCardEl = document.getElementById('kcard');
  if (kCardEl) kCardEl.onclick = () => { const s = document.getElementById('s-kin'); if (!s) return; openSec(s); goto(s); const tb = tabsEl.querySelector('.tab[data-t="kin"]'); if (tb) tb.setAttribute('aria-current', 'true'); };
  document.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
    const t = document.getElementById(b.dataset.jump); if (!t) return; openSec(t.closest('.sec')); goto(t);
    t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit');
  });
  let ticking = false;
  const spy = () => { ticking = false; let cur = secs[0]; const line = topPad() + 24;
    for (const s of secs) if (s.getBoundingClientRect().top <= line) cur = s;
    tabsEl.querySelectorAll('.tab').forEach(b => { const on = cur && b.dataset.t === cur.dataset.sec; b.setAttribute('aria-current', on ? 'true' : 'false'); if (on) { const r = b.getBoundingClientRect(), p = tabsEl.getBoundingClientRect(); if (r.left < p.left || r.right > p.right) tabsEl.scrollTo({left: tabsEl.scrollLeft + (r.left + r.right) / 2 - (p.left + p.right) / 2, behavior: 'auto'}); } }); };
  window.onscroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } };
  spy();
}
/* ---------- قارن: شخصيتان جنب بعض في جدول واحد ---------- */
const cmpKeyOf = r => r.p.map(x => x.b + '.' + x.segs.map(g => g.join('-')).join('_')).join('|');
const cmpOrder = (a, b) => { const x = [a.p[0].b, a.p[0].segs[0][0], a.p[0].segs[0][1]], y = [b.p[0].b, b.p[0].segs[0][0], b.p[0].segs[0][1]]; for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return x[k] - y[k]; return 0; };
const cmpRefs = c => {
  const seen = new Set(), out = [];
  (c.facts || []).forEach(f => splitRefs(f[1]).forEach(pp => {
    if (!pp.r) return; const pr = parseRef(pp.r); if (!pr) return;
    const k = cmpKeyOf({ p: pr }); if (seen.has(k)) return; seen.add(k); out.push({ t: pp.r, p: pr });
  }));
  out.sort(cmpOrder); return out;
};
const cmpFact = (c, re) => { const f = (c.facts || []).find(x => re.test(x[0])); return f ? f[1] : ''; };
const cmpEra = c => [(ERA[c.era] || {}).title || '', c.testament === 'nt' ? 'العهد الجديد' : 'العهد القديم'].filter(Boolean).join(' · ');
function cmpPick(excludeId, cb) {
  const old = document.getElementById('cmpick'); if (old) old.remove();
  const d = document.createElement('div');
  d.id = 'cmpick'; d.className = 'cmpick'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'اختر شخصية');
  d.innerHTML = `<div class="cmpickIn"><div class="cmpickH"><b>اختر شخصية</b><button class="x" id="cpkX" aria-label="إغلاق">×</button></div><input id="cpkQ" type="search" placeholder="اكتب اسم الشخصية" autocomplete="off" aria-label="بحث عن شخصية"><div class="cmpickL" id="cpkL"></div></div>`;
  document.body.appendChild(d);
  const all = DATA.characters.filter(c => c.id !== excludeId);
  const draw = q => {
    const s = q ? all.filter(c => (c.name + ' ' + (c.aliases || []).join(' ')).indexOf(q) >= 0).slice(0, 80) : all.slice(0, 80);
    const L = document.getElementById('cpkL'); if (!L) return;
    L.innerHTML = s.map(c => `<button class="cpk" data-id="${c.id}"><span class="av" aria-hidden="true">${esc(initial(c.name))}</span><span>${esc(c.name)}</span><small>${esc(cmpEra(c))}</small></button>`).join('') || '<p class="kempty">مفيش نتائج.</p>';
    L.querySelectorAll('.cpk').forEach(x => x.onclick = () => { d.remove(); cb(x.dataset.id); });
  };
  draw('');
  const q = document.getElementById('cpkQ');
  q.oninput = e => draw(e.target.value.trim());
  document.getElementById('cpkX').onclick = () => d.remove();
  d.onclick = e => { if (e.target === d) d.remove(); };
  setTimeout(() => { const x = document.getElementById('cpkQ'); if (x) x.focus(); }, 60);
}
function renderCmp(id1, id2) {
  const a = BY[id1], b = BY[id2];
  if (!a || !b) { location.hash = a ? '#/c/' + id1 : '#/'; return; }
  const need = [a, b].filter(c => !FULL && !c._f);
  if (need.length) {
    $app.innerHTML = header(false) + '<div class="view"><div class="empty">جارٍ تحميل السيرة…</div></div>';
    Promise.all(need.map(c => loadChar(c.id).catch(() => null))).then(() => { if (location.hash.indexOf('#/cmp/') === 0) renderCmp(id1, id2); });
    return;
  }
  const ra = cmpRefs(a), rb = cmpRefs(b);
  const rows = [
    { t: 'العصر', v: [cmpEra(a), cmpEra(b)] },
    { t: 'الأسفار', v: [a.books || '', b.books || ''] },
    { t: 'معنى الاسم', v: [cmpFact(a, /اسم/), cmpFact(b, /اسم/)], long: 1 },
    { t: 'أهم الأحداث', v: [(a.events || []).map(stripRefs).join(' · '), (b.events || []).map(stripRefs).join(' · ')], long: 1 },
    { t: 'الدرس', v: [stripRefs(a.lesson || ''), stripRefs(b.lesson || '')], long: 1 },
    { t: 'آياته في السيرة', verses: [ra, rb] }
  ];
  const cell = (c, i, r) => {
    const head = `<span class="cw">${esc(c.name)}</span>`;
    if (r.verses) {
      const list = r.verses[i], shown = list.slice(0, 6);
      const chips = shown.map(x => `<span class="vv">${esc(x.t)}</span>`).join('');
      const more = list.length > shown.length ? `<span class="vn">+${ar(list.length - shown.length)}</span>` : '';
      return `<div class="cmpCell">${head}${list.length ? `<div class="cmpV">${chips}${more}</div><a class="cmpGo" href="#/c/${c.id}">الرحلة كاملة ←</a>` : '<span class="cmpEmpty">مفيش آيات مفصّلة في سيرته.</span>'}</div>`;
    }
    const txt = (r.v[i] || '').trim();
    if (!txt) return `<div class="cmpCell">${head}<span class="cmpEmpty">مش مذكور في سيرته.</span></div>`;
    const long = r.long && txt.length > 190;
    return `<div class="cmpCell">${head}<p class="${long ? 'cl' : ''}">${esc(txt)}</p>${long ? '<button class="cmpMore" type="button">المزيد</button>' : ''}</div>`;
  };
  const body = rows.map((r, ri) => `<section class="cmpRow" data-r="${ri}"><h3>${r.t}</h3><div class="cmpPair">${cell(a, 0, r)}${cell(b, 1, r)}</div></section>`).join('');
  CURID = a.id;
  $app.innerHTML = header(false) + `<main class="wrap tn view" style="--h:${hue(a.era)}"><div class="col">
  <a class="back" href="#/c/${a.id}">→ سيرة ${esc(a.name)}</a>
  <div class="cmpTop">
    <a class="cmpWho" href="#/c/${a.id}">${av(a)}<b>${esc(a.name)}</b><small>${esc(cmpEra(a))}</small></a>
    <button class="cmpSwap" id="cmpSwap" type="button" aria-label="اقلب المقارنة">⇄</button>
    <a class="cmpWho" href="#/c/${b.id}">${av(b)}<b>${esc(b.name)}</b><small>${esc(cmpEra(b))}</small></a>
  </div>
  ${body}
  <div class="acts"><button class="act" id="cmpB">⇄ غيّر الشخصية التانية</button></div>
  </div></main>`;
  wireCommon();
  document.getElementById('cmpSwap').onclick = () => { location.hash = '#/cmp/' + b.id + '/' + a.id; };
  document.getElementById('cmpB').onclick = () => cmpPick(a.id, id2 => { location.hash = '#/cmp/' + a.id + '/' + id2; });
  document.querySelectorAll('.cmpMore').forEach(btn => btn.onclick = () => { const row = btn.closest('.cmpRow'); row.classList.toggle('open'); btn.textContent = row.classList.contains('open') ? 'أقل' : 'المزيد'; });
  window.scrollTo(0, 0);
  document.documentElement.style.setProperty('--top', (document.querySelector('.top').offsetHeight - 1) + 'px');
  document.body.className = 'mo mo-' + motif(a.era); document.body.style.setProperty('--h', hue(a.era));
}
function wireCommon() {
  syncBack();
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { query = ''; location.hash = b.dataset.go; if (location.hash === b.dataset.go || b.dataset.go === '#/') route(); });
  document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => {
    zoom = +b.dataset.z === 0 ? 1 : Math.min(1.6, Math.max(0.7, +(zoom + (+b.dataset.z) * 0.05).toFixed(2))); store.set('zoom', zoom); applyPrefs();
  });
  document.querySelectorAll('[data-lh]').forEach(b => b.onclick = () => {
    lhi = (lhi + 1) % LM.length; store.set('lh', lhi); applyPrefs();
    let t = document.querySelector('.lhtoast'); if (!t) { t = document.createElement('div'); t.className = 'lhtoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = 'تباعد الأسطر: ' + (lhi + 1).toLocaleString('ar-EG') + ' من ' + LM.length.toLocaleString('ar-EG') + (lhi === LD ? ' (الأصلي)' : ''); t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 1400);
  });
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = e => { e.preventDefault(); goBack(); });
  const t = document.querySelector('[data-theme-toggle]');
  if (t) t.onclick = () => { theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('theme', theme); applyPrefs(); t.setAttribute('aria-label', theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'); };
  document.querySelectorAll('.sec .sech').forEach(b => b.onclick = () => {
    const s = b.closest('.sec'), open = s.getAttribute('data-open') !== '0';
    s.setAttribute('data-open', open ? '0' : '1');
    b.setAttribute('aria-expanded', open ? 'false' : 'true');
    const st = store.get('secs', {}); st[s.dataset.sec] = !open; store.set('secs', st);
  });
  document.querySelectorAll('.fact .fl').forEach(b => b.onclick = () => {
    const f = b.closest('.fact'), open = f.getAttribute('data-open') !== '0';
    f.setAttribute('data-open', open ? '0' : '1');
    b.setAttribute('aria-expanded', open ? 'false' : 'true');
  });
}
addEventListener('scroll', () => {
  const pg = document.getElementById('prog');
  if (!pg) return;
  const h = document.documentElement, max = h.scrollHeight - h.clientHeight;
  pg.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, h.scrollTop / max) : 0) + ')';
}, { passive: true });
const HSTK = [];
function goBack() {
  const cur = decodeURIComponent(location.hash || '#/');
  while (HSTK.length && HSTK[HSTK.length - 1] === cur) HSTK.pop();
  const prev = HSTK.pop();
  if (prev && prev !== cur) location.hash = prev;
  else if (cur !== '#/') location.hash = '#/';
  else return;   /* على الجذر: مفيش خروج */
}
/* زر الرجوع في الشريط الرفيع: بيمشي على goBack بتاع التطبيق.
   مرة واحدة على document — مش جوّه wireCommon، لأن wireCommon بيترسم مع كل صفحة
   وكل مرة كانت بتضيف مستمع جديد فـ goBack كان بيتنفّذ مرتين ويرجع للجذر. */
document.addEventListener('click', ev => {
  const cb = ev.target.closest && ev.target.closest('.appbar-back');
  if (!cb) return;
  ev.preventDefault();
  goBack();
}, true);
function route() {
  const h = decodeURIComponent(location.hash || '#/');
  if (HSTK[HSTK.length - 1] !== h) HSTK.push(h);
  let m;
  if ((m = h.match(/^#\/c\/(\w+)/))) renderChar(m[1]);
  else if ((m = h.match(/^#\/cmp\/(\w+)\/(\w+)/))) renderCmp(m[1], m[2]);
  else if ((m = h.match(/^#\/(time|alpha)(?:\/(.+))?$/))) { mode = m[1]; sub = m[2] ? decodeURIComponent(m[2]) : ''; if (!m[2]) query = ''; renderHome(false); window.scrollTo(0, 0); }
  else if ((m = h.match(/^#\/s\/(.*)/))) { query = m[1]; sub = ''; renderHome(false); window.scrollTo(0, 0); }
  else { renderPick(); window.scrollTo(0, 0); }
}

/* ---------- install / offline / update ---------- */
let deferred = null;
/* شريط التثبيت: بياخد مسافة سفلية بقدر ارتفاعه، بيختفي مع النزول ويرجع مع الطلوع */
function ibarPad(on, h) {
  try {
    if (on) { document.body.style.setProperty('--ibar-h', h + 'px'); document.body.classList.add('has-ibar'); }
    else { document.body.classList.remove('has-ibar'); document.body.style.removeProperty('--ibar-h'); }
  } catch (_) { }
}
function banner(html, id) {
  document.getElementById(id)?.remove();
  const d = document.createElement('div'); d.className = 'bar'; d.id = id; d.setAttribute('role', 'status'); d.innerHTML = html; document.body.appendChild(d);
  requestAnimationFrame(() => { if (document.body.contains(d)) ibarPad(true, Math.round(d.getBoundingClientRect().height) + 24); });
  return d;
}
function dropBanner(b) {
  if (!b) return;
  b.classList.add('ibar-out');
  setTimeout(() => { b.remove(); if (!document.querySelector('.bar')) ibarPad(false); }, 220);
}
(function () {
  let lastY = 0, hid = false;
  addEventListener('scroll', () => {
    const b = document.querySelector('.bar');
    if (!b) { lastY = pageYOffset || 0; return; }
    const y = pageYOffset || 0;
    if (y > lastY + 6 && y > 80 && !hid) { hid = true; b.classList.add('ibar-hidden'); }
    else if (y < lastY - 6 && hid) { hid = false; b.classList.remove('ibar-hidden'); }
    lastY = y;
  }, { passive: true });
})();
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferred = e;
  if (store.get('instdismiss', 0)) return;
  const b = banner('<span>ثبّت التطبيق على جهازك ليفتح مثل أي تطبيق وبدون إنترنت.</span><button id="inst">تثبيت</button><button class="x" id="no" aria-label="إغلاق">×</button>', 'ibar');
  b.querySelector('#inst').onclick = async () => { deferred.prompt(); await deferred.userChoice; dropBanner(b); };
  b.querySelector('#no').onclick = () => { store.set('instdismiss', 1); store.set('iosdismiss', 1); dropBanner(b); };
});
/* نص التثبيت بيتغيّر حسب الجهاز: آيفون/آيباد ← المشاركة، أندرويد ← قائمة المتصفح، كمبيوتر ← أيقونة شريط العنوان */
function installHint() {
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (standalone || store.get('instdismiss', 0) || store.get('iosdismiss', 0)) return;
  if (deferred) return;                       /* فيه زرار تثبيت رسمي من المتصفح — مش محتاجين نص */
  const ua = navigator.userAgent || '';
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  let msg;
  if (ios) msg = 'للتثبيت على الآيفون أو الآيباد: اضغط زر المشاركة <b>⎋</b> في سفاري، ثم «إضافة إلى الشاشة الرئيسية».';
  else if (android) msg = 'للتثبيت على أندرويد: افتح قائمة المتصفح <b>⋮</b> واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
  else msg = 'للتثبيت على الكمبيوتر: اضغط أيقونة التثبيت <b>⊕</b> في شريط العنوان، أو من قائمة المتصفح اختر «تثبيت التطبيق».';
  const b = banner('<span>' + msg + '</span><button class="x" aria-label="إغلاق">×</button>', 'ibar');
  b.querySelector('button').onclick = () => { store.set('iosdismiss', 1); store.set('instdismiss', 1); dropBanner(b); };
}
function markReady() { swReady = true; }
async function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (navigator.serviceWorker.controller) markReady();
    navigator.serviceWorker.ready.then(markReady);
    /* بانر التحديث القديم اتشال: زرار «حدّث الآن» الموحّد (update-pill.js) هو اللي بيعرض التحديث */
    let reloaded = false;
    const hadCtrl = !!navigator.serviceWorker.controller;
    /* أول زيارة: الـSW بيثبت وياخد التحكم، وده مش تحديث — مفيش داعي لإعادة تحميل الصفحة كلها */
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || !hadCtrl) return; reloaded = true; location.reload(); });
    reg.update().catch(() => {});
  } catch (_) {}
}
addEventListener('keydown', e => { if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { const q = document.getElementById('q'); if (q) { e.preventDefault(); q.focus(); } } });
addEventListener('hashchange', route);
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyPrefs);

applyPrefs();
/* هيكل فوري: الرأس والعنوان يظهران قبل وصول البيانات */
$app.innerHTML = `<header class="top"${(typeof CURID !== "undefined" && CURID && BY[CURID]) ? ` data-chip="${esc(BY[CURID].name)}"` : (query ? ' data-chip="نتايج البحث"' : '')}><div class="wrap">
    <div class="tplhead">
    <button class="moon" data-theme-toggle aria-label="${document.documentElement.dataset.theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}">${ICON_THEME}</button>
    ${(() => { const t = upHref(); return `<span class="appicon" aria-hidden="true"><img src="${(window.BC && window.BC.key ? '../' : '') + 'icons/apple-touch-icon.png'}" width="84" height="84" alt=""></span><a class="bk" href="${t}" data-back aria-label="رجوع"><span class="bl">رجوع</span></a>`; })()}
    <h1>${esc(TITLE)}</h1>
    <p class="sub">${(window.BC && window.BC.key === 'men') ? 'رجال الكتاب المقدس' : (window.BC && window.BC.key === 'women') ? 'نساء الكتاب المقدس' : 'دليل شخصيات الكتاب المقدس'}</p>
  </div>
  <div class="row tools"><div class="tgroup">
  <button class="tbtn" data-z="-1" aria-label="تصغير الخط">أ−</button>
  <button class="tbtn zv" data-z="0" aria-label="إعادة الحجم الأصلي">${zp()}</button>
  <button class="tbtn" data-z="1" aria-label="تكبير الخط">أ+</button>
  <button class="tbtn" data-lh aria-label="تباعد الأسطر"><svg class="lhic" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5.5h12M9 12h12M9 18.5h12"/><path d="M4 7v10"/><path d="M1.8 9 4 6.8 6.2 9"/><path d="M1.8 15 4 17.2 6.2 15"/></svg></button>
  </div></div>
</div></header><div class="view"><section class="hero"><div class="wrap">
  <p class="kick">دليل الكتاب المقدس</p>
  <p>سيرة كل شخصية بمراجعها: معنى الاسم، القصة، الأحداث، والدرس.</p>
</div></section><main class="wrap"><div class="grid">${Array.from({length: 6}).map(() => '<div class="card sk" aria-hidden="true"><span class="sk-av"></span><span class="sk-l"></span><span class="sk-l s"></span></div>').join('')}</div></main></div>`;
load().then(() => { route(); registerSW(); setTimeout(installHint, 1200); startFull(); }).catch(() => {
  if (recoverOnce()) { $app.innerHTML = '<div class="empty">جارٍ إصلاح النسخة المحفوظة…</div>'; return; }
  $app.innerHTML = '<div class="empty">تعذّر تحميل البيانات.<br><button id="retry">إعادة المحاولة</button></div>';
  const b = document.getElementById('retry'); if (b) b.onclick = () => location.reload();
});
})();
