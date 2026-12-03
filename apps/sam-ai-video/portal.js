const page=document.body.dataset.page;const root=document.querySelector(".portal-main");const card=(title,body)=>'<article class="portal-card"><h3>'+title+'</h3><p>'+body+'</p></article>';
const pages={
tools:{k:"CREATIVE TOOLS",title:"أدوات الذكاء الاصطناعي",lead:"مساحة واحدة لتجهيز الفيديو والصوت والصورة. الميزات أدناه توضح خارطة الأدوات، ولا نعرض أي أداة على أنها متصلة قبل اختبارها.",cards:[["نص إلى فيديو","تجهيز وصف المشهد وإعدادات النسبة والمدة. حالة محرك التوليد تُقرأ مباشرة من الخادم قبل بدء أي طلب."],["صورة إلى فيديو","رفع صورة مرجعية محلياً وتحضيرها للمحرك."],["الصوت العربي","مسار تجهيز التعليق الصوتي العربي؛ التوليد قيد الربط."],["الشخصيات ومزامنة الشفاه","سير عمل الشخصيات ومزامنة الكلام العربي قيد التطوير."],["الترجمة والمشاهد","تخطيط المشاهد والترجمة والتوقيت قبل الرندر."],["التصدير MP4","سيُتاح بعد ربط خدمة الرندر واختبار جودة الملف."]],note:"حالة المحرك: جارٍ التحقق من إعدادات التوليد المجاني."},
projects:{k:"YOUR WORKSPACE",title:"مشاريعي",lead:"مشاريع حسابك السحابية ومسودات هذا المتصفح.",cards:[],note:"يمكنك حفظ مشروع سحابي بعد تسجيل الدخول وتفعيل الخدمات."},
gallery:{k:"SHOWCASE",title:"معرض الفيديوهات",lead:"معرض SAM AI TEAM سيعرض الأعمال المنشورة بإذن أصحابها.",cards:[["أعمال SAM","المعرض فارغ حالياً — ستضاف الأعمال بعد إنتاجها والتحقق من حقوق استخدامها."],["مجتمع المبدعين","مشاركة الأعمال العامة قيد التطوير."],["التصنيفات","مغامرات، إعلانات، قصص، ومحتوى تعليمي."]],note:"لا توجد فيديوهات منشورة في المعرض حالياً."},
login:{k:"ACCOUNT ACCESS",title:"الدخول وإنشاء الحساب",lead:"أنشئ حسابك أو سجّل الدخول بالبريد الإلكتروني، ويمكنك المتابعة بحساب Google عند تفعيل تسجيل Google في إعدادات المنصة.",cards:[],note:"لا تشارك كلمة مرورك مع أي شخص. تسجيل Google متاح عند اكتمال إعداد OAuth في المنصة."},
dashboard:{k:"USER DASHBOARD",title:"لوحة تحكم المستخدم",lead:"بيانات الحساب والرصيد والمشاريع السحابية.",cards:[],note:"يُضاف 50 رصيداً ترحيبياً مرة واحدة للحساب الجديد عند أول طلب موثّق. يظهر رصيدك الفعلي بعد تسجيل الدخول."},
plans:{k:"PLANS & ACCESS",title:"الاشتراكات والخطط",lead:"نعرض حالة كل باقة بوضوح. لن يتم تفعيل الدفع أو خصم أي رصيد قبل اعتماد الأسعار وتجربة الخدمة وموافقتك.",cards:[["Free Preview — متاحة للمعاينة","تصفح الاستوديو، كتابة وصف المشهد، حفظ المسودات محلياً، وتجربة معاينة الصوت العربي عبر الأصوات المثبتة على جهازك. لا تشمل توليد MP4 سحابياً."],["Creator — قيد التجهيز","الخطة الفردية المخطط لها: توليد فيديو، إدارة المشاريع، وخيارات الصوت العربي بعد التحقق من المحركات والتكلفة. لا يوجد سعر أو شراء مفعّل حالياً."],["Studio — قيد التخطيط","مساحة فرق، إدارة أعضاء ومشاريع، وحدود استخدام وإدارة رصيد. لم يتم فتح الاشتراك أو تحديد السعر." ]],note:"حالة الدفع: متوقف بالكامل. لا توجد بوابة دفع أو عملية شراء أو تجديد تلقائي مفعّلة."},
support:{k:"HELP CENTER",title:"التواصل والدعم",lead:"مركز الدعم الفني والأسئلة الشائعة.",cards:[["الدعم الفني","نموذج الدعم غير موصول بخادم بعد."],["الأسئلة الشائعة","دليل الاستخدام والتوليد قيد الإعداد."],["الإبلاغ عن مشكلة","سيضاف نظام تذاكر بعد ربط قاعدة البيانات."]],note:"لا نضع عناوين بريد أو أرقاماً غير مؤكدة."},
about:{k:"ABOUT SAM AI TEAM",title:"عن المشروع",lead:"SAM AI VIDEO مساحة إبداعية لتحويل الأفكار والصور إلى فيديوهات مع دعم العربية.",cards:[["الرؤية","أدوات فيديو ذكية سهلة وواضحة للمبدعين."],["اللغات","العربية والتركية والإنجليزية ضمن الواجهة الحالية."],["الخصوصية","مفاتيح الخدمات تبقى في الخادم والملفات الخاصة تحتاج تخزيناً آمناً."]],note:"المشروع في مرحلة التطوير."}
};
const d=pages[page]||pages.about;
let body='<div class="portal-kicker">'+d.k+'</div><h1>'+d.title+'</h1><p class="portal-lead">'+d.lead+'</p>';
if(page==="login") body+='<form class="portal-form" id="authForm"><label>البريد الإلكتروني<input name="email" type="email" autocomplete="email" required></label><label>كلمة المرور<input name="password" type="password" minlength="10" autocomplete="current-password" required></label><label>العملية<select name="action"><option value="signin">تسجيل الدخول</option><option value="signup">إنشاء حساب</option></select></label><button class="primary" type="submit">متابعة</button><button type="button" id="googleLogin">المتابعة باستخدام Google</button><p id="authMessage" role="status"></p><p id="accountStatus" class="portal-note">جارٍ فحص الإعدادات…</p></form>';
else if(page==="projects") body+='<p id="accountStatus" class="portal-note">جارٍ تحميل المشاريع…</p><form class="portal-form" id="createCloudProject"><label>اسم المشروع<input name="title" maxlength="80" required></label><label>وصف المشروع<textarea name="prompt" maxlength="2000" required></textarea></label><button class="primary" type="submit">حفظ في حسابي</button></form><div class="portal-grid" id="savedProjects"></div>';
else if(page==="dashboard") body+='<p id="accountStatus" class="portal-note">جارٍ تحميل الحساب…</p><div id="accountDetails" class="portal-grid"></div><div class="portal-actions"><button id="logoutBtn" type="button">تسجيل الخروج</button></div><p class="portal-note">المسودات المحلية: <b id="dashboardProjectCount">0</b></p>';
else body+='<div class="portal-grid">'+d.cards.map(x=>card(x[0],x[1])).join("")+'</div>';
body+='<div class="portal-note">'+d.note+'</div><div class="portal-actions"><a class="primary" href="./index.html#studio">افتح الاستوديو</a><a href="./about.html">عن SAM AI TEAM</a></div>';
root.innerHTML=body;

