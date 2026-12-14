(function () {
'use strict';

var DEF = { name: 'فيلورا', whatsapp: '', cur: 'ج', note: 'أسعار الجملة للمتخصصات وتجار الجملة فقط' };
var store = Object.assign({}, DEF), products = [], user = null;
var editMode = true, q = '', cat = '', loaded = false, loadErr = '', msg = '', msgTimer = 0;
var imgMem = {}, imgWait = {};
var cart = {}, onCart = null, openCard = null, tracked = false;
var db = null, auth = null;

function $(s, r) { return (r || document).querySelector(s); }
function h(tag, props) {
  var e = document.createElement(tag);
  props = props || {};
  for (var k in props) {
    var v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (var i = 2; i < arguments.length; i++) {
    var c = arguments[i];
    (Array.isArray(c) ? c : [c]).forEach(function (n) {
      if (n == null || n === false) return;
      e.append(n.nodeType ? n : document.createTextNode(n));
    });
  }
  return e;
}
function fmt(n) { return (Math.round(Number(n) * 100) / 100).toLocaleString('en-US'); }
function cur() { return store.cur || 'ج'; }
function tiersOf(p) { return (p.tiers || []).slice().sort(function (a, b) { return a.q - b.q; }); }
function perPiece(p, t) { return p.mode === 'bundle' ? t.p / t.q : t.p; }
function bestIdx(p, ts) {
  if (ts.length < 2) return -1;
  var bi = 0;
  ts.forEach(function (t, i) { if (perPiece(p, t) < perPiece(p, ts[bi])) bi = i; });
  return bi;
}
function safeImg(s) { return typeof s === 'string' && s.indexOf('data:image/') === 0; }
function waNumber() {
  var d = String(store.whatsapp || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.indexOf('00') === 0) d = d.slice(2);
  else if (d.charAt(0) === '0') d = '20' + d.slice(1);
  return d;
}
function norm(id, v) {
  var ts = v && v.tiers;
  ts = Array.isArray(ts) ? ts : (ts ? Object.keys(ts).map(function (k) { return ts[k]; }) : []);
  ts = ts.filter(Boolean).map(function (t) { return { q: Number(t.q), p: Number(t.p) }; })
         .filter(function (t) { return t.q >= 1 && isFinite(t.p); });
  v = v || {};
  return { id: id, name: String(v.name || ''), cat: String(v.cat || ''), desc: String(v.desc || ''),
           mode: v.mode === 'bundle' ? 'bundle' : 'piece', tiers: ts, out: !!v.out,
           hasImg: !!v.hasImg, ts: Number(v.ts) || 0, disc: Math.min(90, Math.max(0, Number(v.disc) || 0)) };
}
function flash(t) {
  msg = t; renderBar();
  clearTimeout(msgTimer);
  msgTimer = setTimeout(function () { msg = ''; renderBar(); }, 5000);
}
function failMsg(e) {
  if (e && (e.code === 'PERMISSION_DENIED' || /permission/i.test(e.message || ''))) return 'الحساب ده مش صاحب الكتالوج. راجع الـ UID في قواعد قاعدة البيانات.';
  return 'حصلت مشكلة في الحفظ. اتأكد من النت وحاول تاني.';
}

/* ---------- skeleton ---------- */
var app = $('#app');
var headEl = h('header', { class: 'hero' });
var heroIn = h('div', { class: 'in' });
headEl.append(heroIn);
var searchIn = h('input', { id: 'search', class: 'search', type: 'search', placeholder: 'ابحث عن منتج', 'aria-label': 'ابحث عن منتج', oninput: function (e) { q = e.target.value.trim(); renderGrid(); } });
var chipsEl = h('div', { class: 'chips' });
var ctlEl = h('section', { class: 'ctl' }, h('div', { class: 'in' }, searchIn, chipsEl));
var gridHost = h('main', { class: 'in' });
var footEl = h('footer', { class: 'foot' });
var bar = h('div', { class: 'bar', hidden: true });
var cartBar = h('div', { class: 'cartbar', hidden: true });
app.append(headEl, ctlEl, gridHost, footEl, bar, cartBar);

/* ---------- install ---------- */
var deferred = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; renderHead(); });
window.addEventListener('appinstalled', function () { deferred = null; renderHead(); });
function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone; }
function installClick() {
  if (deferred) { deferred.prompt(); deferred.userChoice.then(function () { deferred = null; renderHead(); }); return; }
  sheet('تنزيل التطبيق', [
    h('ol', { class: 'how' },
      h('li', { text: 'أندرويد (كروم): اضغط على النقط التلاتة فوق، وبعدين "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".' }),
      h('li', { text: 'آيفون (سفاري): اضغط زر المشاركة، وبعدين "إضافة إلى الشاشة الرئيسية".' })),
    h('p', { class: 'hint', text: 'هتلاقي أيقونة الكتالوج على الشاشة وتفتح زي أي تطبيق.' })
  ], function (close) { return [h('button', { type: 'button', class: 'btn pri', text: 'تمام', onclick: close })]; });
}

/* ---------- rendering ---------- */
function renderHead() {
  var wa = waNumber();
  var btns = h('div', { class: 'hbtns' });
  if (wa) btns.append(h('a', { class: 'btn gold', href: 'https://wa.me/' + wa, target: '_blank', rel: 'noopener', text: 'كلمنا على واتساب' }));
  if (!standalone()) btns.append(h('button', { type: 'button', class: 'btn ghost', text: 'نزّل التطبيق', onclick: installClick }));
  heroIn.replaceChildren(
    h('span', { class: 'kicker', text: 'أسعار الجملة' }),
    h('h1', { text: store.name || DEF.name }),
    store.note ? h('p', { class: 'note', text: store.note }) : null,
    btns.childNodes.length ? btns : null);
  var cats = [];
  products.forEach(function (p) { if (p.cat && cats.indexOf(p.cat) < 0) cats.push(p.cat); });
  if (cat && cats.indexOf(cat) < 0) cat = '';
  chipsEl.replaceChildren();
  chipsEl.hidden = !cats.length;
  if (cats.length) {
    chipsEl.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(cat === ''), text: 'الكل', onclick: function () { cat = ''; renderHead(); renderGrid(); } }));
    cats.forEach(function (c) {
      chipsEl.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(cat === c), text: c, onclick: function () { cat = c; renderHead(); renderGrid(); } }));
    });
  }
}

