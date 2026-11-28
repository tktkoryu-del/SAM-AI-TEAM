(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const wrap = (ctx, text, maxWidth) => {
    const words = String(text || "").trim().split(/\\s+/);
    const lines = []; let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines.slice(0, 5);
  };
  function loadReferenceImage(file) {
    if (!file) return Promise.resolve(null);
    if (!/^image\\/(png|jpeg|webp)$/.test(file.type)) return Promise.reject(new Error("الصورة المرجعية يجب أن تكون PNG أو JPG أو WebP."));
    if (file.size > 12 * 1024 * 1024) return Promise.reject(new Error("حجم الصورة أكبر من 12 ميغابايت."));
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(file);
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("تعذر قراءة الصورة المرجعية.")); };
      image.src = url;
    });
  }
  function renderVideo({ prompt, duration, ratio, image }) {
    return new Promise((resolve, reject) => {
      if (!HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) {
        reject(new Error("متصفحك لا يدعم تصدير الفيديو المحلي. افتح الموقع بمتصفح Chrome أو Edge حديث."));
        return;
      }
      const [rw, rh] = ratio.split(":").map(Number);
      const width = rw > rh ? 1280 : rw === rh ? 900 : 720;
      const height = Math.round(width * rh / rw);
      const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("تعذر تشغيل مساحة رسم الفيديو على هذا الجهاز.")); return; }
      const streamVideo = canvas.captureStream(30);
      let audioContext = null, oscillators = [];
      try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const destination = audioContext.createMediaStreamDestination();
        const master = audioContext.createGain(); master.gain.value = 0.022; master.connect(destination);
        [130.81, 164.81, 196, 261.63].forEach((frequency, index) => {
          const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
          oscillator.type = index === 0 ? "sine" : "triangle";
          oscillator.frequency.value = frequency;
          gain.gain.value = index === 0 ? 0.2 : 0.08;
          oscillator.connect(gain); gain.connect(master); oscillator.start(); oscillators.push(oscillator);
        });
        destination.stream.getAudioTracks().forEach(track => streamVideo.addTrack(track));
      } catch {}
      const candidates = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
      const mime = candidates.find(type => { try { return MediaRecorder.isTypeSupported(type); } catch { return false; } });
      if (!mime) { streamVideo.getTracks().forEach(track => track.stop()); reject(new Error("هذا المتصفح لا يدعم تصدير MP4 أو WebM. جرّب Chrome أو Edge حديثاً.")); return; }
      let recorder;
      try { recorder = new MediaRecorder(streamVideo, { mimeType: mime, videoBitsPerSecond: 5000000 }); }
      catch (error) { streamVideo.getTracks().forEach(track => track.stop()); reject(new Error("تعذر بدء تسجيل الفيديو: " + error.message)); return; }
      const chunks = []; let stopped = false;
      const cleanup = () => {
        if (stopped) return; stopped = true;
        streamVideo.getTracks().forEach(track => track.stop());
        oscillators.forEach(oscillator => { try { oscillator.stop(); } catch {} });
        audioContext?.close().catch(() => {});
      };
      recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      recorder.onerror = () => { cleanup(); reject(new Error("حدث خطأ أثناء تسجيل الفيديو المحلي.")); };
      recorder.onstop = () => {
        cleanup();
        const blob = new Blob(chunks, { type: recorder.mimeType || mime });
        if (!blob.size) { reject(new Error("انتهى التسجيل لكن الملف فارغ. أعد المحاولة.")); return; }
        resolve({ blob, mime: recorder.mimeType || mime });
      };
      const lines = wrap(ctx, prompt, width * 0.76);
      const start = performance.now(), total = Math.max(5, Math.min(30, Number(duration) || 8)) * 1000;
      const draw = elapsed => {
        const t = Math.min(1, elapsed / total), pulse = (Math.sin(t * Math.PI * 8) + 1) / 2;
        if (image) {
          const scale = Math.max(width / image.width, height / image.height) * (1.04 + t * 0.13);
          const sw = image.width * scale, sh = image.height * scale;
          const driftX = (sw - width) * (0.35 + 0.3 * t), driftY = (sh - height) * (0.45 - 0.2 * t);
          ctx.drawImage(image, (width - sw) / 2 - driftX, (height - sh) / 2 - driftY, sw, sh);
          ctx.fillStyle = "rgba(5,7,22,.58)"; ctx.fillRect(0, 0, width, height);
          const shade = ctx.createLinearGradient(0, height * 0.25, 0, height);
          shade.addColorStop(0, "rgba(5,7,22,0)"); shade.addColorStop(1, "rgba(5,7,22,.88)");
          ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
        } else {
          const gradient = ctx.createLinearGradient(0, 0, width, height);
          gradient.addColorStop(0, "#090b24"); gradient.addColorStop(.52, "#20245a"); gradient.addColorStop(1, "#6b287e");
          ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
          for (let i = 0; i < 38; i++) {
            const x = (i * 137 + Math.sin(t * 5 + i) * 45 + width) % width;
            const y = (i * 239 + Math.cos(t * 4 + i) * 35 + height) % height;
            ctx.beginPath(); ctx.fillStyle = "rgba(255,255,255," + (.08 + pulse * .12) + ")";
            ctx.arc(x, y, 2 + (i % 5), 0, Math.PI * 2); ctx.fill();
          }
        }
        const inset = width * .08;
        ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
        ctx.strokeRect(inset, height * .12, width - 2 * inset, height * .76);
        ctx.textAlign = "center"; ctx.direction = "rtl"; ctx.fillStyle = "#e5d6ff";
        ctx.font = "600 " + Math.round(height * .034) + "px Arial";
        ctx.fillText("SAM AI TEAM", width / 2, height * .22);
        const reveal = Math.min(1, Math.max(0, (t - .06) / .2));
        ctx.globalAlpha = reveal; ctx.fillStyle = "#fff";
        ctx.font = "700 " + Math.round(height * .052) + "px Arial";
        const lineHeight = Math.round(height * .075);
        lines.forEach((line, index) => ctx.fillText(line, width / 2, height * .53 + (index - (lines.length - 1) / 2) * lineHeight, width * .8));
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(255,255,255,.86)"; ctx.font = "500 " + Math.round(height * .024) + "px Arial";
        ctx.fillText(image ? "مشهد متحرك من صورتك" : "فكرة تتحول إلى مشهد", width / 2, height * .76);
        const caption = lines[Math.min(lines.length - 1, Math.floor(t * lines.length))] || "";
        ctx.font = "700 " + Math.round(height * .032) + "px Arial";
        const captionWidth = Math.min(width * .84, ctx.measureText(caption).width + 54);
        ctx.fillStyle = "rgba(0,0,0,.68)"; ctx.fillRect((width - captionWidth) / 2, height * .84, captionWidth, height * .075);
        ctx.fillStyle = "#fff"; ctx.fillText(caption, width / 2, height * .89, captionWidth - 24);
        ctx.fillStyle = "rgba(255,255,255,.24)"; ctx.fillRect(inset, height * .96, width - 2 * inset, 7);
        ctx.fillStyle = "#d9b4ff"; ctx.fillRect(inset, height * .96, (width - 2 * inset) * t, 7);
      };
      draw(0); recorder.start(250);
      const frame = now => {
        const elapsed = now - start; draw(elapsed);
        if (elapsed < total && recorder.state === "recording") requestAnimationFrame(frame);
        else if (recorder.state !== "inactive") recorder.stop();
      };
      requestAnimationFrame(frame);
    });
  }
  document.addEventListener("click", async event => {
    const button = event.target.closest("#createSimpleAnimationBtn"); if (!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const prompt = $("prompt")?.value?.trim() || "", result = $("previewResult");
    if (!prompt) { if (result) { result.hidden = false; result.textContent = "اكتب وصف الفيديو أولاً."; } return; }
    const duration = Math.max(5, Math.min(30, Number($("durationSeconds")?.value || 8)));
    const ratio = $("aspectRatio")?.value || "16:9";
    const original = button.innerHTML; button.disabled = true; button.textContent = "جارٍ تجهيز الفيديو محلياً…";
    if (result) { result.hidden = false; result.textContent = "إنشاء محلي مجاني من دون API أو رصيد. عند إضافة صورة مرجعية سيتم تحريكها بحركة سينمائية؛ هذا ليس توليد مشاهد واقعية بالذكاء الاصطناعي."; }
    try {
      const file = $("imageInput")?.files?.[0] || null;
      const image = await loadReferenceImage(file);
      const { blob, mime } = await renderVideo({ prompt, duration, ratio, image });
      const extension = mime.includes("mp4") ? "mp4" : "webm";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a"); link.href = url; link.download = "sam-ai-video-" + Date.now() + "." + extension;
      link.textContent = "تنزيل الفيديو " + extension.toUpperCase(); link.style.cssText = "display:inline-block;padding:12px 18px;margin:12px;border-radius:10px;background:#7555df;color:white;font-weight:700";
      const preview = document.createElement("video"); preview.controls = true; preview.playsInline = true; preview.preload = "metadata";
      preview.src = url; preview.style.cssText = "display:block;width:100%;max-width:720px;aspect-ratio:" + ratio.replace(":", " / ") + ";object-fit:contain;margin:14px auto;border-radius:14px;background:#080812";
      if (result) { result.replaceChildren(document.createTextNode("اكتمل إنشاء الفيديو محلياً. "), link, preview); result.hidden = false; }
      preview.load(); window.showToast?.("اكتمل الفيديو المحلي — " + extension.toUpperCase());
    } catch (error) {
      if (result) { result.textContent = error.message || "تعذر إنشاء الفيديو المحلي."; result.hidden = false; }
      else alert(error.message);
    } finally { button.disabled = false; button.innerHTML = original; }
  }, true);
  window.SAMLocalVideo = { renderVideo };
})();