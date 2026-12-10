'use strict';
const { h, raw, render, icon, fmtEGP, fmtNum, pct, doc, logo, publicHeader, publicFooter, SITE, alertBox } = require('../ui');

/* ------------------------- عناصر مشتركة ------------------------- */
function courseCard(c) {
  return h`<article class="course-card" style="--c:${c.color}">
  <div class="course-cover">
    <span class="stage-badge">${c.stage} · ${c.grade}</span>
    <span class="course-glyph">${c.stage === 'ثانوي' ? '∫' : '√'}</span>
  </div>
  <div class="course-body">
    <h3>${c.title}</h3>
    <p class="course-sub">${c.subtitle || ''}</p>
    <div class="course-meta">
      <span>${icon('book')} ${c.lesson_count} دروس</span>
      <span>${icon('clock')} ${c.hours} ساعة</span>
      <span>${icon('award')} شهادة إتمام</span>
    </div>
    ${c.is_demo ? h`<span class="chip chip-demo">نموذج تجريبي</span>` : ''}
    <div class="course-foot">
      <div class="price"><strong>${fmtEGP(c.price)}</strong>${c.old_price ? h`<s>${fmtEGP(c.old_price)}</s>` : ''}</div>
      <a class="btn btn-primary btn-sm" href="/courses/${c.id}">التفاصيل ${icon('arrowLeft')}</a>
    </div>
  </div>
</article>`;
}

function stageTabs(stage) {
  const tab = (val, label, href) => h`<a class="tab ${stage === val ? 'is-active' : ''}" href="${href}">${label}</a>`;
  return h`<div class="tabs">
    ${tab('', 'كل الكورسات', '/courses')}
    ${tab('إعدادي', 'المرحلة الإعدادية', '/courses?stage=إعدادي')}
    ${tab('ثانوي', 'المرحلة الثانوية', '/courses?stage=ثانوي')}
  </div>`;
}

