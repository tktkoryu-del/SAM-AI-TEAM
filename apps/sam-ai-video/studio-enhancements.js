(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const languageKey = "sam-ai-video.language";
  const copy = {
    ar: {lang:"TR / EN", hero:"استوديو SAM لإعداد مشاريع الفيديو والصوت", sub:"اكتب وصف المشهد وأرسل طلب إنشاء فيديو من داخل استوديو SAM بعد تسجيل الدخول.", prompt:"وصف الفيديو (النص)", placeholder:"اكتب فكرة الفيديو هنا... مثال: رجل عربي يشرح عن الذكاء الاصطناعي في استوديو احترافي", aspect:"نسبة العرض", duration:"مدة الفيديو", sound:"الصوت", character:"الشخصية", captions:"إضافة ترجمة", music:"موسيقى خلفية", lips:"مزامنة الشفاه (قيد الربط)", effects:"مؤثرات بصرية", generate:"إنشاء فيديو بالذكاء الاصطناعي", preview:"معاينة", save:"حفظ كمسودة", voice:"تحويل النص إلى صوت", wallet:"رصيدي", login:"سجّل الدخول لعرض رصيدك", voiceTitle:"الصوت العربي: معاينة وتوليد WAV", voiceNote:"يمكنك تشغيل معاينة سريعة بصوت النظام، أو إنشاء ملف WAV قابل للتنزيل بمحرك Nabra العصبي المحلي.", voiceText:"النص المراد نطقه", voiceSelect:"الصوت المتاح", speak:"استمع للمعاينة", stop:"إيقاف الصوت", noVoice:"لا يوجد صوت عربي مثبت لمعاينة النظام؛ لكن يمكنك إنشاء ملف WAV عبر زر Nabra العصبي أدناه.", localVoice:"هذه معاينة النظام فقط؛ لإنشاء ملف WAV استخدم زر «إنشاء صوت عربي عصبي وتنزيله مجاناً».", providerReady:"محرك الفيديو مضبوط على الخادم — يمكنك إرسال طلب فيديو", providerMissing:"توليد الفيديو غير متاح: لم يتم ربط مفتاح المحرك", providerUnknown:"تعذر التحقق من إعداد محرك الفيديو.", projectsLogin:"سجّل الدخول لعرض مشاريع حسابك.", noProjects:"لا توجد مشاريع سحابية بعد."},
    tr: {lang:"AR / EN", hero:"SAM video ve ses proje stüdyosu", sub:"Sahneyi açıklayın ve giriş yaptıktan sonra SAM stüdyosundan video oluşturma isteği gönderin.", prompt:"Video açıklaması", placeholder:"Video fikrinizi yazın...", aspect:"En-boy oranı", duration:"Video süresi", sound:"Ses", character:"Karakter", captions:"Altyazı ekle", music:"Arka plan müziği", lips:"Dudak senkronu (entegrasyon aşamasında)", effects:"Görsel efektler", generate:"Yapay zekâ videosu oluştur", preview:"Önizleme", save:"Taslak olarak kaydet", voice:"Metinden sese", wallet:"Bakiyem", login:"Bakiyenizi görmek için giriş yapın", voiceTitle:"Arapça ses: önizleme ve WAV üretimi", voiceNote:"Sistem sesiyle hızlı önizleme yapabilir veya yerel Nabra motoruyla indirilebilir WAV dosyası oluşturabilirsiniz.", voiceText:"Okunacak metin", voiceSelect:"Kullanılabilir ses", speak:"Önizlemeyi dinle", stop:"Sesi durdur", noVoice:"Sistem önizlemesi için Arapça ses bulunamadı; yine de aşağıdaki Nabra düğmesiyle WAV oluşturabilirsiniz.", localVoice:"Bu yalnızca sistem sesi önizlemesidir; WAV oluşturmak için Nabra indirme düğmesini kullanın.", providerReady:"Video motoru sunucuda yapılandırıldı — video isteği gönderebilirsiniz", providerMissing:"Video üretimi kullanılamıyor: motor anahtarı bağlı değil", providerUnknown:"Video motoru ayarları doğrulanamadı.", projectsLogin:"Projelerinizi görmek için giriş yapın.", noProjects:"Henüz bulut projesi yok."},
    en: {lang:"AR / TR", hero:"SAM video and audio project studio", sub:"Describe the scene and submit a video generation request inside the SAM studio after signing in.", prompt:"Video description", placeholder:"Describe your video idea...", aspect:"Aspect ratio", duration:"Video duration", sound:"Audio", character:"Character", captions:"Add captions", music:"Background music", lips:"Lip sync (integration pending)", effects:"Visual effects", generate:"Generate AI video", preview:"Preview", save:"Save draft", voice:"Text to speech", wallet:"My balance", login:"Sign in to view your balance", voiceTitle:"Arabic voice: preview and WAV generation", voiceNote:"Play a quick system-voice preview, or generate a downloadable WAV with the local Nabra neural engine.", voiceText:"Text to speak", voiceSelect:"Available voice", speak:"Play preview", stop:"Stop audio", noVoice:"No system Arabic preview voice is installed; you can still create a WAV with the Nabra button below.", localVoice:"This is only the system-voice preview; use the Nabra download button to create a WAV file.", providerReady:"Video engine is configured on the server — you can submit a video request", providerMissing:"Video generation unavailable: provider key is not connected", providerUnknown:"Could not verify video engine settings.", projectsLogin:"Sign in to view your account projects.", noProjects:"No cloud projects yet."}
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
      const replicateSelected=config.videoProvider==="replicate";
      const replicateMissing=replicateSelected&&config.replicateConfigured!==true;
      const replicateDisabled=replicateSelected&&config.replicateConfigured===true&&config.replicateEnabled!==true;
      const kieSelected=config.videoProvider==="kie";
      const kieAuthRejected=kieSelected && config.kieConfigured===true && config.kieEnabled===true && config.kieAuthVerified===false;
      const freeFallback=["kie_auth_failed_using_free_agnes","kie_disabled_using_free_agnes"].includes(config.videoProviderFallbackReason);
      const configured=config.videoProviderConfigured===true && !kieAuthRejected;
      const kieMissing=kieSelected && config.kieConfigured!==true;
      const kieDisabled=kieSelected && config.kieConfigured===true && config.kieEnabled!==true;
      status.textContent=configured?(freeFallback?"تم التحويل تلقائياً إلى محرك Agnes المجاني بعد رفض KIE.":t.providerReady):replicateMissing?"مفتاح Replicate غير موجود في Render (REPLICATE_API_TOKEN)":replicateDisabled?"مفتاح Replicate موجود لكن التشغيل متوقف حتى اعتماد التكلفة":kieAuthRejected?"مفتاح KIE مرفوض من المزوّد — لم يتم إرسال طلب فيديو":kieMissing?"KIE: المفتاح غير موجود في إعدادات Render (KIE_API_KEY)":kieDisabled?"مفتاح KIE موجود لكن التشغيل متوقف (KIE_VIDEO_ENABLED)":"محرك الفيديو غير مهيأ";
      const providerMode=$( "videoProviderMode"); if(providerMode)providerMode.textContent=configured?(String(config.videoProvider||"").toUpperCase()+" / "+(config.videoProviderModel||"جاهز")+(freeFallback?" · مجاني":"")):replicateMissing?"ينقص مفتاح Replicate في Render":replicateDisabled?"التوليد متوقف بانتظار الموافقة على التكلفة":kieAuthRejected?"تحقق KIE غير ناجح":kieMissing?"ينقص مفتاح KIE في Render":kieDisabled?"يلزم تفعيل KIE_VIDEO_ENABLED":"محرك الفيديو غير مهيأ";
      const heroCopy=document.querySelector(".ref-hero-copy > p"); if(heroCopy&&configured)heroCopy.textContent=t.sub;
      status.dataset.state=configured?"ready":"needs-key";
      status.title=configured?"Video generation is enabled on the server.":"Video generation has not been enabled on the server.";
      const notice=$("providerUnavailableNotice");
      if(notice)notice.hidden=configured;
      const mediaPanel=$("aiMediaPanel");
      if(mediaPanel)mediaPanel.hidden=config.mediaProviderConfigured!==true;
    }catch{status.textContent=(copy[language]||copy.ar).providerUnknown;status.dataset.state="unknown";}
  }
  const cycle = () => { language = language==="ar"?"tr":language==="tr"?"en":"ar"; localStorage.setItem(languageKey,language); applyLanguage(); };
  $("langBtn")?.addEventListener("click", cycle);
  $("studioNotificationBtn")?.addEventListener("click",()=>{
    const toast=$("toast");
    if(toast){toast.textContent=language==="ar"?"لا توجد إشعارات جديدة حالياً.":language==="tr"?"Şu anda yeni bildirim yok.":"There are no new notifications.";toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),3500);}
    else alert(language==="ar"?"لا توجد إشعارات جديدة حالياً.":"There are no new notifications.");
  });
  $("textModeBtn")?.addEventListener("click",()=>{if(voicePanel)voicePanel.hidden=true;$("prompt")?.focus();});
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

  // Free neural Arabic TTS in the browser (Nabra-7M-Distill, WebGPU/WASM).
  // The first run downloads and caches the model (~16 MB fp16); no API key or server credits.
  let nabraTtsPromise=null, lastArabicAudioUrl=null;
  const recordArabicButton=$("recordArabicBtn");
  recordArabicButton?.addEventListener("click",async()=>{
    const text=$("voiceText")?.value?.trim()||$("prompt")?.value?.trim()||"";
    const status=$("voiceStatus");
    if(!text){if(status)status.textContent="اكتب النص العربي أولاً.";return;}
    if(text.length>4000){if(status)status.textContent="قسّم النص إلى مقاطع أقصر (حتى 4000 حرف).";return;}
    try{
      recordArabicButton.disabled=true;
      if(status)status.textContent="جارٍ تحميل محرك الصوت العربي العصبي لأول مرة… قد يستغرق ذلك قليلاً.";
      if(!nabraTtsPromise){
        nabraTtsPromise=import("https://cdn.jsdelivr.net/npm/nabra-tts@0/+esm")
          .then(({NabraTTS})=>NabraTTS.load({dtype:"fp16",device:"auto",onProgress:(p)=>{
            if(status&&p.total)status.textContent="تحميل نموذج الصوت العربي: "+Math.round(p.loaded/p.total*100)+"%";
          }}))
          .catch(error=>{nabraTtsPromise=null;throw error;});
      }
      const tts=await nabraTtsPromise;
      if(status)status.textContent="جارٍ إنشاء الصوت العربي…";
      const generated=await tts.generate(text);
      const blob=tts.toWav(generated.audio);
      if(!(blob instanceof Blob)||blob.size<1000)throw new Error("empty_audio");
      if(lastArabicAudioUrl)URL.revokeObjectURL(lastArabicAudioUrl);
      lastArabicAudioUrl=URL.createObjectURL(blob);
      const audio=document.createElement("audio");
      audio.controls=true;audio.preload="metadata";audio.src=lastArabicAudioUrl;
      audio.style.cssText="display:block;width:100%;margin:12px 0";
      const download=document.createElement("a");
      download.href=lastArabicAudioUrl;download.download="SAM-Arabic-Neural-Voice.wav";
      download.textContent="تنزيل ملف الصوت WAV";
      download.className="ref-primary";download.style.cssText="display:inline-flex;margin:8px 0;padding:10px 16px;border-radius:10px";
      if(status){
        status.textContent="تم إنشاء صوت عربي عصبي محلياً بنجاح. يمكنك الاستماع والتنزيل:";
        status.append(document.createElement("br"),audio,download);
      }
      audio.play().catch(()=>{});
    }catch(error){
      if(status)status.textContent="تعذر إنشاء الصوت: "+(error?.message||"تحقق من اتصال الإنترنت ثم أعد المحاولة.");
      console.error("Nabra Arabic TTS:",error);
    }finally{recordArabicButton.disabled=false;}
  });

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

  // Real cloud generation flow. No local canvas animation is presented as AI video.
  const generateButton=$("generateBtn"), previewResult=$("previewResult"), previewButton=$("previewBtn");
  let generationBusy=false, previewObjectUrl=null;
  const showGenerationMessage=message=>{if(previewResult){previewResult.hidden=false;previewResult.textContent=message;}};
  previewButton?.addEventListener("click",()=>{const video=previewResult?.querySelector("video");if(video){video.scrollIntoView({behavior:"smooth",block:"center"});video.play().catch(()=>{});}});
  generateButton?.addEventListener("click",async()=>{
    if(generationBusy)return;
    const prompt=$("prompt")?.value?.trim()||"";
    if(!prompt){showGenerationMessage(language==="ar"?"اكتب وصف الفيديو أولاً.":"Enter a video prompt first.");$("prompt")?.focus();return;}
    const token=await window.SAMAuth?.getAccessToken?.();
    if(!token){showGenerationMessage(language==="ar"?"يلزم تسجيل الدخول قبل إنشاء فيديو. افتح صفحة تسجيل الدخول ثم ارجع للاستوديو.":"Sign in before creating a video.");return;}
    const config=await fetch("/api/config",{cache:"no-store"}).then(r=>r.json()).catch(()=>({}));
    if(config.videoProviderConfigured!==true || (config.videoProvider==="kie" && config.kieAuthVerified===false)){const reason=config.videoProvider==="kie"&&config.kieConfigured!==true?"مفتاح KIE_API_KEY غير موجود في إعدادات خدمة Render. لم يتم إرسال طلب ولم يُخصم أي رصيد.":config.videoProvider==="kie"&&config.kieEnabled!==true?"مفتاح KIE موجود لكن KIE_VIDEO_ENABLED غير مفعّل. لم يتم إرسال طلب ولم يُخصم أي رصيد.":config.videoProvider==="kie"&&config.kieAuthVerified===false?"مزوّد KIE رفض مفاتيح المصادقة. تم إيقاف الإرسال تلقائياً حتى لا تتكرر الطلبات. لم يتم خصم أي رصيد.":"محرك الفيديو غير مفعّل على الخادم. لم يتم إرسال طلب ولم يُخصم أي رصيد.";showGenerationMessage(language==="ar"?reason:"The cloud video engine is not verified. No job was submitted and no credits were charged.");return;}
    generationBusy=true;generateButton.disabled=true;const old=generateButton.textContent;generateButton.textContent=language==="ar"?"جارٍ إنشاء الفيديو…":"Creating video…";
    if(previewButton)previewButton.disabled=true;
    showGenerationMessage(language==="ar"?"جارٍ إنشاء الفيديو داخل SAM AI VIDEO…":"Creating your video inside SAM AI VIDEO…");
    try{
      const duration=Number($("durationSeconds")?.value||5),aspectRatio=$("aspectRatio")?.value||"16:9";
      const referenceImageId=localStorage.getItem("sam-ai-video.reference-asset")||"";
      const requestBody=JSON.stringify({prompt,duration,aspectRatio,...(referenceImageId?{imageAssetId:referenceImageId}:{}),...(($( "generatedAudioUrl")?.value||"").trim()?{audioUrl:$( "generatedAudioUrl").value.trim()}:{})});
      // Agnes queue_full is an explicit admission rejection: no task ID and no provider charge.
      // Retry only this response. Never retry ambiguous network failures that may have been accepted.
      let submitted=null;
      const queueWaits=[30000,60000,120000,240000];
      for(let retry=0;retry<=queueWaits.length;retry++){
        try{
          submitted=await window.SAMAuth.api("/api/generations",token,{method:"POST",body:requestBody});
          break;
        }catch(submitError){
          if(submitError?.message!=="provider_queue_full"||retry===queueWaits.length)throw submitError;
          const waitMs=queueWaits[retry],waitSeconds=Math.round(waitMs/1000);
          showGenerationMessage("طابور Agnes المجاني مزدحم. لم يُنشأ طلب ولم يُخصم رصيد. سيعيد SAM المحاولة تلقائياً بعد "+waitSeconds+" ثانية (محاولة "+(retry+1)+"/"+queueWaits.length+") — اترك الصفحة مفتوحة.");
          await new Promise(resolve=>setTimeout(resolve,waitMs));
        }
      }
      const jobId=submitted?.job?.id;if(!jobId)throw new Error("invalid_job_response");
      let completed=null;
      for(let attempt=0;attempt<120;attempt++){
        await new Promise(resolve=>setTimeout(resolve,5000));
        const current=await window.SAMAuth.api("/api/generations/"+encodeURIComponent(jobId),token);
        if(current.job?.status==="succeeded"){completed=current;break;}
        if(current.job?.status==="failed"||current.job?.status==="cancelled")throw new Error(current.job?.failure_code||"generation_failed");
        const progress=typeof current.progress==="number"?" · "+current.progress+"%":"";
        showGenerationMessage((language==="ar"?"حالة إنشاء الفيديو: ":language==="tr"?"Video oluşturma durumu: ":"Video generation status: ")+(current.job?.status||"running")+progress);
      }
      if(!completed)throw new Error("generation_timeout");
      if(!completed.downloadUrl)throw new Error("generated_file_missing");
      const response=await fetch(completed.downloadUrl,{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      if(!response.ok)throw new Error("video_download_failed");
      const blob=await response.blob();if(!blob.size)throw new Error("empty_video_file");
      if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl=URL.createObjectURL(blob);
      const video=document.createElement("video");video.controls=true;video.playsInline=true;video.preload="metadata";video.src=previewObjectUrl;video.style.cssText="display:block;width:100%;max-width:820px;margin:14px auto;border-radius:16px;background:#05060b";
      const download=document.createElement("a");download.href=previewObjectUrl;download.download="SAM-AI-VIDEO-"+jobId+".mp4";download.textContent=language==="ar"?"تنزيل الفيديو MP4":"Download MP4";download.className="ref-primary";download.style.cssText="display:inline-flex;margin:12px;padding:12px 20px;border-radius:12px";
      previewResult.replaceChildren(document.createTextNode(language==="ar"?"تم إنشاء الفيديو بنجاح. يمكنك معاينته أو تنزيله.":"Video generated successfully. Preview or download it."),video,download);
      previewResult.hidden=false;if(previewButton)previewButton.disabled=false;
      window.showToast?.(language==="ar"?"اكتمل إنشاء الفيديو.":"Video generation completed.");
    }catch(error){
      const code=error instanceof Error?error.message:"generation_failed";
      const messages={
        generation_provider_not_configured:"محرك الفيديو غير مفعّل على الخادم.",
        provider_queue_full:"طابور محرك Agnes ممتلئ حالياً. لم يُقبل طلب الفيديو ولم يُخصم رصيد. انتظر قليلاً ثم أعد المحاولة مرة واحدة.",
        REPLICATE_NOT_CONFIGURED:"مفتاح Replicate غير موجود في إعدادات Render. لم يتم إرسال الطلب أو خصم أي مبلغ.",
        REPLICATE_VIDEO_REQUIRES_FINAL_APPROVAL:"محرك Replicate مربوط، لكن تشغيله مدفوع ولم تتم الموافقة على التكلفة. لم يتم إرسال الطلب أو خصم أي مبلغ.",
        REPLICATE_AUTH_FAILED:"رفض Replicate المفتاح. تحقق من REPLICATE_API_TOKEN في Render؛ لم يتم إنشاء الفيديو.",
        REPLICATE_BILLING_REQUIRED:"Replicate يطلب إعداد الفوترة أو الرصيد. لم يتم إنشاء الفيديو.",
        REPLICATE_RATE_LIMITED:"Replicate يفرض حداً مؤقتاً للطلبات. انتظر ثم أعد المحاولة.",
        provider_rate_limited:"وصل المحرك إلى حد الطلبات المؤقت. انتظر دقيقة ثم أعد المحاولة.",
        provider_submit_failed:"تعذر على محرك الفيديو قبول الطلب حالياً. لم يتم إنشاء فيديو؛ حاول لاحقاً.",
        provider_auth_failed:"مفتاح مزوّد الفيديو غير صالح أو غير مخوّل.",
        provider_billing_blocked:"رصيد مزوّد الفيديو غير كافٍ. لم يتم إنشاء الفيديو.",
        insufficient_credits:"رصيد حسابك غير كافٍ.",
        generation_timeout:"تأخر إنشاء الفيديو أكثر من المعتاد. افتح صفحة المشاريع وتحقق من حالة الطلب قبل إعادة المحاولة.",
        VIDEO_GENERATION_REQUIRES_FINAL_APPROVAL:"توليد الفيديو متوقف حتى اعتماد التشغيل والتكلفة؛ لم يتم إرسال الطلب أو خصم أي رصيد.",
        GOOGLE_VIDEO_REQUIRES_FINAL_APPROVAL:"توليد الفيديو غير مفعّل بعد؛ لم يتم إرسال الطلب أو خصم أي رصيد.",
        GOOGLE_VIDEO_NOT_CONFIGURED:"محرك الفيديو غير مهيأ بعد على الخادم؛ لم يتم إرسال الطلب أو خصم أي رصيد.",
        GOOGLE_AUTH_OR_PERMISSION_FAILED:"تعذر التحقق من صلاحية محرك الفيديو على الخادم؛ لم يتم إنشاء الفيديو.",
        GOOGLE_VIDEO_OUTPUT_MISSING:"لم يرجع محرك الفيديو ملفاً قابلاً للحفظ.",
        generation_failed:"فشل إنشاء الفيديو. لم يتم عرض ملف وهمي.",
        video_download_failed:"اكتمل التوليد لكن تعذر تنزيل الملف الخاص.",
        generated_file_missing:"لم يرجع محرك الفيديو ملفاً قابلاً للتنزيل.",
      };
      showGenerationMessage(messages[code]||(language==="ar"?"تعذر إنشاء الفيديو: "+code:"Video generation failed: "+code));
    }finally{generationBusy=false;generateButton.disabled=false;generateButton.textContent=old||copy[language].generate;}
  });


  // Persist the current editor state to the authenticated cloud project library.
  const saveButton=$("saveProjectBtn");
  saveButton?.addEventListener("click",async()=>{
    const prompt=$("prompt")?.value?.trim()||"";
    if(!prompt){showGenerationMessage(language==="ar"?"اكتب وصف المشروع قبل الحفظ.":"Enter a project description before saving.");$("prompt")?.focus();return;}
    const saveLocalDraft = () => {
      const image = $("imageInput")?.files?.[0];
      const saved = window.SAMWorkspace?.saveProject?.({
        prompt,
        imageName: image?.name || "",
        aspectRatio: $("aspectRatio")?.value || "16:9",
        duration: Number($("durationSeconds")?.value || 5),
        quality: $("qualityPreset")?.value || "standard",
        features: {
          lipSync: $("enableLipSync")?.checked === true,
          captions: $("enableCaptions")?.checked === true,
          music: $("enableMusic")?.checked === true,
          effects: $("enableEffects")?.checked === true
        }
      });
      const message = saved
        ? (language === "ar" ? "حُفظت المسودة على هذا الجهاز فقط. سجّل الدخول لاحقاً لحفظها في حسابك السحابي." : "Draft saved on this device only. Sign in later to save it to your cloud account.")
        : (language === "ar" ? "تعذر حفظ المسودة. قد تكون مساحة تخزين المتصفح ممتلئة." : "Could not save the draft. Browser storage may be full.");
      showGenerationMessage(message);
      window.showToast?.(saved ? (language === "ar" ? "تم حفظ المسودة محلياً" : "Draft saved locally") : message);
      return saved;
    };
    const token=await window.SAMAuth?.getAccessToken?.();
    if(!token){saveLocalDraft();return;}
    const original=saveButton.textContent;saveButton.disabled=true;saveButton.textContent=language==="ar"?"جارٍ الحفظ…":"Saving…";
    try{
      const result=await window.SAMAuth.api("/api/projects",token,{method:"POST",body:JSON.stringify({
        title:prompt.slice(0,64),prompt,
        aspectRatio:$("aspectRatio")?.value||"16:9",
        durationSeconds:Number($("durationSeconds")?.value||5),
        featureSettings:{
          lipSync:$("enableLipSync")?.checked===true,
          captions:$("enableCaptions")?.checked===true,
          music:$("enableMusic")?.checked===true,
          effects:$("enableEffects")?.checked===true
        }
      })});
      showGenerationMessage(language==="ar"?"تم حفظ المشروع في مكتبتك السحابية.":"Project saved to your cloud library.");
      window.showToast?.(language==="ar"?"تم حفظ المشروع":"Project saved");
      if(result.project?.id)saveButton.dataset.projectId=result.project.id;
    }catch(error){
      const messages={authentication_required:"سجّل الدخول أولاً.",invalid_prompt:"تحقق من وصف المشروع.",invalid_project_settings:"إعدادات المشروع غير مدعومة."};
      // Preserve the user's work when cloud auth/API/database is unavailable.
      saveLocalDraft();
      if(error?.message && !["authentication_required","invalid_prompt","invalid_project_settings"].includes(error.message)){
        showGenerationMessage(language==="ar"?"تعذر الحفظ السحابي؛ تم الاحتفاظ بالمسودة محلياً إن أمكن.":"Cloud save failed; the draft was kept locally when possible.");
      } else if(messages[error?.message]) {
        showGenerationMessage(messages[error.message]);
      }
    }finally{saveButton.disabled=false;saveButton.textContent=original;}
  });


  // Authenticated fal media tasks: Arabic TTS, music, lipsync and burned-in subtitles.
  const mediaStatus=$("mediaJobStatus");
  async function runMediaTask(kind,input,label){
    const token=await window.SAMAuth?.getAccessToken?.();
    if(!token){if(mediaStatus)mediaStatus.textContent="سجّل الدخول أولاً لاستخدام أدوات الإنتاج.";return;}
    const buttons=["generateAiAudioBtn","generateAiMusicBtn","generateLipSyncBtn","generateSubtitlesBtn"].map($).filter(Boolean);
    buttons.forEach(b=>b.disabled=true);
    if(mediaStatus)mediaStatus.textContent="جارٍ إرسال طلب "+label+"…";
    try{
      const submitted=await window.SAMAuth.api("/api/media",token,{method:"POST",body:JSON.stringify({kind,input})});
      const id=submitted.job?.id;if(!id)throw new Error("invalid_media_job");
      let job=null;
      for(let attempt=0;attempt<180;attempt++){
        await new Promise(resolve=>setTimeout(resolve,4000));
        const state=await window.SAMAuth.api("/api/media?id="+encodeURIComponent(id),token);
        job=state.job;
        if(job?.status==="succeeded")break;
        if(job?.status==="failed")throw new Error(job.failure_code||"media_generation_failed");
        if(mediaStatus)mediaStatus.textContent="قيد التنفيذ: "+label+" · "+(attempt+1)+"/180";
      }
      if(job?.status!=="succeeded")throw new Error("media_generation_timeout");
      const result=typeof job.result==="string"?JSON.parse(job.result):job.result;
      if(!result?.url)throw new Error("media_output_missing");
      const link=document.createElement("a");link.href=result.url;link.target="_blank";link.rel="noopener";link.textContent=label+" — فتح/تنزيل الملف";link.className="ref-primary";link.style.cssText="display:inline-flex;margin:10px;padding:10px 16px;border-radius:10px";
      if(kind==="tts"){const audioField=$("generatedAudioUrl");if(audioField)audioField.value=result.url}
      if(mediaStatus)mediaStatus.replaceChildren(document.createTextNode("اكتمل "+label+" بنجاح. "),link);
    }catch(error){
      const code=error instanceof Error?error.message:"media_generation_failed";
      const messages={MEDIA_GENERATION_REQUIRES_FINAL_APPROVAL:"هذه الأداة متوقفة حتى اعتماد التشغيل والتكلفة؛ لم يتم إرسال الطلب أو خصم أي رصيد.",VIDEO_PROVIDER_NOT_CONFIGURED:"خدمة الإنتاج غير مهيأة على الخادم بعد.",provider_auth_failed:"تعذر التحقق من إعدادات خدمة الإنتاج.",provider_billing_blocked:"رصيد خدمة الإنتاج غير كافٍ. لم يُنشأ الملف.",provider_generation_failed:"فشل المزوّد في إنشاء الملف.",media_output_missing:"لم يرجع المزوّد رابط ملف صالحاً.",media_generation_timeout:"انتهت مهلة الانتظار؛ افحص حالة المهمة قبل إعادة المحاولة."};
      if(mediaStatus)mediaStatus.textContent=messages[code]||("تعذر تنفيذ "+label+": "+code);
    }finally{buttons.forEach(b=>b.disabled=false);}
  }
  $("generateAiAudioBtn")?.addEventListener("click",()=>{const text=$("voiceText")?.value?.trim()||$("prompt")?.value?.trim()||"";if(!text){if(mediaStatus)mediaStatus.textContent="اكتب النص العربي أولاً.";return;}runMediaTask("tts",{text},"الصوت العربي");});
  $("generateAiMusicBtn")?.addEventListener("click",()=>{const prompt=$("musicPrompt")?.value?.trim()||"";if(!prompt){if(mediaStatus)mediaStatus.textContent="اكتب وصف الموسيقى أولاً.";return;}runMediaTask("music",{prompt,duration:30},"الموسيقى");});
  $("generateLipSyncBtn")?.addEventListener("click",()=>{const videoUrl=$("mediaVideoUrl")?.value?.trim()||"",audioUrl=$("mediaAudioUrl")?.value?.trim()||"";if(!videoUrl||!audioUrl){if(mediaStatus)mediaStatus.textContent="أدخل رابط الفيديو ورابط الصوت العامين أولاً.";return;}runMediaTask("lipsync",{videoUrl,audioUrl},"مزامنة الشفاه");});
  $("generateSubtitlesBtn")?.addEventListener("click",()=>{const videoUrl=$("mediaVideoUrl")?.value?.trim()||"";if(!videoUrl){if(mediaStatus)mediaStatus.textContent="أدخل رابط فيديو عام HTTPS أولاً.";return;}runMediaTask("subtitles",{videoUrl},"الترجمة العربية");});
  document.addEventListener("DOMContentLoaded",loadAccountWidgets);
})();