'use strict';
const { h, raw, render, icon, fmtEGP, fmtNum, fmtDate, pct, doc, logo, shell, publicHeader, publicFooter, progressBar, alertBox, SITE } = require('../ui');

const NAV = [
  { key: 'dash', href: '/app', label: 'لوحتي', icon: 'grid' },
  { key: 'courses', href: '/app/courses', label: 'كورساتي', icon: 'book' },
  { key: 'progress', href: '/app/progress', label: 'تقدمي', icon: 'chart' },
  { key: 'account', href: '/app/account', label: 'حسابي', icon: 'settings' },
];

function studentShell(opts) { return doc({ title: opts.title, body: shell({ nav: NAV, ...opts }) }); }

/* ------------------------- لوحة الطالب ------------------------- */
function dashboard({ user, items, stats, requests, activity }) {
  const active = items.filter((i) => i.done < i.total).sort((a, b) => b.course.created_at.localeCompare(a.course.created_at));
  const cont = active[0] || items[0];

  const content = h`
<div class="stat-row">
  <div class="stat"><span class="stat-ico">${icon('book')}</span><div><strong>${fmtNum(stats.courses)}</strong><small>كورس مشترك فيه</small></div></div>
  <div class="stat"><span class="stat-ico">${icon('check')}</span><div><strong>${fmtNum(stats.lessons_done)}</strong><small>درس مكتمل</small></div></div>
  <div class="stat"><span class="stat-ico">${icon('award')}</span><div><strong>${stats.avg_score}%</strong><small>متوسط درجات التمارين</small></div></div>
  <div class="stat"><span class="stat-ico">${icon('clock')}</span><div><strong>${fmtNum(stats.minutes)}</strong><small>دقيقة محتوى متابَعة</small></div></div>
</div>

${cont ? h`
<div class="continue-card" style="--c:${cont.course.color}">
  <div class="continue-copy">
    <span class="eyebrow light">أكمل من حيث وقفت</span>
    <h2>${cont.course.title}</h2>
    <p>${cont.next ? cont.next.title : 'خلصت كل دروس الكورس — راجع التمارين'}</p>
    <div class="continue-progress">
      ${progressBar(cont.done, cont.total, 'light')}
      <span>${cont.done} من ${cont.total} درس · ${pct(cont.done, cont.total)}%</span>
    </div>
    <a class="btn btn-gold" href="${cont.next ? `/learn/${cont.course.id}/${cont.next.id}` : `/app/courses`}">
      ${cont.next ? 'كمّل الدرس' : 'راجع الكورس'} ${icon('arrowLeft')}
    </a>
  </div>
  <div class="continue-visual">
    <div class="cv-ring" style="--p:${pct(cont.done, cont.total)}">
      <span>${pct(cont.done, cont.total)}%</span>
    </div>
  </div>
</div>` : h`
<div class="card empty">
  <h3>لسه مشترك في كورس</h3>
  <p class="muted">اختار كورس سنتك الدراسية واطلب الاشتراك، والأستاذ يفعّله لك.</p>
  <a class="btn btn-primary" href="/courses">تصفح الكورسات ${icon('arrowLeft')}</a>
</div>`}

<div class="grid-2 mt-24">
  <div class="card">
    <div class="card-head"><h2>كورساتي</h2><a class="link-more" href="/app/courses">الكل ${icon('arrow')}</a></div>
    <div class="mini-course-list">
      ${items.length === 0 ? h`<p class="muted">لا توجد كورسات بعد.</p>` : items.map((i) => h`
        <a class="mini-course" href="/app/courses">
          <span class="mini-dot" style="background:${i.course.color}"></span>
          <div class="mini-info">
            <strong>${i.course.title}</strong>
            <small>${i.course.grade} · ${i.done}/${i.total} درس</small>
            ${progressBar(i.done, i.total)}
          </div>
          <span class="mini-pct">${pct(i.done, i.total)}%</span>
        </a>`)}
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h2>آخر نشاط</h2></div>
    <ul class="activity">
      ${activity.length === 0 ? h`<li class="muted">لا يوجد نشاط بعد.</li>` : activity.map((a) => h`
        <li><span class="act-dot"></span><div><strong>${a.text}</strong><small>${fmtDate(a.at)}</small></div></li>`)}
    </ul>
    ${requests.length ? h`
    <div class="card-head mt-16"><h2>طلبات الاشتراك</h2></div>
    <ul class="activity">
      ${requests.map((r) => h`<li><span class="act-dot warn"></span><div><strong>${r.course_title}</strong><small>${r.status_ar}</small></div></li>`)}
    </ul>` : ''}
  </div>
</div>`;

  return studentShell({
    user, title: `أهلاً ${user.name.split(' ')[0]}`, subtitle: 'دي حالة حسابك ومحتوى الكورسات اللي مشترك فيها.', active: 'dash', content,
  });
}