if(page==="tools"){
 fetch("/api/config",{cache:"no-store"}).then(r=>r.ok?r.json():Promise.reject()).then(cfg=>{
  const engineCard=[...root.querySelectorAll(".portal-card")].find(el=>el.textContent.includes("نص إلى فيديو"));
  const status=root.querySelector(".portal-note");
  const ready=cfg.videoProviderConfigured===true;
  if(engineCard){const p=engineCard.querySelector("p");if(p)p.textContent=ready?"محرك الفيديو مهيأ على وضع التجربة المجانية فقط. تحقق من مدة المقطع قبل الإرسال؛ لا توجد فوترة مدفوعة.":"محرك الفيديو غير جاهز حالياً. لم يتم إرسال أي طلب."}
  if(status)status.textContent=ready?"حالة المحرك: مهيأ للتجربة المجانية فقط · الدفع والمحركات المدفوعة متوقفة.":"حالة المحرك: غير جاهز · لن يتم إرسال طلب أو خصم رصيد.";
 }).catch(()=>{const status=root.querySelector(".portal-note");if(status)status.textContent="تعذر قراءة حالة المحرك الآن. لم يتم إرسال أي طلب."});

 const integrations=document.createElement("section");
 integrations.className="portal-integrations";
 integrations.setAttribute("aria-labelledby","externalStudiosTitle");
 integrations.innerHTML=`
  <div class="portal-kicker">CONNECTED CREATIVE STUDIOS</div>
  <h2 id="externalStudiosTitle">استوديوهات خارجية مرتبطة بـ SAM</h2>
  <p class="portal-lead">افتح الخدمات من داخل SAM. لن نرسل نصوصك أو صورك أو ننشئ فيديو أو نخصم أي رصيد تلقائياً.</p>
  <div class="portal-grid">
   <article class="portal-card">
    <h3>VidoGrid AI</h3>
    <p>إنشاء فيديو وصور وصوت عبر نماذج متعددة. يتوفر REST API رسمي؛ الربط الآلي داخل SAM يحتاج مفتاح API خاصاً بحسابك ورصيداً لدى VidoGrid.</p>
    <div class="portal-actions">
     <a class="primary" href="https://vidogrid.ai/app" target="_blank" rel="noopener noreferrer">افتح استوديو VidoGrid ↗</a>
     <a href="https://docs.vidogrid.ai/" target="_blank" rel="noopener noreferrer">توثيق API</a>
     <a href="https://vidogrid.ai/profile/integration/api-keys" target="_blank" rel="noopener noreferrer">إعداد مفتاح API</a>
    </div>
    <small>حالة الربط: فتح مباشر جاهز · API داخل SAM ينتظر المفتاح</small>
   </article>
   <article class="portal-card">
    <h3>Rawy</h3>
    <p>تحويل الفكرة أو الصور إلى فيلم أو إعلان كرتوني باللهجة العربية. افتح صانع الحلقات وأكمل العمل بحسابك لدى Rawy.</p>
    <div class="portal-actions">
     <a class="primary" href="https://rawy.app/#maker" target="_blank" rel="noopener noreferrer">افتح صانع Rawy ↗</a>
     <a href="https://rawy.app/#pricing" target="_blank" rel="noopener noreferrer">الأسعار</a>
    </div>
    <small>حالة الربط: انتقال مباشر · لم أعثر على API عام موثق</small>
   </article>
   <article class="portal-card">
    <h3>Kidzi</h3>
    <p>إنتاج قصص كرتونية للأطفال بالعربية أو الإنجليزية، مع اختيار الشخصية والعالم والمدة. اختر 60 ثانية أو 3 دقائق داخل Kidzi.</p>
    <div class="portal-actions">
     <a class="primary" href="https://kidzi.app/create" target="_blank" rel="noopener noreferrer">افتح استوديو Kidzi ↗</a>
     <a href="https://kidzi.app/create?len=60" target="_blank" rel="noopener noreferrer">فيلم 60 ثانية</a>
     <a href="https://kidzi.app/create?len=180" target="_blank" rel="noopener noreferrer">حلقة 3 دقائق</a>
    </div>
    <small>حالة الربط: انتقال مباشر · لم أعثر على API عام موثق</small>
   </article>
  </div>
  <p class="portal-note">ملاحظة: هذه وصلات تشغيل إلى حساباتك الخارجية وليست تسجيل دخول موحداً. الأسعار أو الرصيد لدى كل خدمة منفصلان عن SAM، ولن يتم شراء أي شيء من هنا.</p>
 `;
 root.querySelector(".portal-note")?.insertAdjacentElement("beforebegin",integrations);
}
const socialDock=document.createElement("nav");
socialDock.className="social-dock";
socialDock.setAttribute("aria-label","تابع SAM AI TEAM على منصات التواصل");
socialDock.innerHTML='<a href="https://www.instagram.com/samv2581/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"><span aria-hidden="true">◎</span><small>Instagram</small></a><a href="https://www.youtube.com/channel/UC87tsEh72BV5rn43txHZoXw" target="_blank" rel="noopener noreferrer" aria-label="YouTube" title="YouTube"><span aria-hidden="true">▶</span><small>YouTube</small></a><a href="https://www.facebook.com/1439242299275237" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook"><span aria-hidden="true">f</span><small>Facebook</small></a><a href="https://www.tiktok.com/@sam_akw" target="_blank" rel="noopener noreferrer" aria-label="TikTok" title="TikTok"><span aria-hidden="true">♪</span><small>TikTok</small></a>';
document.body.appendChild(socialDock);


