(() => {
  if(document.body.dataset.page!=="support")return;
  const host=document.querySelector(".portal-main");if(!host)return;
  const wrap=document.createElement("section");wrap.className="support-center";
  const faqs=[
    ["كيف أنشئ حساباً؟","افتح صفحة الدخول، اختر إنشاء حساب، واستخدم بريداً إلكترونياً وكلمة مرور لا تقل عن 10 أحرف. لا ترسل كلمة مرورك إلى فريق الدعم."],
    ["أين أجد مشاريعي المحفوظة؟","بعد تسجيل الدخول افتح صفحة «مشاريعي». المشاريع السحابية مرتبطة بحسابك، أما المسودات المحلية فتبقى في المتصفح الذي أنشأتها منه."],
    ["هل ملفاتي خاصة؟","الملفات المحفوظة في مكتبتك خاصة بحسابك. صفحة المعرض تعرض مكتبتك الخاصة ولا تنشر ملفاتك للعامة."],
    ["هل يمكنني إنشاء فيديو مجاناً؟","محرك Agnes Video 2.5 Flash المجاني مهيأ حالياً على الخادم. يمكن إرسال مقاطع قصيرة حتى 12 ثانية دون خصم رصيد من محفظة SAM. العرض وحدوده وتوفره يخضعان لشروط المزوّد وقد تتغير. لا تشارك مفاتيح الخدمات أو بيانات الدخول."],
    ["هل الدفع والاشتراكات مفعّلة؟","لا. صفحات الباقات للعرض فقط، ولا توجد عملية شراء أو تجديد تلقائي مفعّلة حالياً."],
    ["ماذا أفعل إذا لم تُحمّل الصفحة؟","حدّث الصفحة، تحقق من اتصال الإنترنت، ثم سجّل الخروج وادخل مجدداً. إذا استمرت المشكلة احتفظ برمز الخطأ الظاهر دون مشاركة بيانات الدخول."]
  ];
  wrap.innerHTML="<div class='portal-kicker'>HELP CENTER</div><h2>مركز المساعدة</h2><p class='portal-lead'>إجابات عملية عن الحسابات والمشاريع والملفات وحالة الخدمات.</p><div class='support-faq' id='supportFaq'></div><div class='portal-note support-note'>تنبيه أمني: لا تشارك كلمة المرور أو رموز التحقق أو مفاتيح الخدمات مع أي شخص.</div>";
  host.append(wrap);
  const list=wrap.querySelector("#supportFaq");
  for(const [q,a] of faqs){const item=document.createElement("details");item.className="support-faq-item";const summary=document.createElement("summary");summary.textContent=q;const answer=document.createElement("p");answer.textContent=a;item.append(summary,answer);list.append(item);}
})();