var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
  es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); fillSlot(en.target); } });
}, { rootMargin: '300px' }) : null;
function fillSlot(slot) {
  var id = slot.getAttribute('data-pid');
  loadImg(id).then(function (src) {
    if (src && slot.isConnected) slot.replaceChildren(h('img', { src: src, alt: slot.getAttribute('data-alt') || '' }));
    else if (!src) slot.replaceChildren(h('span', { class: 'ph', text: 'بدون صورة' }));
  });
}
function loadImg(id) {
  if (imgMem[id] !== undefined) return Promise.resolve(imgMem[id]);
  if (imgWait[id]) return imgWait[id];
  imgWait[id] = db.ref('catalog/images/' + id).once('value').then(function (s) {
    var v = s.val(); imgMem[id] = safeImg(v) ? v : ''; delete imgWait[id]; return imgMem[id];
  }).catch(function () { delete imgWait[id]; return ''; });
  return imgWait[id];
}

function discounted(p, x) { return p.disc > 0 ? Math.round(x * (100 - p.disc)) / 100 : x; }
function tierRow(p, t, isBest, many) {
  // العميل بيشوف إجمالي الكمية بس. سعر القطعة مش بيظهر.
  var base = p.mode === 'bundle' ? t.p : t.p * t.q, total = discounted(p, base);
  var qty = h('span', { class: 'qty' }, t.q <= 1 ? 'قطعة واحدة' : t.q + ' قطع');
  if (isBest && many) qty.append(h('span', { class: 'best-tag', text: 'أوفر سعر' }));
  var price = h('span', { class: 'pr' });
  if (p.disc > 0) price.append(h('s', { class: 'was', text: fmt(base) + ' ' + cur() }), h('span', { text: fmt(total) + ' ' + cur() }));
  else price.textContent = fmt(total) + ' ' + cur();
  return h('li', { class: isBest ? 'best' : '' }, qty, price, p.out ? null : ctl(p, t));
}

function setOpen(c, on) {
  if (!c) return;
  c.classList.toggle('open', on);
  var b = c.querySelector('.dtoggle'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
}
function toggleDesc(c) {
  if (openCard === c) { setOpen(c, false); openCard = null; return; }
  setOpen(openCard, false); openCard = c; setOpen(c, true);
}
document.addEventListener('click', function (e) { if (openCard && !openCard.contains(e.target)) { setOpen(openCard, false); openCard = null; } });

function card(p) {
  var ts = tiersOf(p), bi = bestIdx(p, ts), editing = !!user && editMode;
  var acts = [];
  if (editing) acts.push(h('button', { type: 'button', class: 'btn sm', text: 'تعديل', onclick: function () { openEditor(p); } }));
  var slot = h('div', { class: 'slot', 'data-pid': p.hasImg ? p.id : null, 'data-alt': p.name },
    p.hasImg ? h('span', { class: 'ph', text: '...' }) : h('span', { class: 'ph', text: 'بدون صورة' }));
  if (p.hasImg) {
    if (imgMem[p.id]) fillSlot(slot);
    else if (io) io.observe(slot);
    else fillSlot(slot);
  }
  var el;
  el = h('article', { class: 'card' + (p.out ? ' out' : '') },
    h('div', { class: 'thumb' }, slot,
      p.out ? h('span', { class: 'tag-out', text: 'نفذت الكمية' }) : null,
      p.disc > 0 ? h('span', { class: 'tag-disc', text: 'خصم ' + p.disc + '%' }) : null,
      p.desc ? h('div', { class: 'dpanel', role: 'region', 'aria-label': 'وصف ' + p.name },
        h('button', { type: 'button', class: 'dclose', 'aria-label': 'إغلاق الوصف', text: '×', onclick: function () { toggleDesc(el); } }),
        h('p', { text: p.desc })) : null),
    h('div', { class: 'body' },
      p.cat ? h('div', { class: 'cat', text: p.cat }) : null,
      h('h3', { text: p.name }),
      p.desc ? h('button', { type: 'button', class: 'dtoggle', 'aria-expanded': 'false', text: 'عن المنتج', onclick: function () { toggleDesc(el); } }) : null,
      ts.length ? h('div', { class: 'min', text: 'أقل كمية: ' + ts[0].q + ' قطع' }) : null,
      h('ul', { class: 'tiers' }, ts.map(function (t, i) { return tierRow(p, t, i === bi, ts.length > 1); })),
      acts.length ? h('div', { class: 'actions' }, acts) : null));
  return el;
}

function renderGrid() {
  openCard = null;
  gridHost.replaceChildren();
  if (!db) {
    gridHost.append(h('div', { class: 'setup' }, 'الكتالوج لسه متضبطش. افتح ملف firebase-config.js والصق إعدادات Firebase بتاعتك فيه.'));
    return;
  }
  if (!loaded) {
    gridHost.append(h('div', { class: 'empty' }, h('span', { text: loadErr || 'بيحمّل الكتالوج...' })));
    return;
  }
  if (!products.length) {
    gridHost.append(h('div', { class: 'empty' },
      h('strong', { text: user ? 'ابدأ بأول منتج' : 'الكتالوج لسه فاضي' }),
      h('span', { text: user ? 'ضيف صورة واسم المنتج وأسعار الشرائح، مثلاً 3 قطع بسعر و6 قطع بسعر أقل.' : 'هتلاقي هنا المنتجات وأسعار الجملة قريباً.' }),
      user ? h('button', { type: 'button', class: 'btn pri', text: 'إضافة منتج', onclick: function () { openEditor(null); } }) : null));
    return;
  }
  var list = products.filter(function (p) {
    if (cat && p.cat !== cat) return false;
    if (q && (p.name + ' ' + p.cat + ' ' + p.desc).toLowerCase().indexOf(q.toLowerCase()) < 0) return false;
    return true;
  });
  if (!list.length) { gridHost.append(h('div', { class: 'empty' }, h('strong', { text: 'مفيش نتائج' }), h('span', { text: 'جرب كلمة تانية أو اختار "الكل".' }))); return; }
  gridHost.append(h('div', { class: 'grid' }, list.map(card)));
}

function renderFoot() {
  footEl.replaceChildren();
  if (db && !user) footEl.append(h('button', { type: 'button', text: 'دخول صاحب الكتالوج', onclick: openLogin }));
}

function renderBar() {
  if (!user) { bar.hidden = true; return; }
  bar.hidden = false;
  var inner = h('div', { class: 'bar-in' });
  inner.append(h('div', { class: 'st', role: 'status', text: msg || (editMode ? 'وضع التعديل: أي تغيير بيتحفظ وبيظهر للعملاء على طول.' : 'ده شكل الكتالوج عند العميل.') }));
  if (editMode) {
    inner.append(h('button', { type: 'button', class: 'btn sm', text: '+ منتج', onclick: function () { openEditor(null); } }));
    inner.append(h('button', { type: 'button', class: 'btn sm', text: 'الإعدادات', onclick: openSettings }));
    inner.append(h('button', { type: 'button', class: 'btn sm gold', text: 'لوحة المتابعة', onclick: openDashboard }));
  }
  inner.append(h('button', { type: 'button', class: 'btn sm', text: editMode ? 'شكل العميل' : 'رجوع للتعديل', onclick: function () { editMode = !editMode; renderGrid(); renderBar(); } }));
  inner.append(h('button', { type: 'button', class: 'btn sm', text: 'خروج', onclick: function () { auth.signOut(); } }));
  bar.replaceChildren(inner);
}
function renderAll() { renderHead(); renderGrid(); renderFoot(); renderBar(); }

/* ---------- sheets ---------- */
var stack = [];
function sheet(title, body, foot, wide) {
  var ov, box;
  function close() { ov.remove(); stack = stack.filter(function (s) { return s !== close; }); if (!stack.length) document.body.classList.remove('lock'); }
  box = h('div', { class: 'sheet' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sh-head' }, h('h2', { text: title }), h('button', { type: 'button', class: 'x', 'aria-label': 'إغلاق', text: '×', onclick: close })),
    h('div', { class: 'sh-body' }, body),
    h('div', { class: 'sh-foot' }, foot(close)));
  ov = h('div', { class: 'ov', onclick: function (e) { if (e.target === ov) close(); } }, box);
  document.body.append(ov); document.body.classList.add('lock'); stack.push(close);
  return close;
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && stack.length) stack[stack.length - 1](); });
function fld(id, label, input, hint) { return h('div', { class: 'fld' }, h('label', { for: id, text: label }), input, hint ? h('p', { class: 'hint', text: hint }) : null); }