/* ------------------------- كورساتي ------------------------- */
function myCourses({ user, items }) {
  const content = h`
<div class="course-grid">
  ${items.map((i) => h`
    <article class="course-card" style="--c:${i.course.color}">
      <div class="course-cover">
        <span class="stage-badge">${i.course.grade}</span>
        <span class="course-glyph">${i.course.stage === 'ثانوي' ? '∫' : '√'}</span>
      </div>
      <div class="course-body">
        <h3>${i.course.title}</h3>
        <div class="course-meta"><span>${icon('book')} ${i.done}/${i.total} درس</span><span>${icon('clock')} ${i.course.hours} ساعة</span></div>
        ${progressBar(i.done, i.total)}
        <div class="course-foot">
          <span class="mini-pct">${pct(i.done, i.total)}% مكتمل</span>
          <a class="btn btn-primary btn-sm" href="${i.next ? `/learn/${i.course.id}/${i.next.id}` : `/app/courses`}">${i.done ? 'كمّل' : 'ابدأ'} ${icon('arrowLeft')}</a>
        </div>
      </div>
    </article>`)}
  ${items.length === 0 ? h`<div class="card empty"><h3>مفيش كورسات لسه</h3><p class="muted">تصفح الكورسات واطلب الاشتراك في كورس سنتك.</p><a class="btn btn-primary" href="/courses">تصفح الكورسات</a></div>` : ''}
</div>`;
  return studentShell({ user, title: 'كورساتي', subtitle: 'كل الكورسات اللي اشتراكك فيها مفعّل.', active: 'courses', content });
}

/* ------------------------- تقدمي ------------------------- */
function progressPage({ user, rows, attempts }) {
  const content = h`
<div class="card">
  <div class="card-head"><h2>تقدمك في الكورسات</h2></div>
  <table class="table">
    <thead><tr><th>الكورس</th><th>الدروس</th><th>التقدم</th><th>إجابات صحيحة</th><th></th></tr></thead>
    <tbody>
      ${rows.map((r) => h`
        <tr>
          <td><strong>${r.course.title}</strong><small class="muted block">${r.course.grade}</small></td>
          <td>${r.done} / ${r.total}</td>
          <td class="w-progress">${progressBar(r.done, r.total)}<span class="mini-pct">${pct(r.done, r.total)}%</span></td>
          <td>${r.correct} من ${r.attempts} (${r.attempts ? Math.round((r.correct / r.attempts) * 100) : 0}%)</td>
          <td><a class="btn btn-outline btn-sm" href="/app/courses">فتح</a></td>
        </tr>`)}
    </tbody>
  </table>
</div>
<div class="card mt-24">
  <div class="card-head"><h2>آخر إجاباتك</h2><span class="muted">${attempts.length} محاولة</span></div>
  <table class="table">
    <thead><tr><th>الدرس</th><th>التمرين</th><th>إجابتك</th><th>النتيجة</th><th>التاريخ</th></tr></thead>
    <tbody>
      ${attempts.map((a) => h`
        <tr>
          <td>${a.lesson_title}</td>
          <td class="clip">${a.prompt}</td>
          <td>${a.answer}</td>
          <td>${a.is_correct ? h`<span class="chip chip-ok">${icon('check')} صح</span>` : h`<span class="chip chip-bad">${icon('x')} خطأ</span>`}</td>
          <td class="muted">${fmtDate(a.created_at)}</td>
        </tr>`)}
    </tbody>
  </table>
</div>`;
  return studentShell({ user, title: 'تقدمي', subtitle: 'كل درس خلصته وكل تمرين حليته، في مكان واحد.', active: 'progress', content });
}

