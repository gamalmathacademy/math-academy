'use strict';
/* طبقة الدفع — الوضع الحالي: واجهة جاهزة، بدون ربط فعلي بأي بوابة.
   ------------------------------------------------------------------
   قرار صاحب المنصة (9 ديسمبر 2026): تأجيل الدفع الإلكتروني. لذلك:
   • كل وسائل الدفع معروضة في الواجهة بشكل كامل لكنها «قريبًا» ولا تُنفّذ.
   • الطالب يضغط «اطلب الاشتراك» فيتكوّن طلب يظهر للمدرس في لوحة التحكم،
     والمدرس يفعّل الاشتراك يدويًا.
   • عند فتح حساب تاجر (فودافون كاش / Paymob / Fawry) يتم:
       1) ضبط المتغيرات في البيئة: PAYMENT_PROVIDER=paymob
       2) تعبئة بيانات الحساب من صفحة «الأسعار والاشتراكات»
       3) تفعيل PAYMENTS_ENABLED=true
     وحينها يُستبدل هذا الملف بمزوّد حقيقي بنفس الواجهة أدناه دون تغيير
     بقية الكود.
*/

const { db, uid, now, PLAN_ID } = require('./db');

const PAYMENTS_ENABLED = process.env.PAYMENTS_ENABLED === 'true';

/* وسائل الدفع المعروضة للطالب (شكل فقط في الوضع الحالي) */
const METHODS = [
  {
    id: 'vodafone_cash',
    label: 'فودافون كاش',
    note: 'تحويل من محفظة الموبايل',
    icon: 'wallet',
    available: PAYMENTS_ENABLED,
    requires: 'رقم محفظة تجاري باسم المدرس',
  },
  {
    id: 'bank_card',
    label: 'بطاقة بنكية (فيزا / ماستركارد)',
    note: 'دفع مباشر داخل المنصة',
    icon: 'card',
    available: PAYMENTS_ENABLED,
    requires: 'حساب تاجر لدى Paymob أو Fawry أو بنك',
  },
  {
    id: 'instapay',
    label: 'إنستاباي',
    note: 'تحويل فوري من تطبيق البنك',
    icon: 'bank',
    available: PAYMENTS_ENABLED,
    requires: 'معرّف إنستاباي (IPA) للمدرس',
  },
];

/* الواجهة التي سيلتزم بها أي مزوّد دفع حقيقي لاحقًا:
   {
     id, label,
     createCheckout({ studentId, courseId, amount }) -> { redirectUrl } | { iframeUrl }
     verifyWebhook(rawBody, headers)                 -> { requestId, status } | null
     refund(requestId, amount)                       -> { ok }
   }
   الـ webhook يستدعي activateEnrollment() الموجودة بالأسفل.
*/
const providers = {};

function getMethod(id) {
  return METHODS.find((m) => m.id === id) || null;
}

/* طلب اشتراك: يعمل اليوم بدون أي دفع، ويصبح الدفع لاحقًا خطوة إضافية قبله */
function createRequest({ studentId, courseId, method }) {
  const course = db.prepare('SELECT * FROM courses WHERE id=?').get(courseId);
  if (!course) throw new Error('الكورس غير موجود');
  const existing = db.prepare("SELECT * FROM enrollment_requests WHERE student_id=? AND course_id=? AND status='requested'")
    .get(studentId, courseId);
  if (existing) return existing.id;
  const id = uid('rq');
  db.prepare(`INSERT INTO enrollment_requests(id,student_id,course_id,method,status,created_at)
              VALUES(?,?,?,?,?,?)`).run(id, studentId, courseId, method || null, 'requested', now());
  return id;
}

function approveRequest(requestId, { decidedBy }) {
  const r = db.prepare('SELECT * FROM enrollment_requests WHERE id=?').get(requestId);
  if (!r) throw new Error('الطلب غير موجود');
  const course = db.prepare('SELECT * FROM courses WHERE id=?').get(r.course_id);
  db.prepare("UPDATE enrollment_requests SET status='approved', decided_at=?, decided_by=? WHERE id=?")
    .run(now(), decidedBy, requestId);

  /* اشتراك شهري: يفتح كل الكورسات المنشورة لمدة 30 يومًا */
  if (r.course_id === PLAN_ID) {
    const days = (course && course.access_days) || 30;
    const exp = new Date(Date.now() + days * 86400000).toISOString();
    const list = db.prepare("SELECT id FROM courses WHERE published=1 AND id<>?").all(PLAN_ID);
    for (const c of list) {
      const ex = db.prepare('SELECT * FROM enrollments WHERE student_id=? AND course_id=?').get(r.student_id, c.id);
      if (ex) db.prepare("UPDATE enrollments SET status='active', granted_at=?, expires_at=? WHERE id=?").run(now(), exp, ex.id);
      else db.prepare('INSERT INTO enrollments(id,student_id,course_id,status,source,granted_at,expires_at) VALUES(?,?,?,?,?,?,?)')
        .run(uid('en'), r.student_id, c.id, 'active', 'plan', now(), exp);
    }
    return r;
  }

  const existing = db.prepare('SELECT * FROM enrollments WHERE student_id=? AND course_id=?').get(r.student_id, r.course_id);
  if (existing) {
    db.prepare("UPDATE enrollments SET status='active', granted_at=? WHERE id=?").run(now(), existing.id);
  } else {
    db.prepare(`INSERT INTO enrollments(id,student_id,course_id,status,source,granted_at,expires_at)
                VALUES(?,?,?,?,?,?,?)`)
      .run(uid('en'), r.student_id, r.course_id, 'active', 'manual', now(), null);
  }
  return r;
}

function declineRequest(requestId, { decidedBy, note }) {
  db.prepare("UPDATE enrollment_requests SET status='declined', decided_at=?, decided_by=?, note=? WHERE id=?")
    .run(now(), decidedBy, note || null, requestId);
}

const REQUEST_STATUS_AR = {
  requested: 'بانتظار موافقة المدرس',
  approved: 'تم التفعيل',
  declined: 'مرفوض',
};

module.exports = { PAYMENTS_ENABLED, METHODS, getMethod, providers, createRequest, approveRequest, declineRequest, REQUEST_STATUS_AR };