function compress(file) {
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var M = 600, w = im.naturalWidth, hh = im.naturalHeight, s = Math.min(1, M / Math.max(w, hh));
      w = Math.round(w * s); hh = Math.round(hh * s);
      var c = document.createElement('canvas'); c.width = w; c.height = hh;
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.drawImage(im, 0, 0, w, hh);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.72));
    };
    im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
    im.src = url;
  });
}

function openLogin() {
  var err = h('p', { class: 'err', role: 'alert' });
  var em = h('input', { id: 'l-email', type: 'email', autocomplete: 'username', inputmode: 'email' });
  var pw = h('input', { id: 'l-pass', type: 'password', autocomplete: 'current-password' });
  var close;
  function go() {
    err.textContent = '';
    if (!em.value.trim() || !pw.value) { err.textContent = 'اكتب الإيميل وكلمة السر.'; return; }
    auth.signInWithEmailAndPassword(em.value.trim(), pw.value).then(function () { close(); })
      .catch(function (e) { err.textContent = (e && /network/i.test(e.code || '')) ? 'مفيش نت.' : 'الإيميل أو كلمة السر غلط.'; });
  }
  pw.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  close = sheet('دخول صاحب الكتالوج', [fld('l-email', 'الإيميل', em), fld('l-pass', 'كلمة السر', pw), err],
    function (c) { return [h('button', { type: 'button', class: 'btn pri', text: 'دخول', onclick: go }), h('button', { type: 'button', class: 'btn', text: 'إلغاء', onclick: c })]; });
}

