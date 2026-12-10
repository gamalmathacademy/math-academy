'use strict';
const { h, raw, render, icon, fmtEGP, fmtNum, fmtDate, pct, doc, shell, progressBar, alertBox, SITE } = require('../ui');

const NAV = [
  { key: 'dash', href: '/admin', label: 'نظرة عامة', icon: 'grid' },
  { key: 'requests', href: '/admin/requests', label: 'طلبات الاشتراك', icon: 'users' },
  { key: 'courses', href: '/admin/courses', label: 'الكورسات', icon: 'book' },
  { key: 'students', href: '/admin/students', label: 'الطلاب', icon: 'users' },
  { key: 'pricing', href: '/admin/pricing', label: 'الأسعار والاشتراكات', icon: 'money' },
];
function adminShell(opts) {
  const nav = NAV.map((n) => (n.key === 'requests' && opts.pending ? { ...n, badge: opts.pending } : n));
  return doc({ title: opts.title, body: shell({ nav, ...opts }) });
}

/* ------------------------- نظرة عامة ------------------------- */
function dashboard({ user, kpis, requests, courses, activity, pending }) {
  const max = Math.max(1, ...kpis.monthly.map((m) => m.value));
  const content = h`
<div class="stat-row">
  <div class="stat"><span class="stat-ico">${icon('users')}</span><div><strong>${fmtNum(kpis.students)}</strong><small>طالب مسجّل</small></div></div>
  <div class="stat"><span class="stat-ico">${icon('book')}</span><div><strong>${fmtNum(kpis.enrollments)}</strong><small>اشتراك مفعّل</small></div></div>
  <div class="stat"><span class="stat-ico warn">${icon('clock')}</span><div><strong>${fmtNum(kpis.pending)}</strong><small>طلب بانتظار قرارك</small></div></div>
  <div class="stat"><span class="stat-ico">${icon('money')}</span><div><strong>${fmtEGP(kpis.value)}</strong><small>قيمة الاشتراكات المفعّلة</small></div></div>
</div>

<div class="grid-2 mt-24">
  <div class="card">
    <div class="card-head"><h2>طلبات محتاجة قرارك</h2><a class="link-more" href="/admin/requests">كل الطلبات ${icon('arrow')}</a></div>
    ${requests.length === 0 ? h`<p class="muted">مفيش طلبات جديدة.</p>` : h`
    <table class="table">
      <thead><tr><th>الطالب</th><th>الكورس</th><th>التاريخ</th><th></th></tr></thead>
      <tbody>
        ${requests.map((r) => h`
          <tr>
            <td><div class="who"><span class="avatar avatar-xs" style="background:${r.color}">${r.initials}</span>${r.student_name}</div></td>
            <td>${r.course_title}${r.proof_at ? h`<a class="chip chip-ok" href="/admin/proofs/${r.id}">${icon('eye')} إيصال</a>` : ''}</td>
            <td class="muted">${fmtDate(r.created_at)}</td>
            <td class="actions">
              <form method="post" action="/admin/requests/${r.id}/approve"><button class="btn btn-ok btn-xs">${icon('check')} تفعيل</button></form>
              <form method="post" action="/admin/requests/${r.id}/decline"><button class="btn btn-ghost btn-xs">رفض</button></form>
            </td>
          </tr>`)}
      </tbody>
    </table>`}
  </div>

  <div class="card">
    <div class="card-head"><h2>الاشتراكات المفعّلة شهريًا</h2><span class="muted">آخر 6 شهور</span></div>
    <div class="bars">
      ${kpis.monthly.map((m) => h`
        <div class="bar-col">
          <div class="bar-track"><div class="bar-fill" style="height:${Math.max(6, (m.value / max) * 100)}%"></div></div>
          <span class="bar-val">${m.value}</span>
          <span class="bar-label">${m.label}</span>
        </div>`)}
    </div>
    <p class="muted small mt-8">عدد الاشتراكات اللي اتفعّلت في كل شهر (مش مبالغ مالية، لأن الدفع لسه مش مربوط).</p>
  </div>
</div>

<div class="grid-2 mt-24">
  <div class="card">
    <div class="card-head"><h2>كورساتك</h2><a class="link-more" href="/admin/courses">إدارة ${icon('arrow')}</a></div>
    <div class="mini-course-list">
      ${courses.map((c) => h`
        <a class="mini-course" href="/admin/courses/${c.id}">
          <span class="mini-dot" style="background:${c.color}"></span>
          <div class="mini-info">
            <strong>${c.title}</strong>
            <small>${c.grade} · ${c.lesson_count} دروس · ${c.students} طالب</small>
            ${progressBar(c.avg_done, 100)}
          </div>
          <span class="mini-pct">${fmtEGP(c.price)}</span>
        </a>`)}
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h2>آخر نشاط الطلاب</h2></div>
    <ul class="activity">
      ${activity.length === 0 ? h`<li class="muted">لا يوجد نشاط بعد.</li>` : activity.map((a) => h`
        <li><span class="act-dot"></span><div><strong>${a.student_name} — ${a.text}</strong><small>${a.course_title} · ${fmtDate(a.at)}</small></div></li>`)}
    </ul>
  </div>
</div>`;
  return adminShell({ user, title: 'لوحة تحكم المدرس', subtitle: 'كل حاجة عن كورساتك وطلابك في شاشة واحدة.', active: 'dash', content, pending });
}

