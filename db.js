'use strict';
/* قاعدة البيانات: المخطط + البيانات التجريبية
   SQLite المدمجة في Node (node:sqlite) — بدون أي مكتبات خارجية. */
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'platform.db');
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY, role TEXT NOT NULL, name TEXT NOT NULL,
  phone TEXT UNIQUE, email TEXT, password_hash TEXT NOT NULL,
  color TEXT DEFAULT '#1d4ed8', grade TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions(
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL, csrf TEXT NOT NULL,
  created_at TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS courses(
  id TEXT PRIMARY KEY, stage TEXT NOT NULL, grade TEXT NOT NULL,
  title TEXT NOT NULL, subtitle TEXT, description TEXT,
  price INTEGER NOT NULL, old_price INTEGER, hours REAL DEFAULT 0,
  access_days INTEGER DEFAULT 180, plan TEXT DEFAULT 'course',
  color TEXT, published INTEGER DEFAULT 1, position INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lessons(
  id TEXT PRIMARY KEY, course_id TEXT NOT NULL, position INTEGER DEFAULT 0,
  title TEXT NOT NULL, summary TEXT, video_url TEXT, content TEXT,
  duration_min INTEGER DEFAULT 0, is_free INTEGER DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS exercises(
  id TEXT PRIMARY KEY, lesson_id TEXT NOT NULL, position INTEGER DEFAULT 0,
  prompt TEXT NOT NULL, type TEXT NOT NULL, options TEXT, answer TEXT NOT NULL,
  explanation TEXT, points INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS enrollments(
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL, course_id TEXT NOT NULL,
  status TEXT NOT NULL, source TEXT, granted_at TEXT, expires_at TEXT,
  UNIQUE(student_id, course_id)
);
CREATE TABLE IF NOT EXISTS enrollment_requests(
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL, course_id TEXT NOT NULL,
  method TEXT, status TEXT NOT NULL, note TEXT,
  created_at TEXT NOT NULL, decided_at TEXT, decided_by TEXT
);
CREATE TABLE IF NOT EXISTS progress(
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL, lesson_id TEXT NOT NULL,
  course_id TEXT NOT NULL, completed_at TEXT NOT NULL,
  UNIQUE(student_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS attempts(
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL, exercise_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL, course_id TEXT NOT NULL, answer TEXT,
  is_correct INTEGER, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

function uid(prefix = 'id') {
  return prefix + '_' + crypto.randomBytes(8).toString('hex');
}
function hashPassword(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${h}`;
}
function verifyPassword(pw, stored) {
  try {
    const [alg, salt, h] = String(stored).split('$');
    if (alg !== 'scrypt') return false;
    const c = crypto.scryptSync(pw, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(c, 'hex'));
  } catch { return false; }
}

const now = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

function getSetting(key, fallback = '') {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  return r ? r.value : fallback;
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value));
}

/* ------------------------------------------------------------------ */
/*  البيانات التجريبية                                                 */
/* ------------------------------------------------------------------ */
const TEACHER = {
  name: 'جمال ابو الدهب',           // الاسم كما كتبه المدرس نفسه
  headline: 'مدرس رياضيات - إعدادي وثانوي',
  phone: '01000000001',
  password: 'teacher1234',
};

const COURSES = [
  {
    stage: 'إعدادي', grade: 'الصف الأول الإعدادي', price: 450, old_price: 600, hours: 14, color: '#1d4ed8',
    title: 'الرياضيات للصف الأول الإعدادي',
    subtitle: 'الأعداد النسبية والجبر والهندسة من الصفر',
    description: 'كورس كامل يغطي منهج الصف الأول الإعدادي: الأعداد النسبية والعمليات عليها، الجبر والمعادلات، الهندسة والزوايا، وأساسيات الإحصاء. كل درس بشرح مصور وتمارين محلولة واختبار قصير بتصحيح فوري.',
    lessons: [
      { title: 'الأعداد النسبية', min: 42, free: 1, summary: 'تعريف العدد النسبي وتمثيله على خط الأعداد.',
        content: '## ما هو العدد النسبي؟\nالعدد النسبي هو كل عدد يمكن كتابته على صورة كسر $\\frac{a}{b}$ بحيث a و b عددان صحيحان و b لا يساوي صفرًا.\n\n## أمثلة\n- $\\frac{3}{4}$ عدد نسبي موجب.\n- $-\\frac{7}{2}$ عدد نسبي سالب.\n- الصفر عدد نسبي لأنه يساوي $\\frac{0}{5}$.\n\n## الترتيب على خط الأعداد\nنقسم المسافة بين 0 و 1 إلى أجزاء متساوية، كل عدد نسبي له موضع واحد فقط على الخط، والأكبر دائمًا على اليمين.' },
      { title: 'العمليات على الأعداد النسبية', min: 51, summary: 'الجمع والطرح والضرب والقسمة مع الإشارات.',
        content: '## الجمع والطرح\nعند جمع كسرين نُوحّد المقامات أولًا: $\\frac{a}{b} + \\frac{c}{d} = \\frac{ad + cb}{bd}$\n\n## الضرب والقسمة\n- الضرب: بسط في بسط ومقام في مقام.\n- القسمة: نضرب في مقلوب المقسوم عليه.\n\n## قاعدة الإشارات\nسالب × سالب = موجب، سالب × موجب = سالب.' },
      { title: 'المعادلات من الدرجة الأولى', min: 46, summary: 'حل المعادلة في مجهول واحد خطوة بخطوة.',
        content: '## المعادلة\nالمعادلة هي تساوٍ بين طرفين يحتوي على مجهول، وحلها هو قيمة المجهول التي تجعل الطرفين متساويين.\n\n## الخطوات\n1. نفك الأقواس إن وجدت.\n2. نجمع حدود المجهول في طرف والأعداد في الطرف الآخر.\n3. نقسم على معامل المجهول.\n\nمثال: $3x + 5 = 20$ إذن $3x = 15$ إذن $x = 5$.' },
      { title: 'الزوايا والمستقيمات المتوازية', min: 38, summary: 'الزوايا المتقابلة والمتبادلة والمتناظرة.',
        content: '## أنواع الزوايا\n- الزاوية الحادة أقل من 90 درجة.\n- القائمة 90 درجة.\n- المنفرجة أكبر من 90 وأقل من 180.\n\n## المستقيمات المتوازية\nالقاطع يكوّن زوايا متناظرة متساوية، وزوايا متبادلة متساوية، وزوايا داخلية في جهة واحدة مجموعها 180 درجة.' },
      { title: 'الإحصاء والتمثيل البياني', min: 33, summary: 'المتوسط والوسيط والمنوال.',
        content: '## مقاييس النزعة المركزية\n- المتوسط = مجموع القيم ÷ عددها.\n- الوسيط = القيمة الوسطى بعد الترتيب.\n- المنوال = القيمة الأكثر تكرارًا.' },
    ],
  },
  {
    stage: 'إعدادي', grade: 'الصف الثاني الإعدادي', price: 500, old_price: 650, hours: 16, color: '#0e7490',
    title: 'الرياضيات للصف الثاني الإعدادي',
    subtitle: 'الجذور وفيثاغورس والنسبة والتناسب',
    description: 'شرح منهج الصف الثاني الإعدادي بالكامل: الجذور التربيعية، نظرية فيثاغورس وتطبيقاتها، النسبة والتناسب، والمعادلات الخطية، مع تدريبات على نمط الامتحان.',
    lessons: [
      { title: 'الجذور التربيعية', min: 44, free: 1, summary: 'التحليل إلى عوامل والتبسيط.',
        content: '## الجذر التربيعي\n$\\sqrt{a}$ هو العدد الموجب الذي إذا ضربناه في نفسه أعطى a.\n\n## تبسيط الجذور\n$\\sqrt{72} = \\sqrt{36 \\times 2} = 6\\sqrt{2}$' },
      { title: 'نظرية فيثاغورس', min: 40, summary: 'العلاقة بين أضلاع المثلث القائم.',
        content: '## النظرية\nفي المثلث القائم: $a^2 + b^2 = c^2$ حيث c هو الوتر.\n\n## عكس النظرية\nإذا تحققت العلاقة في مثلث فهو قائم الزاوية.' },
      { title: 'النسبة والتناسب', min: 36, summary: 'التناسب الطردي والعكسي.',
        content: '## التناسب\nالتناسب هو تساوي نسبتين: $\\frac{a}{b} = \\frac{c}{d}$ ومنه $ad = bc$.\n\n## التناسب الطردي\nعندما تتضاعف الأولى تتضاعف الثانية، والعكسي العكس.' },
      { title: 'المعادلات الخطية في متغيرين', min: 48, summary: 'الحل بالتعويض والحذف.',
        content: '## طريقة التعويض\nنعبر عن متغير بدلالة الآخر من معادلة، ثم نعوض في الثانية.\n\n## طريقة الحذف\nنجعل معاملي أحد المتغيرين متساويين في المقدار ومختلفين في الإشارة ثم نجمع المعادلتين.' },
    ],
  },
  {
    stage: 'إعدادي', grade: 'الصف الثالث الإعدادي', price: 650, old_price: 800, hours: 20, color: '#7c3aed',
    title: 'رياضيات الشهادة الإعدادية',
    subtitle: 'مراجعة نهائية وحل نماذج الامتحانات',
    description: 'كورس الشهادة الإعدادية: مراجعة شاملة على الجبر والدوال والهندسة التحليلية، مع حل نماذج امتحانات السنوات السابقة وتدريب على إدارة وقت الامتحان.',
    lessons: [
      { title: 'مراجعة الجبر', min: 55, free: 1, summary: 'كل قوانين الجبر في درس واحد.',
        content: '## المتطابقات المهمة\n$(a+b)^2 = a^2 + 2ab + b^2$\n$(a-b)^2 = a^2 - 2ab + b^2$\n$a^2 - b^2 = (a-b)(a+b)$' },
      { title: 'الدوال والعلاقات', min: 47, summary: 'مجال الدالة ومداها.',
        content: '## الدالة\nالدالة تربط كل عنصر في المجال بعنصر واحد فقط في المدى.\n\n## مثال\n$f(x) = 2x + 1$ إذن $f(3) = 7$.' },
      { title: 'الهندسة التحليلية', min: 50, summary: 'الإحداثيات والبعد بين نقطتين.',
        content: '## البعد بين نقطتين\n$d = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}$\n\n## منتصف قطعة مستقيمة\n$M = \\left(\\frac{x_1+x_2}{2}, \\frac{y_1+y_2}{2}\\right)$' },
      { title: 'حل نموذج امتحان كامل', min: 62, summary: 'تدريب على الوقت وتوزيع الدرجات.',
        content: '## خطة الحل\n1. اقرأ الورقة كلها أولًا.\n2. ابدأ بالسؤال الأسهل.\n3. اترك وقتًا للمراجعة.' },
    ],
  },
  {
    stage: 'ثانوي', grade: 'الصف الأول الثانوي', price: 700, old_price: 900, hours: 18, color: '#b45309',
    title: 'الرياضيات للصف الأول الثانوي',
    subtitle: 'الأعداد المركبة والمصفوفات وحساب المثلثات',
    description: 'أساس متين للثانوي: الأعداد المركبة، المصفوفات، حساب المثلثات، والتشابه. الشرح مبني على الفهم لا الحفظ، مع تمارين متدرجة.',
    lessons: [
      { title: 'الأعداد المركبة', min: 52, free: 1, summary: 'الوحدة التخيلية i والعمليات.',
        content: '## الوحدة التخيلية\n$i^2 = -1$ ومنها $i = \\sqrt{-1}$.\n\n## صورة العدد المركب\n$z = a + bi$ حيث a الجزء الحقيقي و b الجزء التخيلي.' },
      { title: 'المصفوفات', min: 49, summary: 'الجمع والضرب والمحددة.',
        content: '## جمع المصفوفات\nنجمع العناصر المتناظرة بشرط تساوي الرتبة.\n\n## محدد مصفوفة 2×2\n$\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix} = ad - bc$' },
      { title: 'حساب المثلثات', min: 58, summary: 'النسب المثلثية للزوايا.',
        content: '## النسب الأساسية\n$\\sin\\theta = \\frac{\\text{المقابل}}{\\text{الوتر}}$، $\\cos\\theta = \\frac{\\text{المجاور}}{\\text{الوتر}}$، $\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta}$' },
      { title: 'التشابه', min: 41, summary: 'شروط تشابه المثلثات.',
        content: '## شروط التشابه\n- تساوي زاويتين.\n- تناسب ضلعين والزاوية المحصورة.\n- تناسب الأضلاع الثلاثة.' },
    ],
  },
  {
    stage: 'ثانوي', grade: 'الصف الثاني الثانوي', price: 750, old_price: 950, hours: 22, color: '#be123c',
    title: 'رياضيات الصف الثاني الثانوي',
    subtitle: 'التفاضل وحساب المثلثات بالتفصيل',
    description: 'كورس الصف الثاني الثانوي: النهايات، قواعد الاشتقاق، تطبيقات التفاضل، وحساب المثلثات، مع أكثر من 120 تمرينًا محلولًا خطوة بخطوة.',
    lessons: [
      { title: 'النهايات والاتصال', min: 54, free: 1, summary: 'مفهوم النهاية وحسابها.',
        content: '## النهاية\n$\\lim_{x \\to a} f(x) = L$ تعني أن قيم f تقترب من L عندما يقترب x من a.\n\n## نهاية كثيرة حدود\nنعوض مباشرة، وإن نتج كسر 0/0 نحلل ونختصر.' },
      { title: 'قواعد الاشتقاق', min: 57, summary: 'اشتقاق الجمع والضرب والقسمة.',
        content: '## قاعدة القوة\n$\\frac{d}{dx} x^n = n x^{n-1}$\n\n## قاعدة الضرب\n$(uv)\' = u\'v + uv\'$' },
      { title: 'تطبيقات التفاضل', min: 53, summary: 'المماسات والقيم العظمى والصغرى.',
        content: '## ميل المماس\nميل المماس عند نقطة = قيمة المشتقة عندها.\n\n## القيم الحرجة\nنجد المشتقة ونساويها بالصفر.' },
      { title: 'حساب المثلثات', min: 45, summary: 'متطابقات المجموع والفرق.',
        content: '## متطابقة الجمع\n$\\sin(a+b) = \\sin a \\cos b + \\cos a \\sin b$' },
    ],
  },
  {
    stage: 'ثانوي', grade: 'الصف الثالث الثانوي', price: 900, old_price: 1200, hours: 28, color: '#0f766e',
    title: 'التفاضل والتكامل - الثانوية العامة',
    subtitle: 'الكورس الكامل لطلاب الثانوية العامة',
    description: 'الكورس الأكثر طلبًا: التفاضل والتكامل كاملًا لامتحان الثانوية العامة، مع مراجعات نهائية، بنك أسئلة، وحل امتحانات الدور الأول والثاني.',
    lessons: [
      { title: 'النهايات والاتصال', min: 60, free: 1, summary: 'أساس التفاضل كله.',
        content: '## أنواع النهايات\n- نهاية عند نقطة.\n- نهاية عند ما لا نهاية.\n- نهايات مثلثية: $\\lim_{x\\to0} \\frac{\\sin x}{x} = 1$' },
      { title: 'قواعد الاشتقاق', min: 64, summary: 'كل قواعد الاشتقاق المقررة.',
        content: '## القواعد المقررة\n$\\frac{d}{dx}\\sin x = \\cos x$\n$\\frac{d}{dx}\\cos x = -\\sin x$\n$\\frac{d}{dx}\\ln x = \\frac{1}{x}$' },
      { title: 'التكامل غير المحدود', min: 58, summary: 'التكامل كعملية عكسية للاشتقاق.',
        content: '## التكامل\n$\\int x^n dx = \\frac{x^{n+1}}{n+1} + C$' },
      { title: 'التكامل المحدود والمساحات', min: 56, summary: 'حساب المساحات تحت المنحنى.',
        content: '## المساحة\n$A = \\int_a^b f(x)\\,dx$ بشرط أن f موجبة على الفترة.' },
      { title: 'مراجعة نهائية وبنك أسئلة', min: 70, summary: 'أسئلة الامتحان المتوقعة.',
        content: '## خطة المراجعة النهائية\nراجع القوانين أولًا، ثم حل امتحانًا كاملًا بوقت محدد، ثم صحح أخطاءك.' },
    ],
  },
];

const EXERCISE_BANK = {
  'الأعداد النسبية': [
    { prompt: 'ما قيمة $\\frac{3}{4} + \\frac{1}{4}$؟', type: 'mcq', options: ['1', '$\\frac{1}{2}$', '$\\frac{4}{8}$', '2'], answer: '1', explanation: 'المقامات متساوية، نجمع البسط: 3 + 1 = 4، والكسر 4/4 = 1.' },
    { prompt: 'هل الصفر عدد نسبي؟', type: 'mcq', options: ['نعم', 'لا'], answer: 'نعم', explanation: 'الصفر يمكن كتابته على صورة 0/5 وهو عدد نسبي.' },
    { prompt: 'أي الأعداد التالية أصغر؟', type: 'mcq', options: ['-2', '-0.5', '0.25', '1'], answer: '-2', explanation: 'على خط الأعداد السالب الأبعد عن الصفر هو الأصغر.' },
  ],
  'العمليات على الأعداد النسبية': [
    { prompt: 'احسب $\\frac{2}{3} \\times \\frac{3}{4}$', type: 'mcq', options: ['$\\frac{1}{2}$', '$\\frac{6}{7}$', '$\\frac{5}{12}$', '$\\frac{2}{4}$'], answer: '$\\frac{1}{2}$', explanation: 'بسط في بسط ومقام في مقام: 6/12 = 1/2.' },
    { prompt: 'ناتج $(-3) \\times (-4)$ يساوي', type: 'numeric', answer: '12', explanation: 'سالب × سالب = موجب.' },
    { prompt: 'قسمة كسر على كسر تعني الضرب في', type: 'mcq', options: ['مقلوب المقسوم عليه', 'المقسوم عليه', 'العدد نفسه', 'الصفر'], answer: 'مقلوب المقسوم عليه', explanation: 'القسمة على كسر = الضرب في مقلوبه.' },
  ],
  'المعادلات من الدرجة الأولى': [
    { prompt: 'حل المعادلة $2x + 6 = 0$', type: 'numeric', answer: '-3', explanation: '2x = -6 إذن x = -3.' },
    { prompt: 'إذا كان $5x - 10 = 0$ فإن x =', type: 'numeric', answer: '2', explanation: '5x = 10 إذن x = 2.' },
    { prompt: 'أول خطوة في حل معادلة بها أقواس هي', type: 'mcq', options: ['فك الأقواس', 'القسمة على 2', 'الضرب في 10', 'التربيع'], answer: 'فك الأقواس', explanation: 'نفك الأقواس أولًا ثم نجمع الحدود المتشابهة.' },
  ],
  'الجذور التربيعية': [
    { prompt: 'بسّط $\\sqrt{72}$', type: 'mcq', options: ['$6\\sqrt{2}$', '$8\\sqrt{2}$', '$36\\sqrt{2}$', '$12$'], answer: '$6\\sqrt{2}$', explanation: '72 = 36 × 2 إذن الجذر = 6√2.' },
    { prompt: 'قيمة $\\sqrt{169}$ هي', type: 'numeric', answer: '13', explanation: '13 × 13 = 169.' },
    { prompt: 'الجذر التربيعي لعدد سالب', type: 'mcq', options: ['غير معرّف في الأعداد الحقيقية', 'يساوي صفرًا', 'يساوي العدد نفسه', 'دائمًا موجب'], answer: 'غير معرّف في الأعداد الحقيقية', explanation: 'لا يوجد عدد حقيقي مربعه سالب.' },
  ],
  'نظرية فيثاغورس': [
    { prompt: 'مثلث قائم ضلعاه 3 و 4، ما طول الوتر؟', type: 'numeric', answer: '5', explanation: '9 + 16 = 25، والجذر 5.' },
    { prompt: 'في مثلث قائم الوتر 13 وأحد الضلعين 5، الضلع الآخر =', type: 'numeric', answer: '12', explanation: '169 - 25 = 144، والجذر 12.' },
    { prompt: 'نظرية فيثاغورس تصلح لـ', type: 'mcq', options: ['المثلث القائم فقط', 'كل المثلثات', 'المثلث المتساوي الأضلاع فقط', 'المربع'], answer: 'المثلث القائم فقط', explanation: 'العلاقة مرتبطة بالزاوية القائمة.' },
  ],
  'مراجعة الجبر': [
    { prompt: '$(a+b)^2$ يساوي', type: 'mcq', options: ['$a^2 + 2ab + b^2$', '$a^2 + b^2$', '$a^2 - 2ab + b^2$', '$2ab$'], answer: '$a^2 + 2ab + b^2$', explanation: 'متطابقة مربع مجموع حدين.' },
    { prompt: 'حلل $x^2 - 9$', type: 'mcq', options: ['$(x-3)(x+3)$', '$(x-9)(x+1)$', '$(x-3)^2$', 'لا يمكن التحليل'], answer: '$(x-3)(x+3)$', explanation: 'فرق بين مربعين.' },
    { prompt: 'قيمة $f(3)$ إذا كان $f(x) = 2x+1$', type: 'numeric', answer: '7', explanation: '2×3 + 1 = 7.' },
  ],
  'الأعداد المركبة': [
    { prompt: 'قيمة $i^2$', type: 'numeric', answer: '-1', explanation: 'الوحدة التخيلية مربعها -1.' },
    { prompt: 'الجزء التخيلي في $3 + 4i$ هو', type: 'numeric', answer: '4', explanation: 'الجزء التخيلي هو معامل i.' },
    { prompt: 'مرافق العدد $2 + 5i$ هو', type: 'mcq', options: ['$2 - 5i$', '$-2+5i$', '$5+2i$', '$-2-5i$'], answer: '$2 - 5i$', explanation: 'المرافق يغيّر إشارة الجزء التخيلي.' },
  ],
  'المصفوفات': [
    { prompt: 'محدد المصفوفة $\\begin{vmatrix} 2 & 3 \\\\ 1 & 4 \\end{vmatrix}$ =', type: 'numeric', answer: '5', explanation: '2×4 - 3×1 = 5.' },
    { prompt: 'يمكن جمع مصفوفتين إذا', type: 'mcq', options: ['تساوت رتبتاهما', 'كانتا مربعتين', 'كانتا متساويتين', 'كان عناصرهما موجبة'], answer: 'تساوت رتبتاهما', explanation: 'شرط الجمع تساوي الرتبة.' },
    { prompt: 'عدد عناصر مصفوفة رتبتها 2×3', type: 'numeric', answer: '6', explanation: '2 × 3 = 6.' },
  ],
  'النهايات والاتصال': [
    { prompt: '$\\lim_{x \\to 2} (3x+1)$ =', type: 'numeric', answer: '7', explanation: 'نعوض مباشرة: 3×2+1 = 7.' },
    { prompt: '$\\lim_{x\\to0} \\frac{\\sin x}{x}$ =', type: 'numeric', answer: '1', explanation: 'نهاية شهيرة أساسية.' },
    { prompt: 'إذا كانت الدالة غير معرفة عند نقطة لكن نهايتها موجودة، فإن الدالة', type: 'mcq', options: ['غير متصلة عندها', 'متصلة', 'ليس لها نهاية', 'دالة ثابتة'], answer: 'غير متصلة عندها', explanation: 'الاتصال يشترط أن تكون الدالة معرفة عند النقطة.' },
  ],
  'قواعد الاشتقاق': [
    { prompt: 'مشتقة $x^5$ هي', type: 'mcq', options: ['$5x^4$', '$x^4$', '$5x^6$', '$4x^5$'], answer: '$5x^4$', explanation: 'قاعدة القوة: ننزل الأس ونطرح واحدًا.' },
    { prompt: 'مشتقة العدد الثابت 7 تساوي', type: 'numeric', answer: '0', explanation: 'مشتقة أي ثابت = صفر.' },
    { prompt: 'مشتقة $\\sin x$ هي', type: 'mcq', options: ['$\\cos x$', '$-\\cos x$', '$-\\sin x$', '$\\tan x$'], answer: '$\\cos x$', explanation: 'قاعدة أساسية في الاشتقاق.' },
  ],
  'التكامل غير المحدود': [
    { prompt: '$\\int x^2 dx$ =', type: 'mcq', options: ['$\\frac{x^3}{3} + C$', '$2x + C$', '$x^3 + C$', '$\\frac{x^2}{2} + C$'], answer: '$\\frac{x^3}{3} + C$', explanation: 'نزيد الأس واحدًا ونقسم عليه.' },
    { prompt: '$\\int 0\\, dx$ =', type: 'mcq', options: ['$C$', '0', '$x$', '1'], answer: 'C', explanation: 'تكامل الصفر هو ثابت.' },
    { prompt: '$\\int_0^1 2x\\,dx$ =', type: 'numeric', answer: '1', explanation: 'x² من 0 إلى 1 يساوي 1.' },
  ],
};

function seed() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) return;

  db.prepare(`INSERT INTO users(id,role,name,phone,email,password_hash,color,created_at) VALUES(?,?,?,?,?,?,?,?)`)
    .run('u_teacher', 'teacher', TEACHER.name, TEACHER.phone, 'teacher@example.com', hashPassword(TEACHER.password), '#123a8a', daysAgo(400));

  const students = [
    { name: 'مريم عبد الرحمن', phone: '01000000011', grade: 'الصف الثالث الثانوي', color: '#be123c' },
    { name: 'أحمد مصطفى', phone: '01000000012', grade: 'الصف الثالث الإعدادي', color: '#0f766e' },
    { name: 'يوسف الشريف', phone: '01000000013', grade: 'الصف الثاني الثانوي', color: '#b45309' },
    { name: 'سلمى إبراهيم', phone: '01000000014', grade: 'الصف الأول الثانوي', color: '#7c3aed' },
    { name: 'عمر خالد', phone: '01000000015', grade: 'الصف الأول الإعدادي', color: '#1d4ed8' },
    { name: 'نور الدين حسن', phone: '01000000016', grade: 'الصف الثالث الثانوي', color: '#0e7490' },
    { name: 'هبة سعيد', phone: '01000000017', grade: 'الصف الثاني الإعدادي', color: '#db2777' },
  ];
  const studentIds = [];
  students.forEach((s, i) => {
    const id = 'u_st' + (i + 1);
    studentIds.push(id);
    db.prepare(`INSERT INTO users(id,role,name,phone,email,password_hash,color,grade,created_at) VALUES(?,?,?,?,?,?,?,?,?)`)
      .run(id, 'student', s.name, s.phone, null, hashPassword('student1234'), s.color, s.grade, daysAgo(60 - i * 7));
  });

  COURSES.forEach((c, ci) => {
    const courseId = 'c_' + (ci + 1);
    db.prepare(`INSERT INTO courses(id,stage,grade,title,subtitle,description,price,old_price,hours,color,published,position,created_at)
                VALUES(?,?,?,?,?,?,?,?,?,?,1,?,?)`)
      .run(courseId, c.stage, c.grade, c.title, c.subtitle, c.description, c.price, c.old_price, c.hours, c.color, ci, daysAgo(200 - ci * 10));
    c.lessons.forEach((l, li) => {
      const lessonId = `${courseId}_l${li + 1}`;
      db.prepare(`INSERT INTO lessons(id,course_id,position,title,summary,video_url,content,duration_min,is_free,created_at)
                  VALUES(?,?,?,?,?,?,?,?,?,?)`)
        .run(lessonId, courseId, li + 1, l.title, l.summary, '/media/sample-lesson.mp4', l.content, l.min, l.free ? 1 : 0, daysAgo(190 - ci * 10));
      const bank = EXERCISE_BANK[l.title] || [];
      bank.forEach((ex, ei) => {
        db.prepare(`INSERT INTO exercises(id,lesson_id,position,prompt,type,options,answer,explanation,points)
                    VALUES(?,?,?,?,?,?,?,?,1)`)
          .run(`${lessonId}_e${ei + 1}`, lessonId, ei + 1, ex.prompt, ex.type, ex.options ? JSON.stringify(ex.options) : null, ex.answer, ex.explanation || null);
      });
    });
  });

  // تسجيلات ومدفوعات
  const enroll = (studentId, courseId, days, status = 'active', source = 'manual') => {
    db.prepare(`INSERT INTO enrollments(id,student_id,course_id,status,source,granted_at,expires_at) VALUES(?,?,?,?,?,?,?)`)
      .run(uid('en'), studentId, courseId, status, source, daysAgo(days), null);
  };
  enroll('u_st1', 'c_6', 40, 'active', 'vodafone_cash');
  enroll('u_st1', 'c_5', 25, 'active', 'instapay');
  enroll('u_st2', 'c_3', 18, 'active', 'vodafone_cash');
  enroll('u_st3', 'c_5', 12, 'active', 'bank_card');
  enroll('u_st4', 'c_4', 9, 'active', 'instapay');
  enroll('u_st5', 'c_1', 5, 'active', 'vodafone_cash');
  enroll('u_st7', 'c_2', 3, 'active', 'vodafone_cash');

  const req = (studentId, courseId, method, status, days, note) => {
    db.prepare(`INSERT INTO enrollment_requests(id,student_id,course_id,method,status,note,created_at,decided_at,decided_by)
                VALUES(?,?,?,?,?,?,?,?,?)`)
      .run(uid('rq'), studentId, courseId, method, status, note || null, daysAgo(days),
        status === 'requested' ? null : daysAgo(days - 1), status === 'requested' ? null : 'u_teacher');
  };
  // طلبات اشتراك بانتظار قرار المدرس (لا يوجد دفع إلكتروني بعد)
  req('u_st6', 'c_6', 'vodafone_cash', 'requested', 1, 'عايز أشترك قبل الامتحان');
  req('u_st6', 'c_5', 'bank_card', 'requested', 1, null);
  req('u_st4', 'c_4', 'vodafone_cash', 'requested', 0, 'محتاج أبدأ من أول درس');
  req('u_st7', 'c_2', 'vodafone_cash', 'declined', 6, 'طلب مكرر - الطالب مشترك بالفعل');

  // تقدم الطلاب
  const done = (studentId, courseId, upto) => {
    const lessons = db.prepare('SELECT id FROM lessons WHERE course_id=? ORDER BY position').all(courseId);
    lessons.slice(0, upto).forEach((l, i) => {
      db.prepare('INSERT INTO progress(id,student_id,lesson_id,course_id,completed_at) VALUES(?,?,?,?,?)')
        .run(uid('pr'), studentId, l.id, courseId, daysAgo(30 - i * 3));
    });
  };
  done('u_st1', 'c_6', 4);
  done('u_st1', 'c_5', 2);
  done('u_st2', 'c_3', 3);
  done('u_st3', 'c_5', 1);
  done('u_st5', 'c_1', 2);

  // محاولات
  const attempt = (studentId, exerciseId, lessonId, courseId, answer, correct, d) => {
    db.prepare('INSERT INTO attempts(id,student_id,exercise_id,lesson_id,course_id,answer,is_correct,created_at) VALUES(?,?,?,?,?,?,?,?)')
      .run(uid('at'), studentId, exerciseId, lessonId, courseId, answer, correct ? 1 : 0, daysAgo(d));
  };
  const exs = db.prepare("SELECT id,lesson_id,answer FROM exercises WHERE lesson_id LIKE 'c_6_%' ORDER BY lesson_id, position").all();
  exs.slice(0, 9).forEach((e, i) => attempt('u_st1', e.id, e.lesson_id, 'c_6', e.answer, i % 4 !== 3, 12 - i));

  setSetting('support_phone', '0100 123 4567');
  setSetting('platform_name', 'أكاديمية جمال ابو الدهب للرياضيات');
  setSetting('payments_enabled', '0');          // لا يوجد ربط دفع فعلي الآن
  setSetting('vodafone_number', '');
  setSetting('instapay_handle', '');
  setSetting('bank_account', '');
}
seed();

/* ------------------------------------------------------------------ */
/*  ترحيلات خفيفة + محتوى الكورس الحقيقي وخطة الاشتراك الشهري          */
/* ------------------------------------------------------------------ */
function addColumn(table, col, def) {
  try { db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`); } catch (e) { /* العمود موجود بالفعل */ }
}
addColumn('courses', 'is_demo', 'INTEGER DEFAULT 0');
addColumn('enrollment_requests', 'proof_ref', 'TEXT');
addColumn('enrollment_requests', 'proof_path', 'TEXT');
addColumn('enrollment_requests', 'proof_name', 'TEXT');
addColumn('enrollment_requests', 'proof_at', 'TEXT');

const PLAN_ID = 'plan_monthly';

function ensureContent() {
  const { COURSE, LESSONS } = require('./content/prep3');

  // الكورسات القديمة تفضل معروضة كنماذج تجريبية (محتواها مختصر)
  db.prepare("UPDATE courses SET is_demo=1 WHERE id IN ('c_1','c_2','c_3','c_4','c_5','c_6')").run();

  /* نسخة المحتوى: لو المحتوى اتغيّر في الكود بنعيد بناء الكورس في قاعدة البيانات */
  const CONTENT_VERSION = '2';
  const fresh = getSetting('content_version') === CONTENT_VERSION;
  if (!fresh) {
    db.prepare('DELETE FROM exercises WHERE lesson_id IN (SELECT id FROM lessons WHERE course_id=?)').run(COURSE.id);
    db.prepare('DELETE FROM progress WHERE course_id=?').run(COURSE.id);
    db.prepare('DELETE FROM lessons WHERE course_id=?').run(COURSE.id);
    db.prepare('DELETE FROM courses WHERE id=?').run(COURSE.id);
  }
  const exists = fresh && db.prepare('SELECT 1 FROM courses WHERE id=?').get(COURSE.id);
  if (!exists) {
    db.prepare(`INSERT INTO courses(id,stage,grade,title,subtitle,description,price,old_price,hours,access_days,color,published,position,created_at,is_demo)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`)
      .run(COURSE.id, COURSE.stage, COURSE.grade, COURSE.title, COURSE.subtitle, COURSE.description,
        COURSE.price, COURSE.old_price, COURSE.hours, COURSE.access_days, COURSE.color, 1, -1, now());
    LESSONS.forEach((l, li) => {
      const lessonId = `${COURSE.id}_l${li + 1}`;
      db.prepare(`INSERT INTO lessons(id,course_id,position,title,summary,video_url,content,duration_min,is_free,created_at)
                  VALUES(?,?,?,?,?,?,?,?,?,?)`)
        .run(lessonId, COURSE.id, li + 1, l.title, l.summary, '/media/sample-lesson.mp4', l.content, l.min, l.free ? 1 : 0, now());
      (l.exercises || []).forEach((ex, ei) => {
        const answer = ex.type === 'mcq' ? ex.options[ex.correct] : ex.answer;
        db.prepare(`INSERT INTO exercises(id,lesson_id,position,prompt,type,options,answer,explanation,points)
                    VALUES(?,?,?,?,?,?,?,?,1)`)
          .run(`${lessonId}_e${ei + 1}`, lessonId, ei + 1, ex.prompt, ex.type,
            ex.type === 'mcq' ? JSON.stringify(ex.options) : null, answer, ex.explanation || null);
      });
    });
    setSetting('content_version', CONTENT_VERSION);
  }

  if (!db.prepare('SELECT 1 FROM courses WHERE id=?').get(PLAN_ID)) {
    db.prepare(`INSERT INTO courses(id,stage,grade,title,subtitle,description,price,old_price,hours,access_days,color,published,position,created_at,is_demo)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`)
      .run(PLAN_ID, 'كل المراحل', 'كل الصفوف', 'الاشتراك الشهري — كل الكورسات',
        'دفعة واحدة كل شهر تفتح كل كورسات المنصة',
        'اشتراك شهري يفتح كل الكورسات والدروس المنشورة لمدة 30 يومًا من التفعيل، ويتجدد بطلب جديد كل شهر.',
        400, 500, 0, 30, '#123a8a', 0, 99, now());
  }

  // بيانات استقبال التحويلات — المدرس يعدّلها من صفحة «الأسعار والاشتراكات»
  if (!getSetting('support_phone')) setSetting('support_phone', '0100 123 4567');
  if (!getSetting('vodafone_number')) setSetting('vodafone_number', '0100 123 4567');
  if (!getSetting('instapay_handle')) setSetting('instapay_handle', 'gamal.math@instapay');
  if (!getSetting('bank_account')) setSetting('bank_account', 'بنك مصر — 1234567890123456');
}
ensureContent();

module.exports = { db, uid, hashPassword, verifyPassword, getSetting, setSetting, now, daysAgo, DB_PATH, TEACHER, PLAN_ID };