/* ------------------------- الصفحة الرئيسية ------------------------- */
function landing({ user, courses, stats }) {
  const featured = courses.slice(0, 3);
  const body = h`
${publicHeader(user, 'home')}
<main>
  <section class="hero-wrap">
    <div class="container">
      <div class="hero">
        <div class="hero-copy">
          <span class="pill pill-glass">${icon('star')} منصة تعليمية للمرحلتين الإعدادية والثانوية</span>
          <h1>الرياضيات بتبقى سهلة<br><em>لما تتشرح صح</em></h1>
          <p class="hero-lead">كورسات كاملة في الجبر والهندسة والتفاضل والتكامل، بشرح مبني على الفهم، وتمارين بتصحيح فوري، ومتابعة لتقدمك درس بدرس مع الأستاذ جمال ابو الدهب.</p>
          <div class="hero-cta">
            <a class="btn btn-gold btn-lg" href="/courses">تصفح الكورسات ${icon('arrowLeft')}</a>
            <a class="btn btn-glass btn-lg" href="#how">إزاي المنصة بتشتغل؟</a>
          </div>
          <div class="hero-stats">
            <div><strong>${fmtNum(stats.courses)}</strong><span>كورس كامل</span></div>
            <div><strong>${fmtNum(stats.lessons)}</strong><span>درس مشروح</span></div>
            <div><strong>${fmtNum(stats.exercises)}</strong><span>تمرين بتصحيح فوري</span></div>
            <div><strong>${fmtNum(stats.students)}</strong><span>طالب مسجّل</span></div>
          </div>
        </div>
        <div class="hero-visual">
          <div class="mock-card">
            <div class="mock-head">
              <span class="mock-badge">درس مباشر</span>
              <span class="mock-time">${icon('clock')} 46 دقيقة</span>
            </div>
            <h4>المعادلات من الدرجة الأولى</h4>
            <div class="mock-formula">3x + 5 = 20 <span class="mock-arrow">←</span> x = 5</div>
            <div class="mock-progress">
              <div class="mock-row"><span>تقدمك في الكورس</span><strong>60%</strong></div>
              <div class="progress"><span style="width:60%"></span></div>
            </div>
            <div class="mock-foot">
              <span class="mock-chip ok">${icon('check')} 8 تمارين محلولة</span>
              <span class="mock-chip">${icon('play')} شرح مصوّر</span>
            </div>
          </div>
          <div class="mock-float">
            <span class="avatar avatar-sm" style="background:#0f766e">م ع</span>
            <div><strong>مريم عبد الرحمن</strong><small>خلصت درس النهايات</small></div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="courses">
    <div class="container">
      <div class="section-head">
        <div>
          <span class="eyebrow">الكورسات</span>
          <h2>اختار سنتك الدراسية وابدأ من أول درس</h2>
          <p>كل كورس مقسّم لدروس مرتبة، وكل درس فيه شرح مصوّر ومكتوب وتمارين بتصحح نفسها.</p>
        </div>
        <a class="btn btn-outline" href="/courses">كل الكورسات ${icon('arrowLeft')}</a>
      </div>
      <div class="course-grid">${featured.map(courseCard)}</div>
    </div>
  </section>

  <section class="section section-alt" id="teacher">
    <div class="container teacher-block">
      <div class="teacher-photo">
        <div class="teacher-monogram">ج ا</div>
        <div class="teacher-tags">
          <span>${icon('award')} إعدادي وثانوي</span>
          <span>${icon('users')} متابعة فردية</span>
        </div>
      </div>
      <div class="teacher-copy">
        <span class="eyebrow">عن المدرس</span>
        <h2>الأستاذ جمال ابو الدهب</h2>
        <p class="lead">مدرس رياضيات للمرحلتين الإعدادية والثانوية. طريقتي في الشرح مبنية على إن الطالب يفهم «ليه» قبل «إزاي»، وبعدها التمارين تبقى سهلة.</p>
        <ul class="check-list">
          <li>${icon('check')} شرح مبني على الفهم، مش حفظ قوانين</li>
          <li>${icon('check')} تمارين متدرجة من السهل للامتحان</li>
          <li>${icon('check')} متابعة تقدم كل طالب درس بدرس</li>
          <li>${icon('check')} مراجعات نهائية وحل نماذج امتحانات</li>
        </ul>
        <a class="btn btn-primary" href="/courses">شوف كورسات الأستاذ ${icon('arrowLeft')}</a>
      </div>
    </div>
  </section>

  <section class="section" id="how">
    <div class="container">
      <div class="section-head center">
        <span class="eyebrow">كيف تبدأ</span>
        <h2>ثلاث خطوات وتبقى داخل الكورس</h2>
      </div>
      <div class="steps">
        <div class="step">
          <span class="step-num">1</span>
          <h3>اعمل حساب مجاني</h3>
          <p>اسمك ورقم موبايلك وكلمة سر. دقيقة واحدة وتقدر تشوف كل الكورسات والدروس المجانية.</p>
        </div>
        <div class="step">
          <span class="step-num">2</span>
          <h3>اختار كورسك واطلب الاشتراك</h3>
          <p>اضغط «اطلب الاشتراك» على الكورس، والأستاذ يفعّل حسابك. صفحة الدفع جاهزة وتتفعّل قريبًا.</p>
        </div>
        <div class="step">
          <span class="step-num">3</span>
          <h3>ذاكر وتابع تقدمك</h3>
          <p>شوف الدروس بالترتيب، حل التمارين، والمنصة بتسجل نتيجتك وتقدمك وتوريك اللي بعده.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section section-alt" id="payment">
    <div class="container">
      <div class="payment-block">
        <div>
          <span class="eyebrow">الدفع والاشتراك</span>
          <h2>الدفع الإلكتروني جاهز في التصميم، وهيتم ربطه قريبًا</h2>
          <p>قسم الأسعار والاشتراكات موجود جوه لوحة تحكم المدرس، وصفحة الدفع للطالب موجودة ومصممة بالكامل. الربط الفعلي بفودافون كاش والبطاقات محتاج حساب تاجر باسم المدرس، وده اللي شغالين عليه دلوقتي.</p>
          <p class="muted">حاليًا: الطالب يطلب الاشتراك من داخل المنصة، والمدرس يفعّله من لوحة التحكم.</p>
        </div>
        <div class="pay-methods">
          <div class="pay-method"><span class="pay-ico">${icon('wallet')}</span><div><strong>فودافون كاش</strong><small>تحويل من محفظة الموبايل</small></div><span class="method-flag">قريبًا</span></div>
          <div class="pay-method"><span class="pay-ico">${icon('card')}</span><div><strong>بطاقة بنكية</strong><small>فيزا / ماستركارد داخل المنصة</small></div><span class="method-flag">قريبًا</span></div>
          <div class="pay-method"><span class="pay-ico">${icon('bank')}</span><div><strong>إنستاباي</strong><small>تحويل فوري من تطبيق البنك</small></div><span class="method-flag">قريبًا</span></div>
        </div>
      </div>
    </div>
  </section>

  <section class="cta-band">
    <div class="container cta-inner">
      <div>
        <h2>جاهز تبدأ أول درس؟</h2>
        <p>اعمل حسابك المجاني وشوف أول درس في كورس سنتك.</p>
      </div>
      <div class="cta-actions">
        <a class="btn btn-gold btn-lg" href="/signup">اعمل حساب مجاني</a>
        <a class="btn btn-glass btn-lg" href="/login">عندي حساب</a>
      </div>
    </div>
  </section>
</main>
${publicFooter()}`;
  return doc({ title: 'الرئيسية', body });
}