/* ------------------------- طلبات الاشتراك ------------------------- */
function requestsPage({ user, rows, filter, counts, pending }) {
  const tab = (key, label) => h`<a class="tab ${filter === key ? 'is-active' : ''}" href="/admin/requests${key ? '?status=' + key : ''}">${label} <em>${counts[key] || 0}</em></a>`;
  const content = h`
<div class="tabs">
  ${tab('', 'الكل')}
  ${tab('requested', 'بانتظار القرار')}
  ${tab('approved', 'مفعّلة')}
  ${tab('declined', 'مرفوضة')}
</div>
<div class="card">
  <div class="card-head"><h2>طلبات الاشتراك</h2><span class="muted">${rows.length} طلب</span></div>
  ${rows.length === 0 ? h`<p class="muted">مفيش طلبات في القسم ده.</p>` : h`
  <table class="table">
    <thead><tr><th>الطالب</th><th>الكورس</th><th>وسيلة الدفع المطلوبة</th><th>ملاحظة</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead>
    <tbody>
      ${rows.map((r) => h`
        <tr>
          <td><div class="who"><span class="avatar avatar-xs" style="background:${r.color}">${r.initials}</span><div><strong>${r.student_name}</strong><small class="muted block">${r.student_phone}</small></div></div></td>
          <td><strong>${r.course_title}</strong><small class="muted block">${r.course_grade}</small></td>
          <td>${r.method_label}${r.proof_at ? h`<a class="chip chip-ok" href="/admin/proofs/${r.id}">${icon('eye')} الإيصال</a>` : h`<span class="muted small">مفيش إيصال</span>`}</td>
          <td class="clip muted">${r.note || '—'}${r.proof_ref ? h`<small class="block">رقم العملية: ${r.proof_ref}</small>` : ''}</td>
          <td class="muted">${fmtDate(r.created_at)}</td>
          <td>${r.status === 'requested' ? h`<span class="chip chip-warn">بانتظار القرار</span>` : r.status === 'approved' ? h`<span class="chip chip-ok">مفعّل</span>` : h`<span class="chip chip-bad">مرفوض</span>`}</td>
          <td class="actions">
            ${r.status === 'requested' ? h`
              <form method="post" action="/admin/requests/${r.id}/approve"><button class="btn btn-ok btn-xs">${icon('check')} تفعيل</button></form>
              <form method="post" action="/admin/requests/${r.id}/decline"><button class="btn btn-ghost btn-xs">رفض</button></form>` : h`<span class="muted small">تم</span>`}
          </td>
        </tr>`)}
    </tbody>
  </table>`}
</div>`;
  return adminShell({ user, title: 'طلبات الاشتراك', subtitle: 'الطلاب بيطلبوا الاشتراك من المنصة، وإنت بتفعّله بضغطة.', active: 'requests', content, pending });
}