function openEditor(p) {
  var isNew = !p;
  var d = p ? JSON.parse(JSON.stringify(p)) : { id: db.ref('catalog/products').push().key, name: '', cat: '', desc: '', mode: 'piece', tiers: [{ q: 3, p: '' }, { q: 6, p: '' }], out: false, hasImg: false, ts: 0, disc: 0 };
  d.img = ''; d.cost = ''; var imgChanged = false, costTouched = false;
  var err = h('p', { class: 'err', role: 'alert' });
  var prev = h('div', { class: 'prev' });
  var rmImg = h('button', { type: 'button', class: 'btn sm', text: 'حذف الصورة', onclick: function () { d.img = ''; imgChanged = true; drawPrev(); } });
  function drawPrev() { prev.replaceChildren(safeImg(d.img) ? h('img', { src: d.img, alt: '' }) : h('span', { class: 'ph', text: 'بدون صورة' })); rmImg.hidden = !d.img; }
  if (!isNew && d.hasImg) loadImg(d.id).then(function (src) { if (!imgChanged && src) { d.img = src; drawPrev(); } });
  var file = h('input', { type: 'file', id: 'f-img', accept: 'image/*', hidden: true, onchange: function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    err.textContent = '';
    compress(f).then(function (u) { d.img = u; imgChanged = true; drawPrev(); })
      .catch(function () { err.textContent = 'الصورة دي مش مدعومة. جرب صورة JPG أو PNG.'; });
    e.target.value = '';
  } });
  var tiersBox = h('div', { class: 'fld' });
  var modeSel = h('select', { id: 'f-mode', onchange: function (e) { d.mode = e.target.value; drawTiers(); } },
    h('option', { value: 'piece', text: 'أكتب سعر القطعة (الإجمالي بيتحسب)' }),
    h('option', { value: 'bundle', text: 'أكتب إجمالي الكمية' }));
  modeSel.value = d.mode;
  function drawTiers() {
    var piece = d.mode !== 'bundle';
    tiersBox.replaceChildren(h('span', { class: 'lb', text: 'شرائح الأسعار' }));
    d.tiers.forEach(function (t, i) {
      tiersBox.append(h('div', { class: 'trow' },
        h('div', { class: 'fld' }, h('label', { for: 'f-q' + i, text: 'الكمية (قطع)' }),
          h('input', { id: 'f-q' + i, type: 'number', inputmode: 'numeric', min: '1', step: '1', value: t.q, oninput: function (e) { t.q = e.target.value; marginHint(); } })),
        h('div', { class: 'fld' }, h('label', { for: 'f-p' + i, text: piece ? 'سعر القطعة (مش بيظهر للعميل)' : 'إجمالي الكمية' }),
          h('input', { id: 'f-p' + i, type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: t.p, oninput: function (e) { t.p = e.target.value; marginHint(); } })),
        h('button', { type: 'button', class: 'btn sm', 'aria-label': 'حذف الشريحة', text: 'حذف', onclick: function () { d.tiers.splice(i, 1); drawTiers(); } })));
    });
    tiersBox.append(h('button', { type: 'button', class: 'btn sm', style: 'align-self:flex-start', text: '+ شريحة سعر', onclick: function () { d.tiers.push({ q: '', p: '' }); drawTiers(); } }));
    tiersBox.append(h('p', { class: 'hint', text: piece ? 'العميل بيشوف إجمالي الكمية بس، وسعر القطعة مش بيظهر له. مثال: 4 قطع وسعر القطعة 600 يظهر 2,400.' : 'العميل بيشوف إجمالي الكمية بس. مثال: 4 قطع بـ 2400. أصغر كمية هي أقل كمية للجملة.' }));
  }
  var marginEl = h('p', { class: 'hint', 'aria-live': 'polite' });
  function marginHint() {
    var cost = Number(d.cost), disc = Math.min(90, Math.max(0, Number(d.disc) || 0)), worst = Infinity;
    marginEl.className = 'hint';
    if (!(cost > 0)) { marginEl.textContent = 'اكتب سعر التكلفة (لو عرفته) وهيتحسب الربح هنا وفي لوحة المتابعة.'; return; }
    d.tiers.forEach(function (t) {
      var qq = Number(t.q), pp = Number(t.p);
      if (qq >= 1 && pp > 0) worst = Math.min(worst, (d.mode === 'bundle' ? pp / qq : pp) * (100 - disc) / 100);
    });
    if (!isFinite(worst)) { marginEl.textContent = ''; return; }
    var m = worst - cost;
    marginEl.textContent = 'أقل ربح للقطعة (أرخص شريحة بعد الخصم): ' + fmt(m) + ' ' + cur() + ' (' + Math.round(m / worst * 100) + '%)';
    if (m < 0) marginEl.className = 'hint err';
  }
  var discIn = h('input', { id: 'f-disc', type: 'number', inputmode: 'decimal', min: '0', max: '90', step: 'any', value: d.disc > 0 ? d.disc : '', oninput: function (e) { d.disc = e.target.value; marginHint(); } });
  var costIn = h('input', { id: 'f-cost', type: 'number', inputmode: 'decimal', min: '0', step: 'any', value: '', oninput: function (e) { d.cost = e.target.value; costTouched = true; marginHint(); } });
  var cats = [];
  products.forEach(function (x) { if (x.cat && cats.indexOf(x.cat) < 0) cats.push(x.cat); });
  var body = [
    h('div', { class: 'fld' }, h('span', { class: 'lb', text: 'صورة المنتج' }),
      h('div', { class: 'imgrow' }, prev, h('div', { class: 'imgbtns' }, h('button', { type: 'button', class: 'btn sm', text: 'اختيار صورة', onclick: function () { file.click(); } }), rmImg, file))),
    fld('f-name', 'اسم المنتج', h('input', { id: 'f-name', type: 'text', value: d.name, oninput: function (e) { d.name = e.target.value; } })),
    fld('f-cat', 'القسم (اختياري)', h('input', { id: 'f-cat', type: 'text', list: 'f-cats', value: d.cat, oninput: function (e) { d.cat = e.target.value; } }), 'المنتجات في نفس القسم بتظهر تحت زر واحد فوق الكتالوج.'),
    h('datalist', { id: 'f-cats' }, cats.map(function (c) { return h('option', { value: c }); })),
    fld('f-desc', 'وصف قصير (اختياري)', h('textarea', { id: 'f-desc', oninput: function (e) { d.desc = e.target.value; } }, d.desc || '')),
    fld('f-mode', 'إزاي هتكتب السعر؟', modeSel),
    tiersBox,
    fld('f-disc', 'خصم على المنتج % (اختياري)', discIn, 'الخصم بيتطبق على كل الشرائح، والعميل بيشوف السعر قبل وبعد الخصم. سيبه فاضي لو مفيش خصم وهيظهر السعر العادي.'),
    fld('f-cost', 'سعر التكلفة للقطعة (اختياري، مش بيظهر للعميل)', costIn),
    marginEl,
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: 'f-out', checked: d.out || null, onchange: function (e) { d.out = e.target.checked; } }), 'نفذت الكمية (يظهر للعميل بدون زر الطلب)'),
    err];
  drawPrev(); drawTiers(); marginHint();
  if (!isNew) db.ref('private/costs/' + d.id).once('value').then(function (sn) {
    var v = Number(sn.val());
    if (v > 0 && !costTouched) { d.cost = v; costIn.value = v; marginHint(); }
  }).catch(function () {});
  sheet(isNew ? 'منتج جديد' : 'تعديل المنتج', body, function (close) {
    var saveBtn = h('button', { type: 'button', class: 'btn pri', text: 'حفظ' });
    var del = h('button', { type: 'button', class: 'btn dng', text: 'حذف المنتج', onclick: function () {
      if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'تأكيد الحذف'; return; }
      var u = {}; u['catalog/products/' + d.id] = null; u['catalog/images/' + d.id] = null; u['private/costs/' + d.id] = null;
      db.ref().update(u).then(function () { delete imgMem[d.id]; close(); flash('اتحذف.'); }).catch(function (e) { err.textContent = failMsg(e); });
    } });
    saveBtn.addEventListener('click', function () {
      var name = d.name.trim();
      if (!name) { err.textContent = 'اكتب اسم المنتج.'; return; }
      var map = {};
      d.tiers.forEach(function (t) { var qq = Math.floor(Number(t.q)), pp = Number(t.p); if (qq >= 1 && isFinite(pp) && pp > 0) map[qq] = { q: qq, p: pp }; });
      var tiers = Object.keys(map).map(function (k) { return map[k]; });
      if (!tiers.length) { err.textContent = 'ضيف شريحة سعر واحدة على الأقل (الكمية والسعر).'; return; }
      var hasImg = imgChanged ? !!d.img : !!d.hasImg;
      var disc = Math.min(90, Math.max(0, Number(d.disc) || 0)), cost = Number(d.cost);
      var rec = { name: name, cat: (d.cat || '').trim(), desc: (d.desc || '').trim(), mode: d.mode === 'bundle' ? 'bundle' : 'piece', tiers: tiers, out: !!d.out, hasImg: hasImg, ts: d.ts || Date.now(), disc: disc > 0 ? disc : null };
      var u = {}; u['catalog/products/' + d.id] = rec;
      if (imgChanged) u['catalog/images/' + d.id] = d.img || null;
      if (isNew || costTouched) u['private/costs/' + d.id] = cost > 0 ? cost : null;
      saveBtn.disabled = true; err.textContent = '';
      db.ref().update(u).then(function () {
        if (imgChanged) imgMem[d.id] = d.img || '';
        close(); flash('اتحفظ.');
      }).catch(function (e) { saveBtn.disabled = false; err.textContent = failMsg(e); });
    });
    var out = [saveBtn, h('button', { type: 'button', class: 'btn', text: 'إلغاء', onclick: close })];
    if (!isNew) out.push(del);
    return out;
  });
}