/* ------------------------- صفحة الكورسات ------------------------- */
function coursesPage({ user, courses, stage, counts }) {
  const groups = [
    { key: 'إعدادي', label: 'المرحلة الإعدادية', desc: 'من الصف الأول للثالث الإعدادي' },
    { key: 'ثانوي', label: 'المرحلة الثانوية', desc: 'من الصف الأول للثالث الثانوي' },
  ].filter((g) => !stage || g.key === stage);

  const body = h`
${publicHeader(user, 'courses')}
<main>
  <section class="page-head">
    <div class="container">
      <span class="eyebrow">الكورسات</span>
      <h1>كورسات الرياضيات</h1>
      <p>مقسّمة حسب السنة الدراسية، من الصف الأول الإعدادي لحد الثالث الثانوي.</p>
      ${stageTabs(stage || '')}
    </div>
  </section>
  <section class="section">
    <div class="container">
      ${groups.map((g) => h`
        <div class="group-head">
          <div>
            <h2>${g.label}</h2>
            <p>${g.desc} · ${counts[g.key] || 0} كورس</p>
          </div>
        </div>
        <div class="course-grid">${courses.filter((c) => c.stage === g.key).map(courseCard)}</div>
      `)}
    </div>
  </section>
</main>
${publicFooter()}`;
  return doc({ title: 'الكورسات', body });
}