/* ------------------------- الكورسات ------------------------- */
function coursesPage({ user, courses, pending }) {
  const content = h`
<div class="card">
  <div class="card-head"><h2>كل الكورسات</h2><a class="btn btn-primary btn-sm" href="/admin/courses/new">${icon('plus')} كورس جديد</a></div>
  <table class="table">
    <thead><tr><th>الكورس</th><th>المرحلة</th><th>الدروس</th><th>الطلاب</th><th>السعر</th><th>الحالة</th><th></th></tr></thead>
    <tbody>
      ${courses.map((c) => h`
        <tr>
          <td><div class="who"><span class="mini-dot" style="background:${c.color}"></span><strong>${c.title}</strong></div></td>
          <td>${c.grade}</td>
          <td>${c.lesson_count}</td>
          <td>${c.students}</td>
          <td>${fmtEGP(c.price)}</td>
          <td>${c.published ? h`<span class="chip chip-ok">منشور</span>` : h`<span class="chip">مسودة</span>`}</td>
          <td class="actions"><a class="btn btn-outline btn-xs" href="/admin/courses/${c.id}">${icon('edit')} تعديل</a></td>
        </tr>`)}
    </tbody>
  </table>
</div>`;
  return adminShell({ user, title: 'الكورسات', subtitle: 'أضف كورسات ودروس وتمارين، ورتبها حسب السنة الدراسية.', active: 'courses', content, pending });
}

/* ------------------------- محرر الكورس ------------------------- */
function courseEditor({ user, course, lessons, isNew, pending, error }) {
  const content = h`
${error ? alertBox('err', error) : ''}
<div class="grid-2 editor-grid">
  <div class="card">
    <div class="card-head"><h2>${isNew ? 'كورس جديد' : 'بيانات الكورس'}</h2></div>
    <form method="post" action="${isNew ? '/admin/courses' : `/admin/courses/${course.id}`}" class="stack">
      <label class="field"><span>اسم الكورس</span><input name="title" required value="${course.title || ''}" placeholder="مثال: الرياضيات للصف الأول الإعدادي"></label>
      <label class="field"><span>سطر تعريفي</span><input name="subtitle" value="${course.subtitle || ''}" placeholder="جملة قصيرة توضح محتوى الكورس"></label>
      <label class="field"><span>وصف الكورس</span><textarea name="description" rows="4">${course.description || ''}</textarea></label>
      <div class="field-row">
        <label class="field"><span>المرحلة</span>
          <select name="stage">
            ${['إعدادي', 'ثانوي'].map((s) => h`<option value="${s}" ${course.stage === s ? 'selected' : ''}>${s}</option>`)}
          </select>
        </label>
        <label class="field"><span>السنة الدراسية</span>
          <select name="grade">
            ${['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي', 'الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'].map((g) => h`<option value="${g}" ${course.grade === g ? 'selected' : ''}>${g}</option>`)}
          </select>
        </label>
      </div>
      <div class="field-row">
        <label class="field"><span>السعر (ج.م)</span><input name="price" type="number" min="0" required value="${course.price ?? 500}"></label>
        <label class="field"><span>السعر قبل الخصم</span><input name="old_price" type="number" min="0" value="${course.old_price ?? ''}"></label>
      </div>
      <div class="field-row">
        <label class="field"><span>عدد الساعات</span><input name="hours" type="number" min="0" step="0.5" value="${course.hours ?? 12}"></label>
        <label class="field"><span>مدة الوصول (يوم)</span><input name="access_days" type="number" min="1" value="${course.access_days ?? 180}"></label>
      </div>
      <div class="field-row">
        <label class="field"><span>لون الكورس</span><input name="color" type="color" value="${course.color || '#1d4ed8'}"></label>
        <label class="field"><span>الحالة</span>
          <select name="published"><option value="1" ${course.published ? 'selected' : ''}>منشور</option><option value="0" ${!course.published ? 'selected' : ''}>مسودة</option></select>
        </label>
      </div>
      <button class="btn btn-primary btn-block">${icon('check')} حفظ</button>
    </form>
  </div>

  <div class="card">
    <div class="card-head"><h2>دروس الكورس</h2><span class="muted">${lessons.length} درس</span></div>
    ${isNew ? h`<p class="muted">احفظ الكورس الأول وبعدها تضيف الدروس.</p>` : h`
      <ol class="admin-lessons">
        ${lessons.map((l) => h`
          <li>
            <span class="lesson-num">${l.position}</span>
            <div class="lesson-info"><strong>${l.title}</strong><small>${l.duration_min} دقيقة · ${l.exercise_count} تمارين ${l.is_free ? ' · درس مجاني' : ''}</small></div>
            <a class="btn btn-outline btn-xs" href="/admin/lessons/${l.id}">${icon('edit')} تعديل</a>
          </li>`)}
      </ol>
      <form method="post" action="/admin/courses/${course.id}/lessons" class="stack mt-16 add-lesson">
        <label class="field"><span>إضافة درس جديد</span><input name="title" required placeholder="عنوان الدرس"></label>
        <div class="field-row">
          <label class="field"><span>المدة (دقيقة)</span><input name="duration_min" type="number" min="1" value="40"></label>
          <label class="field"><span>درس مجاني؟</span><select name="is_free"><option value="0">للمشتركين فقط</option><option value="1">مجاني للمعاينة</option></select></label>
        </div>
        <button class="btn btn-primary">${icon('plus')} إضافة الدرس</button>
      </form>`}
  </div>
</div>`;
  return adminShell({ user, title: isNew ? 'كورس جديد' : course.title, subtitle: 'بيانات الكورس ودروسه', active: 'courses', content, pending });
}