/* Shared Arabic / Turkish / English language switch for every portal page. */
(() => {
 const key="sam-ai-video.language";
 const words={
  "الرئيسية":["Ana sayfa","Home"],"الأدوات":["Araçlar","Tools"],"مشاريعي":["Projelerim","My projects"],"المعرض":["Galeri","Gallery"],"الباقات":["Paketler","Plans"],"دخول الحساب":["Hesaba giriş","Sign in"],
  "أدوات الذكاء الاصطناعي":["Yapay zekâ araçları","AI tools"],"مساحة واحدة لتجهيز الفيديو والصوت والصورة. الميزات أدناه توضح خارطة الأدوات، ولا نعرض أي أداة على أنها متصلة قبل اختبارها.":["Video, ses ve görsel hazırlama alanı. Araçlar test edilmeden bağlı olarak gösterilmez.","One place to prepare video, audio and images. Tools are not shown as connected until tested."],
  "نص إلى فيديو":["Metinden videoya","Text to video"],"تجهيز وصف المشهد وإعدادات النسبة والمدة. محرك التوليد غير متصل حالياً.":["Sahne açıklaması, oran ve süre hazırlığı. Video motoru şu anda bağlı değil.","Prepare a scene prompt, aspect ratio and duration. The generation engine is not connected yet."],
  "صورة إلى فيديو":["Görselden videoya","Image to video"],"رفع صورة مرجعية محلياً وتحضيرها للمحرك.":["Referans görseli yerel olarak yükleyip hazırlama.","Upload a reference image locally and prepare it for the engine."],
  "الصوت العربي":["Arapça ses","Arabic voice"],"مسار تجهيز التعليق الصوتي العربي؛ التوليد قيد الربط.":["Arapça seslendirme hazırlığı; ses üretimi entegrasyon aşamasında.","Arabic voice-over preparation; speech generation integration is pending."],
  "الشخصيات ومزامنة الشفاه":["Karakterler ve dudak senkronu","Characters and lip sync"],"سير عمل الشخصيات ومزامنة الكلام العربي قيد التطوير.":["Karakter ve Arapça konuşma senkronu geliştirme aşamasında.","Character workflow and Arabic speech lip sync are in development."],
  "الترجمة والمشاهد":["Altyazı ve sahneler","Subtitles and scenes"],"تخطيط المشاهد والترجمة والتوقيت قبل الرندر.":["Render öncesi sahne, altyazı ve zamanlama planı.","Plan scenes, subtitles and timing before rendering."],
  "التصدير MP4":["MP4 dışa aktarma","MP4 export"],"سيُتاح بعد ربط خدمة الرندر واختبار جودة الملف.":["Render hizmeti bağlanıp dosya kalitesi test edildikten sonra açılacak.","Available after the rendering service is connected and output quality is tested."],
  "حالة التكامل: واجهة الاستوديو متاحة للمعاينة فقط.":["Entegrasyon durumu: stüdyo arayüzü yalnızca önizleme için kullanılabilir.","Integration status: the studio interface is preview-only."],
  "مشاريعي":["Projelerim","My projects"],"مشاريع حسابك السحابية ومسودات هذا المتصفح.":["Bulut hesabı projeleriniz ve bu tarayıcıdaki taslaklar.","Your cloud account projects and drafts saved in this browser."],
  "يمكنك حفظ مشروع سحابي بعد تسجيل الدخول وتفعيل الخدمات.":["Giriş yaptıktan ve hizmetler etkinleştirildikten sonra buluta proje kaydedebilirsiniz.","You can save a cloud project after signing in and enabling the services."],
  "معرض الفيديوهات":["Video galerisi","Video gallery"],"معرض SAM AI TEAM سيعرض الأعمال المنشورة بإذن أصحابها.":["SAM AI TEAM galerisi, sahiplerinin izniyle paylaşılan çalışmaları gösterecek.","The SAM AI TEAM gallery will show work shared with its owners' permission."],
  "أعمال SAM":["SAM çalışmaları","SAM projects"],"المعرض فارغ حالياً — ستضاف الأعمال بعد إنتاجها والتحقق من حقوق استخدامها.":["Galeri şu anda boş. Çalışmalar üretildikten ve kullanım hakları doğrulandıktan sonra eklenecek.","The gallery is currently empty. Work will be added after production and rights checks."],
  "مجتمع المبدعين":["İçerik üretici topluluğu","Creator community"],"مشاركة الأعمال العامة قيد التطوير.":["Herkese açık çalışma paylaşımı geliştirme aşamasında.","Public work sharing is in development."],
  "التصنيفات":["Kategoriler","Categories"],"مغامرات، إعلانات، قصص، ومحتوى تعليمي.":["Maceralar, reklamlar, hikâyeler ve eğitim içerikleri.","Adventures, ads, stories and educational content."],
  "لا توجد فيديوهات منشورة في المعرض حالياً.":["Galeride henüz yayınlanmış video yok.","There are no published videos in the gallery yet."],
  "الدخول وإنشاء الحساب":["Giriş ve hesap oluşturma","Sign in and create account"],"أنشئ حساباً محلياً أو سجّل الدخول بالبريد الإلكتروني وكلمة المرور. البريد الإلكتروني يُستخدم كاسم دخول ولا يتم التحقق منه برسالة حالياً.":["Yerel bir hesap oluşturun veya e-posta ve şifrenizle giriş yapın. Şu anda e-posta doğrulama mesajı gönderilmez.","Create a local account or sign in with email and password. Email confirmation messages are not currently sent."],
  "لا تشارك كلمة مرورك مع أي شخص.":["Şifrenizi kimseyle paylaşmayın.","Do not share your password with anyone."],
  "لوحة تحكم المستخدم":["Kullanıcı paneli","User dashboard"],"بيانات الحساب والرصيد والمشاريع السحابية.":["Hesap bilgileri, bakiye ve bulut projeleri.","Account details, balance and cloud projects."],"يُضاف 50 رصيداً ترحيبياً مرة واحدة للحساب الجديد عند أول طلب موثّق. يظهر رصيدك الفعلي بعد تسجيل الدخول.":["Yeni hesaba ilk doğrulanmış istekte bir defaya mahsus 50 hoş geldin kredisi eklenir. Gerçek bakiyeniz giriş yaptıktan sonra görünür.","New accounts receive a one-time 50-credit welcome grant on the first authenticated request. Your actual balance appears after sign-in."],
  "الاشتراكات والخطط":["Abonelikler ve planlar","Subscriptions and plans"],"نعرض حالة كل باقة بوضوح. لن يتم تفعيل الدفع أو خصم أي رصيد قبل اعتماد الأسعار وتجربة الخدمة وموافقتك.":["Her planın durumu açıkça gösterilir. Fiyatlar onaylanıp hizmet test edilmeden ve siz izin vermeden ödeme veya kredi kesintisi etkinleştirilmez.","Each plan's status is shown clearly. Payments and credit deductions stay disabled until pricing is approved, the service is tested, and you authorize it."],
  "Free Preview — متاحة للمعاينة":["Free Preview — Önizleme","Free Preview — Preview"],"تصفح الاستوديو، كتابة وصف المشهد، حفظ المسودات محلياً، وتجربة معاينة الصوت العربي عبر الأصوات المثبتة على جهازك. لا تشمل توليد MP4 سحابياً.":["Stüdyoyu inceleyin, sahne açıklaması yazın, taslakları yerel kaydedin ve cihazınızdaki seslerle Arapça ses önizlemesini deneyin. Bulutta MP4 üretimi dahil değildir.","Browse the studio, write scene prompts, save local drafts, and preview Arabic speech using voices installed on your device. Cloud MP4 generation is not included."],
  "Creator — قيد التجهيز":["Creator — Hazırlanıyor","Creator — In preparation"],"الخطة الفردية المخطط لها: توليد فيديو، إدارة المشاريع، وخيارات الصوت العربي بعد التحقق من المحركات والتكلفة. لا يوجد سعر أو شراء مفعّل حالياً.":["Planlanan bireysel plan: motorlar ve maliyet doğrulandıktan sonra video üretimi, proje yönetimi ve Arapça ses seçenekleri. Şu anda fiyat veya satın alma etkin değil.","Planned individual plan: video generation, project management and Arabic voice options after engine and cost verification. No price or purchase is active."],
  "Studio — قيد التخطيط":["Studio — Planlanıyor","Studio — Planned"],"مساحة فرق، إدارة أعضاء ومشاريع، وحدود استخدام وإدارة رصيد. لم يتم فتح الاشتراك أو تحديد السعر.":["Ekip alanı, üye ve proje yönetimi, kullanım limitleri ve kredi yönetimi. Abonelik açılmadı ve fiyat belirlenmedi.","Team workspace, member and project management, usage limits and credit management. Subscription is not open and no price is set."],
  "حالة الدفع: متوقف بالكامل. لا توجد بوابة دفع أو عملية شراء أو تجديد تلقائي مفعّلة.":["Ödeme durumu: tamamen kapalı. Ödeme sağlayıcısı, satın alma veya otomatik yenileme etkin değil.","Payments: fully disabled. No payment gateway, purchase or auto-renewal is active."],
  "التواصل والدعم":["İletişim ve destek","Contact and support"],"مركز الدعم الفني والأسئلة الشائعة.":["Teknik destek ve sık sorulan sorular merkezi.","Technical support and frequently asked questions."],
  "الدعم الفني":["Teknik destek","Technical support"],"نموذج الدعم غير موصول بخادم بعد.":["Destek formu henüz sunucuya bağlı değil.","The support form is not connected to a server yet."],
  "الأسئلة الشائعة":["Sık sorulan sorular","Frequently asked questions"],"دليل الاستخدام والتوليد قيد الإعداد.":["Kullanım ve üretim kılavuzu hazırlanıyor.","The usage and generation guide is being prepared."],
  "الإبلاغ عن مشكلة":["Sorun bildir","Report an issue"],"سيضاف نظام تذاكر بعد ربط قاعدة البيانات.":["Veritabanı bağlandıktan sonra destek bileti sistemi eklenecek.","A ticketing system will be added after the database is connected."],
  "لا نضع عناوين بريد أو أرقاماً غير مؤكدة.":["Doğrulanmamış e-posta adresleri veya telefon numaraları paylaşmıyoruz.","We do not publish unverified email addresses or phone numbers."],
  "عن المشروع":["Proje hakkında","About the project"],"عن SAM AI TEAM":["SAM AI TEAM hakkında","About SAM AI TEAM"],"عن SAM AI TEAM":["SAM AI TEAM hakkında","About SAM AI TEAM"],
  "SAM AI VIDEO مساحة إبداعية لتحويل الأفكار والصور إلى فيديوهات مع دعم العربية.":["SAM AI VIDEO, fikirleri ve görselleri Arapça desteğiyle videolara dönüştürmek için yaratıcı bir alandır.","SAM AI VIDEO is a creative workspace for turning ideas and images into videos with Arabic support."],
  "الرؤية":["Vizyon","Vision"],"أدوات فيديو ذكية سهلة وواضحة للمبدعين.":["İçerik üreticileri için kolay ve anlaşılır akıllı video araçları.","Simple, clear AI video tools for creators."],
  "اللغات":["Diller","Languages"],"العربية والتركية والإنجليزية ضمن الواجهة الحالية.":["Mevcut arayüzde Arapça, Türkçe ve İngilizce.","Arabic, Turkish and English in the current interface."],
  "الخصوصية":["Gizlilik","Privacy"],"مفاتيح الخدمات تبقى في الخادم والملفات الخاصة تحتاج تخزيناً آمناً.":["Hizmet anahtarları sunucuda tutulur; özel dosyalar güvenli depolama gerektirir.","Service keys stay on the server; private files require secure storage."],
  "المشروع في مرحلة التطوير.":["Proje geliştirme aşamasında.","The project is in development."],
  "افتح الاستوديو":["Stüdyoyu aç","Open studio"],"افتح SAM AI TEAM":["SAM AI TEAM'i aç","Open SAM AI TEAM"],
  "البريد الإلكتروني":["E-posta","Email"],"كلمة المرور":["Şifre","Password"],"العملية":["İşlem","Action"],"تسجيل الدخول":["Giriş yap","Sign in"],"إنشاء حساب":["Hesap oluştur","Create account"],"متابعة":["Devam et","Continue"],
  "اسم المشروع":["Proje adı","Project name"],"وصف المشروع":["Proje açıklaması","Project description"],"حفظ في حسابي":["Hesabıma kaydet","Save to my account"],"حفظ المشروع":["Projeyi kaydet","Save project"],"تسجيل الخروج":["Çıkış yap","Log out"],"حذف":["Sil","Delete"],"تعديل":["Düzenle","Edit"]
 };
 let lang=localStorage.getItem(key)||"ar";
 const apply=()=>{
  const index=lang==="tr"?0:1;
  document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.body.dir=lang==="ar"?"rtl":"ltr";
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walk.nextNode())nodes.push(walk.currentNode);
  for(const node of nodes){const original=node.textContent.trim();if(!original)continue;const translation=words[original];if(translation)node.textContent=node.textContent.replace(original,translation[index]);}
  document.querySelectorAll("input[placeholder],textarea[placeholder]").forEach(el=>{const t=words[el.placeholder];if(t)el.placeholder=t[index];});
  let btn=document.getElementById("portalLangBtn");
  if(!btn){btn=document.createElement("button");btn.id="portalLangBtn";btn.type="button";btn.className="button";btn.style.marginInlineStart="10px";document.querySelector(".portal-head")?.appendChild(btn);btn.addEventListener("click",()=>{lang=lang==="ar"?"tr":lang==="tr"?"en":"ar";localStorage.setItem(key,lang);location.reload();});}
  btn.textContent=lang==="ar"?"TR / EN":lang==="tr"?"AR / EN":"AR / TR";
 };
 apply();
})();