/* ------------------------- حسابي ------------------------- */
function accountPage({ user, stats }) {
  const content = h`
<div class="grid-2">
  <div class="card">
    <div class="card-head"><h2>بيانات الحساب</h2></div>
    <div class="profile-row">
      <span class="avatar avatar-lg" style="background:${user.color}">${user.name.slice(0, 1)}</span>
      <div><strong>${user.name}</strong><small class="muted block">${user.grade || 'طالب'}</small></div>
    </div>
    <dl class="kv">
      <dt>رقم الموبايل</dt><dd>${user.phone || '—'}</dd>
      <dt>تاريخ التسجيل</dt><dd>${fmtDate(user.created_at)}</dd>
      <dt>كورسات مشترك فيها</dt><dd>${stats.courses}</dd>
      <dt>دروس مكتملة</dt><dd>${stats.lessons_done}</dd>
    </dl>
  </div>
  <div class="card">
    <div class="card-head"><h2>الاشتراك والدفع</h2></div>
    <div class="soon-box">
      <span class="soon-ico">${icon('card')}</span>
      <div>
        <strong>الدفع الإلكتروني هيتفعّل قريبًا</strong>
        <p class="muted">حاليًا اشتراكك بيتفعّل بموافقة الأستاذ بعد ما تطلب الاشتراك من صفحة الكورس. لما الدفع يتفعّل هتلاقي هنا فودافون كاش والبطاقات وإنستاباي.</p>
      </div>
    </div>
    <a class="btn btn-outline btn-block mt-16" href="/courses">تصفح الكورسات</a>
  </div>
</div>`;
  return studentShell({ user, title: 'حسابي', active: 'account', content });
}