/* ------------------------- محرر الدرس ------------------------- */
function lessonEditor({ user, lesson, course, exercises, pending, error }) {
  const content = h`
${error ? alertBox('err', error) : ''}
<div class="player-head">
  <a class="back-link" href="/admin/courses/${course.id}">${icon('arrow')} ${course.title}</a>
</div>
<div class="grid-2 editor-grid">
  <div class="card">
    <div class="card-head"><h2>بيانات الدرس</h2></div>
    <form method="post" action="/admin/lessons/${lesson.id}" class="stack">
      <label class="field"><span>عنوان الدرس</span><input name="title" required value="${lesson.title}"></label>
      <label class="field"><span>ملخص الدرس</span><input name="summary" value="${lesson.summary || ''}"></label>
      <div class="field-row">
        <label class="field"><span>المدة (دقيقة)</span><input name="duration_min" type="number" min="1" value="${lesson.duration_min}"></label>
        <label class="field"><span>الترتيب</span><input name="position" type="number" min="1" value="${lesson.position}"></label>
      </div>
      <div class="field-row">
        <label class="field"><span>درس مجاني؟</span>
          <select name="is_free"><option value="0" ${!lesson.is_free ? 'selected' : ''}>للمشتركين فقط</option><option value="1" ${lesson.is_free ? 'selected' : ''}>مجاني للمعاينة</option></select>
        </label>
        <label class="field"><span>رابط الفيديو</span><input name="video_url" value="${lesson.video_url || ''}" placeholder="/media/sample-lesson.mp4"></label>
      </div>
      <label class="field"><span>الشرح المكتوب</span>
        <textarea name="content" rows="12" class="mono">${lesson.content || ''}</textarea>
      </label>
      <p class="muted small">اكتب المعادلات بين علامتي $...$ لتظهر بشكل رياضي منسق.</p>
      <button class="btn btn-primary btn-block">${icon('check')} حفظ الدرس</button>
    </form>
  </div>

  <div class="card">
    <div class="card-head"><h2>تمارين الدرس</h2><span class="muted">${exercises.length} تمارين</span></div>
    ${exercises.map((ex) => h`
      <div class="admin-ex">
        <div class="admin-ex-head">
          <span class="q-num">${ex.position}</span>
          <div class="q-prompt">${ex.prompt_html}</div>
          <form method="post" action="/admin/exercises/${ex.id}/delete"><button class="btn btn-ghost btn-xs">${icon('trash')}</button></form>
        </div>
        <div class="admin-ex-meta">
          <span class="chip">${ex.type === 'mcq' ? 'اختيار من متعدد' : 'إجابة رقمية'}</span>
          <span class="chip chip-ok">الإجابة: ${ex.answer}</span>
        </div>
      </div>`)}
    <form method="post" action="/admin/lessons/${lesson.id}/exercises" class="stack mt-16">
      <label class="field"><span>نص التمرين</span><input name="prompt" required placeholder="مثال: حل المعادلة $2x+6=0$"></label>
      <div class="field-row">
        <label class="field"><span>النوع</span><select name="type"><option value="mcq">اختيار من متعدد</option><option value="numeric">إجابة رقمية</option></select></label>
        <label class="field"><span>الإجابة الصحيحة</span><input name="answer" required placeholder="نص الخيار الصحيح أو الرقم"></label>
      </div>
      <label class="field"><span>الخيارات (سطر لكل خيار)</span><textarea name="options" rows="4" placeholder="خيار 1&#10;خيار 2&#10;خيار 3"></textarea></label>
      <label class="field"><span>شرح الحل</span><input name="explanation" placeholder="يظهر للطالب بعد التصحيح"></label>
      <button class="btn btn-primary">${icon('plus')} إضافة التمرين</button>
    </form>
  </div>
</div>`;
  return adminShell({ user, title: lesson.title, subtitle: `الدرس ${lesson.position} · ${course.title}`, active: 'courses', content, pending });
}

