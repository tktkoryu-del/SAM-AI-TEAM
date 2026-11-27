(() => {
  const STORAGE_KEY = "sam-ai-video.projects.v1";
  const MAX_PROJECTS = 100;
  const readProjects = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(value) ? value.filter(p => p && typeof p.id === "string" && typeof p.prompt === "string") : [];
    } catch { return []; }
  };
  const writeProjects = projects => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects.slice(0, MAX_PROJECTS)));
      return true;
    } catch { return false; }
  };
  const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const saveProject = project => {
    const projects = readProjects();
    const now = new Date().toISOString();
    projects.unshift({ id: makeId(), title: (project.prompt || "مشروع جديد").trim().slice(0, 64), prompt: project.prompt.trim(), aspectRatio: project.aspectRatio || "16:9", duration: project.duration || 5, features: project.features || {}, quality: project.quality || "standard", imageName: project.imageName || "", createdAt: now, updatedAt: now });
    return writeProjects(projects);
  };
  const renderProjects = () => {
    const host = document.getElementById("savedProjects");
    if (!host) return;
    const projects = readProjects();
    const count = document.getElementById("projectCount");
    if (count) count.textContent = String(projects.length);
    if (!projects.length) {
      host.innerHTML = '<div class="portal-note">لا توجد مسودات محفوظة على هذا الجهاز بعد. افتح الاستوديو واحفظ أول فكرة.</div>';
      return;
    }
    host.innerHTML = projects.map(p => '<article class="portal-card saved-project" data-project-id="' + escapeHtml(p.id) + '"><div class="saved-project-top"><span class="portal-status">مسودة محلية</span><small>' + escapeHtml(new Date(p.createdAt).toLocaleString()) + '</small></div><h3>' + escapeHtml(p.title || "مشروع بدون عنوان") + '</h3><p>' + escapeHtml(p.prompt) + '</p><div class="saved-project-meta">' + escapeHtml(p.aspectRatio) + ' · ' + escapeHtml(p.duration) + ' ثوانٍ' + (p.imageName ? ' · ' + escapeHtml(p.imageName) : '') + '</div><div class="portal-actions"><button type="button" data-action="cloud">حفظ في الحساب</button><button type="button" data-action="edit">تعديل الوصف</button><button type="button" data-action="delete">حذف المسودة</button></div></article>').join("");
    host.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => {
      const article = button.closest("[data-project-id]");
      const id = article.dataset.projectId;
      const items = readProjects();
      const project = items.find(p => p.id === id);
      if (!project) return;
      if (button.dataset.action === "cloud") {
        (async () => {
          try {
            const token = await window.SAMAuth?.getAccessToken?.();
            if (!token) { alert("سجّل الدخول أولاً لحفظ المشروع في حسابك."); return; }
            await window.SAMAuth.api("/api/projects", token, { method: "POST", body: JSON.stringify({ title: project.title, prompt: project.prompt, aspectRatio: project.aspectRatio, durationSeconds: [5,8,10,30].includes(Number(project.duration)) ? Number(project.duration) : 5, qualityPreset: project.quality || "standard", featureSettings: project.features || {} }) });
            button.textContent = "تم الحفظ في الحساب";
            button.disabled = true;
          } catch (error) { alert(error.message || "تعذر حفظ المشروع في الحساب."); }
        })();
      } else if (button.dataset.action === "delete") {
        if (!confirm("هل تريد حذف هذه المسودة من هذا الجهاز؟")) return;
        writeProjects(items.filter(p => p.id !== id));
        renderProjects();
      } else {
        const next = prompt("عدّل وصف المشروع:", project.prompt);
        if (next === null) return;
        if (!next.trim() || next.trim().length > 2000) { alert("يجب أن يكون الوصف بين حرف واحد و2000 حرف."); return; }
        project.prompt = next.trim();
        project.title = project.prompt.slice(0, 64);
        project.updatedAt = new Date().toISOString();
        writeProjects(items);
        renderProjects();
      }
    }));
  };
  document.addEventListener("DOMContentLoaded", () => {
    let imageModeSelected = false;
    const generate = document.getElementById("generateBtn");
    if (generate) generate.addEventListener("click", async () => {
      const prompt = document.getElementById("prompt")?.value?.trim() || "";
      const result = document.getElementById("previewResult");
      if (!prompt) { alert("اكتب وصف الفيديو أولاً."); return; }
      try {
        const token = await window.SAMAuth?.getAccessToken?.();
        if (!token) { alert("سجّل الدخول أولاً لإنشاء الفيديو."); location.href = "./login.html"; return; }
        const duration = Number(document.getElementById("durationSeconds")?.value || 5);
        const aspectRatio = document.getElementById("aspectRatio")?.value || "16:9";
        generate.disabled = true;
        const original = generate.textContent;
        generate.textContent = "جارٍ تجهيز الفيديو…";
        if (result) { result.hidden = false; result.textContent = "جارٍ إرسال الطلب إلى محرك الفيديو المجاني…"; }
        try {
          const created = await window.SAMAuth.api("/api/generations", token, { method: "POST", body: JSON.stringify({ prompt, duration, aspectRatio, ...(imageModeSelected ? { imageAssetId: localStorage.getItem("sam-ai-video.reference-asset") || undefined } : {}) }) });
          const jobId = created.job.id;
          if (result) result.textContent = "تم إرسال الطلب. يجري توليد الفيديو…";
          let finished = null;
          for (let attempt = 0; attempt < 30; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 30000));
            const state = await window.SAMAuth.api("/api/generations/" + encodeURIComponent(jobId), token);
            if (state.job.status === "succeeded") { finished = state; break; }
            if (state.job.status === "failed") throw new Error(state.job.failure_code || "generation_failed");
            if (result) result.textContent = "الفيديو قيد التوليد… " + (attempt + 1) + " / 30";
          }
          if (!finished?.job?.output_asset_id) throw new Error("generation_timeout");
          const download = await fetch("/api/assets/download?id=" + encodeURIComponent(finished.job.output_asset_id), { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
          if (!download.ok) throw new Error("download_failed");
          const blob = await download.blob();
          const href = URL.createObjectURL(blob);
          const link = document.createElement("a"); link.href = href; link.download = "sam-ai-video-" + jobId + ".mp4"; link.textContent = "تنزيل الفيديو MP4";
          if (result) { result.replaceChildren(document.createTextNode("اكتمل إنشاء الفيديو بنجاح. "), link); result.hidden = false; }
          localStorage.setItem("sam-ai-video.last-generation", jobId);
        } finally { generate.disabled = false; generate.textContent = original; }
      } catch (error) {
        const messages = { generation_provider_not_configured: "محرك الفيديو المجاني جاهز للربط، لكن مفتاح Agnes المجاني لم يُضف إلى الخادم بعد.", duration_not_supported: "المحرك المجاني يدعم حتى 12 ثانية للمقطع الواحد. اختر 5 أو 8 أو 10 ثوانٍ.", provider_rate_limited: "تم الوصول إلى حد الطلبات المؤقت. انتظر دقيقة ثم حاول مجدداً.", provider_queue_full: "طابور الخدمة المجانية مزدحم حالياً. حاول بعد قليل.", generation_timeout: "تأخر المحرك أكثر من 15 دقيقة. تحقق من مشاريعك لاحقاً.", download_failed: "اكتمل التوليد لكن تعذر تنزيل الملف. حاول تحديث الحالة." };
        if (result) { result.textContent = messages[error.message] || "تعذر إنشاء الفيديو: " + error.message; result.hidden = false; }
      }
    });
    const imageMode = document.getElementById("imageModeBtn");
    const imageInput = document.getElementById("imageInput");
    if (imageMode && imageInput) {
      imageMode.addEventListener("click", () => { imageModeSelected = true; imageInput.click(); });
      const textMode = document.querySelectorAll(".ref-tabs button")[3];
      textMode?.addEventListener("click", () => { imageModeSelected = false; });
      imageInput.addEventListener("change", async () => {
        const file = imageInput.files?.[0];
        if (!file) return;
        try {
          const token = await window.SAMAuth?.getAccessToken?.();
          if (!token) { alert("سجّل الدخول أولاً لرفع صورة خاصة إلى حسابك."); location.href = "./login.html"; return; }
          const asset = await window.SAMAuth.uploadAsset(file);
          localStorage.setItem("sam-ai-video.reference-asset", asset.assetId);
          alert("تم رفع الصورة وحفظها بشكل خاص في حسابك.");
        } catch (error) { alert(error.message === "unsupported_file" ? "الصورة يجب أن تكون JPG أو PNG أو WEBP وبحجم لا يتجاوز 8MB." : "تعذر رفع الصورة. تحقق من تسجيل الدخول ثم حاول مجدداً."); }
      });
    }
    const save = document.getElementById("saveProjectBtn");
    if (save) save.addEventListener("click", () => {
      const promptInput = document.getElementById("prompt");
      const prompt = promptInput ? promptInput.value.trim() : "";
      if (!prompt) { promptInput?.focus(); alert("اكتب وصف المشروع أولاً."); return; }
      const image = document.getElementById("imageInput")?.files?.[0];
      const ok = saveProject({ prompt, imageName: image?.name || "", aspectRatio: document.getElementById("aspectRatio")?.value || "16:9", duration: Number(document.getElementById("durationSeconds")?.value || 5), quality: document.getElementById("qualityPreset")?.value || "standard", features: { lipSync: !!document.getElementById("enableLipSync")?.checked, captions: !!document.getElementById("enableCaptions")?.checked, music: !!document.getElementById("enableMusic")?.checked, effects: !!document.getElementById("enableEffects")?.checked } });
      alert(ok ? "تم حفظ المسودة على هذا الجهاز." : "تعذر الحفظ. قد تكون مساحة تخزين المتصفح ممتلئة.");
    });
    renderProjects();
    const dashboardCount = document.getElementById("dashboardProjectCount");
    if (dashboardCount) dashboardCount.textContent = String(readProjects().length);
  });
})();