/* ------------------------- صفحة إتمام الاشتراك ------------------------- */
function checkoutPage({ user, course, plan, isPlan, methods, paymentsEnabled, pay }) {
  const planPrice = plan ? plan.price : 0;
  const content = h`
<div class="checkout-grid">
  <div class="checkout-main">
    <div class="steps-bar">
      <div class="stp done"><span>1</span><div><strong>اختيار الاشتراك</strong><small>${isPlan ? 'اشتراك شهري' : course.title}</small></div></div>
      <div class="stp active"><span>2</span><div><strong>التحويل</strong><small>تحويل ثم رفع إيصال</small></div></div>
      <div class="stp"><span>3</span><div><strong>تفعيل الاشتراك</strong><small>بموافقة المدرس</small></div></div>
    </div>

    <form method="post" action="/checkout/${course.id}" class="stack">
      <div class="card">
        <div class="card-head"><h2>نوع الاشتراك</h2><span class="muted">اختار واحد</span></div>
        <div class="plan-choice">
          ${isPlan ? h`
          <div class="choice-card is-picked">
            <strong>الاشتراك الشهري — كل الكورسات</strong>
            <small>30 يومًا من التفعيل تفتح كل الكورسات المنشورة</small>
            <span class="choice-price">${fmtEGP(planPrice)}</span>
          </div>` : h`
          <div class="choice-card is-picked">
            <strong>${course.title}</strong>
            <small>${course.grade} · ${course.lesson_count} درس · وصول ${course.access_days} يوم</small>
            <span class="choice-price">${fmtEGP(course.price)}</span>
          </div>
          ${plan ? h`
          <div class="choice-card">
            <strong>الاشتراك الشهري — كل الكورسات</strong>
            <small>30 يومًا تفتح كل كورسات المنصة، مش كورس واحد</small>
            <span class="choice-price">${fmtEGP(planPrice)}</span>
          </div>` : ''}`}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>طريقة التحويل</h2><span class="chip chip-soon">الدفع المباشر قريبًا</span></div>
        <div class="method-list">
          ${methods.map((m) => h`
            <div class="method is-disabled">
              <span class="method-ico">${icon(m.icon)}</span>
              <div class="method-info"><strong>${m.label}</strong><small>${m.note}</small></div>
              <span class="method-flag">قريبًا</span>
            </div>`)}
        </div>
        <div class="alert alert-info mt-16">
          ${icon('info')}
          <span>الدفع المباشر لسه مش متفعّل. الطلب بيتحول للمدرس مع إيصال التحويل، وهو بيفعّل الاشتراك من لوحة التحكم. مفيش أي مبلغ هيتخصم منك من غير تحويل إنت بتعمله بنفسك.</span>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>ملاحظات للطلب</h2></div>
        <label class="field"><span>ملاحظة للأستاذ (اختياري)</span>
          <textarea name="note" rows="2" placeholder="مثال: محتاج أبدأ من أول درس، أو عندي امتحان قريب."></textarea>
        </label>
        <div class="choice-actions">
          <button class="btn btn-primary btn-lg" name="target" value="${isPlan ? 'monthly' : 'course'}">
            ${icon('check')} ${isPlan ? 'اطلب الاشتراك الشهري' : 'اطلب الكورس'} — ${fmtEGP(isPlan ? planPrice : course.price)}
          </button>
          ${!isPlan && plan
            ? h`<button class="btn btn-outline btn-lg" name="target" value="monthly">${icon('money')} اطلب الاشتراك الشهري — ${fmtEGP(planPrice)}</button>`
            : ''}
        </div>
        <p class="center muted small mt-8">بعد ما تبعت الطلب هتلاقي صفحة فيها بيانات التحويل ورفع الإيصال.</p>
      </div>
    </form>
  </div>

  <aside class="checkout-side">
    <div class="card summary">
      <div class="summary-cover" style="--c:${course.color}">
        <span class="stage-badge">${isPlan ? 'كل المراحل' : `${course.stage} · ${course.grade}`}</span>
        <span class="course-glyph">${isPlan ? '∑' : course.stage === 'ثانوي' ? '∫' : '√'}</span>
      </div>
      <h3>${isPlan ? 'الاشتراك الشهري' : course.title}</h3>
      <ul class="summary-list">
        <li><span>${isPlan ? 'سعر الاشتراك الشهري' : 'سعر الكورس'}</span><strong>${fmtEGP(isPlan ? planPrice : course.price)}</strong></li>
        ${(isPlan ? plan : course).old_price ? h`<li class="muted"><span>السعر قبل الخصم</span><s>${fmtEGP((isPlan ? plan : course).old_price)}</s></li>` : ''}
        <li><span>مدة الوصول</span><strong>${(isPlan ? plan : course).access_days} يوم</strong></li>
        ${isPlan ? '' : h`<li><span>عدد الدروس</span><strong>${course.lesson_count} درس</strong></li>`}
        <li class="total"><span>المطلوب تحويله</span><strong>${fmtEGP(isPlan ? planPrice : course.price)}</strong></li>
      </ul>
      <p class="muted small">التحويل بيتم من بره المنصة، وبعدها ترفع الإيصال على صفحة الطلب.</p>
    </div>
  </aside>
</div>`;
  return studentShell({ user, title: 'إتمام الاشتراك', subtitle: 'اختار الاشتراك، حوّل المبلغ، وارفع الإيصال.', active: 'courses', content });
}