/* ------------------------- الطلاب ------------------------- */
function studentsPage({ user, students, courses, pending }) {
  const content = h`
<div class="card">
  <div class="card-head"><h2>الطلاب</h2><span class="muted">${students.length} طالب</span></div>
  <table class="table">
    <thead><tr><th>الطالب</th><th>السنة الدراسية</th><th>الكورسات</th><th>متوسط التقدم</th><th>تاريخ التسجيل</th><th></th></tr></thead>
    <tbody>
      ${students.map((s) => h`
        <tr>
          <td><div class="who"><span class="avatar avatar-xs" style="background:${s.color}">${s.initials}</span><div><strong>${s.name}</strong><small class="muted block">${s.phone || ''}</small></div></div></td>
          <td>${s.grade || '—'}</td>
          <td>${s.course_titles.length ? s.course_titles.join('، ') : h`<span class="muted">لا يوجد</span>`}</td>
          <td class="w-progress">${progressBar(s.avg_done, 100)}<span class="mini-pct">${s.avg_done}%</span></td>
          <td class="muted">${fmtDate(s.created_at)}</td>
          <td class="actions">
            <form method="post" action="/admin/students/${s.id}/enroll" class="inline-enroll">
              <select name="course_id">
                ${courses.map((c) => h`<option value="${c.id}">${c.grade}</option>`)}
              </select>
              <button class="btn btn-outline btn-xs">${icon('plus')} تفعيل كورس</button>
            </form>
          </td>
        </tr>`)}
    </tbody>
  </table>
</div>`;
  return adminShell({ user, title: 'الطلاب', subtitle: 'كل الطلاب المسجلين وحالة اشتراكاتهم.', active: 'students', content, pending });
}

