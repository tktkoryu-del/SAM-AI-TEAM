(() => {
  "use strict";
  if (document.body.dataset.page && document.body.dataset.page !== "studio") return;
  const prompt = document.getElementById("prompt");
  if (!prompt) return;
  const key = "sam-ai-video.storyboard.v1";
  const panel = document.createElement("section");
  panel.className = "storyboard-panel ref-result";
  panel.id = "samStoryboard";
  panel.innerHTML = `
    <div class="storyboard-heading"><div><span class="portal-kicker">SCENE WORKSPACE</span><h3>مخطط المشاهد والسيناريو</h3><p>حوّل فكرتك إلى مشاهد مرتبة، وعدّل الوصف والتعليق الصوتي والمدة قبل الإنتاج.</p></div><span class="storyboard-count" id="sceneCount">0 مشاهد</span></div>
    <div class="storyboard-toolbar">
      <button type="button" class="ref-primary" id="splitScenes">تقسيم النص إلى مشاهد</button>
      <button type="button" class="ref-secondary" id="addScene">＋ مشهد جديد</button>
      <button type="button" class="ref-secondary" id="saveScenes">حفظ محلي</button>
      <button type="button" class="ref-secondary" id="exportScenes">تصدير السيناريو JSON</button>
      <button type="button" class="ref-secondary" id="exportScenesTxt">تنزيل السيناريو TXT</button>
    </div>
    <p class="storyboard-status" id="storyboardStatus" role="status">ابدأ بتقسيم النص أو أضف مشهداً جديداً. الحفظ محلي على هذا الجهاز.</p>
    <div class="storyboard-list" id="storyboardList"></div>
  `;
  const studio = document.querySelector(".ref-studio");
  const promptWrap = prompt.closest(".ref-prompt-wrap");
  if (promptWrap) promptWrap.insertAdjacentElement("afterend", panel); else studio?.append(panel);
  document.getElementById("editModeBtn")?.addEventListener("click",()=>{panel.scrollIntoView({behavior:"smooth",block:"start"});setStatus("وضع التحرير: عدّل المشاهد والحوار والمدة، ثم انقل الوصف إلى الاستوديو.");});
  const list = panel.querySelector("#storyboardList");
  const status = panel.querySelector("#storyboardStatus");
  let scenes = [];
  const uid = () => (globalThis.crypto?.randomUUID?.() || "scene-"+Date.now()+"-"+Math.random().toString(16).slice(2));
  const clean = value => String(value || "").trim();
  const escape = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const updateCount = () => { panel.querySelector("#sceneCount").textContent = scenes.length+" مشاهد · "+scenes.reduce((n,s)=>n+(Number(s.duration)||0),0)+" ثانية"; };
  function render() {
    list.replaceChildren();
    if (!scenes.length) {
      const empty=document.createElement("p");empty.className="storyboard-empty";empty.textContent="لا توجد مشاهد بعد. اكتب السيناريو في وصف الفيديو ثم اضغط «تقسيم النص إلى مشاهد».";list.append(empty);
      updateCount();return;
    }
    scenes.forEach((scene,index)=>{
      const card=document.createElement("article");card.className="storyboard-scene";
      const head=document.createElement("div");head.className="storyboard-scene-head";
      const title=document.createElement("strong");title.textContent="المشهد "+(index+1);
      const remove=document.createElement("button");remove.type="button";remove.className="storyboard-remove";remove.textContent="حذف المشهد";remove.setAttribute("aria-label","حذف المشهد "+(index+1));
      remove.addEventListener("click",()=>{scenes.splice(index,1);render();setStatus("تم حذف المشهد.");});
      head.append(title,remove);
      const descLabel=document.createElement("label");descLabel.textContent="وصف الصورة والحركة";
      const desc=document.createElement("textarea");desc.rows=3;desc.maxLength=2000;desc.value=scene.description||"";desc.addEventListener("input",()=>{scene.description=desc.value;});
      const voiceLabel=document.createElement("label");voiceLabel.textContent="التعليق الصوتي";
      const voice=document.createElement("textarea");voice.rows=2;voice.maxLength=1500;voice.value=scene.narration||"";voice.placeholder="اكتب الحوار أو التعليق الصوتي لهذا المشهد…";voice.addEventListener("input",()=>{scene.narration=voice.value;});
      const footer=document.createElement("div");footer.className="storyboard-scene-footer";
      const durationLabel=document.createElement("label");durationLabel.textContent="المدة بالثواني";
      const duration=document.createElement("input");duration.type="number";duration.min="1";duration.max="60";duration.step="1";duration.value=String(scene.duration||5);duration.addEventListener("change",()=>{scene.duration=Math.max(1,Math.min(60,Number(duration.value)||1));duration.value=scene.duration;updateCount();});
      const actions=document.createElement("div");actions.className="storyboard-scene-actions";
      const usePrompt=document.createElement("button");usePrompt.type="button";usePrompt.textContent="استخدم وصف المشهد في الاستوديو";usePrompt.addEventListener("click",()=>{prompt.value=scene.description||"";prompt.dispatchEvent(new Event("input",{bubbles:true}));prompt.scrollIntoView({behavior:"smooth",block:"center"});setStatus("تم نقل وصف المشهد إلى حقل إنشاء الفيديو.");});
      const useVoice=document.createElement("button");useVoice.type="button";useVoice.textContent="انقل الحوار إلى الصوت";useVoice.addEventListener("click",()=>{const target=document.getElementById("voiceText");if(!target){setStatus("حقل الصوت غير متاح في هذه الصفحة.");return;}target.value=scene.narration||"";target.dispatchEvent(new Event("input",{bubbles:true}));target.scrollIntoView({behavior:"smooth",block:"center"});setStatus("تم نقل التعليق الصوتي إلى لوحة الصوت.");});
      actions.append(usePrompt,useVoice);
      const move=document.createElement("div");move.className="storyboard-move";
      const up=document.createElement("button");up.type="button";up.textContent="↑";up.disabled=index===0;up.setAttribute("aria-label","نقل المشهد للأعلى");up.addEventListener("click",()=>{[scenes[index-1],scenes[index]]=[scenes[index],scenes[index-1]];render();});
      const down=document.createElement("button");down.type="button";down.textContent="↓";down.disabled=index===scenes.length-1;down.setAttribute("aria-label","نقل المشهد للأسفل");down.addEventListener("click",()=>{[scenes[index+1],scenes[index]]=[scenes[index],scenes[index+1]];render();});
      move.append(up,down);footer.append(durationLabel,duration,move);
      card.append(head,descLabel,desc,voiceLabel,voice,footer,actions);list.append(card);
    });
    updateCount();
  }
  function setStatus(message){status.textContent=message;}
  function splitText(){
    const source=clean(prompt.value);
    if(!source){setStatus("اكتب وصف الفيديو أولاً حتى نقسمه إلى مشاهد.");prompt.focus();return;}
    const parts=source.split(/\n+|(?<=[.!؟?])\s+/u).map(clean).filter(Boolean);
    scenes=parts.map((part,index)=>({id:uid(),title:"المشهد "+(index+1),description:part,narration:"",duration:5}));
    render();setStatus("تم تقسيم النص إلى "+scenes.length+" مشاهد. راجع الأوصاف وأضف التعليق الصوتي لكل مشهد.");
  }
  function download(filename,content,type){
    const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  panel.querySelector("#splitScenes").addEventListener("click",splitText);
  panel.querySelector("#addScene").addEventListener("click",()=>{scenes.push({id:uid(),title:"مشهد جديد",description:"",narration:"",duration:5});render();setStatus("أُضيف مشهد جديد.");});
  panel.querySelector("#saveScenes").addEventListener("click",()=>{try{localStorage.setItem(key,JSON.stringify({version:1,updatedAt:new Date().toISOString(),scenes}));setStatus("تم حفظ "+scenes.length+" مشاهد على هذا الجهاز.");}catch{setStatus("تعذر الحفظ المحلي. تحقق من مساحة المتصفح.");}});
  panel.querySelector("#exportScenes").addEventListener("click",()=>{if(!scenes.length){setStatus("أضف مشهداً قبل التصدير.");return;}download("sam-storyboard.json",JSON.stringify({title:clean(prompt.value).slice(0,80),aspectRatio:document.getElementById("aspectRatio")?.value||"16:9",scenes},null,2),"application/json");setStatus("تم تجهيز ملف السيناريو JSON.");});
  panel.querySelector("#exportScenesTxt").addEventListener("click",()=>{if(!scenes.length){setStatus("أضف مشهداً قبل التصدير.");return;}const text=scenes.map((s,i)=>"المشهد "+(i+1)+" ("+s.duration+" ثوانٍ)\nالصورة والحركة: "+s.description+"\nالتعليق الصوتي: "+(s.narration||"—")).join("\n\n");download("sam-storyboard.txt",text,"text/plain;charset=utf-8");setStatus("تم تجهيز ملف السيناريو TXT.");});
  try{const saved=JSON.parse(localStorage.getItem(key)||"null");if(saved?.version===1&&Array.isArray(saved.scenes)){scenes=saved.scenes.filter(s=>s&&typeof s.description==="string").map(s=>({id:s.id||uid(),title:s.title||"",description:s.description,narration:typeof s.narration==="string"?s.narration:"",duration:Math.max(1,Math.min(60,Number(s.duration)||5))}));}}catch{}
  render();
})();
