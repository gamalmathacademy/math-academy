'use strict';
/* خادم المنصة — Node.js فقط، بدون أي مكتبات خارجية */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const { db, uid, hashPassword, verifyPassword, getSetting, setSetting, now, PLAN_ID } = require('./db');
const P = require('./payments');
const { escape, raw, h, render, fmtDate, fmtEGP, initials, pct } = require('./ui');
const pub = require('./views/public');
const stu = require('./views/student');
const adm = require('./views/admin');

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const TEACHER_NAME = 'جمال ابو الدهب';

/* ---------------------------------------------------------------- */
/*  أدوات                                                           */
/* ---------------------------------------------------------------- */
function renderContent(text) {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  let para = [];
  let list = null;
  const flushPara = () => { if (para.length) { out.push(`<p>${escape(para.join(' '))}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<ul>${list.map((li) => `<li>${escape(li)}</li>`).join('')}</ul>`); list = null; } };
  for (const line of lines) {
    const t = line.trim();
    if (!t) { flushPara(); flushList(); continue; }
    if (t.startsWith('## ')) { flushPara(); flushList(); out.push(`<h3>${escape(t.slice(3))}</h3>`); continue; }
    if (t.startsWith('# ')) { flushPara(); flushList(); out.push(`<h2>${escape(t.slice(2))}</h2>`); continue; }
    if (t.startsWith('- ')) { flushPara(); list = list || []; list.push(t.slice(2)); continue; }
    if (/^\d+\.\s/.test(t)) { flushPara(); list = list || []; list.push(t.replace(/^\d+\.\s/, '')); continue; }
    flushList();
    para.push(t);
  }
  flushPara(); flushList();
  return raw(out.join('\n'));
}

function courseRow(id) { return db.prepare('SELECT * FROM courses WHERE id=?').get(id); }
function lessonRow(id) { return db.prepare('SELECT * FROM lessons WHERE id=?').get(id); }

function coursesWithCounts(stage, includePlan) {
  const where = [];
  const params = [];
  if (stage) { where.push('c.stage=?'); params.push(stage); }
  if (!includePlan) where.push('c.id <> ?'), params.push(PLAN_ID);
  const sql = `SELECT c.*,
      (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,
      (SELECT COUNT(*) FROM exercises e JOIN lessons l2 ON l2.id=e.lesson_id WHERE l2.course_id=c.id) AS exercise_count,
      (SELECT COUNT(*) FROM enrollments en WHERE en.course_id=c.id AND en.status='active') AS students
    FROM courses c ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.position, c.created_at`;
  return db.prepare(sql).all(...params);
}

function planRow() { return db.prepare('SELECT * FROM courses WHERE id=?').get(PLAN_ID); }

/* تقديم إيصال التحويل — للمدرس أو لصاحبه فقط */
function sendReceipt(res, r) {
  if (!r || !r.proof_path) return send(res, 404, 'لا يوجد إيصال على الطلب ده');
  const file = path.join(UPLOAD_DIR, path.basename(r.proof_path));
  if (!fs.existsSync(file)) return send(res, 404, 'ملف الإيصال غير موجود');
  const ext = path.extname(file).toLowerCase();
  const type = ext === '.pdf' ? 'application/pdf' : ext === '.webp' ? 'image/webp' : (ext === '.jpg' || ext === '.jpeg') ? 'image/jpeg' : 'image/png';
  const data = fs.readFileSync(file);
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': 'private, no-store' });
  res.end(data);
}

function myItems(studentId) {
  const ens = db.prepare("SELECT * FROM enrollments WHERE student_id=? AND status='active'").all(studentId);
  return ens.map((en) => {
    const course = courseRow(en.course_id);
    if (!course) return null;
    const lessons = db.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY position').all(course.id);
    const doneSet = new Set(db.prepare('SELECT lesson_id FROM progress WHERE student_id=? AND course_id=?').all(studentId, course.id).map((r) => r.lesson_id));
    return { course, lessons, done: doneSet.size, total: lessons.length, next: lessons.find((l) => !doneSet.has(l.id)) || null, doneSet, enrollment: en };
  }).filter(Boolean);
}

function studentStats(studentId) {
  const items = myItems(studentId);
  const lessonsDone = items.reduce((s, i) => s + i.done, 0);
  const minutes = items.reduce((s, i) => s + i.lessons.filter((l) => i.doneSet.has(l.id)).reduce((a, l) => a + (l.duration_min || 0), 0), 0);
  const att = db.prepare('SELECT COUNT(*) AS n, SUM(is_correct) AS c FROM attempts WHERE student_id=?').get(studentId);
  const avg = att.n ? Math.round(((att.c || 0) / att.n) * 100) : 0;
  return { courses: items.length, lessons_done: lessonsDone, avg_score: avg, minutes };
}

function isEnrolled(studentId, courseId) {
  return !!db.prepare("SELECT 1 FROM enrollments WHERE student_id=? AND course_id=? AND status='active'").get(studentId, courseId);
}
function pendingRequest(studentId, courseId) {
  return db.prepare("SELECT * FROM enrollment_requests WHERE student_id=? AND course_id=? AND status='requested' ORDER BY created_at DESC").get(studentId, courseId) || null;
}
function pendingCount() {
  return db.prepare("SELECT COUNT(*) AS c FROM enrollment_requests WHERE status='requested'").get().c;
}

