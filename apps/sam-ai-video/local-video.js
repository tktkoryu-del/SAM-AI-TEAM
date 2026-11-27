(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const wrap = (ctx, text, maxWidth) => {
    const words = String(text || "").trim().split(/\s+/);
    const lines=[]; let line="";
    for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}
    if(line)lines.push(line); return lines.slice(0,5);
  };
  function renderVideo({prompt,duration,ratio}) {
    return new Promise((resolve,reject)=>{
      if(!HTMLCanvasElement.prototype.captureStream||!window.MediaRecorder){reject(new Error("متصفحك لا يدعم تسجيل الفيديو المحلي. افتح الموقع بمتصفح Safari حديث أو Chrome."));return;}
      const [rw,rh]=ratio.split(":").map(Number);
      const width=rw>rh?1280:rw===rh?900:720, height=Math.round(width*rh/rw);
      const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext("2d");
      if(!ctx){reject(new Error("تعذر تشغيل مساحة رسم الفيديو على هذا الجهاز."));return;}
      const videoStream=canvas.captureStream(30);
      let audioContext=null,audioStream=null,oscillators=[];
      try{audioContext=new(window.AudioContext||window.webkitAudioContext)();const destination=audioContext.createMediaStreamDestination();const master=audioContext.createGain();master.gain.value=0.035;master.connect(destination);[130.81,164.81,196,261.63].forEach((frequency,index)=>{const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();oscillator.type=index===0?"sine":"triangle";oscillator.frequency.value=frequency;gain.gain.value=index===0?0.28:0.12;oscillator.connect(gain);gain.connect(master);oscillator.start();oscillators.push(oscillator);});audioStream=destination.stream;}catch{}
      const stream=new MediaStream([...videoStream.getVideoTracks(),...(audioStream?.getAudioTracks()||[])]);
      const candidates=["video/mp4;codecs=avc1.42E01E","video/mp4","video/webm;codecs=vp8","video/webm"];
      const mime=candidates.find(t=>{try{return MediaRecorder.isTypeSupported(t);}catch{return false;}});
      if(!mime){stream.getTracks().forEach(t=>t.stop());reject(new Error("هذا المتصفح لا يدعم تصدير MP4 أو WebM. حدّث Safari أو جرّب Chrome."));return;}
      let recorder;
      try{recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4000000});}
      catch(e){stream.getTracks().forEach(t=>t.stop());reject(new Error("تعذر بدء تسجيل الفيديو بهذا الترميز: "+e.message));return;}
      const chunks=[];let stopped=false;
      const cleanup=()=>{if(stopped)return;stopped=true;stream.getTracks().forEach(t=>t.stop());oscillators.forEach(o=>{try{o.stop();}catch{}});audioContext?.close().catch(()=>{});};
      recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
      recorder.onerror=e=>{cleanup();reject(new Error("حدث خطأ أثناء تسجيل الفيديو."));};
      recorder.onstop=()=>{
        cleanup();
        const blob=new Blob(chunks,{type:recorder.mimeType||mime});
        if(!blob.size){reject(new Error("انتهى التسجيل لكن الملف فارغ. أعد المحاولة."));return;}
        resolve({blob,mime:recorder.mimeType||mime});
      };
      const lines=wrap(ctx,prompt,width*.72);
      const start=performance.now(), total=Math.max(3,Math.min(30,Number(duration)||8))*1000;
      const draw=(elapsed)=>{
        const t=Math.min(1,elapsed/total), pulse=(Math.sin(t*Math.PI*8)+1)/2;
        const g=ctx.createLinearGradient(0,0,width,height);g.addColorStop(0,"#090b24");g.addColorStop(.5,"#20245a");g.addColorStop(1,"#6b287e");ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
        for(let i=0;i<24;i++){const x=(i*137+Math.sin(t*5+i)*35)%width,y=(i*239+Math.cos(t*4+i)*28)%height;ctx.beginPath();ctx.fillStyle="rgba(255,255,255,"+(.08+pulse*.12)+")";ctx.arc(x,y,2+(i%4),0,Math.PI*2);ctx.fill();}
        const inset=width*.09;ctx.strokeStyle="rgba(255,255,255,.22)";ctx.lineWidth=2;ctx.strokeRect(inset,height*.16,width-2*inset,height*.68);
        ctx.textAlign="center";ctx.direction="rtl";ctx.fillStyle="#d9c7ff";ctx.font="600 "+Math.round(height*.035)+"px Arial";ctx.fillText("SAM AI TEAM",width/2,height*.27);
        const reveal=Math.min(1,Math.max(0,(t-.08)/.22)), y=height*.47+(1-reveal)*35;
        ctx.globalAlpha=reveal;ctx.fillStyle="#fff";ctx.font="700 "+Math.round(height*.052)+"px Arial";
        const lineH=Math.round(height*.075);
        lines.forEach((line,i)=>ctx.fillText(line,width/2,y+(i-(lines.length-1)/2)*lineH,width*.76));
        ctx.globalAlpha=1;ctx.fillStyle="rgba(255,255,255,.78)";ctx.font="500 "+Math.round(height*.023)+"px Arial";ctx.fillText("فكرة تتحول إلى مشهد",width/2,height*.74);
        const caption=lines[Math.min(lines.length-1,Math.floor(t*lines.length))]||"";
        ctx.font="700 "+Math.round(height*.034)+"px Arial";
        const captionWidth=Math.min(width*.82,ctx.measureText(caption).width+48);
        ctx.fillStyle="rgba(0,0,0,.62)";ctx.fillRect((width-captionWidth)/2,height*.875,captionWidth,height*.07);
        ctx.fillStyle="#fff";ctx.textAlign="center";ctx.fillText(caption,width/2,height*.922,captionWidth-24);
        ctx.fillStyle="rgba(255,255,255,.2)";ctx.fillRect(inset,height*.84,width-2*inset,8);ctx.fillStyle="#d9b4ff";ctx.fillRect(inset,height*.84,(width-2*inset)*t,8);
      };
      draw(0);
      recorder.start(250);
      const frame=now=>{const elapsed=now-start;draw(elapsed);if(elapsed<total&&recorder.state==="recording")requestAnimationFrame(frame);else if(recorder.state!=="inactive")recorder.stop();};
      requestAnimationFrame(frame);
    });
  }
  document.addEventListener("click",async event=>{
    const button=event.target.closest("#createSimpleAnimationBtn");if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    const prompt=$("prompt")?.value?.trim()||"", result=$("previewResult");
    if(!prompt){if(result){result.hidden=false;result.textContent="اكتب وصف الفيديو أولاً."; }return;}
    const duration=Math.max(3,Math.min(30,Number($("durationSeconds")?.value||8)));
    const ratio=$("aspectRatio")?.value||"16:9";
    const original=button.innerHTML;button.disabled=true;button.textContent="جارٍ إنشاء الرسوم المتحركة…";
    if(result){result.hidden=false;result.textContent="يجري إنشاء رسوم متحركة نصية محلياً مع ترجمة مرئية وموسيقى أصلية بسيطة. هذا ليس توليد مشاهد واقعية بالذكاء الاصطناعي.";}
    try{
      const {blob,mime}=await renderVideo({prompt,duration,ratio});
      const ext=mime.includes("mp4")?"mp4":"webm";
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");link.href=url;link.download="sam-ai-video-"+Date.now()+"."+ext;link.textContent="تنزيل الفيديو "+ext.toUpperCase();
      const preview=document.createElement("video");preview.controls=true;preview.playsInline=true;preview.preload="metadata";preview.setAttribute("webkit-playsinline","");preview.src=url;preview.style.cssText="display:block;width:100%;max-width:720px;aspect-ratio:"+ratio.replace(":"," / ")+";object-fit:contain;margin:14px auto;border-radius:14px;background:#080812";
      preview.onerror=()=>{if(result){const msg=document.createElement("p");msg.textContent="تم إنشاء الملف، لكن معاينته غير مدعومة في هذا المتصفح. استخدم زر التنزيل وافتحه من تطبيق الملفات.";result.appendChild(msg);}};
      if(result){result.replaceChildren(document.createTextNode("اكتمل إنشاء الفيديو. "),link,preview);result.hidden=false;}
      preview.load();
      window.showToast?.("اكتملت الرسوم المتحركة — "+ext.toUpperCase());
    }catch(error){if(result){result.textContent=error.message||"تعذر إنشاء الفيديو المحلي.";result.hidden=false;}else alert(error.message);}
    finally{button.disabled=false;button.innerHTML=original;}
  },true);
  window.SAMLocalVideo={renderVideo};
})();