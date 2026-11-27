(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const wrap = (ctx, text, maxWidth, lineHeight) => {
    const words = String(text || "").trim().split(/\s+/);
    const lines=[]; let line="";
    for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}
    if(line)lines.push(line); return lines.slice(0,5);
  };
  function renderVideo({prompt,duration,ratio}) {
    return new Promise((resolve,reject)=>{
      if(!HTMLCanvasElement.prototype.captureStream||!window.MediaRecorder){reject(new Error("متصفحك لا يدعم تسجيل الفيديو المحلي. جرّب Chrome أو Edge على الكمبيوتر."));return;}
      const [rw,rh]=ratio.split(":").map(Number);
      const width=rw>rh?1280:rw===rh?900:720, height=Math.round(width*rh/rw);
      const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext("2d");const stream=canvas.captureStream(30);
      const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
      if(!mime){stream.getTracks().forEach(t=>t.stop());reject(new Error("تسجيل WebM غير مدعوم في هذا المتصفح."));return;}
      let recorder;try{recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5000000});}catch(e){stream.getTracks().forEach(t=>t.stop());reject(e);return;}
      const chunks=[];recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>{stream.getTracks().forEach(t=>t.stop());reject(new Error("حدث خطأ أثناء تسجيل الفيديو."));};
      recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks,{type:mime});if(!blob.size){reject(new Error("ملف الفيديو الناتج فارغ."));return;}resolve(blob);};
      const lines=wrap(ctx,prompt,width*.72,Math.round(height*.055));
      const start=performance.now(), total=duration*1000;
      const draw=now=>{
        const t=Math.min(1,(now-start)/total), pulse=(Math.sin(t*Math.PI*8)+1)/2;
        const g=ctx.createLinearGradient(0,0,width,height);g.addColorStop(0,"#090b24");g.addColorStop(.5,"#20245a");g.addColorStop(1,"#6b287e");ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
        for(let i=0;i<24;i++){const x=(i*137+Math.sin(t*5+i)*35)%width,y=(i*239+Math.cos(t*4+i)*28)%height;ctx.beginPath();ctx.fillStyle="rgba(255,255,255,"+(.08+pulse*.12)+")";ctx.arc(x,y,2+(i%4),0,Math.PI*2);ctx.fill();}
        const inset=width*.09;ctx.strokeStyle="rgba(255,255,255,.22)";ctx.lineWidth=2;ctx.strokeRect(inset,height*.16,width-2*inset,height*.68);
        ctx.textAlign="center";ctx.direction="rtl";ctx.fillStyle="#d9c7ff";ctx.font="600 "+Math.round(height*.035)+"px Arial";ctx.fillText("SAM AI TEAM",width/2,height*.27);
        const reveal=Math.min(1,Math.max(0,(t-.08)/.22));const y=height*.47+(1-reveal)*35;
        ctx.globalAlpha=reveal;ctx.fillStyle="#fff";ctx.font="700 "+Math.round(height*.052)+"px Arial";
        const lineH=Math.round(height*.075), first=height/2-((lines.length-1)*lineH)/2;
        lines.forEach((line,i)=>ctx.fillText(line,width/2,y+(i-(lines.length-1)/2)*lineH,width*.76));
        ctx.globalAlpha=1;ctx.fillStyle="rgba(255,255,255,.78)";ctx.font="500 "+Math.round(height*.023)+"px Arial";ctx.fillText("فكرة تتحول إلى مشهد",width/2,height*.74);
        ctx.fillStyle="rgba(255,255,255,.2)";ctx.fillRect(inset,height*.84,width-2*inset,8);ctx.fillStyle="#d9b4ff";ctx.fillRect(inset,height*.84,(width-2*inset)*t,8);
        if(now-start<total)requestAnimationFrame(draw);else if(recorder.state!=="inactive")recorder.stop();
      };
      recorder.start(250);requestAnimationFrame(draw);
    });
  }
  document.addEventListener("click",async event=>{
    const button=event.target.closest("#generateBtn");if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    const prompt=$("prompt")?.value?.trim()||"", result=$("previewResult");
    if(!prompt){alert("اكتب وصف الفيديو أولاً.");return;}
    const duration=Math.max(3,Math.min(30,Number($("durationSeconds")?.value||8)));
    const ratio=$("aspectRatio")?.value||"16:9";
    const original=button.innerHTML;button.disabled=true;button.textContent="جارٍ إنشاء الفيديو محلياً…";
    if(result){result.hidden=false;result.textContent="يجري رسم المشاهد وتسجيل الفيديو على جهازك. لا حاجة لتسجيل الدخول أو مفتاح API.";}
    try{
      const blob=await renderVideo({prompt,duration,ratio});
      const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="sam-ai-video-"+Date.now()+".webm";link.textContent="تنزيل الفيديو WebM";
      const preview=document.createElement("video");preview.controls=true;preview.playsInline=true;preview.src=url;preview.style.cssText="display:block;width:100%;max-width:720px;margin:14px auto;border-radius:14px;background:#080812";
      if(result){result.replaceChildren(document.createTextNode("تم إنشاء الفيديو محلياً بنجاح. "),link,preview);result.hidden=false;}
      window.showToast?.("اكتمل الفيديو المحلي — يمكنك تنزيله الآن.");
    }catch(error){if(result){result.textContent=error.message||"تعذر إنشاء الفيديو المحلي.";result.hidden=false;}else alert(error.message);}
    finally{button.disabled=false;button.innerHTML=original;}
  },true);
  window.SAMLocalVideo={renderVideo};
})();