/* ------------------------- صفحة الطلب + رفع الإيصال ------------------------- */
function requestPage({ user, request, course, statusAr, methods, pay }) {
  const amount = course ? course.price : 0;
  const isPlan = course && course.id === 'plan_monthly';
  const hasProof = !!request.proof_at;
  const content = h`
<div class="grid-2 request-grid">
  <div class="card">
    <span class="big-ico ${request.status}">${request.status === 'requested' ? icon('clock') : request.status === 'approved' ? icon('check') : icon('x')}</span>
    <h2>${statusAr}</h2>
    <p class="muted">${request.status === 'requested'
      ? (hasProof
        ? 'استلمنا إيصال التحويل، والأستاذ بيراجعه دلوقتي. أول ما يفعّل الاشتراك هتلاقي الكورس مفتوح في «كورساتي».'
        : 'طلبك وصل للأستاذ. حوّل المبلغ وارفع الإيصال عشان يتفعّل اشتراكك بسرعة.')
      : request.status === 'approved' ? 'الاشتراك اتفعّل، تقدر تبدأ من أول درس دلوقتي.' : 'الطلب اترفض. تقدر تكلم الأستاذ على ' + (pay.phone || '—') + '.'}</p>
    <dl class="kv kv-center">
      <dt>الاشتراك</dt><dd>${isPlan ? 'اشتراك شهري — كل الكورسات' : (course ? course.title : '—')}</dd>
      <dt>المبلغ</dt><dd>${fmtEGP(amount)}</dd>
      <dt>تاريخ الطلب</dt><dd>${fmtDate(request.created_at)}</dd>
      <dt>حالة الطلب</dt><dd>${statusAr}</dd>
      ${request.proof_ref ? h`<dt>رقم عملية التحويل</dt><dd>${request.proof_ref}</dd>` : ''}
      ${hasProof ? h`<dt>الإيصال</dt><dd><a class="link-more" href="/requests/${request.id}/receipt">${icon('eye')} شوف الإيصال المرفوع</a></dd>` : ''}
    </dl>
    <div class="center-actions">
      ${request.status === 'approved'
        ? h`<a class="btn btn-primary" href="/app/courses">ابدأ الكورس</a>`
        : h`<a class="btn btn-outline" href="/courses">تصفح كورسات تانية</a>`}
      <a class="btn btn-ghost" href="/app">لوحتي</a>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>${hasProof ? 'استبدل الإيصال' : 'حوّل المبلغ وارفع الإيصال'}</h2><span class="muted">${fmtEGP(amount)}</span></div>
    <div class="pay-details">
      <div class="pay-detail"><span>${icon('wallet')} فودافون كاش</span><strong dir="ltr">${pay.vodafone || '—'}</strong></div>
      <div class="pay-detail"><span>${icon('bank')} إنستاباي</span><strong dir="ltr">${pay.instapay || '—'}</strong></div>
      <div class="pay-detail"><span>${icon('card')} تحويل بنكي</span><strong>${pay.bank || '—'}</strong></div>
    </div>
    <p class="muted small">حوّل ${fmtEGP(amount)} على أي وسيلة من اللي فوق، وبعد التحويل ارفع صورة الإيصال هنا واكتب رقم العملية. رقم التحويل بيساعد الأستاذ يراجع بسرعة.</p>
    <form method="post" action="/requests/${request.id}/proof" enctype="multipart/form-data" class="stack mt-16">
      <label class="field"><span>وسيلة التحويل</span>
        <select name="method">
          ${methods.map((m) => h`<option value="${m.id}" ${request.method === m.id ? 'selected' : ''}>${m.label}</option>`)}
        </select>
      </label>
      <label class="field"><span>رقم عملية التحويل (اختياري)</span><input name="ref" value="${request.proof_ref || ''}" placeholder="مثال: 8734219"></label>
      <label class="field upload-field"><span>صورة الإيصال (PNG / JPG / PDF)</span>
        <input type="file" name="receipt" accept="image/png,image/jpeg,image/webp,application/pdf">
      </label>
      <button class="btn btn-primary btn-block">${icon('upload')} ${hasProof ? 'استبدل الإيصال' : 'ارفع الإيصال'}</button>
    </form>
    <div class="alert alert-warn mt-16">${icon('info')}<span>الإيصال بيوصل للمدرس بس، ومش بيتعرض لأي طالب تاني.</span></div>
  </div>
</div>`;
  return studentShell({ user, title: 'طلب الاشتراك', subtitle: 'حوّل المبلغ وارفع الإيصال، والأستاذ يفعّل اشتراكك.', active: 'courses', content });
}