function openSettings() {
  var d = Object.assign({}, store);
  sheet('إعدادات الكتالوج', [
    fld('s-name', 'اسم الكتالوج', h('input', { id: 's-name', type: 'text', value: d.name, oninput: function (e) { d.name = e.target.value; } })),
    fld('s-note', 'سطر تعريفي (اختياري)', h('input', { id: 's-note', type: 'text', value: d.note || '', oninput: function (e) { d.note = e.target.value; } }), 'مثال: أسعار الجملة للتجار فقط.'),
    fld('s-wa', 'رقم واتساب للطلبات (اختياري)', h('input', { id: 's-wa', type: 'tel', inputmode: 'tel', value: d.whatsapp || '', oninput: function (e) { d.whatsapp = e.target.value; } }), 'اكتب الرقم زي 01012345678. يظهر زر "اطلب على واتساب" على كل منتج.'),
    fld('s-cur', 'العملة', h('input', { id: 's-cur', type: 'text', value: d.cur || 'ج', oninput: function (e) { d.cur = e.target.value; } }))
  ], function (close) {
    return [h('button', { type: 'button', class: 'btn pri', text: 'حفظ', onclick: function () {
      var rec = { name: (d.name || '').trim() || DEF.name, whatsapp: (d.whatsapp || '').trim(), cur: (d.cur || '').trim() || 'ج', note: (d.note || '').trim() };
      db.ref('catalog/store').set(rec).then(function () { close(); flash('اتحفظ.'); }).catch(function (e) { flash(failMsg(e)); close(); });
    } }), h('button', { type: 'button', class: 'btn', text: 'إلغاء', onclick: close })];
  });
}