/* ------------------------- صفحة الكورس ------------------------- */
function coursePage({ user, course, lessons, enrolled, request, teacher, plan }) {
  const body = h`
${publicHeader(user, 'courses')}
<main>
  <div class="container">
    <nav class="crumbs"><a href="/">الرئيسية</a> ${icon('arrow')} <a href="/courses">الكورسات</a> ${icon('arrow')} <span>${course.grade}</span></nav>
  </div>
  <section class="course-hero" style="--c:${course.color}">
    <div class="container course-hero-inner">
      <div class="course-hero-copy">
        <span class="stage-badge solid">${course.stage} · ${course.grade}</span>
        <h1>${course.title}</h1>
        <p class="lead">${course.subtitle || ''}</p>
        <div class="meta-chips">
          <span>${icon('book')} ${lessons.length} دروس</span>
          <span>${icon('clock')} ${course.hours} ساعة محتوى</span>
          <span>${icon('check')} ${course.exercise_count} تمرين</span>
          <span>${icon('shield')} وصول ${course.access_days} يوم</span>
        </div>
        <div class="teacher-mini">
          <span class="avatar" style="background:#123a8a">ج ا</span>
          <div><strong>${teacher.name}</strong><small>${teacher.headline}</small></div>
        </div>
      </div>
      <div class="buy-card">
        <div class="buy-price">
          <strong>${fmtEGP(course.price)}</strong>
          ${course.old_price ? h`<s>${fmtEGP(course.old_price)}</s>` : ''}
        </div>
        <p class="buy-note">${icon('info')} الدفع الإلكتروني هيتفعّل قريبًا — الاشتراك حاليًا بطلب وموافقة المدرس.</p>
        ${enrolled
          ? h`<a class="btn btn-primary btn-block btn-lg" href="/app/courses">انت مشترك — افتح الكورس ${icon('arrowLeft')}</a>`
          : request
            ? h`<a class="btn btn-outline btn-block btn-lg" href="/checkout/${course.id}">طلبك تحت المراجعة</a>`
            : user
              ? h`<a class="btn btn-primary btn-block btn-lg" href="/checkout/${course.id}">اطلب الاشتراك ${icon('arrowLeft')}</a>`
              : h`<a class="btn btn-primary btn-block btn-lg" href="/login?next=/checkout/${course.id}">سجّل الدخول واطلب الاشتراك</a>`}
        ${lessons.some((l) => l.is_free)
          ? h`<a class="btn btn-ghost btn-block mt-8" href="/preview/${(lessons.find((l) => l.is_free) || {}).id}">${icon('play')} جرّب أول درس مجانًا</a>`
          : ''}
        ${plan && !enrolled
          ? h`<p class="buy-alt">${icon('money')} أو <a href="/checkout/${plan.id}">اشتراك شهري بـ ${fmtEGP(plan.price)}</a> يفتح كل الكورسات</p>`
          : ''}
        <ul class="buy-list">
          <li>${icon('check')} كل الدروس والتمارين</li>
          <li>${icon('check')} تصحيح فوري لكل تمرين</li>
          <li>${icon('check')} متابعة تقدمك درس بدرس</li>
          <li>${icon('check')} شهادة إتمام من الأستاذ</li>
        </ul>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container course-layout">
      <div class="course-main">
        <div class="card">
          <div class="card-head"><h2>محتوى الكورس</h2><span class="muted">${lessons.length} دروس · ${course.hours} ساعة</span></div>
          <ol class="lesson-list">
            ${lessons.map((l) => h`
              <li class="lesson-row">
                <span class="lesson-num">${l.position}</span>
                <div class="lesson-info">
                  <strong>${l.title}</strong>
                  <small>${l.summary || ''}</small>
                </div>
                <span class="lesson-meta">${icon('clock')} ${l.duration_min} د</span>
                ${l.is_free
                  ? h`<a class="chip chip-free" href="${enrolled ? `/learn/${course.id}/${l.id}` : `/preview/${l.id}`}">درس مجاني ${icon('play')}</a>`
                  : enrolled
                    ? h`<a class="chip" href="/learn/${course.id}/${l.id}">${icon('play')} ابدأ</a>`
                    : h`<span class="chip chip-lock">${icon('lock')} للمشتركين</span>`}
              </li>`)}
          </ol>
        </div>

        <div class="card">
          <div class="card-head"><h2>الكورس ده هيفيدك في إيه؟</h2></div>
          <p class="prose">${course.description || ''}</p>
        </div>
      </div>
      <aside class="course-side">
        <div class="card teacher-card">
          <span class="avatar avatar-lg" style="background:#123a8a">ج ا</span>
          <h3>${teacher.name}</h3>
          <p>${teacher.headline}</p>
          <p class="muted">بيشرح كل درس بنفسه، وبيتابع تقدم كل طالب من لوحة التحكم.</p>
        </div>
      </aside>
    </div>
  </section>
</main>
${publicFooter()}`;
  return doc({ title: course.title, body });
}