/* ------------------------- صفحة الدرس ------------------------- */
function lessonPage({ user, course, lesson, lessons, doneSet, exercises, attempts, results, prev, next }) {
  const done = doneSet.has(lesson.id);
  const outline = lessons.map((l) => h`
    <a class="outline-item ${l.id === lesson.id ? 'is-current' : ''} ${doneSet.has(l.id) ? 'is-done' : ''}"
       href="/learn/${course.id}/${l.id}">
      <span class="outline-check">${doneSet.has(l.id) ? icon('check') : l.position}</span>
      <span class="outline-title">${l.title}</span>
      <span class="outline-min">${l.duration_min}د</span>
    </a>`);

  const exerciseBlock = exercises.length === 0 ? '' : h`
  <div class="card mt-24" id="exercises">
    <div class="card-head">
      <h2>تمارين الدرس</h2>
      <span class="muted">${exercises.length} تمارين · تصحيح فوري</span>
    </div>
    ${results ? h`
      <div class="result-banner ${results.score >= 70 ? 'good' : results.score >= 40 ? 'mid' : 'low'}">
        <div class="rb-score"><strong>${results.score}%</strong><small>${results.correct} من ${results.total} صح</small></div>
        <div class="rb-text">
          <strong>${results.score >= 70 ? 'ممتاز! كده إنت فهمت الدرس' : results.score >= 40 ? 'كويس، محتاج تراجع حاجات بسيطة' : 'راجع الدرس تاني وجرب من جديد'}</strong>
          <p class="muted">كل إجابة موضّح تحتها الحل الصحيح والشرح.</p>
        </div>
        <a class="btn btn-outline btn-sm" href="/learn/${course.id}/${lesson.id}">حاول تاني</a>
      </div>` : ''}
    <form method="post" action="/learn/${course.id}/${lesson.id}/quiz" class="quiz">
      ${exercises.map((ex, i) => {
        const res = results ? results.per.find((p) => p.id === ex.id) : null;
        return h`
        <div class="q ${res ? (res.correct ? 'q-ok' : 'q-bad') : ''}">
          <div class="q-head"><span class="q-num">${i + 1}</span><div class="q-prompt">${ex.prompt_html}</div></div>
          ${ex.type === 'mcq'
            ? h`<div class="q-options">
                 ${ex.options.map((op) => h`
                   <label class="q-option ${res && op === ex.answer ? 'is-answer' : ''} ${res && res.answer === op && !res.correct ? 'is-chosen-wrong' : ''}">
                     <input type="radio" name="a_${ex.id}" value="${op}" ${res && res.answer === op ? 'checked' : ''}>
                     <span>${op}</span>
                   </label>`)}
               </div>`
            : h`<div class="q-numeric"><input name="a_${ex.id}" inputmode="text" placeholder="اكتب الإجابة" value="${res ? res.answer : ''}"></div>`}
          ${res ? h`<div class="q-feedback">
              <span class="${res.correct ? 'ok' : 'bad'}">${res.correct ? h`${icon('check')} إجابة صحيحة` : h`${icon('x')} الإجابة الصحيحة: ${ex.answer}`}</span>
              ${ex.explanation ? h`<p>${ex.explanation}</p>` : ''}
            </div>` : ''}
        </div>`;
      })}
      <button class="btn btn-primary btn-lg">${icon('check')} صحح إجاباتي</button>
    </form>
  </div>`;

  const content = h`
<div class="player-layout">
  <div class="player-main">
    <div class="player-head">
      <a class="back-link" href="/app/courses">${icon('arrow')} كورساتي</a>
      <span class="crumb-sep">/</span>
      <span class="muted">${course.title}</span>
    </div>
    <div class="video-wrap" style="--c:${course.color}">
      <video controls preload="none" poster="/media/poster-${course.id}.png">
        <source src="${lesson.video_url || '/media/sample-lesson.mp4'}" type="video/mp4">
      </video>
    </div>
    <div class="lesson-head">
      <div>
        <span class="eyebrow">الدرس ${lesson.position} من ${lessons.length} · ${lesson.duration_min} دقيقة</span>
        <h1>${lesson.title}</h1>
        <p class="muted">${lesson.summary || ''}</p>
      </div>
      <form method="post" action="/learn/${course.id}/${lesson.id}/complete">
        <button class="btn ${done ? 'btn-ok' : 'btn-outline'}">${done ? h`${icon('check')} الدرس مكتمل` : 'علّم الدرس كمكتمل'}</button>
      </form>
    </div>
    <div class="card lesson-content">
      <div class="prose math">${lesson.content_html}</div>
    </div>
    ${exerciseBlock}
    <div class="lesson-nav">
      ${prev ? h`<a class="btn btn-outline" href="/learn/${course.id}/${prev.id}">${icon('arrow')} الدرس السابق</a>` : h`<span></span>`}
      ${next ? h`<a class="btn btn-primary" href="/learn/${course.id}/${next.id}">الدرس التالي ${icon('arrowLeft')}</a>` : h`<a class="btn btn-ok" href="/app/courses">${icon('award')} خلصت الكورس</a>`}
    </div>
  </div>
  <aside class="player-side">
    <div class="card outline-card">
      <div class="card-head"><h3>محتوى الكورس</h3><span class="mini-pct">${doneSet.size}/${lessons.length}</span></div>
      ${progressBar(doneSet.size, lessons.length)}
      <div class="outline-list">${outline}</div>
    </div>
    <div class="card">
      <div class="card-head"><h3>نتيجة تمارينك</h3></div>
      <p class="muted small">${attempts.length ? `حليت ${attempts.length} تمرين، ${attempts.filter((a) => a.is_correct).length} إجابة صحيحة.` : 'لسه محلتش تمارين في الدرس ده.'}</p>
    </div>
  </aside>
</div>`;
  return studentShell({ user, title: lesson.title, active: 'courses', content });
}