/* ---------- cart / order ---------- */
function offerTotal(p, t) { return discounted(p, p.mode === 'bundle' ? t.p : t.p * t.q); }
function cartLines() {
  var L = [];
  products.forEach(function (p) {
    if (p.out) return;
    tiersOf(p).forEach(function (t) {
      var n = cart[p.id + '|' + t.q];
      if (n > 0) L.push({ p: p, t: t, n: n, total: Math.round(offerTotal(p, t) * n), pieces: t.q * n });
    });
  });
  return L;
}
function cartTotal() { return cartLines().reduce(function (s, l) { return s + l.total; }, 0); }
function setN(p, t, n) { var k = p.id + '|' + t.q; if (n < 1) delete cart[k]; else cart[k] = Math.min(n, 999); }
function ctl(p, t, showTot) {
  var n = cart[p.id + '|' + t.q] || 0, box = h('div', { class: 'cartctl', 'data-pid': p.id, 'data-q': t.q, 'data-tot': showTot ? '1' : null });
  function set(v) { setN(p, t, v); renderCart(); }
  if (!n) {
    box.append(h('button', { type: 'button', class: 'btn pri', text: 'أضف للطلب', onclick: function () { set(1); } }));
  } else {
    box.append(
      h('button', { type: 'button', class: 'btn sm', 'aria-label': 'نقص', text: '−', onclick: function () { set(n - 1); } }),
      h('input', { type: 'number', inputmode: 'numeric', min: '1', value: n, 'aria-label': 'عدد العروض', onchange: function (e) { set(Math.floor(Number(e.target.value)) || 0); } }),
      h('button', { type: 'button', class: 'btn sm', 'aria-label': 'زيادة', text: '+', onclick: function () { set(n + 1); } }),
      showTot ? h('span', { class: 'lt', text: fmt(Math.round(offerTotal(p, t) * n)) + ' ' + cur() }) : null);
  }
  return box;
}
function refreshCtls() {
  gridHost.querySelectorAll('.cartctl').forEach(function (el) {
    var p = products.filter(function (x) { return x.id === el.getAttribute('data-pid'); })[0];
    var t = p && tiersOf(p).filter(function (x) { return String(x.q) === el.getAttribute('data-q'); })[0];
    if (t) el.replaceWith(ctl(p, t));
  });
}
function renderCart() {
  var L = cartLines(), pc = L.reduce(function (s, l) { return s + l.pieces; }, 0);
  cartBar.hidden = !L.length;
  if (L.length) cartBar.replaceChildren(h('div', { class: 'bar-in' },
    h('div', { class: 'st', text: pc + ' قطعة • ' + fmt(cartTotal()) + ' ' + cur() }),
    h('button', { type: 'button', class: 'btn pri', text: 'راجع الطلب وابعته', onclick: openOrder })));
  refreshCtls();
  if (onCart) onCart();
}
function orderText(o) {
  return 'طلب جملة ' + o.code + '\nالاسم: ' + o.name + '\nالتليفون: ' + o.phone + '\n' +
    o.items.map(function (i) { return '• ' + i.name + ' — ' + i.qty + ' قطعة' + (i.n > 1 ? ' (' + i.n + ' × ' + i.q + ')' : ''); }).join('\n') +
    '\nالإجمالي: ' + fmt(o.total) + ' ' + cur() + (o.note ? '\nملاحظات: ' + o.note : '');
}
function orderImage(o) {
  var fl = ['800 40px Cairo', '700 40px Cairo', '500 30px "IBM Plex Sans Arabic"'];
  return Promise.all(fl.map(function (f) { return document.fonts.load(f, 'أبت'); })).catch(function () {}).then(function () {
    var W = 1080, P = 70, H = 612 + o.items.length * 110 + (o.note ? 142 : 0) + 230;
    var c = document.createElement('canvas'), x = c.getContext('2d'), y = 270;
    c.width = W; c.height = H;
    x.direction = 'rtl';
    x.fillStyle = '#faf6ed'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#4a1d7a'; x.fillRect(0, 0, W, 190);
    x.fillStyle = '#d4a85a'; x.fillRect(0, 190, W, 8);
    x.fillStyle = '#fff'; x.textAlign = 'center';
    x.font = '800 62px Cairo, sans-serif'; x.fillText(store.name || DEF.name, W / 2, 95, W - 120);
    x.font = '500 34px "IBM Plex Sans Arabic", sans-serif'; x.fillText('طلب جديد • ' + o.date, W / 2, 152);
    x.textAlign = 'right';
    function lab(t) { x.fillStyle = '#7a6a8c'; x.font = '500 32px "IBM Plex Sans Arabic", sans-serif'; x.fillText(t, W - P, y); y += 58; }
    function val(t) { x.fillStyle = '#2a1745'; x.font = '700 44px Cairo, sans-serif'; x.fillText(t, W - P, y, W - 2 * P); y += 84; }
    lab('اسم العميل'); val(o.name);
    lab('رقم التليفون'); val(o.phone);
    lab('المنتجات المطلوبة');
    o.items.forEach(function (i) {
      x.fillStyle = '#2a1745'; x.font = '700 40px Cairo, sans-serif'; x.textAlign = 'right';
      x.fillText(i.name + ' — العدد: ' + i.qty + (i.n > 1 ? ' (' + i.n + '×' + i.q + ')' : ''), W - P, y, W - 2 * P - 230);
      x.textAlign = 'left'; x.fillStyle = '#4a1d7a'; x.fillText(fmt(i.total) + ' ' + cur(), P, y);
      x.fillStyle = '#eadfcf'; x.fillRect(P, y + 30, W - 2 * P, 2);
      y += 110;
    });
    x.textAlign = 'right';
    if (o.note) { y += 4; lab('ملاحظات'); x.fillStyle = '#2a1745'; x.font = '500 34px "IBM Plex Sans Arabic", sans-serif'; x.fillText(o.note.slice(0, 120), W - P, y - 14, W - 2 * P); y += 84; }
    y += 10;
    x.fillStyle = '#4a1d7a'; x.beginPath();
    if (x.roundRect) x.roundRect(P, y, W - 2 * P, 120, 28); else x.rect(P, y, W - 2 * P, 120);
    x.fill();
    x.fillStyle = '#fff'; x.font = '700 42px Cairo, sans-serif';
    x.fillText('الإجمالي', W - P - 36, y + 77);
    x.textAlign = 'left'; x.fillStyle = '#f0cf8e'; x.font = '800 52px Cairo, sans-serif';
    x.fillText(fmt(o.total) + ' ' + cur(), P + 36, y + 80);
    return new Promise(function (res) { c.toBlob(res, 'image/png'); });
  });
}
function previewSheet(o, blob) {
  var url = URL.createObjectURL(blob), f = new File([blob], 'order-' + o.code + '.png', { type: 'image/png' }), txt = orderText(o);
  var can = !!(navigator.canShare && navigator.canShare({ files: [f] }));
  var hint = h('p', { class: 'hint', text: 'دوس «مشاركة الصورة» واختار واتساب، وبعدين المحادثة بتاعتنا.' });
  var save = h('a', { class: 'btn', href: url, download: f.name, text: 'حفظ الصورة', onclick: function () { recordOrder(o); } });
  sheet('صورة طلبك', [h('img', { class: 'oimg', src: url, alt: 'صورة الطلب' }), hint], function (close) {
    return [
      h('div', { class: 'brow' },
        h('button', { type: 'button', class: 'btn pri', text: 'مشاركة الصورة', onclick: function () {
          recordOrder(o);
          var fb = function () { save.click(); hint.textContent = 'المشاركة المباشرة مش شغالة في المتصفح ده، فالصورة اتحفظت. افتح واتساب وارفقها مع الرسالة.'; };
          if (can) { navigator.share({ files: [f], text: txt }).catch(function (e) { if (!e || e.name !== 'AbortError') fb(); }); }
          else { fb(); }
        } }), save),
      h('a', { class: 'btn', href: 'https://wa.me/' + waNumber() + '?text=' + encodeURIComponent(txt), target: '_blank', rel: 'noopener', text: 'فتح محادثة المصنع', onclick: function () { recordOrder(o); } }),
      h('button', { type: 'button', class: 'btn', text: 'تم، طلب جديد', onclick: function () { cart = {}; renderCart(); close(); } })];
  });
}
function openOrder() {
  if (!cartLines().length) return;
  var sv = {}; try { sv = JSON.parse(localStorage.getItem('cust') || '{}'); } catch (e) {}
  var nm = h('input', { id: 'o-name', type: 'text', autocomplete: 'name', value: sv.n || '' });
  var ph = h('input', { id: 'o-phone', type: 'tel', inputmode: 'tel', autocomplete: 'tel', value: sv.p || '' });
  var nt = h('textarea', { id: 'o-note' });
  var list = h('div', { class: 'olist' }), tot = h('div', { class: 'otot' }), err = h('p', { class: 'err', role: 'alert' }), close;
  function draw() {
    var L = cartLines();
    if (!L.length) { if (close) close(); onCart = null; return; }
    list.replaceChildren.apply(list, L.map(function (l) { return h('div', { class: 'orow' }, h('div', { class: 'on', text: l.p.name + ' — ' + l.t.q + ' قطع' }), ctl(l.p, l.t, true)); }));
    tot.textContent = 'الإجمالي: ' + fmt(cartTotal()) + ' ' + cur();
  }
  draw();
  close = sheet('مراجعة الطلب', [list, tot, fld('o-name', 'اسمك', nm), fld('o-phone', 'رقم تليفونك', ph), fld('o-note', 'ملاحظات (اختياري)', nt), err], function (cl) {
    var go = h('button', { type: 'button', class: 'btn pri', text: 'جهّز صورة الطلب' });
    go.addEventListener('click', function () {
      var name = nm.value.trim(), phone = ph.value.trim();
      err.textContent = '';
      if (!name || phone.replace(/\D/g, '').length < 8) { err.textContent = 'اكتب اسمك ورقم تليفونك.'; return; }
      if (!waNumber()) { err.textContent = 'رقم واتساب الكتالوج لسه متحطش.'; return; }
      try { localStorage.setItem('cust', JSON.stringify({ n: name, p: phone })); } catch (e) {}
      var d = new Date(), z = function (n) { return ('0' + n).slice(-2); };
      var o = { name: name, phone: phone, note: nt.value.trim(), code: String(Date.now()).slice(-6),
        date: d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()),
        items: cartLines().map(function (l) { return { id: l.p.id, name: l.p.name, qty: l.pieces, n: l.n, q: l.t.q, total: l.total }; }), total: cartTotal() };
      go.disabled = true; go.textContent = 'بيجهّز الصورة...';
      orderImage(o).then(function (blob) { onCart = null; cl(); previewSheet(o, blob); })
        .catch(function () { go.disabled = false; go.textContent = 'جهّز صورة الطلب'; err.textContent = 'حصلت مشكلة في تجهيز الصورة. جرب تاني.'; });
    });
    return [go, h('button', { type: 'button', class: 'btn', text: 'رجوع', onclick: cl })];
  });
  onCart = function () { if (!list.isConnected) { onCart = null; return; } draw(); };
}


