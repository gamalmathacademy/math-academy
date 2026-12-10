'use strict';
/* أدوات العرض: تهريب النصوص، الأيقونات، التنسيقات، والقوالب العامة */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);

class Safe { constructor(v) { this.v = v; } toString() { return this.v; } }
const raw = (v) => new Safe(v);
const isSafe = (v) => v instanceof Safe;

/* قالب آمن: كل قيمة تُهرَّب تلقائيًا إلا ما كان Safe أو مصفوفة منه */
function h(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < vals.length) {
      const v = vals[i];
      if (v == null || v === false) out += '';
      else if (isSafe(v)) out += v.v;
      else if (Array.isArray(v)) out += v.map((x) => (isSafe(x) ? x.v : escape(x))).join('');
      else out += escape(v);
    }
  });
  return raw(out);
}
const render = (v) => (isSafe(v) ? v.v : escape(v));

/* ---------------- الأيقونات ---------------- */
const PATHS = {
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1H5a2 2 0 0 0-2 2V7Z"/><path d="M3 10a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7Z"/><circle cx="17" cy="13.5" r="1.2"/>',
  bank: '<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 21h18"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/><path d="M6 15h4"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5 16 12l-6 3.5v-7Z"/>',
  check: '<path d="M4 12.5 9.5 18 20 6.5"/>',
  arrow: '<path d="M14 6l-6 6 6 6"/>',
  arrowLeft: '<path d="M10 6l6 6-6 6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M17.5 14.2A6.5 6.5 0 0 1 21.5 20"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4Z"/>',
  logout: '<path d="M15 17l5-5-5-5"/><path d="M20 12H9"/><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 16V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M4 16v2.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V16"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.5 2"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8L12 3.5Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L20 8l-4-4L4 16v4Z"/><path d="M14.5 5.5 18.5 9.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  money: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h3.7a1.8 1.8 0 0 1 0 3.6H9.5h4a1.8 1.8 0 0 1 0 3.6H9.5"/>',
  shield: '<path d="M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6l-7-3Z"/><path d="M9 12l2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.7v.6"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21l5-2.6L17 21l-1.5-7.5"/>',
};
function icon(name, cls = 'ico') {
  const p = PATHS[name] || PATHS.info;
  return raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`);
}

/* ---------------- تنسيقات ---------------- */
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return `${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function fmtEGP(n) { return Number(n || 0).toLocaleString('en-US') + ' ج.م'; }
function fmtNum(n) { return Number(n || 0).toLocaleString('en-US'); }
function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/);
  return (parts[0] || '؟').slice(0, 1) + (parts[1] ? parts[1].slice(0, 1) : '');
}
function firstName(name) { return String(name || '').trim().split(/\s+/)[0] || ''; }

/* ---------------- هيكل الصفحة ---------------- */
const SITE = {
  name: 'جمال ابو الدهب',
  platform: 'أكاديمية الرياضيات',
  tagline: 'مدرس رياضيات — إعدادي وثانوي',
};

