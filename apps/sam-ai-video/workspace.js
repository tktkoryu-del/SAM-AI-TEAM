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
  // Expose the validated local-draft store to the studio save action.
  // Cloud persistence remains separate and must never be described as local storage.
  window.SAMWorkspace = Object.freeze({ saveProject, readProjects });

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
            await window.SAMAuth.api("/api/projects", token, { method: "POST", body: JSON.stringify({ title: project.title, prompt: project.prompt, aspectRatio: project.aspectRatio, durationSeconds: [5,8,10].includes(Number(project.duration)) ? Number(project.duration) : 5, qualityPreset: project.quality || "standard", featureSettings: project.features || {} }) });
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
    const imageMode = document.getElementById("imageModeBtn");
    const imageInput = document.getElementById("imageInput");
    if (imageMode && imageInput) {
      const uploadButton = document.getElementById("uploadAssetBtn");
      const uploadStatus = document.getElementById("assetUploadStatus");
      const preview = document.getElementById("imagePreview");
      const previewImage = document.getElementById("previewImg");
      const fileName = document.getElementById("fileName");
      let previewUrl = null;
      imageMode.addEventListener("click", () => { imageModeSelected = true; imageInput.click(); });
      const textMode = document.querySelectorAll(".ref-tabs button")[3];
      textMode?.addEventListener("click", () => { imageModeSelected = false; });
      imageInput.addEventListener("change", () => {
        const file = imageInput.files?.[0];
        if (!file) { if (uploadButton) uploadButton.disabled = true; if (preview) preview.hidden = true; return; }
        const valid = ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 8 * 1024 * 1024;
        if (!valid) { imageInput.value = ""; if (uploadButton) uploadButton.disabled = true; if (uploadStatus) uploadStatus.textContent = "اختر صورة JPG أو PNG أو WEBP بحجم لا يتجاوز 8MB."; if (preview) preview.hidden = true; return; }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(file);
        if (previewImage) previewImage.src = previewUrl;
        if (fileName) fileName.textContent = file.name + " · " + Math.ceil(file.size / 1024) + " KB";
        if (preview) preview.hidden = false;
        if (uploadButton) uploadButton.disabled = false;
        if (uploadStatus) uploadStatus.textContent = "الصورة جاهزة. اضغط رفع الصورة لحفظها بشكل خاص في حسابك.";
      });
      uploadButton?.addEventListener("click", async () => {
        const file = imageInput.files?.[0];
        if (!file) return;
        uploadButton.disabled = true;
        if (uploadStatus) uploadStatus.textContent = "جارٍ رفع الصورة بشكل خاص…";
        try {
          const token = await window.SAMAuth?.getAccessToken?.();
          if (!token) { if (uploadStatus) uploadStatus.textContent = "سجّل الدخول أولاً لرفع صورة خاصة."; uploadButton.disabled = false; return; }
          const asset = await window.SAMAuth.uploadAsset(file);
          localStorage.setItem("sam-ai-video.reference-asset", asset.assetId);
          if (uploadStatus) uploadStatus.textContent = "تم رفع الصورة وحفظها بشكل خاص في حسابك.";
          uploadButton.textContent = "تم الرفع ✓";
        } catch (error) {
          if (uploadStatus) uploadStatus.textContent = error.message === "unsupported_file" ? "الصورة يجب أن تكون JPG أو PNG أو WEBP وبحجم لا يتجاوز 8MB." : "تعذر رفع الصورة. تحقق من تسجيل الدخول ثم حاول مجدداً.";
          uploadButton.disabled = false;
        }
      });
      document.getElementById("removeImage")?.addEventListener("click", () => {
        imageInput.value = ""; if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = null;
        if (preview) preview.hidden = true; if (uploadButton) { uploadButton.disabled = true; uploadButton.textContent = "رفع الصورة"; }
        if (uploadStatus) uploadStatus.textContent = ""; localStorage.removeItem("sam-ai-video.reference-asset");
      });
    }
    const save = document.getElementById("saveProjectBtn");
    if (save && !document.body.classList.contains("reference-ui")) save.addEventListener("click", () => {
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