/* ---------- tracking (orders + visits) ---------- */
function dayKey(d) { var z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function recordOrder(o) {
  if (o.rec || !db) return;
  o.rec = true;
  var rec = { ts: Date.now(), code: o.code, name: o.name.slice(0, 80), phone: o.phone.slice(0, 25), note: (o.note || '').slice(0, 300), total: o.total,
    pieces: o.items.reduce(function (s, i) { return s + i.qty; }, 0),
    items: o.items.map(function (i) { return { id: i.id, name: String(i.name).slice(0, 120), qty: i.qty, total: i.total }; }) };
  db.ref('orders').push().set(rec).catch(function () { o.rec = false; });
}
function trackVisit() {
  if (!db || tracked) return;
  tracked = true;
  try {
    if (localStorage.getItem('wc_admin')) return;
    var day = dayKey(new Date());
    if (localStorage.getItem('wc_vday') === day) return;
    var vid = localStorage.getItem('wc_vid');
    if (!vid) { vid = 'v' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('wc_vid', vid); }
    localStorage.setItem('wc_vday', day);
    db.ref('visits/' + day + '/' + vid).set(Date.now()).catch(function () {});
  } catch (e) {}
}

/* ---------- dashboard (owner only) ---------- */
function asList(x) { return Array.isArray(x) ? x.filter(Boolean) : (x ? Object.keys(x).map(function (k) { return x[k]; }) : []); }
function openDashboard() {
  var range = '7', data = null;
  var tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'الفترة' });
  var body = h('div', { class: 'dash' });
  function tabBtn(v, t) { return h('button', { type: 'button', class: 'chip', 'aria-pressed': String(range === v), text: t, onclick: function () { range = v; drawTabs(); draw(); } }); }
  function drawTabs() { tabs.replaceChildren(tabBtn('1', 'اليوم'), tabBtn('7', 'آخر 7 أيام'), tabBtn('30', 'آخر 30 يوم')); }
  function kpi(label, value, note) { return h('div', { class: 'kpi' }, h('span', { class: 'kl', text: label }), h('strong', { text: value }), note ? h('small', { text: note }) : null); }
  function draw() {
    if (!data) return;
    var now = new Date(), days = Number(range);
    var startD = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)), start = startD.getTime(), startKey = dayKey(startD);
    var os = data.orders.filter(function (o) { return o.ts >= start; }).sort(function (a, b) { return b.ts - a.ts; });
    var sales = 0, phones = {}, prof = 0, covered = 0, prod = {};
    os.forEach(function (o) {
      sales += Number(o.total) || 0;
      phones[String(o.phone || '').replace(/\D/g, '')] = 1;
      asList(o.items).forEach(function (i) {
        var c = Number(data.costs[i.id]);
        if (c > 0) { prof += i.total - c * i.qty; covered += i.total; }
        var k = i.name; prod[k] = prod[k] || { name: k, qty: 0, total: 0 };
        prod[k].qty += Number(i.qty) || 0; prod[k].total += Number(i.total) || 0;
      });
    });
    var vis = {}; Object.keys(data.visits).forEach(function (dk) { if (dk >= startKey) Object.keys(data.visits[dk]).forEach(function (v) { vis[v] = 1; }); });
    var nCust = Object.keys(phones).length, nVis = Object.keys(vis).length;
    var kp = h('div', { class: 'kpis' },
      kpi('إجمالي المبيعات', fmt(sales) + ' ' + cur()),
      kpi('عدد الطلبات', String(os.length)),
      kpi('عملاء طلبوا', String(nCust), 'حسب رقم التليفون'),
      kpi('دخلوا الكتالوج', String(nVis), 'جهاز واحد مرة في اليوم'),
      kpi('متوسط الطلب', os.length ? fmt(Math.round(sales / os.length)) + ' ' + cur() : '—'),
      kpi('الربح', covered > 0 ? fmt(prof) + ' ' + cur() : '—', covered > 0 ? 'من ' + Math.round(covered / (sales || 1) * 100) + '% من المبيعات (اللي ليها سعر تكلفة)' : 'ضيف سعر التكلفة في تعديل المنتج'));
    var parts = [kp];
    if (days > 1) {
      var per = [], mx = 0;
      for (var i = 0; i < days; i++) {
        var dd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i)), k = dayKey(dd), t = 0;
        os.forEach(function (o) { if (dayKey(new Date(o.ts)) === k) t += Number(o.total) || 0; });
        per.push({ d: dd.getDate(), t: t }); mx = Math.max(mx, t);
      }
      parts.push(h('div', { class: 'dsec' }, h('h3', { text: 'المبيعات يوم بيوم' }),
        h('div', { class: 'dbars', role: 'img', 'aria-label': 'مبيعات آخر ' + days + ' يوم' }, per.map(function (x, idx) {
          return h('div', { class: 'dcol', title: x.d + ': ' + fmt(x.t) + ' ' + cur() },
            h('i', { style: 'height:' + (mx ? Math.max(x.t / mx * 100, x.t ? 3 : 0) : 0) + '%' }),
            h('span', { text: (days <= 7 || idx % 5 === 0 || idx === days - 1) ? String(x.d) : '' }));
        })), h('p', { class: 'hint', text: 'أعلى يوم: ' + fmt(mx) + ' ' + cur() })));
    }
    var top = Object.keys(prod).map(function (k) { return prod[k]; }).sort(function (a, b) { return b.qty - a.qty; }).slice(0, 5);
    if (top.length) parts.push(h('div', { class: 'dsec' }, h('h3', { text: 'أكتر المنتجات طلباً' }),
      h('ol', { class: 'toplist' }, top.map(function (x) { return h('li', {}, h('span', { text: x.name }), h('strong', { text: x.qty + ' قطعة • ' + fmt(x.total) + ' ' + cur() })); }))));
    parts.push(h('div', { class: 'dsec' }, h('h3', { text: 'الطلبات (' + os.length + ')' }),
      os.length ? h('div', { class: 'olist2' }, os.slice(0, 30).map(function (o) {
        var dt = new Date(o.ts), z = function (n) { return ('0' + n).slice(-2); };
        var ph = String(o.phone || '').replace(/\D/g, ''), wa = ph.charAt(0) === '0' ? '20' + ph.slice(1) : ph;
        var del = h('button', { type: 'button', class: 'btn sm dng', text: 'حذف', onclick: function () {
          if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'تأكيد'; return; }
          db.ref('orders/' + o.key).remove().then(function () { data.orders = data.orders.filter(function (x) { return x.key !== o.key; }); draw(); }).catch(function (e) { flash(failMsg(e)); });
        } });
        return h('div', { class: 'ord' },
          h('div', { class: 'oh' }, h('strong', { text: o.name }), h('span', { class: 'ot', text: fmt(o.total) + ' ' + cur() })),
          h('div', { class: 'om' }, z(dt.getDate()) + '/' + z(dt.getMonth() + 1) + ' ' + z(dt.getHours()) + ':' + z(dt.getMinutes()) + ' • ',
            wa ? h('a', { href: 'https://wa.me/' + wa, target: '_blank', rel: 'noopener', text: o.phone }) : h('span', { text: o.phone || '' })),
          h('div', { class: 'oi', text: asList(o.items).map(function (i) { return i.name + ' × ' + i.qty; }).join('، ') }),
          o.note ? h('div', { class: 'oi', text: 'ملاحظات: ' + o.note }) : null,
          h('div', { class: 'oa' }, del));
      })) : h('p', { class: 'hint', text: 'مفيش طلبات في الفترة دي.' })));
    parts.push(h('p', { class: 'hint', text: 'الطلب بيتسجل لما العميل يضغط مشاركة أو حفظ الصورة أو فتح المحادثة. مفيش طريقة نعرف بيها إنه اتبعت فعلاً على واتساب.' }));
    body.replaceChildren.apply(body, parts);
  }
  function load() {
    body.replaceChildren(h('p', { class: 'hint', text: 'بيحمّل البيانات...' }));
    var n = new Date(), s30 = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 29);
    Promise.all([
      db.ref('orders').orderByChild('ts').startAt(s30.getTime()).once('value'),
      db.ref('visits').orderByKey().startAt(dayKey(s30)).once('value'),
      db.ref('private/costs').once('value')
    ]).then(function (r) {
      var ov = r[0].val() || {};
      data = { orders: Object.keys(ov).map(function (k) { return Object.assign({ key: k }, ov[k]); }), visits: r[1].val() || {}, costs: r[2].val() || {} };
      draw();
    }).catch(function (e) { body.replaceChildren(h('p', { class: 'err', text: 'مقدرناش نحمّل البيانات. اتأكد إنك دخلت بحساب صاحب الكتالوج وإن القواعد الجديدة اتنشرت.' })); });
  }
  drawTabs();
  sheet('لوحة المتابعة', [tabs, body], function (close) { return [h('button', { type: 'button', class: 'btn', text: 'إغلاق', onclick: close })]; }, true);
  load();
}