function doc({ title, body, head = '', bodyClass = '' }) {
  return raw(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} | ${escape(SITE.name)}</title>
<link rel="stylesheet" href="/vendor/katex/katex.min.css">
<link rel="stylesheet" href="/style.css">
${head}
</head>
<body class="${escape(bodyClass)}">
${render(body)}
<script src="/vendor/katex/katex.min.js"></script>
<script src="/vendor/katex/auto-render.min.js"></script>
<script src="/app.js"></script>
</body>
</html>`);
}

function logo(size = '') {
  return raw(`<span class="logo ${size}"><span class="logo-glyph">∑</span></span>`);
}

function publicHeader(user, active) {
  const link = (href, label, key) =>
    `<a class="nav-link ${active === key ? 'is-active' : ''}" href="${href}">${label}</a>`;
  return raw(`<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/">
      ${logo()}
      <span class="brand-text">
        <strong>${escape(SITE.name)}</strong>
        <small>${escape(SITE.tagline)}</small>
      </span>
    </a>
    <nav class="site-nav">
      ${link('/', 'الرئيسية', 'home')}
      ${link('/courses', 'الكورسات', 'courses')}
      ${link('/pricing', 'الأسعار', 'pricing')}
      ${link('/#teacher', 'عن المدرس', 'teacher')}
      ${link('/#how', 'كيف تبدأ', 'how')}
    </nav>
    <div class="header-actions">
      ${user
        ? `<a class="btn btn-ghost btn-sm" href="${user.role === 'teacher' ? '/admin' : '/app'}">لوحتي</a>
           <form method="post" action="/logout" class="inline"><button class="btn btn-outline btn-sm">خروج</button></form>`
        : `<a class="btn btn-ghost btn-sm hide-mobile" href="/login">تسجيل الدخول</a>
           <a class="btn btn-primary btn-sm" href="/signup">ابدأ الآن</a>`}
    </div>
  </div>
</header>`);
}

function publicFooter() {
  return raw(`<footer class="site-footer">
  <div class="container footer-inner">
    <div class="footer-brand">
      ${logo('lg')}
      <div>
        <strong>${escape(SITE.name)}</strong>
        <p>${escape(SITE.tagline)}</p>
      </div>
    </div>
    <div class="footer-cols">
      <div>
        <h4>المنصة</h4>
        <a href="/courses">كل الكورسات</a>
        <a href="/courses?stage=إعدادي">المرحلة الإعدادية</a>
        <a href="/courses?stage=ثانوي">المرحلة الثانوية</a>
      </div>
      <div>
        <h4>الحساب</h4>
        <a href="/login">تسجيل الدخول</a>
        <a href="/signup">حساب جديد</a>
        <a href="/#how">كيف تبدأ</a>
      </div>
      <div>
        <h4>تواصل</h4>
        <a href="tel:01001234567">0100 123 4567</a>
        <a href="https://wa.me/201001234567">واتساب</a>
        <a href="/#payment">طرق الدفع</a>
      </div>
    </div>
  </div>
  <div class="container footer-bottom">
    <span>© ${new Date().getFullYear()} ${escape(SITE.name)} — كل الحقوق محفوظة.</span>
    <span>الدفع بفودافون كاش · إنستاباي · تحويل بنكي</span>
  </div>
</footer>`);
}

function shell({ user, nav, active, title, subtitle, actions, content, badge }) {
  const items = nav.map((n) => {
    const on = active === n.key;
    return `<a class="side-link ${on ? 'is-active' : ''}" href="${n.href}">
      ${icon(n.icon)}<span>${escape(n.label)}</span>
      ${n.badge ? `<em class="side-badge">${n.badge}</em>` : ''}
    </a>`;
  });
  return raw(`<div class="shell">
  <aside class="sidebar">
    <a class="brand brand-side" href="/">
      ${logo()}
      <span class="brand-text"><strong>${escape(SITE.name)}</strong><small>${escape(SITE.tagline)}</small></span>
    </a>
    <div class="side-user">
      <span class="avatar" style="background:${escape(user.color || '#1d4ed8')}">${escape(initials(user.name))}</span>
      <div><strong>${escape(user.name)}</strong><small>${escape(user.role === 'teacher' ? 'حساب المدرس' : (user.grade || 'طالب'))}</small></div>
    </div>
    <nav class="side-nav">${items.join('')}</nav>
    <div class="side-foot">
      <a class="side-link" href="/">${icon('book')}<span>الموقع الرئيسي</span></a>
      <form method="post" action="/logout"><button class="side-link as-btn">${icon('logout')}<span>تسجيل الخروج</span></button></form>
    </div>
  </aside>
  <main class="main">
    <header class="main-head">
      <div>
        <h1>${escape(title)}</h1>
        ${subtitle ? `<p>${escape(subtitle)}</p>` : ''}
      </div>
      <div class="main-actions">${actions ? render(actions) : ''}</div>
    </header>
    ${badge ? render(badge) : ''}
    ${render(content)}
  </main>
</div>`);
}

function progressBar(done, total, tone = '') {
  const p = pct(done, total);
  return raw(`<div class="progress ${tone}"><span style="width:${p}%"></span></div>`);
}

function alertBox(kind, text) {
  const map = { ok: 'check', info: 'info', warn: 'info', err: 'x' };
  return raw(`<div class="alert alert-${kind}">${icon(map[kind] || 'info')}<span>${escape(text)}</span></div>`);
}

module.exports = {
  escape, raw, h, render, Safe, icon, fmtDate, fmtEGP, fmtNum, pct, initials, firstName,
  doc, logo, publicHeader, publicFooter, shell, progressBar, alertBox, SITE,
};