/* ------------------------- الدخول والتسجيل ------------------------- */
function authPage({ user, mode, error, values = {}, next = '' }) {
  const isLogin = mode === 'login';
  const body = h`
<div class="auth-wrap">
  <div class="auth-panel">
    <a class="brand" href="/">
      ${logo()}
      <span class="brand-text"><strong>${SITE.name}</strong><small>${SITE.tagline}</small></span>
    </a>
    <div class="auth-form">
      <h1>${isLogin ? 'تسجيل الدخول' : 'حساب جديد'}</h1>
      <p class="muted">${isLogin ? 'ادخل ببياناتك وكمّل من حيث ما وقفت.' : 'دقيقة واحدة وتقدر تشوف كل الكورسات والدروس المجانية.'}</p>
      ${error ? alertBox('err', error) : ''}
      <form method="post" action="${isLogin ? '/login' : '/signup'}" class="stack">
        <input type="hidden" name="next" value="${next}">
        ${isLogin ? '' : h`
        <label class="field"><span>الاسم بالكامل</span><input name="name" required value="${values.name || ''}" placeholder="مثال: مريم عبد الرحمن"></label>
        <label class="field"><span>السنة الدراسية</span>
          <select name="grade">
            ${['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي', 'الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'].map((g) => h`<option value="${g}" ${values.grade === g ? 'selected' : ''}>${g}</option>`)}
          </select>
        </label>`}
        <label class="field"><span>رقم الموبايل</span><input name="phone" inputmode="tel" required value="${values.phone || ''}" placeholder="01xxxxxxxxx"></label>
        <label class="field"><span>كلمة السر</span><input name="password" type="password" required minlength="6" placeholder="6 أحرف على الأقل"></label>
        <button class="btn btn-primary btn-block btn-lg">${isLogin ? 'دخول' : 'إنشاء الحساب'}</button>
      </form>
      <p class="auth-switch">${isLogin
        ? h`معندكش حساب؟ <a href="/signup">اعمل حساب مجاني</a>`
        : h`عندك حساب بالفعل؟ <a href="/login">تسجيل الدخول</a>`}</p>
      <div class="demo-box">
        <strong>${icon('info')} حسابات تجريبية</strong>
        <div><span>المدرس</span><code>01000000001 / teacher1234</code></div>
        <div><span>طالب</span><code>01000000011 / student1234</code></div>
      </div>
    </div>
  </div>
  <div class="auth-side">
    <div class="auth-side-inner">
      <h2>الرياضيات مش صعبة،<br>بس محتاجة اللي يشرحها صح.</h2>
      <p>كورسات كاملة للمرحلتين الإعدادية والثانوية، بشرح مصوّر وتمارين بتصحيح فوري ومتابعة تقدم.</p>
      <ul class="auth-list">
        <li>${icon('check')} دروس مرتبة من الأول للآخر</li>
        <li>${icon('check')} تمارين بتصحح نفسها وتشرح الحل</li>
        <li>${icon('check')} تقدمك محفوظ وواضح</li>
      </ul>
      <div class="auth-formula">∫ f(x) dx = F(x) + C</div>
    </div>
  </div>
</div>`;
  return doc({ title: isLogin ? 'تسجيل الدخول' : 'حساب جديد', body, bodyClass: 'auth-body' });
}

function messagePage({ user, title, text, ctaHref = '/', ctaLabel = 'الرئيسية' }) {
  const body = h`
${publicHeader(user, '')}
<main class="container narrow section">
  <div class="card center-card">
    <h1>${title}</h1>
    <p class="muted">${text}</p>
    <a class="btn btn-primary" href="${ctaHref}">${ctaLabel}</a>
  </div>
</main>
${publicFooter()}`;
  return doc({ title, body });
}


