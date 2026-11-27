(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const languageKey = "sam-ai-video.language";
  const copy = {
    ar: {lang:"TR / EN", hero:"إنشاء فيديوهات احترافية بالذكاء الاصطناعي", sub:"حوّل أفكارك ونصوصك وصورك إلى فيديوهات واقعية بجودة عالية", prompt:"وصف الفيديو (النص)", placeholder:"اكتب فكرة الفيديو هنا... مثال: رجل عربي يشرح عن الذكاء الاصطناعي في استوديو احترافي", aspect:"نسبة العرض", duration:"مدة الفيديو", sound:"الصوت", character:"الشخصية", captions:"إضافة ترجمة", music:"موسيقى خلفية", lips:"مزامنة الشفاه (قيد الربط)", effects:"مؤثرات بصرية", generate:"إنشاء الفيديو الآن", preview:"معاينة", save:"حفظ كمسودة", voice:"تحويل النص إلى صوت", wallet:"رصيدي", login:"سجّل الدخول لعرض رصيدك", voiceTitle:"معاينة الصوت العربي على جهازك", voiceNote:"معاينة مجانية باستخدام الأصوات المثبتة في المتصفح، وليست ملفاً صوتياً نهائياً للتنزيل.", voiceText:"النص المراد نطقه", voiceSelect:"الصوت المتاح", speak:"استمع للمعاينة", stop:"إيقاف الصوت", noVoice:"لم يعثر المتصفح على صوت عربي مثبت. يمكنك تثبيت صوت عربي في نظام التشغيل ثم إعادة فتح الصفحة.", localVoice:"هذه معاينة محلية؛ جودة الصوت وتوفر اللهجة يعتمدان على الأصوات المثبتة في جهازك.", providerReady:"توليد الفيديو: مفتاح Agnes مضبوط", providerMissing:"توليد الفيديو: أضف AGNES_API_KEY في Render", providerUnknown:"تعذر التحقق من إعداد محرك الفيديو.", projectsLogin:"سجّل الدخول لعرض مشاريع حسابك.", noProjects:"لا توجد مشاريع سحابية بعد."},
    tr: {lang:"AR / EN", hero:"Yapay zekâ ile profesyonel videolar oluşturun", sub:"Fikirlerinizi, metinlerinizi ve görsellerinizi yüksek kaliteli videolara dönüştürün", prompt:"Video açıklaması", placeholder:"Video fikrinizi yazın...", aspect:"En-boy oranı", duration:"Video süresi", sound:"Ses", character:"Karakter", captions:"Altyazı ekle", music:"Arka plan müziği", lips:"Dudak senkronu (entegrasyon aşamasında)", effects:"Görsel efektler", generate:"Videoyu oluştur", preview:"Önizleme", save:"Taslak olarak kaydet", voice:"Metinden sese", wallet:"Bakiyem", login:"Bakiyenizi görmek için giriş yapın", voiceTitle:"Cihazınızda Arapça ses önizlemesi", voiceNote:"Tarayıcıda yüklü seslerle ücretsiz önizleme; indirilebilir son ses dosyası değildir.", voiceText:"Okunacak metin", voiceSelect:"Kullanılabilir ses", speak:"Önizlemeyi dinle", stop:"Sesi durdur", noVoice:"Tarayıcıda yüklü Arapça ses bulunamadı.", localVoice:"Bu yerel bir önizlemedir; ses kalitesi cihazınızdaki seslere bağlıdır.", providerReady:"Video üretimi: Agnes anahtarı ayarlı", providerMissing:"Video üretimi: Render ortamına AGNES_API_KEY ekleyin", providerUnknown:"Video motoru ayarları doğrulanamadı.", projectsLogin:"Projelerinizi görmek için giriş yapın.", noProjects:"Henüz bulut projesi yok."},
    en: {lang:"AR / TR", hero:"Create professional videos with AI", sub:"Turn ideas, text and images into high-quality videos", prompt:"Video description", placeholder:"Describe your video idea...", aspect:"Aspect ratio", duration:"Video duration", sound:"Audio", character:"Character", captions:"Add captions", music:"Background music", lips:"Lip sync (integration pending)", effects:"Visual effects", generate:"Create video", preview:"Preview", save:"Save draft", voice:"Text to speech", wallet:"My balance", login:"Sign in to view your balance", voiceTitle:"Arabic voice preview on your device", voiceNote:"Free preview using voices installed in your browser; this is not a downloadable final audio file.", voiceText:"Text to speak", voiceSelect:"Available voice", speak:"Play preview", stop:"Stop audio", noVoice:"No installed Arabic voice was found in this browser.", localVoice:"This is a local preview; voice quality depends on voices installed on your device.", providerReady:"Video generation: Agnes key configured", providerMissing:"Video generation: add AGNES_API_KEY in Render", providerUnknown:"Could not verify video engine settings.", projectsLogin:"Sign in to view your account projects.", noProjects:"No cloud projects yet."}
  };
  let language = localStorage.getItem(languageKey) || "ar";
  const setText = (selector, value) => { const el = document.querySelector(selector); if (el) el.textContent = value; };
  const setFirstText = (selector, value) => { const el=document.querySelector(selector); if(!el)return; const node=[...el.childNodes].find(n=>n.nodeType===3&&n.textContent.trim()); if(node)node.textContent=" "+value+" "; else el.insertBefore(document.createTextNode(value),el.firstChild); };
  function applyLanguage() {
    const t = copy[language] || copy.ar;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.body.dir = language === "ar" ? "rtl" : "ltr";
    const lang = $("langBtn");
    if (lang) lang.textContent = t.lang;
    const topLabels = {
      ar:["الرئيسية","إنشاء فيديو","الأدوات الذكية","المشاريع","معرض الفيديوهات","الاشتراكات","الدعم"],
      tr:["Ana sayfa","Video oluştur","Akıllı araçlar","Projeler","Video galerisi","Abonelikler","Destek"],
      en:["Home","Create video","AI tools","Projects","Video gallery","Subscriptions","Support"]
    }[language];
    document.querySelectorAll(".ref-topnav a").forEach((a,i)=>{if(topLabels[i]){const n=[...a.childNodes].find(x=>x.nodeType===3&&x.textContent.trim());if(n)n.textContent=" "+topLabels[i];}});
    const sideLabels = {
      ar:["استوديو الفيديو","مشاريعي","معرض الفيديوهات","أدوات الذكاء الاصطناعي","الاشتراكات والباقات","لوحة التحكم","إعدادات الحساب"],
      tr:["Video stüdyosu","Projelerim","Video galerisi","Yapay zekâ araçları","Abonelikler","Kontrol paneli","Hesap ayarları"],
      en:["Video studio","My projects","Video gallery","AI tools","Plans and subscriptions","Dashboard","Account settings"]
    }[language];
    document.querySelectorAll(".ref-side-nav a").forEach((a,i)=>{if(sideLabels[i]){const n=[...a.childNodes].find(x=>x.nodeType===3&&x.textContent.trim());if(n)n.textContent=" "+sideLabels[i];}});

    setText(".ref-hero-copy h1", t.hero);
    setText(".ref-hero-copy > p", t.sub);
    setText(".ref-prompt-label", t.prompt);
    const prompt = $("prompt"); if (prompt) prompt.placeholder = t.placeholder;
    const labels = document.querySelectorAll(".ref-option b");
    [t.aspect,t.duration,t.sound,t.character].forEach((v,i)=>{if(labels[i])labels[i].textContent=v;});
    const switches = document.querySelectorAll(".ref-switches label");
    [t.captions,t.music,t.lips,t.effects].forEach((v,i)=>{if(switches[i]){const nodes=switches[i].childNodes; for(const n of nodes){if(n.nodeType===3&&n.textContent.trim()){n.textContent=" "+v+" ";break;}}}});
    setFirstText("#generateBtn", t.generate);
    setFirstText(".ref-secondary", t.preview);
    setFirstText("#saveProjectBtn", t.save);
    const voiceTab = $("voiceModeBtn"); if (voiceTab) voiceTab.textContent = "♩ " + t.voice;
    const panel = $("voicePanel");
    if (panel) {
      setText("#voicePanel h3", t.voiceTitle);
      setText("#voicePanel > p", t.voiceNote);
      const labs=panel.querySelectorAll("label"); if(labs[0])labs[0].textContent=t.voiceText;if(labs[1])labs[1].textContent=t.voiceSelect;
      setText("#speakArabicBtn",t.speak);setText("#stopArabicBtn",t.stop);
    }
    const balanceTitle=document.querySelector(".ref-balance h3"); if(balanceTitle) balanceTitle.firstChild.textContent=t.wallet+" ";
    const recent=$("realRecentProjects"); if(recent&&!window.SAMAuth?.getAccessToken)recent.textContent=t.projectsLogin;
    void updateProviderStatus();
  }
  async function updateProviderStatus(){
    const status=$("videoProviderStatus"); if(!status)return;
    try{
      const response=await fetch("/api/config",{cache:"no-store"});
      if(!response.ok)throw new Error("config_unavailable");
      const config=await response.json(); const t=copy[language]||copy.ar;
      const configured=config.videoProviderConfigured===true;
      status.textContent=configured?t.providerReady:t.providerMissing;
      status.dataset.state=configured?"ready":"needs-key";
      status.title=configured?"The server has an Agnes API key configured.":"Add AGNES_API_KEY as a secret environment variable in the Render service; never place it in browser code.";
    }catch{status.textContent=(copy[language]||copy.ar).providerUnknown;status.dataset.state="unknown";}
  }
  const cycle = () => { language = language==="ar"?"tr":language==="tr"?"en":"ar"; localStorage.setItem(languageKey,language); applyLanguage(); };
  $("langBtn")?.addEventListener("click", cycle);
  applyLanguage();

  // Free, device-local Arabic speech preview. It does not claim to create a production audio track.
  const voicePanel=$("voicePanel"), voiceButton=$("voiceModeBtn");
  voiceButton?.addEventListener("click",()=>{
    if(voicePanel){voicePanel.hidden=!voicePanel.hidden;if(!voicePanel.hidden){$("voiceText").value=$("prompt")?.value||"";refreshVoices();}}
  });
  function refreshVoices(){
    const select=$("arabicVoice"); if(!select||!window.speechSynthesis)return;
    const previous=select.value; const voices=window.speechSynthesis.getVoices().filter(v=>/^ar([_-]|$)/i.test(v.lang));
    select.innerHTML='<option value="">'+(language==="ar"?"اختيار صوت عربي تلقائياً":language==="tr"?"Otomatik Arapça ses":"Auto-select Arabic voice")+'</option>';
    voices.forEach((v,i)=>{const o=document.createElement("option");o.value=String(i);o.textContent=v.name+" ("+v.lang+")";select.appendChild(o);});
    if(previous)select.value=previous;
    const status=$("voiceStatus");
    if(status)status.textContent=voices.length?copy[language].localVoice:copy[language].noVoice;
    select.dataset.voiceIndexes=JSON.stringify(voices.map(v=>v.name));
  }
  if(window.speechSynthesis){window.speechSynthesis.addEventListener?.("voiceschanged",refreshVoices);refreshVoices();}
  $("speakArabicBtn")?.addEventListener("click",()=>{
    const text=$("voiceText")?.value?.trim()||"";
    const status=$("voiceStatus");
    if(!text){if(status)status.textContent=language==="ar"?"اكتب النص أولاً.":"Enter text first.";return;}
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){if(status)status.textContent="ميزة النطق غير مدعومة في هذا المتصفح.";return;}
    const voices=window.speechSynthesis.getVoices().filter(v=>/^ar([_-]|$)/i.test(v.lang));
    const utterance=new SpeechSynthesisUtterance(text);utterance.lang="ar";
    const selected=Number($("arabicVoice")?.value);
    if(Number.isInteger(selected)&&voices[selected])utterance.voice=voices[selected];
    utterance.rate=0.94;utterance.pitch=1;
    utterance.onstart=()=>{if(status)status.textContent=language==="ar"?"يتم تشغيل المعاينة الصوتية…":"Playing voice preview…";};
    utterance.onend=()=>{if(status)status.textContent=copy[language].localVoice;};
    utterance.onerror=()=>{if(status)status.textContent=language==="ar"?"تعذر تشغيل الصوت على هذا الجهاز.":"Could not play audio on this device.";};
    window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);
  });
  $("stopArabicBtn")?.addEventListener("click",()=>window.speechSynthesis?.cancel());

  // Replace prototype balance and sample projects with authenticated account data only.
  async function loadAccountWidgets(){
    const balance=$("walletBalance"), recent=$("realRecentProjects");
    if(!balance&&!recent)return;
    try{
      const token=await window.SAMAuth?.getAccessToken?.();
      if(!token){if(balance)balance.textContent="—";if(recent)recent.textContent=copy[language].projectsLogin;return;}
      const [me,projects]=await Promise.all([
        window.SAMAuth.api("/api/me",token),
        window.SAMAuth.api("/api/projects",token)
      ]);
      if(balance)balance.textContent=String(me.wallet?.availableCredits??"—")+" "+(language==="ar"?"نقطة":language==="tr"?"kredi":"credits");
      if(recent){
        const items=projects.projects||[];
        recent.innerHTML=items.length?items.slice(0,3).map(p=>"<p><b></b><small></small></p>").join(""):copy[language].noProjects;
        if(items.length)recent.querySelectorAll("p").forEach((el,i)=>{el.querySelector("b").textContent=items[i].title||"SAM AI";el.querySelector("small").textContent=items[i].status||"";});
      }
      document.querySelectorAll(".ref-recent > a:not(.ref-all)").forEach(a=>a.remove());
    }catch{
      if(balance)balance.textContent="—";
      if(recent)recent.textContent=language==="ar"?"تعذر تحميل بيانات الحساب حالياً.":"Account data is currently unavailable.";
    }
  }
  document.addEventListener("DOMContentLoaded",loadAccountWidgets);
})();