/* ---------- start ---------- */
function configured() {
  var c = window.FIREBASE_CONFIG;
  return !!(c && c.apiKey && c.databaseURL && String(c.apiKey).indexOf('PASTE') < 0 && String(c.databaseURL).indexOf('PASTE') < 0);
}
if (configured() && window.firebase) {
  try {
    firebase.initializeApp(window.FIREBASE_CONFIG);
    db = firebase.database(); auth = firebase.auth();
  } catch (e) { db = null; }
}
renderAll();
if (db) {
  var loadTimer = setTimeout(function () { if (!loaded) { loadErr = 'مش قادر يحمّل الكتالوج. اتأكد من النت وافتح الصفحة تاني.'; renderGrid(); } }, 15000);
  db.ref('catalog/store').on('value', function (s) { store = Object.assign({}, DEF, s.val() || {}); renderHead(); });
  db.ref('catalog/products').on('value', function (s) {
    var v = s.val() || {};
    products = Object.keys(v).map(function (k) { return norm(k, v[k]); }).sort(function (a, b) { return b.ts - a.ts; });
    loaded = true; clearTimeout(loadTimer); renderHead(); renderGrid(); renderCart();
  }, function (e) { loadErr = 'مش قادر يحمّل الكتالوج. اتأكد من قواعد قاعدة البيانات والنت.'; renderGrid(); });
  auth.onAuthStateChanged(function (u) {
    user = u; renderGrid(); renderFoot(); renderBar();
    if (u) { try { localStorage.setItem('wc_admin', '1'); } catch (e) {} } else trackVisit();
  });
}
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  navigator.serviceWorker.register('sw.js').catch(function () {});
}
})();