/* ------------------------- صفحة الأسعار والاشتراك ------------------------- */
function pricingPage({ user, courses, plan, methods, paymentsEnabled, pay }) {
  const minPrice = courses.length ? Math.min.apply(null, courses.map((c) => c.price)) : 0;
  const startHref = (id) => (user ? `/checkout/${id}` : `/login?next=/checkout/${id}`);
  const body = h`
${publicHeader(user, 'pricing')}
<main>
  <section class="page-head">
    <div class="container">
      <span class="eyebrow">الأسعار والاشتراك</span>
      <h1>اختار الطريقة اللي تناسبك</h1>
      <p>كورس واحد بسعره، أو اشتراك شهري يفتح كل الكورسات. الدفع حاليًا بتحويل ثم رفع إيصال، والأستاذ يفعّل الاشتراك بنفسه.</p>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="plan-grid">
        <article class="plan-card">
          <h2>كورس واحد</h2>
          <p class="muted">تدفع مرة واحدة وتفتح كورس واحد لمدة ${courses[0] ? courses[0].access_days : 180} يوم.</p>
          <div class="plan-price"><strong>${fmtEGP(minPrice)}</strong><span>يبدأ من</span></div>
          <ul class="plan-list">
            <li>${icon('check')} كل دروس وتمارين الكورس</li>
            <li>${icon('check')} تصحيح فوري لكل تمرين</li>
            <li>${icon('check')} متابعة تقدمك درس بدرس</li>
            <li>${icon('check')} شهادة إتمام</li>
          </ul>
          <a class="btn btn-outline btn-block" href="/courses">اختار كورسك ${icon('arrowLeft')}</a>
        </article>

        <article class="plan-card is-featured">
          <span class="plan-badge">الأوفر لو بتدرس أكتر من كورس</span>
          <h2>الاشتراك الشهري</h2>
          <p class="muted">دفعة واحدة كل شهر تفتح كل كورسات المنصة لمدة 30 يومًا.</p>
          <div class="plan-price"><strong>${fmtEGP(plan ? plan.price : 0)}</strong><span>كل شهر</span>${plan && plan.old_price ? h`<s>${fmtEGP(plan.old_price)}</s>` : ''}</div>
          <ul class="plan-list">
            <li>${icon('check')} كل الكورسات المنشورة بلا استثناء</li>
            <li>${icon('check')} 30 يومًا من التفعيل</li>
            <li>${icon('check')} نفس التمارين والتصحيح والمتابعة</li>
            <li>${icon('check')} يتجدد بطلب جديد كل شهر</li>
          </ul>
          <a class="btn btn-primary btn-block" href="${startHref(plan ? plan.id : 'plan_monthly')}">اطلب الاشتراك الشهري ${icon('arrowLeft')}</a>
        </article>
      </div>

      <div class="trial-band">
        <div>
          <span class="eyebrow">قبل ما تدفع</span>
          <h2>جرّب أول درس في أي كورس مجانًا</h2>
          <p>كل كورس فيه درس أول مفتوح بالكامل — الشرح والتمارين — من غير حساب ولا دفع.</p>
        </div>
        <a class="btn btn-gold btn-lg" href="/courses">${icon('play')} شوف الدروس المجانية</a>
      </div>

      <div class="card mt-24">
        <div class="card-head"><h2>أسعار الكورسات</h2><span class="muted">${courses.length} كورس</span></div>
        <table class="table">
          <thead><tr><th>الكورس</th><th>السنة الدراسية</th><th>الدروس</th><th>السعر</th><th></th></tr></thead>
          <tbody>
            ${courses.map((c) => h`
              <tr>
                <td><strong>${c.title}</strong></td>
                <td>${c.grade}</td>
                <td>${c.lesson_count}</td>
                <td><span class="price-cell"><strong>${fmtEGP(c.price)}</strong>${c.old_price ? h`<s>${fmtEGP(c.old_price)}</s>` : ''}</span></td>
                <td><a class="btn btn-outline btn-xs" href="/courses/${c.id}">التفاصيل</a></td>
              </tr>`)}
          </tbody>
        </table>
      </div>

      <div class="grid-2 mt-24">
        <div class="card">
          <div class="card-head"><h2>إزاي الاشتراك بيتفعّل؟</h2></div>
          <ol class="pay-steps">
            <li><span class="step-num">1</span><div><strong>اطلب الاشتراك</strong><p class="muted">من صفحة الكورس أو من الاشتراك الشهري، واختار وسيلة التحويل.</p></div></li>
            <li><span class="step-num">2</span><div><strong>حوّل المبلغ وارفع الإيصال</strong><p class="muted">تحويل على فودافون كاش أو إنستاباي أو حساب بنكي، وبعدها ترفع صورة الإيصال ورقم عملية التحويل من صفحة الطلب.</p></div></li>
            <li><span class="step-num">3</span><div><strong>الأستاذ يفعّل الاشتراك</strong><p class="muted">يراجع الإيصال من لوحة التحكم ويفعّل الكورس، وتلاقيه مفتوح في «كورساتي».</p></div></li>
          </ol>
        </div>
        <div class="card">
          <div class="card-head"><h2>وسائل التحويل</h2><span class="chip chip-soon">الدفع الإلكتروني قريبًا</span></div>
          <div class="method-list">
            ${methods.map((m) => h`
              <div class="method is-disabled">
                <span class="method-ico">${icon(m.icon)}</span>
                <div class="method-info"><strong>${m.label}</strong><small>${m.note}</small></div>
                <span class="method-flag">قريبًا</span>
              </div>`)}
          </div>
          <div class="alert alert-info mt-16">${icon('info')}<span>التحويل اليدوي شغال من أول يوم. ربط الدفع المباشر داخل المنصة محتاج حساب تاجر باسم المدرس (فودافون كاش تجاري أو Paymob / Fawry للبطاقات)، وهو اللي بيتفعّل بعد كده بدون تغيير في المنصة.</span></div>
        </div>
      </div>
    </div>
  </section>
</main>
${publicFooter()}`;
  return doc({ title: 'الأسعار والاشتراك', body });
}

module.exports = { landing, coursesPage, coursePage, pricingPage, authPage, messagePage, courseCard };