/* ------------------------- معاينة درس مجاني ------------------------- */
function previewPage({ user, course, lesson, lessons }) {
  const body = h`
${publicHeader(user, 'courses')}
<main class="container section">
  <div class="player-head">
    <a class="back-link" href="/courses/${course.id}">${icon('arrow')} صفحة الكورس</a>
  </div>
  <div class="video-wrap" style="--c:${course.color}">
    <video controls preload="none" poster="/media/poster-${course.id}.png">
      <source src="${lesson.video_url || '/media/sample-lesson.mp4'}" type="video/mp4">
    </video>
  </div>
  <div class="lesson-head">
    <div>
      <span class="eyebrow">درس مجاني · ${lesson.duration_min} دقيقة</span>
      <h1>${lesson.title}</h1>
      <p class="muted">${lesson.summary || ''}</p>
    </div>
    <a class="btn btn-primary" href="${user ? `/checkout/${course.id}` : `/login?next=/courses/${course.id}`}">اطلب الاشتراك في الكورس</a>
  </div>
  <div class="card lesson-content"><div class="prose math">${lesson.content_html}</div></div>
</main>
${publicFooter()}`;
  return doc({ title: lesson.title, body });
}

module.exports = { dashboard, myCourses, progressPage, accountPage, checkoutPage, requestPage, lessonPage, previewPage };