/* ------------------------- الأسعار والاشتراكات ------------------------- */
function pricingPage({ user, courses, plan, methods, pending, paymentsEnabled, pay }) {
  const content = h`
<div class="grid-2">
  <div class="card">
    <div class="card-head"><h2>الاشتراك الشهري</h2><span class="chip chip-ok">مفعّل للبيع</span></div>
    <p class="muted small">دفعة واحدة كل شهر تفتح كل الكورسات المنشورة. السعر ده اللي بيظهر للطالب في صفحة الأسعار.</p>
    <form method="post" action="/admin/pricing/${plan.id}" class="stack mt-8">
      <div class="field-row">
        <label class="field"><span>سعر الشهر (ج.م)</span><input name="price" type="number" min="0" value="${plan.price}"></label>
        <label class="field"><span>قبل الخصم</span><input name="old_price" type="number" min="0" value="${plan.old_price ?? ''}"></label>
      </div>
      <label class="field"><span>مدة الاشتراك (يوم)</span><input name="access_days" type="number" min="1" value="${plan.access_days}"></label>
      <button class="btn btn-primary btn-block">${icon('check')} حفظ سعر الاشتراك الشهري</button>
    </form>
  </div>

  <div class="card">
    <div class="card-head"><h2>بيانات استقبال التحويلات</h2><span class="muted">تظهر للطالب في صفحة الطلب</span></div>
    <form method="post" action="/admin/settings/payments" class="stack">
      <label class="field"><span>رقم فودافون كاش</span><input name="vodafone_number" value="${pay.vodafone}" placeholder="01xxxxxxxxx"></label>
      <label class="field"><span>معرّف إنستاباي (IPA)</span><input name="instapay_handle" value="${pay.instapay}" placeholder="name@instapay"></label>
      <label class="field"><span>الحساب البنكي</span><input name="bank_account" value="${pay.bank}" placeholder="اسم البنك — رقم الحساب"></label>
      <label class="field"><span>رقم المدرس للتواصل</span><input name="support_phone" value="${pay.phone}" placeholder="01xxxxxxxxx"></label>
      <button class="btn btn-primary btn-block">${icon('check')} حفظ بيانات التحويل</button>
    </form>
  </div>
</div>

<div class="card mt-24">
  <div class="card-head"><h2>أسعار الكورسات</h2><span class="muted">${courses.length} كورس — التعديل بيظهر للطالب فورًا</span></div>
  <table class="table">
    <thead><tr><th>الكورس</th><th>السعر</th><th>قبل الخصم</th><th>مدة الوصول</th><th></th></tr></thead>
    <tbody>
      ${courses.map((c) => h`
        <tr>
          <td><strong>${c.title}</strong><small class="muted block">${c.grade}${c.is_demo ? ' · نموذج تجريبي' : ''}</small></td>
          <td><input class="inline-input" name="price" form="f-${c.id}" type="number" min="0" value="${c.price}"></td>
          <td><input class="inline-input" name="old_price" form="f-${c.id}" type="number" min="0" value="${c.old_price ?? ''}"></td>
          <td><input class="inline-input" name="access_days" form="f-${c.id}" type="number" min="1" value="${c.access_days}"> يوم</td>
          <td><form id="f-${c.id}" method="post" action="/admin/pricing/${c.id}"><button class="btn btn-primary btn-xs">${icon('check')} حفظ</button></form></td>
        </tr>`)}
    </tbody>
  </table>
</div>

<div class="grid-2 mt-24">
  <div class="card">
    <div class="card-head"><h2>وسائل الدفع</h2><span class="muted">جاهزة في الواجهة — الدفع المباشر غير مربوط</span></div>
    <div class="method-list">
      ${methods.map((m) => h`
        <div class="method is-disabled">
          <span class="method-ico">${icon(m.icon)}</span>
          <div class="method-info"><strong>${m.label}</strong><small>${m.requires}</small></div>
          <span class="method-flag">قريبًا</span>
        </div>`)}
    </div>
    <div class="alert alert-info mt-16">${icon('info')}<span>التحويل اليدوي شغال الآن: الطالب يحوّل على فودافون كاش / إنستاباي / البنك، يرفع الإيصال، وإنت تفعّل من صفحة «طلبات الاشتراك». تفعيل الدفع المباشر محتاج حساب تاجر باسم المدرس (فودافون كاش تجاري أو Paymob / Fawry للبطاقات).</span></div>
  </div>
  <div class="card">
    <div class="card-head"><h2>حالة الاشتراكات</h2></div>
    <dl class="kv">
      <dt>نظام البيع</dt><dd>كورس واحد + اشتراك شهري</dd>
      <dt>سعر الكورس</dt><dd>يبدأ من ${fmtEGP(Math.min.apply(null, courses.map((c) => c.price)))}</dd>
      <dt>الاشتراك الشهري</dt><dd>${fmtEGP(plan.price)} / 30 يومًا</dd>
      <dt>الدفع المباشر</dt><dd>${paymentsEnabled ? 'مفعّل' : 'غير مربوط'}</dd>
      <dt>طلبات بانتظار قرارك</dt><dd>${pending}</dd>
    </dl>
    <a class="btn btn-outline btn-block mt-16" href="/admin/requests">${icon('users')} راجع طلبات الاشتراك</a>
  </div>
</div>`;
  return adminShell({ user, title: 'الأسعار والاشتراكات', subtitle: 'أسعار الكورسات والاشتراك الشهري وبيانات التحويل — كلها قابلة للتعديل من هنا.', active: 'pricing', content, pending });
}

module.exports = { dashboard, requestsPage, coursesPage, courseEditor, lessonEditor, studentsPage, pricingPage };