/* ---------------------------------------------------------------- */
/*  الجلسات                                                          */
/* ---------------------------------------------------------------- */
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}
function currentUser(req) {
  const sid = parseCookies(req).sid;
  if (!sid) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token=?').get(sid);
  if (!s) return null;
  if (new Date(s.expires_at) < new Date()) { db.prepare('DELETE FROM sessions WHERE token=?').run(sid); return null; }
  return db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id) || null;
}
function startSession(res, userId) {
  const token = crypto.randomBytes(24).toString('hex');
  const csrf = crypto.randomBytes(16).toString('hex');
  const exp = new Date(Date.now() + 30 * 86400000).toISOString();
  db.prepare('INSERT INTO sessions(token,user_id,csrf,created_at,expires_at) VALUES(?,?,?,?,?)').run(token, userId, csrf, now(), exp);
  res.setHeader('Set-Cookie', `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`);
}
function endSession(req, res) {
  const sid = parseCookies(req).sid;
  if (sid) db.prepare('DELETE FROM sessions WHERE token=?').run(sid);
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

/* ---------------------------------------------------------------- */
/*  التوجيه                                                          */
/* ---------------------------------------------------------------- */
const routes = [];
const add = (method, pattern, handler) => routes.push({ method, parts: pattern.split('/').filter(Boolean), handler });
const GET = (p, fn) => add('GET', p, fn);
const POST = (p, fn) => add('POST', p, fn);

function match(route, segs) {
  if (route.parts.length !== segs.length) return null;
  const params = {};
  for (let i = 0; i < segs.length; i++) {
    const p = route.parts[i];
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(segs[i]);
    else if (p !== segs[i]) return null;
  }
  return params;
}

const MIME = {
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': buf.length, ...headers });
  res.end(buf);
}
function redirect(res, to) { res.writeHead(302, { Location: to }); res.end(); }
function serveStatic(req, res, pathname) {
  const rel = pathname.replace(/^\//, '');
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  const body = fs.readFileSync(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': ext === '.woff2' || ext === '.mp4' ? 'public, max-age=604800' : 'public, max-age=60',
    'Accept-Ranges': 'bytes',
  });
  res.end(body);
  return true;
}

/* حماية بسيطة من CSRF: فحص نفس الأصل + كوكي SameSite */
function sameOrigin(req) {
  const origin = req.headers.origin || req.headers.referer;
  if (!origin) return true;                       // طلبات بدون Origin (curl) — لا كوكي متصفح
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

const loginAttempts = new Map();

/* ---------------------------------------------------------------- */
/*  الصفحات العامة                                                   */
/* ---------------------------------------------------------------- */
GET('/', ({ res, user }) => {
  const courses = coursesWithCounts().filter((c) => c.published);
  const stats = {
    courses: courses.length,
    lessons: db.prepare('SELECT COUNT(*) AS c FROM lessons').get().c,
    exercises: db.prepare('SELECT COUNT(*) AS c FROM exercises').get().c,
    students: db.prepare("SELECT COUNT(*) AS c FROM users WHERE role='student'").get().c,
  };
  send(res, 200, render(pub.landing({ user, courses, stats })));
});

GET('/courses', ({ res, user, query }) => {
  const stage = query.get('stage') || '';
  const courses = coursesWithCounts().filter((c) => c.published);
  const counts = { إعدادي: courses.filter((c) => c.stage === 'إعدادي').length, ثانوي: courses.filter((c) => c.stage === 'ثانوي').length };
  send(res, 200, render(pub.coursesPage({ user, courses, stage, counts })));
});

GET('/courses/:id', ({ res, user, params }) => {
  const course = courseRow(params.id);
  if (!course) return send(res, 404, render(pub.messagePage({ user, title: 'الكورس غير موجود', text: 'يمكن الرابط قديم أو الكورس اتشال.' })));
  const lessons = db.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY position').all(course.id);
  const exercise_count = db.prepare('SELECT COUNT(*) AS c FROM exercises e JOIN lessons l ON l.id=e.lesson_id WHERE l.course_id=?').get(course.id).c;
  const enrolled = user && user.role === 'student' ? isEnrolled(user.id, course.id) : false;
  const request = user && user.role === 'student' ? pendingRequest(user.id, course.id) : null;
  const teacher = { name: TEACHER_NAME, headline: 'مدرس رياضيات — إعدادي وثانوي' };
  send(res, 200, render(pub.coursePage({ user, course: { ...course, exercise_count }, lessons, enrolled, request, teacher, plan: planRow() })));
});

GET('/preview/:lessonId', ({ res, user, params }) => {
  const lesson = lessonRow(params.lessonId);
  if (!lesson || !lesson.is_free) return redirect(res, '/courses');
  const course = courseRow(lesson.course_id);
  const lessons = db.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY position').all(course.id);
  send(res, 200, render(stu.previewPage({ user, course, lesson: { ...lesson, content_html: renderContent(lesson.content) }, lessons })));
});

/* ---------------- دخول / تسجيل ---------------- */
GET('/login', ({ res, user, query }) => {
  if (user) return redirect(res, user.role === 'teacher' ? '/admin' : '/app');
  send(res, 200, render(pub.authPage({ user, mode: 'login', next: query.get('next') || '' })));
});
GET('/signup', ({ res, user }) => {
  if (user) return redirect(res, user.role === 'teacher' ? '/admin' : '/app');
  send(res, 200, render(pub.authPage({ user, mode: 'signup' })));
});

POST('/login', ({ req, res, body, query }) => {
  const phone = String(body.phone || '').trim();
  const password = String(body.password || '');
  const next = String(body.next || '');
  const attempt = loginAttempts.get(phone) || { n: 0, until: 0 };
  if (attempt.until > Date.now()) {
    return send(res, 429, render(pub.authPage({ user: null, mode: 'login', error: 'محاولات كتير. جرّب تاني بعد 5 دقايق.', values: { phone } })));
  }
  const u = db.prepare('SELECT * FROM users WHERE phone=?').get(phone);
  if (!u || !verifyPassword(password, u.password_hash)) {
    loginAttempts.set(phone, { n: attempt.n + 1, until: attempt.n + 1 >= 5 ? Date.now() + 5 * 60000 : 0 });
    return send(res, 401, render(pub.authPage({ user: null, mode: 'login', error: 'رقم الموبايل أو كلمة السر غير صحيحة.', values: { phone }, next })));
  }
  loginAttempts.delete(phone);
  startSession(res, u.id);
  redirect(res, next || (u.role === 'teacher' ? '/admin' : '/app'));
});

POST('/signup', ({ res, body }) => {
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').trim();
  const password = String(body.password || '');
  const grade = String(body.grade || '');
  const fail = (msg) => send(res, 400, render(pub.authPage({ user: null, mode: 'signup', error: msg, values: { name, phone, grade } })));
  if (name.length < 3) return fail('اكتب الاسم بالكامل.');
  if (!/^01[0-9]{9}$/.test(phone)) return fail('رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم.');
  if (password.length < 6) return fail('كلمة السر 6 أحرف على الأقل.');
  if (db.prepare('SELECT 1 FROM users WHERE phone=?').get(phone)) return fail('الرقم ده مسجّل بالفعل. جرّب تسجيل الدخول.');
  const id = uid('u');
  const colors = ['#1d4ed8', '#0f766e', '#b45309', '#7c3aed', '#be123c', '#0e7490'];
  db.prepare('INSERT INTO users(id,role,name,phone,password_hash,color,grade,created_at) VALUES(?,?,?,?,?,?,?,?)')
    .run(id, 'student', name, phone, hashPassword(password), colors[Math.floor(Math.random() * colors.length)], grade, now());
  startSession(res, id);
  redirect(res, '/app');
});

POST('/logout', ({ req, res }) => { endSession(req, res); redirect(res, '/'); });

/* ---------------------------------------------------------------- */
/*  الطالب                                                           */
/* ---------------------------------------------------------------- */
function requireStudent(user, res) {
  if (!user) { redirect(res, '/login'); return false; }
  if (user.role === 'teacher') { redirect(res, '/admin'); return false; }
  return true;
}

GET('/app', ({ res, user }) => {
  if (!requireStudent(user, res)) return;
  const items = myItems(user.id);
  const requests = db.prepare(`SELECT r.*, c.title AS course_title, c.grade AS course_grade
      FROM enrollment_requests r JOIN courses c ON c.id=r.course_id
      WHERE r.student_id=? ORDER BY r.created_at DESC LIMIT 4`).all(user.id)
    .map((r) => ({ ...r, status_ar: P.REQUEST_STATUS_AR[r.status] }));
  const activity = db.prepare(`SELECT p.completed_at AS at, l.title AS lesson_title, c.title AS course_title
      FROM progress p JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=p.course_id
      WHERE p.student_id=? ORDER BY p.completed_at DESC LIMIT 5`).all(user.id)
    .map((a) => ({ at: a.at, text: `خلصت درس ${a.lesson_title}` }));
  send(res, 200, render(stu.dashboard({ user, items, stats: studentStats(user.id), requests, activity })));
});

GET('/app/courses', ({ res, user }) => {
  if (!requireStudent(user, res)) return;
  send(res, 200, render(stu.myCourses({ user, items: myItems(user.id) })));
});

GET('/app/progress', ({ res, user }) => {
  if (!requireStudent(user, res)) return;
  const rows = myItems(user.id).map((i) => {
    const a = db.prepare('SELECT COUNT(*) AS n, SUM(is_correct) AS c FROM attempts WHERE student_id=? AND course_id=?').get(user.id, i.course.id);
    return { course: i.course, done: i.done, total: i.total, attempts: a.n || 0, correct: a.c || 0 };
  });
  const attempts = db.prepare(`SELECT a.*, l.title AS lesson_title, e.prompt
      FROM attempts a JOIN lessons l ON l.id=a.lesson_id JOIN exercises e ON e.id=a.exercise_id
      WHERE a.student_id=? ORDER BY a.created_at DESC LIMIT 12`).all(user.id);
  send(res, 200, render(stu.progressPage({ user, rows, attempts })));
});

GET('/app/account', ({ res, user }) => {
  if (!requireStudent(user, res)) return;
  send(res, 200, render(stu.accountPage({ user, stats: studentStats(user.id) })));
});

/* ---------------- الأسعار والاشتراك ---------------- */
GET('/pricing', ({ res, user }) => {
  const courses = coursesWithCounts().filter((c) => c.published);
  send(res, 200, render(pub.pricingPage({
    user, courses, plan: planRow(), methods: P.METHODS, paymentsEnabled: P.PAYMENTS_ENABLED,
    pay: { vodafone: getSetting('vodafone_number'), instapay: getSetting('instapay_handle'), bank: getSetting('bank_account'), phone: getSetting('support_phone') },
  })));
});

/* ---------------- الدفع (واجهة جاهزة / غير مفعّلة) ---------------- */
GET('/checkout/:courseId', ({ res, user, params }) => {
  if (!user) return redirect(res, `/login?next=/checkout/${params.courseId}`);
  if (user.role === 'teacher') return redirect(res, '/admin');
  const isPlan = params.courseId === PLAN_ID;
  const course = courseRow(params.courseId);
  if (!course) return redirect(res, '/courses');
  if (isEnrolled(user.id, course.id)) return redirect(res, '/app/courses');
  const req0 = pendingRequest(user.id, course.id);
  if (req0) return redirect(res, `/requests/${req0.id}`);
  const lesson_count = db.prepare('SELECT COUNT(*) AS c FROM lessons WHERE course_id=?').get(course.id).c;
  send(res, 200, render(stu.checkoutPage({
    user, course: { ...course, lesson_count }, plan: planRow(), isPlan,
    methods: P.METHODS, paymentsEnabled: P.PAYMENTS_ENABLED,
    pay: { vodafone: getSetting('vodafone_number'), instapay: getSetting('instapay_handle'), bank: getSetting('bank_account') },
  })));
});

POST('/checkout/:courseId', ({ res, user, params, body }) => {
  if (!user) return redirect(res, '/login');
  if (user.role !== 'student') return redirect(res, '/admin');
  const target = String(body.target || '') === 'monthly' ? PLAN_ID : params.courseId;
  if (!courseRow(target)) return redirect(res, '/courses');
  const id = P.createRequest({ studentId: user.id, courseId: target, method: String(body.method || '') || null });
  const note = String(body.note || '').trim();
  if (note) db.prepare('UPDATE enrollment_requests SET note=? WHERE id=?').run(note.slice(0, 500), id);
  redirect(res, `/requests/${id}`);
});

GET('/requests/:id', ({ res, user, params }) => {
  if (!requireStudent(user, res)) return;
  const r = db.prepare('SELECT * FROM enrollment_requests WHERE id=? AND student_id=?').get(params.id, user.id);
  if (!r) return redirect(res, '/app');
  const course = courseRow(r.course_id);
  send(res, 200, render(stu.requestPage({
    user, request: r, course, statusAr: P.REQUEST_STATUS_AR[r.status], methods: P.METHODS,
    pay: { vodafone: getSetting('vodafone_number'), instapay: getSetting('instapay_handle'), bank: getSetting('bank_account'), phone: getSetting('support_phone') },
  })));
});

/* رفع إيصال التحويل على الطلب */
POST('/requests/:id/proof', ({ res, user, params, body, files }) => {
  if (!requireStudent(user, res)) return;
  const r = db.prepare('SELECT * FROM enrollment_requests WHERE id=? AND student_id=?').get(params.id, user.id);
  if (!r) return redirect(res, '/app');
  const file = files && files.receipt;
  let savedName = null;
  if (file && file.data && file.data.length) {
    const byType = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'application/pdf': '.pdf' };
    const ext = byType[file.type] || (path.extname(file.filename || '').toLowerCase() || '.png');
    if (['.png', '.jpg', '.jpeg', '.webp', '.pdf'].includes(ext)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      savedName = `receipt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext === '.jpeg' ? '.jpg' : ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, savedName), file.data);
    }
  }
  db.prepare('UPDATE enrollment_requests SET method=?, proof_ref=?, proof_path=?, proof_name=?, proof_at=? WHERE id=?')
    .run(String(body.method || r.method || '') || null, String(body.ref || '').slice(0, 120) || null,
      savedName, savedName ? String(file.filename || savedName).slice(0, 120) : null, now(), r.id);
  redirect(res, `/requests/${r.id}`);
});

GET('/requests/:id/receipt', ({ res, user, params }) => {
  if (!requireStudent(user, res)) return;
  sendReceipt(res, db.prepare('SELECT * FROM enrollment_requests WHERE id=? AND student_id=?').get(params.id, user.id));
});

/* ---------------- الدرس والتمارين ---------------- */
GET('/learn/:courseId/:lessonId', ({ res, user, params }) => {
  if (!requireStudent(user, res)) return;
  const course = courseRow(params.courseId);
  const lesson = lessonRow(params.lessonId);
  if (!course || !lesson || lesson.course_id !== course.id) return redirect(res, '/app/courses');
  if (!isEnrolled(user.id, course.id)) return redirect(res, `/courses/${course.id}`);
  const lessons = db.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY position').all(course.id);
  const doneSet = new Set(db.prepare('SELECT lesson_id FROM progress WHERE student_id=? AND course_id=?').all(user.id, course.id).map((r) => r.lesson_id));
  const exercises = db.prepare('SELECT * FROM exercises WHERE lesson_id=? ORDER BY position').all(lesson.id)
    .map((e) => ({ ...e, prompt_html: renderContent(e.prompt), options: e.options ? JSON.parse(e.options) : [] }));
  const attempts = db.prepare('SELECT * FROM attempts WHERE student_id=? AND lesson_id=? ORDER BY created_at DESC').all(user.id, lesson.id);
  const idx = lessons.findIndex((l) => l.id === lesson.id);
  send(res, 200, render(stu.lessonPage({
    user, course, lessons, doneSet, attempts, results: null,
    lesson: { ...lesson, content_html: renderContent(lesson.content) },
    exercises, prev: lessons[idx - 1] || null, next: lessons[idx + 1] || null,
  })));
});

POST('/learn/:courseId/:lessonId/complete', ({ res, user, params }) => {
  if (!requireStudent(user, res)) return;
  if (!isEnrolled(user.id, params.courseId)) return redirect(res, '/courses');
  db.prepare('INSERT INTO progress(id,student_id,lesson_id,course_id,completed_at) VALUES(?,?,?,?,?) ON CONFLICT(student_id,lesson_id) DO NOTHING')
    .run(uid('pr'), user.id, params.lessonId, params.courseId, now());
  const lessons = db.prepare('SELECT id FROM lessons WHERE course_id=? ORDER BY position').all(params.courseId);
  const idx = lessons.findIndex((l) => l.id === params.lessonId);
  redirect(res, lessons[idx + 1] ? `/learn/${params.courseId}/${lessons[idx + 1].id}` : '/app/courses');
});

POST('/learn/:courseId/:lessonId/quiz', ({ res, user, params, body }) => {
  if (!requireStudent(user, res)) return;
  const course = courseRow(params.courseId);
  const lesson = lessonRow(params.lessonId);
  if (!course || !lesson || !isEnrolled(user.id, course.id)) return redirect(res, '/app/courses');
  const lessons = db.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY position').all(course.id);
  const doneSet = new Set(db.prepare('SELECT lesson_id FROM progress WHERE student_id=? AND course_id=?').all(user.id, course.id).map((r) => r.lesson_id));
  const exercises = db.prepare('SELECT * FROM exercises WHERE lesson_id=? ORDER BY position').all(lesson.id)
    .map((e) => ({ ...e, prompt_html: renderContent(e.prompt), options: e.options ? JSON.parse(e.options) : [] }));

  const per = [];
  let correct = 0;
  for (const ex of exercises) {
    const given = String(body['a_' + ex.id] || '').trim();
    if (!given) { per.push({ id: ex.id, answer: '', correct: false }); continue; }
    const norm = (s) => s.replace(/\s+/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const ok = norm(given) === norm(ex.answer);
    if (ok) correct++;
    per.push({ id: ex.id, answer: given, correct: ok });
    db.prepare('INSERT INTO attempts(id,student_id,exercise_id,lesson_id,course_id,answer,is_correct,created_at) VALUES(?,?,?,?,?,?,?,?)')
      .run(uid('at'), user.id, ex.id, lesson.id, course.id, given, ok ? 1 : 0, now());
  }
  const score = exercises.length ? Math.round((correct / exercises.length) * 100) : 0;
  if (score >= 60) {
    db.prepare('INSERT INTO progress(id,student_id,lesson_id,course_id,completed_at) VALUES(?,?,?,?,?) ON CONFLICT(student_id,lesson_id) DO NOTHING')
      .run(uid('pr'), user.id, lesson.id, course.id, now());
    doneSet.add(lesson.id);
  }
  const attempts = db.prepare('SELECT * FROM attempts WHERE student_id=? AND lesson_id=? ORDER BY created_at DESC').all(user.id, lesson.id);
  const idx = lessons.findIndex((l) => l.id === lesson.id);
  send(res, 200, render(stu.lessonPage({
    user, course, lessons, doneSet, attempts,
    lesson: { ...lesson, content_html: renderContent(lesson.content) },
    exercises, prev: lessons[idx - 1] || null, next: lessons[idx + 1] || null,
    results: { score, correct, total: exercises.length, per },
  })));
});

/* ---------------------------------------------------------------- */
/*  المدرس                                                           */
/* ---------------------------------------------------------------- */
function requireTeacher(user, res) {
  if (!user) { redirect(res, '/login'); return false; }
  if (user.role !== 'teacher') { redirect(res, '/app'); return false; }
  return true;
}

GET('/admin', ({ res, user }) => {
  if (!requireTeacher(user, res)) return;
  const students = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role='student'").get().c;
  const enrollments = db.prepare("SELECT COUNT(*) AS c FROM enrollments WHERE status='active'").get().c;
  const value = db.prepare(`SELECT SUM(c.price) AS v FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.status='active'`).get().v || 0;
  const monthly = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    const label = fmtDate(new Date(d.getFullYear(), d.getMonth(), 1).toISOString()).split(' ').slice(1, 2)[0];
    const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString();
    const n = db.prepare('SELECT COUNT(*) AS c FROM enrollments WHERE granted_at>=? AND granted_at<?').get(start, end).c;
    monthly.push({ label, value: n });
  }
  const requests = db.prepare(`SELECT r.*, u.name AS student_name, u.color, u.phone AS student_phone, c.title AS course_title, c.grade AS course_grade
      FROM enrollment_requests r JOIN users u ON u.id=r.student_id JOIN courses c ON c.id=r.course_id
      WHERE r.status='requested' ORDER BY r.created_at DESC LIMIT 5`).all()
    .map((r) => ({ ...r, initials: initials(r.student_name) }));
  const courses = coursesWithCounts().map((c) => {
    const totalLessons = c.lesson_count || 1;
    const avg = db.prepare(`SELECT AVG(x.n) AS a FROM (SELECT COUNT(*) AS n FROM progress p WHERE p.course_id=? GROUP BY p.student_id) x`).get(c.id).a || 0;
    return { ...c, avg_done: Math.round((avg / totalLessons) * 100) };
  });
  const activity = db.prepare(`SELECT p.completed_at AS at, u.name AS student_name, l.title AS lesson_title, c.title AS course_title
      FROM progress p JOIN users u ON u.id=p.student_id JOIN lessons l ON l.id=p.lesson_id JOIN courses c ON c.id=p.course_id
      ORDER BY p.completed_at DESC LIMIT 6`).all()
    .map((a) => ({ at: a.at, student_name: a.student_name, course_title: a.course_title, text: `خلص ${a.lesson_title}` }));
  send(res, 200, render(adm.dashboard({
    user, requests, courses, activity,
    kpis: { students, enrollments, pending: pendingCount(), value, monthly },
    pending: pendingCount(),
  })));
});

GET('/admin/requests', ({ res, user, query }) => {
  if (!requireTeacher(user, res)) return;
  const filter = query.get('status') || '';
  const rows = db.prepare(`SELECT r.*, u.name AS student_name, u.color, u.phone AS student_phone, c.title AS course_title, c.grade AS course_grade
      FROM enrollment_requests r JOIN users u ON u.id=r.student_id JOIN courses c ON c.id=r.course_id
      ${filter ? 'WHERE r.status=?' : ''} ORDER BY CASE r.status WHEN 'requested' THEN 0 ELSE 1 END, r.created_at DESC`)
    .all(...(filter ? [filter] : []))
    .map((r) => ({ ...r, initials: initials(r.student_name), method_label: r.method ? (P.getMethod(r.method) || {}).label || '—' : 'غير محددة' }));
  const counts = {
    '': db.prepare('SELECT COUNT(*) AS c FROM enrollment_requests').get().c,
    requested: db.prepare("SELECT COUNT(*) AS c FROM enrollment_requests WHERE status='requested'").get().c,
    approved: db.prepare("SELECT COUNT(*) AS c FROM enrollment_requests WHERE status='approved'").get().c,
    declined: db.prepare("SELECT COUNT(*) AS c FROM enrollment_requests WHERE status='declined'").get().c,
  };
  send(res, 200, render(adm.requestsPage({ user, rows, filter, counts, pending: counts.requested })));
});

POST('/admin/requests/:id/approve', ({ res, user, params }) => {
  if (!requireTeacher(user, res)) return;
  P.approveRequest(params.id, { decidedBy: user.id });
  redirect(res, '/admin/requests');
});
POST('/admin/requests/:id/decline', ({ res, user, params }) => {
  if (!requireTeacher(user, res)) return;
  P.declineRequest(params.id, { decidedBy: user.id, note: 'مرفوض من لوحة التحكم' });
  redirect(res, '/admin/requests');
});

GET('/admin/courses', ({ res, user }) => {
  if (!requireTeacher(user, res)) return;
  send(res, 200, render(adm.coursesPage({ user, courses: coursesWithCounts(), pending: pendingCount() })));
});

const EMPTY_COURSE = { id: '', title: '', subtitle: '', description: '', stage: 'إعدادي', grade: 'الصف الأول الإعدادي', price: 500, old_price: '', hours: 12, access_days: 180, color: '#1d4ed8', published: 1 };

GET('/admin/courses/new', ({ res, user }) => {
  if (!requireTeacher(user, res)) return;
  send(res, 200, render(adm.courseEditor({ user, course: EMPTY_COURSE, lessons: [], isNew: true, pending: pendingCount() })));
});

function courseForm(body, existing = {}) {
  return {
    title: String(body.title || existing.title || '').trim(),
    subtitle: String(body.subtitle || '').trim(),
    description: String(body.description || '').trim(),
    stage: body.stage === 'ثانوي' ? 'ثانوي' : 'إعدادي',
    grade: String(body.grade || existing.grade || 'الصف الأول الإعدادي'),
    price: Math.max(0, parseInt(body.price, 10) || 0),
    old_price: body.old_price ? Math.max(0, parseInt(body.old_price, 10) || 0) : null,
    hours: Number(body.hours) || 0,
    access_days: Math.max(1, parseInt(body.access_days, 10) || 180),
    color: /^#[0-9a-fA-F]{6}$/.test(body.color || '') ? body.color : '#1d4ed8',
    published: body.published === '0' ? 0 : 1,
  };
}

POST('/admin/courses', ({ res, user, body }) => {
  if (!requireTeacher(user, res)) return;
  const f = courseForm(body);
  if (!f.title) return send(res, 400, render(adm.courseEditor({ user, course: { ...EMPTY_COURSE, ...f }, lessons: [], isNew: true, error: 'اكتب اسم الكورس.', pending: pendingCount() })));
  const id = uid('c');
  const pos = db.prepare('SELECT COUNT(*) AS c FROM courses').get().c;
  db.prepare(`INSERT INTO courses(id,stage,grade,title,subtitle,description,price,old_price,hours,access_days,color,published,position,created_at)
              VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, f.stage, f.grade, f.title, f.subtitle, f.description, f.price, f.old_price, f.hours, f.access_days, f.color, f.published, pos, now());
  redirect(res, `/admin/courses/${id}`);
});

GET('/admin/courses/:id', ({ res, user, params }) => {
  if (!requireTeacher(user, res)) return;
  const course = courseRow(params.id);
  if (!course) return redirect(res, '/admin/courses');
  const lessons = db.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY position').all(course.id)
    .map((l) => ({ ...l, exercise_count: db.prepare('SELECT COUNT(*) AS c FROM exercises WHERE lesson_id=?').get(l.id).c }));
  send(res, 200, render(adm.courseEditor({ user, course, lessons, isNew: false, pending: pendingCount() })));
});

POST('/admin/courses/:id', ({ res, user, params, body }) => {
  if (!requireTeacher(user, res)) return;
  const course = courseRow(params.id);
  if (!course) return redirect(res, '/admin/courses');
  const f = courseForm(body, course);
  db.prepare(`UPDATE courses SET stage=?,grade=?,title=?,subtitle=?,description=?,price=?,old_price=?,hours=?,access_days=?,color=?,published=? WHERE id=?`)
    .run(f.stage, f.grade, f.title, f.subtitle, f.description, f.price, f.old_price, f.hours, f.access_days, f.color, f.published, course.id);
  redirect(res, `/admin/courses/${course.id}`);
});

POST('/admin/courses/:id/lessons', ({ res, user, params, body }) => {
  if (!requireTeacher(user, res)) return;
  const course = courseRow(params.id);
  if (!course) return redirect(res, '/admin/courses');
  const pos = (db.prepare('SELECT MAX(position) AS m FROM lessons WHERE course_id=?').get(course.id).m || 0) + 1;
  const id = uid('l');
  db.prepare('INSERT INTO lessons(id,course_id,position,title,summary,video_url,content,duration_min,is_free,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(id, course.id, pos, String(body.title || 'درس جديد').trim(), '', '/media/sample-lesson.mp4', '', parseInt(body.duration_min, 10) || 40, body.is_free === '1' ? 1 : 0, now());
  redirect(res, `/admin/lessons/${id}`);
});

GET('/admin/lessons/:id', ({ res, user, params }) => {
  if (!requireTeacher(user, res)) return;
  const lesson = lessonRow(params.id);
  if (!lesson) return redirect(res, '/admin/courses');
  const course = courseRow(lesson.course_id);
  const exercises = db.prepare('SELECT * FROM exercises WHERE lesson_id=? ORDER BY position').all(lesson.id)
    .map((e) => ({ ...e, prompt_html: renderContent(e.prompt) }));
  send(res, 200, render(adm.lessonEditor({ user, lesson, course, exercises, pending: pendingCount() })));
});

POST('/admin/lessons/:id', ({ res, user, params, body }) => {
  if (!requireTeacher(user, res)) return;
  const lesson = lessonRow(params.id);
  if (!lesson) return redirect(res, '/admin/courses');
  db.prepare('UPDATE lessons SET title=?, summary=?, duration_min=?, position=?, is_free=?, video_url=?, content=? WHERE id=?')
    .run(String(body.title || lesson.title).trim(), String(body.summary || ''), parseInt(body.duration_min, 10) || 0,
      parseInt(body.position, 10) || lesson.position, body.is_free === '1' ? 1 : 0, String(body.video_url || ''), String(body.content || ''), lesson.id);
  redirect(res, `/admin/lessons/${lesson.id}`);
});

POST('/admin/lessons/:id/exercises', ({ res, user, params, body }) => {
  if (!requireTeacher(user, res)) return;
  const lesson = lessonRow(params.id);
  if (!lesson) return redirect(res, '/admin/courses');
  const type = body.type === 'numeric' ? 'numeric' : 'mcq';
  const options = type === 'mcq'
    ? String(body.options || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    : null;
  const pos = (db.prepare('SELECT MAX(position) AS m FROM exercises WHERE lesson_id=?').get(lesson.id).m || 0) + 1;
  db.prepare('INSERT INTO exercises(id,lesson_id,position,prompt,type,options,answer,explanation,points) VALUES(?,?,?,?,?,?,?,?,1)')
    .run(uid('e'), lesson.id, pos, String(body.prompt || '').trim(), type, options ? JSON.stringify(options) : null,
      String(body.answer || '').trim(), String(body.explanation || '').trim());
  redirect(res, `/admin/lessons/${lesson.id}`);
});

POST('/admin/exercises/:id/delete', ({ res, user, params }) => {
  if (!requireTeacher(user, res)) return;
  const ex = db.prepare('SELECT * FROM exercises WHERE id=?').get(params.id);
  if (ex) db.prepare('DELETE FROM exercises WHERE id=?').run(ex.id);
  redirect(res, ex ? `/admin/lessons/${ex.lesson_id}` : '/admin/courses');
});

GET('/admin/students', ({ res, user }) => {
  if (!requireTeacher(user, res)) return;
  const courses = coursesWithCounts();
  const students = db.prepare("SELECT * FROM users WHERE role='student' ORDER BY created_at DESC").all().map((s) => {
    const items = myItems(s.id);
    const avg = items.length ? Math.round(items.reduce((a, i) => a + pct(i.done, i.total), 0) / items.length) : 0;
    return { ...s, initials: initials(s.name), course_titles: items.map((i) => i.course.grade), avg_done: avg };
  });
  send(res, 200, render(adm.studentsPage({ user, students, courses, pending: pendingCount() })));
});

POST('/admin/students/:id/enroll', ({ res, user, params, body }) => {
  if (!requireTeacher(user, res)) return;
  const courseId = String(body.course_id || '');
  if (courseRow(courseId)) {
    const existing = db.prepare('SELECT * FROM enrollments WHERE student_id=? AND course_id=?').get(params.id, courseId);
    if (existing) db.prepare("UPDATE enrollments SET status='active', granted_at=? WHERE id=?").run(now(), existing.id);
    else db.prepare('INSERT INTO enrollments(id,student_id,course_id,status,source,granted_at,expires_at) VALUES(?,?,?,?,?,?,?)')
      .run(uid('en'), params.id, courseId, 'active', 'manual', now(), null);
  }
  redirect(res, '/admin/students');
});

GET('/admin/proofs/:id', ({ res, user, params }) => {
  if (!requireTeacher(user, res)) return;
  sendReceipt(res, db.prepare('SELECT * FROM enrollment_requests WHERE id=?').get(params.id));
});

GET('/admin/pricing', ({ res, user }) => {
  if (!requireTeacher(user, res)) return;
  send(res, 200, render(adm.pricingPage({
    user, courses: coursesWithCounts(), plan: planRow(), methods: P.METHODS,
    pending: pendingCount(), paymentsEnabled: P.PAYMENTS_ENABLED,
    pay: { vodafone: getSetting('vodafone_number'), instapay: getSetting('instapay_handle'), bank: getSetting('bank_account'), phone: getSetting('support_phone') },
  })));
});

POST('/admin/settings/payments', ({ res, user, body }) => {
  if (!requireTeacher(user, res)) return;
  for (const k of ['vodafone_number', 'instapay_handle', 'bank_account', 'support_phone']) {
    if (body[k] !== undefined) setSetting(k, String(body[k]).slice(0, 120));
  }
  redirect(res, '/admin/pricing');
});

POST('/admin/pricing/:id', ({ res, user, params, body }) => {
  if (!requireTeacher(user, res)) return;
  const c = courseRow(params.id);
  if (c) {
    db.prepare('UPDATE courses SET price=?, old_price=?, access_days=? WHERE id=?')
      .run(Math.max(0, parseInt(body.price, 10) || 0),
        body.old_price ? Math.max(0, parseInt(body.old_price, 10) || 0) : null,
        Math.max(1, parseInt(body.access_days, 10) || 180), c.id);
  }
  redirect(res, '/admin/pricing');
});

/* ---------------------------------------------------------------- */
/*  الخادم                                                           */
/* ---------------------------------------------------------------- */
function parseBody(req, cb) {
  let raw = '';
  req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
  req.on('end', () => {
    const body = {};
    new URLSearchParams(raw).forEach((v, k) => { body[k] = v; });
    cb(body, {});
  });
}

/* قراءة نموذج فيه ملف مرفوع (multipart/form-data) بدون أي مكتبات خارجية */
function parseMultipart(req, cb) {
  const ct = req.headers['content-type'] || '';
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(ct);
  if (!m) return cb({}, {});
  const boundary = '--' + (m[1] || m[2]).trim();
  const chunks = [];
  let size = 0;
  const MAX = 8 * 1024 * 1024;
  req.on('data', (c) => {
    size += c.length;
    if (size > MAX) { req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => {
    const buf = Buffer.concat(chunks);
    const fields = {};
    const files = {};
    let start = buf.indexOf(boundary);
    while (start !== -1) {
      start += boundary.length;
      const mark = buf.slice(start, start + 2).toString();
      if (mark === '--') break;
      if (mark === '\r\n') start += 2;
      const next = buf.indexOf(boundary, start);
      if (next === -1) break;
      const part = buf.slice(start, next - 2);
      const sep = part.indexOf('\r\n\r\n');
      if (sep !== -1) {
        const head = part.slice(0, sep).toString('utf8');
        const data = part.slice(sep + 4);
        const nameM = /name="([^"]*)"/i.exec(head);
        const fileM = /filename="([^"]*)"/i.exec(head);
        const typeM = /Content-Type:\s*([^\r\n]+)/i.exec(head);
        if (nameM) {
          if (fileM) {
            if (data.length) files[nameM[1]] = { filename: fileM[1], type: (typeM ? typeM[1] : '').trim(), data };
          } else {
            fields[nameM[1]] = data.toString('utf8').trim();
          }
        }
      }
      start = next;
    }
    cb(fields, files);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  if (pathname !== '/' && serveStatic(req, res, pathname)) return;

  const segs = pathname.split('/').filter(Boolean);
  const user = currentUser(req);

  const dispatch = (body, files) => {
    for (const route of routes) {
      if (route.method !== req.method) continue;
      const params = match(route, segs);
      if (!params) continue;
      try {
        return route.handler({ req, res, user, params, query: url.searchParams, body: body || {}, files: files || {} });
      } catch (err) {
        console.error('route error', pathname, err);
        return send(res, 500, render(pub.messagePage({ user, title: 'حصل خطأ', text: 'جرّب تحديث الصفحة أو ارجع للرئيسية.' })));
      }
    }
    send(res, 404, render(pub.messagePage({ user, title: 'الصفحة غير موجودة', text: 'الرابط اللي فتحته مش موجود في المنصة.' })));
  };

  if (req.method === 'POST') {
    if (!sameOrigin(req)) return send(res, 403, 'طلب غير مسموح');
    const ct = String(req.headers['content-type'] || '');
    if (ct.startsWith('multipart/form-data')) return parseMultipart(req, dispatch);
    return parseBody(req, dispatch);
  }
  dispatch({}, {});
});

server.listen(PORT, HOST, () => {
  console.log(`منصة ${TEACHER_NAME} شغالة على http://${HOST}:${PORT}`);
});

module.exports = server;
