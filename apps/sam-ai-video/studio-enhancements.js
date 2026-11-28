(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const languageKey = "sam-ai-video.language";
  const copy = {
    ar: {lang:"TR / EN", hero:"إنشاء فيديوهات احترافية بالذكاء الاصطناعي", sub:"حوّل أفكارك ونصوصك وصورك إلى فيديوهات واقعية بجودة عالية", prompt:"وصف الفيديو (النص)", placeholder:"اكتب فكرة الفيديو هنا... مثال: رجل عربي يشرح عن الذكاء الاصطناعي في استوديو احترافي", aspect:"نسبة العرض", duration:"مدة الفيديو", sound:"الصوت", character:"الشخصية", captions:"إضافة ترجمة", music:"موسيقى خلفية", lips:"مزامنة الشفاه (قيد الربط)", effects:"مؤثرات بصرية", generate:"إنشاء الفيديو الآن", preview:"معاينة", save:"حفظ كمسودة", voice:"تحويل النص إلى صوت", wallet:"رصيدي", login:"سجّل الدخول لعرض رصيدك", voiceTitle:"معاينة الصوت العربي على جهازك", voiceNote:"معاينة مجانية باستخدام الأصوات المثبتة في المتصفح، وليست ملفاً صوتياً نهائياً للتنزيل.", voiceText:"النص المراد نطقه", voiceSelect:"الصوت المتاح", speak:"استمع للمعاينة", stop:"إيقاف الصوت", noVoice:"لم يعثر المتصفح على صوت عربي مثبت. يمكنك تثبيت صوت عربي في نظام التشغيل ثم إعادة فتح الصفحة.", localVoice:"هذه معاينة محلية؛ جودة الصوت وتوفر اللهجة يعتمدان على الأصوات المثبتة في جهازك.", providerReady:"محرك الفيديو السحابي مهيأ", providerMissing:"توليد الفيديو غير متاح: لم يتم ربط مفتاح المحرك", providerUnknown:"تعذر التحقق من إعداد محرك الفيديو.", projectsLogin:"سجّل الدخول لعرض مشاريع حسابك.", noProjects:"لا توجد مشاريع سحابية بعد."},
    tr: {lang:"AR / EN", hero:"Yapay zekâ ile profesyonel videolar oluşturun", sub:"Sahne açıklamanızı yazın; bulut üretim motoru etkinse gerçek video oluşturun", prompt:"Video açıklaması", placeholder:"Video fikrinizi yazın...", aspect:"En-boy oranı", duration:"Video süresi", sound:"Ses", character:"Karakter", captions:"Altyazı ekle", music:"Arka plan müziği", lips:"Dudak senkronu (entegrasyon aşamasında)", effects:"Görsel efektler", generate:"Videoyu oluştur", preview:"Önizleme", save:"Taslak olarak kaydet", voice:"Metinden sese", wallet:"Bakiyem", login:"Bakiyenizi görmek için giriş yapın", voiceTitle:"Cihazınızda Arapça ses önizlemesi", voiceNote:"Tarayıcıda yüklü seslerle ücretsiz önizleme; indirilebilir son ses dosyası değildir.", voiceText:"Okunacak metin", voiceSelect:"Kullanılabilir ses", speak:"Önizlemeyi dinle", stop:"Sesi durdur", noVoice:"Tarayıcıda yüklü Arapça ses bulunamadı.", localVoice:"Bu yerel bir önizlemedir; ses kalitesi cihazınızdaki seslere bağlıdır.", providerReady:"Bulut video motoru yapılandırıldı", providerMissing:"Video üretimi kullanılamıyor: motor anahtarı bağlı değil", providerUnknown:"Video motoru ayarları doğrulanamadı.", projectsLogin:"Projelerinizi görmek için giriş yapın.", noProjects:"Henüz bulut projesi yok."},
    en: {lang:"AR / TR", hero:"Create professional videos with AI", sub:"Write a scene prompt and create a real cloud video when the production engine is enabled", prompt:"Video description", placeholder:"Describe your video idea...", aspect:"Aspect ratio", duration:"Video duration", sound:"Audio", character:"Character", captions:"Add captions", music:"Background music", lips:"Lip sync (integration pending)", effects:"Visual effects", generate:"Create video", preview:"Preview", save:"Save draft", voice:"Text to speech", wallet:"My balance", login:"Sign in to view your balance", voiceTitle:"Arabic voice preview on your device", voiceNote:"Free preview using voices installed in your browser; this is not a downloadable final audio file.", voiceText:"Text to speak", voiceSelect:"Available voice", speak:"Play preview", stop:"Stop audio", noVoice:"No installed Arabic voice was found in this browser.", localVoice:"This is a local preview; voice quality depends on voices installed on your device.", providerReady:"Cloud video engine configured", providerMissing:"Video generation unavailable: provider key is not connected", providerUnknown:"Could not verify video engine settings.", projectsLogin:"Sign in to view your account projects.", noProjects:"No cloud projects yet."}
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
      status.title=configured?("The server has a configured "+String(config.videoProvider||"video")+" provider."):"A server-side FAL_KEY or Agnes key is required. Never place provider keys in browser code.";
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

  // Free desktop fallback: capture this tab's spoken audio and export it as WebM.
  // Browser support varies; this does not call a paid provider or pretend to be neural studio TTS.
  let speechCaptureStream=null, speechRecorder=null, speechChunks=[];
  const recordArabicButton=$("recordArabicBtn");
  recordArabicButton?.addEventListener("click",async()=>{
    const text=$("voiceText")?.value?.trim()||$("prompt")?.value?.trim()||"";
    const status=$("voiceStatus");
    if(!text){if(status)status.textContent="اكتب النص العربي أولاً.";return;}
    if(!navigator.mediaDevices?.getDisplayMedia||!window.MediaRecorder){
      if(status)status.textContent="التسجيل غير مدعوم هنا. افتح الاستوديو على Chrome في الكمبيوتر واستخدم مشاركة صوت علامة التبويب.";
      return;
    }
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){
      if(status)status.textContent="النطق غير مدعوم في هذا المتصفح.";
      return;
    }
    try{
      recordArabicButton.disabled=true;
      if(status)status.textContent="اختر علامة تبويب الاستوديو من نافذة المشاركة، وفعّل مشاركة صوت علامة التبويب.";
      speechCaptureStream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
      const audioTracks=speechCaptureStream.getAudioTracks();
      if(!audioTracks.length)throw new Error("tab_audio_not_shared");
      speechCaptureStream.getVideoTracks().forEach(track=>track.stop());
      const audioOnly=new MediaStream(audioTracks);
      const mimeType=MediaRecorder.isTypeSupported("audio/webm;codecs=opus")?"audio/webm;codecs=opus":"audio/webm";
      speechChunks=[];
      speechRecorder=new MediaRecorder(audioOnly,{mimeType});
      speechRecorder.ondataavailable=event=>{if(event.data?.size)speechChunks.push(event.data);};
      speechRecorder.onstop=()=>{
        const blob=new Blob(speechChunks,{type:"audio/webm"});
        if(blob.size){
          const url=URL.createObjectURL(blob),link=document.createElement("a");
          link.href=url;link.download="SAM-Arabic-Voice.webm";link.textContent="تنزيل الصوت العربي المسجّل";
          link.className="ref-primary";link.style.cssText="display:inline-flex;margin:10px;padding:10px 16px;border-radius:10px";
          if(status)status.replaceChildren(document.createTextNode("اكتمل التسجيل المحلي. "),link);
        }else if(status)status.textContent="لم يصل صوت إلى التسجيل. تأكد من تفعيل مشاركة صوت علامة التبويب.";
        audioOnly.getTracks().forEach(track=>track.stop());
        speechCaptureStream=null;recordArabicButton.disabled=false;
      };
      speechCaptureStream.getVideoTracks().forEach(track=>track.addEventListener("ended",()=>{if(speechRecorder?.state==="recording")speechRecorder.stop();},{once:true}));
      speechRecorder.start(250);
      const voices=window.speechSynthesis.getVoices().filter(v=>/^ar([_-]|$)/i.test(v.lang));
      const selected=Number($("arabicVoice")?.value),utterance=new SpeechSynthesisUtterance(text);
      utterance.lang="ar";if(Number.isInteger(selected)&&voices[selected])utterance.voice=voices[selected];
      utterance.rate=0.94;utterance.pitch=1;
      utterance.onstart=()=>{if(status)status.textContent="جارٍ تسجيل صوت علامة التبويب… اترك المشاركة مفتوحة حتى ينتهي الكلام.";};
      utterance.onend=()=>{setTimeout(()=>{if(speechRecorder?.state==="recording")speechRecorder.stop();},700);};
      utterance.onerror=()=>{if(speechRecorder?.state==="recording")speechRecorder.stop();if(status)status.textContent="تعذر نطق النص. جرّب اختيار صوت عربي من القائمة."};
      window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);
    }catch(error){
      speechCaptureStream?.getTracks().forEach(track=>track.stop());speechCaptureStream=null;
      recordArabicButton.disabled=false;
      if(status)status.textContent=error?.message==="tab_audio_not_shared"?"لم يتم اختيار مشاركة صوت علامة التبويب. أعد المحاولة وفعّل خيار مشاركة الصوت.":"أُلغي التسجيل أو لم يسمح المتصفح بالتقاط صوت علامة التبويب. استخدم Chrome على الكمبيوتر.";
    }
  });
  $("stopArabicBtn")?.addEventListener("click",()=>{
    window.speechSynthesis?.cancel();
    if(speechRecorder?.state==="recording")speechRecorder.stop();
    speechCaptureStream?.getTracks().forEach(track=>track.stop());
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
    if(config.videoProviderConfigured!==true){showGenerationMessage(language==="ar"?"محرك الفيديو غير مفعّل على الخادم. لم يتم إرسال طلب ولم يُخصم أي رصيد.":"The cloud video engine is not configured. No job was submitted and no credits were charged.");return;}
    generationBusy=true;generateButton.disabled=true;const old=generateButton.textContent;generateButton.textContent=language==="ar"?"جارٍ إرسال طلب الفيديو…":"Submitting video job…";
    if(previewButton)previewButton.disabled=true;
    showGenerationMessage(language==="ar"?"جارٍ إرسال الطلب إلى محرك الفيديو السحابي…":"Submitting to the cloud video engine…");
    try{
      const duration=Number($("durationSeconds")?.value||5),aspectRatio=$("aspectRatio")?.value||"16:9";
      const submitted=await window.SAMAuth.api("/api/generations",token,{method:"POST",body:JSON.stringify({prompt,duration,aspectRatio,...(($( "generatedAudioUrl")?.value||"").trim()?{audioUrl:$( "generatedAudioUrl").value.trim()}:{})})});
      const jobId=submitted.job?.id;if(!jobId)throw new Error("invalid_job_response");
      let completed=null;
      for(let attempt=0;attempt<120;attempt++){
        await new Promise(resolve=>setTimeout(resolve,5000));
        const current=await window.SAMAuth.api("/api/generations/"+encodeURIComponent(jobId),token);
        if(current.job?.status==="succeeded"){completed=current;break;}
        if(current.job?.status==="failed"||current.job?.status==="cancelled")throw new Error(current.job?.failure_code||"generation_failed");
        showGenerationMessage((language==="ar"?"حالة إنشاء الفيديو: ":"Video generation status: ")+(current.job?.status||"running")+" · "+(attempt+1)+"/120");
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
        provider_auth_failed:"مفتاح مزوّد الفيديو غير صالح أو غير مخوّل.",
        provider_billing_blocked:"رصيد مزوّد الفيديو غير كافٍ. لم يتم إنشاء الفيديو.",
        insufficient_credits:"رصيد حسابك غير كافٍ.",
        generation_timeout:"تأخر المحرك أكثر من المعتاد. افتح صفحة المشاريع وتحقق من حالة الطلب قبل إعادة المحاولة.",
        generation_failed:"فشل إنشاء الفيديو. لم يتم عرض ملف وهمي.",
        video_download_failed:"اكتمل التوليد لكن تعذر تنزيل الملف الخاص.",
        generated_file_missing:"لم يرجع محرك الفيديو ملفاً قابلاً للتنزيل."
      };
      showGenerationMessage(messages[code]||(language==="ar"?"تعذر إنشاء الفيديو: "+code:"Video generation failed: "+code));
    }finally{generationBusy=false;generateButton.disabled=false;generateButton.textContent=old||copy[language].generate;}
  });


  // Persist the current editor state to the authenticated cloud project library.
  const saveButton=$("saveProjectBtn");
  saveButton?.addEventListener("click",async()=>{
    const prompt=$("prompt")?.value?.trim()||"";
    if(!prompt){showGenerationMessage(language==="ar"?"اكتب وصف المشروع قبل الحفظ.":"Enter a project description before saving.");$("prompt")?.focus();return;}
    const token=await window.SAMAuth?.getAccessToken?.();
    if(!token){showGenerationMessage(language==="ar"?"سجّل الدخول أولاً لحفظ المشروع سحابياً.":"Sign in to save this project to the cloud.");return;}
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
      showGenerationMessage(messages[error.message]||(language==="ar"?"تعذر حفظ المشروع: "+error.message:"Could not save project: "+error.message));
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
      const messages={VIDEO_PROVIDER_NOT_CONFIGURED:"لم تتم إضافة FAL_KEY إلى خادم Render بعد.",provider_auth_failed:"مفتاح FAL_KEY غير صالح.",provider_billing_blocked:"رصيد مزوّد الفيديو غير كافٍ. لم يُنشأ الملف.",provider_generation_failed:"فشل المزوّد في إنشاء الملف.",media_output_missing:"لم يرجع المزوّد رابط ملف صالحاً.",media_generation_timeout:"انتهت مهلة الانتظار؛ افحص حالة المهمة قبل إعادة المحاولة."};
      if(mediaStatus)mediaStatus.textContent=messages[code]||("تعذر تنفيذ "+label+": "+code);
    }finally{buttons.forEach(b=>b.disabled=false);}
  }
  $("generateAiAudioBtn")?.addEventListener("click",()=>{const text=$("voiceText")?.value?.trim()||$("prompt")?.value?.trim()||"";if(!text){if(mediaStatus)mediaStatus.textContent="اكتب النص العربي أولاً.";return;}runMediaTask("tts",{text},"الصوت العربي");});
  $("generateAiMusicBtn")?.addEventListener("click",()=>{const prompt=$("musicPrompt")?.value?.trim()||"";if(!prompt){if(mediaStatus)mediaStatus.textContent="اكتب وصف الموسيقى أولاً.";return;}runMediaTask("music",{prompt,duration:30},"الموسيقى");});
  $("generateLipSyncBtn")?.addEventListener("click",()=>{const videoUrl=$("mediaVideoUrl")?.value?.trim()||"",audioUrl=$("mediaAudioUrl")?.value?.trim()||"";if(!videoUrl||!audioUrl){if(mediaStatus)mediaStatus.textContent="أدخل رابط الفيديو ورابط الصوت العامين أولاً.";return;}runMediaTask("lipsync",{videoUrl,audioUrl},"مزامنة الشفاه");});
  $("generateSubtitlesBtn")?.addEventListener("click",()=>{const videoUrl=$("mediaVideoUrl")?.value?.trim()||"";if(!videoUrl){if(mediaStatus)mediaStatus.textContent="أدخل رابط فيديو عام HTTPS أولاً.";return;}runMediaTask("subtitles",{videoUrl},"الترجمة العربية");});
  document.addEventListener("DOMContentLoaded",loadAccountWidgets);
})();