(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const FLOW_URL = "https://labs.google/fx/en/tools/flow";
  const clean = value => String(value || "").trim().replace(/\s+/g, " ");
  function buildPrompt() {
    const source = clean(byId("prompt")?.value);
    if (!source) throw new Error("اكتب وصف المشهد في خانة وصف الفيديو أولاً.");
    const style = clean(byId("flowStyle")?.value || "cinematic realistic");
    const language = clean(byId("flowLanguage")?.value || "Arabic, clear Modern Standard Arabic");
    const ratio = clean(byId("aspectRatio")?.value || "16:9");
    const duration = clean(byId("durationSeconds")?.value || "8");
    return [
      "Create a " + style + " video.",
      "Scene and action: " + source,
      "Dialogue and language: " + language + ".",
      "Aspect ratio: " + ratio + ".",
      "Target clip duration: " + duration + " seconds.",
      "Visual direction: coherent characters and clothing, natural motion, physically plausible lighting, expressive facial animation, stable camera movement, detailed environment, clean composition.",
      "Audio direction: clear natural Arabic speech when dialogue is requested; synchronize mouth movement with spoken words.",
      "Avoid: subtitles unless requested, watermarks, logos, distorted faces, extra fingers, flicker, abrupt scene changes."
    ].join("\n");
  }
  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(value); return; }
    const field = document.createElement("textarea");
    field.value = value; field.setAttribute("readonly", "");
    field.style.position = "fixed"; field.style.opacity = "0";
    document.body.appendChild(field); field.select();
    const copied = document.execCommand("copy"); field.remove();
    if (!copied) throw new Error("تعذر نسخ الوصف تلقائياً. حدّد النص وانسخه يدوياً.");
  }
  async function fileToBase64(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunk = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunk) {
      binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunk, bytes.length)));
    }
    return btoa(binary);
  }
  document.addEventListener("DOMContentLoaded", () => {
    byId("prepareFlowPrompt")?.addEventListener("click", async () => {
      const status = byId("flowBridgeStatus");
      try { await copyText(buildPrompt()); if (status) status.textContent = "تم تجهيز الوصف ونسخه. افتح Google Flow والصقه في خانة الإنشاء."; }
      catch (error) { if (status) status.textContent = error.message || "تعذر تجهيز الوصف."; }
    });
    const importButton = byId("importFlowVideo");
    const videoInput = byId("flowVideoFile");
    const importStatus = byId("flowImportStatus");
    const videoPreview = byId("flowImportedPreview");
    let localPreviewUrl = null;
    let savedPreviewUrl = null;
    videoInput?.addEventListener("change", () => {
      const file = videoInput.files?.[0];
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
      localPreviewUrl = null;
      if (savedPreviewUrl) URL.revokeObjectURL(savedPreviewUrl);
      savedPreviewUrl = null;
      if (videoPreview) { videoPreview.pause(); videoPreview.removeAttribute("src"); videoPreview.hidden = true; }
      if (!file) return;
      if (file.type !== "video/mp4" || file.size < 1 || file.size > 20 * 1024 * 1024) {
        videoInput.value = "";
        if (importStatus) importStatus.textContent = "اختر ملف MP4 صالحاً لا يتجاوز حجمه 20MB في التخزين المجاني الحالي.";
        return;
      }
      localPreviewUrl = URL.createObjectURL(file);
      if (videoPreview) { videoPreview.src = localPreviewUrl; videoPreview.hidden = false; }
      if (importStatus) importStatus.textContent = "الملف جاهز للرفع: " + file.name + " (" + (file.size / 1024 / 1024).toFixed(1) + "MB).";
    });
    importButton?.addEventListener("click", async () => {
      const file = videoInput?.files?.[0];
      if (!file) { if (importStatus) importStatus.textContent = "اختر ملف MP4 أولاً."; return; }
      if (file.type !== "video/mp4" || file.size < 1 || file.size > 20 * 1024 * 1024) {
        if (importStatus) importStatus.textContent = "الحد الأقصى 20MB وامتداد MP4 فقط في التخزين المجاني الحالي.";
        return;
      }
      const token = await window.SAMAuth?.getAccessToken?.();
      if (!token) { if (importStatus) importStatus.textContent = "سجّل الدخول إلى SAM أولاً لرفع الفيديو بشكل خاص."; return; }
      importButton.disabled = true;
      importButton.textContent = "جارٍ الرفع…";
      try {
        if (importStatus) importStatus.textContent = "1/3 تحويل ملف MP4 إلى صيغة الرفع الآمن…";
        const data = await fileToBase64(file);
        if (importStatus) importStatus.textContent = "2/3 حفظ الفيديو بشكل خاص في قاعدة بيانات SAM…";
        const saved = await window.SAMAuth.api("/api/assets/upload", token, {
          method: "POST", body: JSON.stringify({ contentType: "video/mp4", data })
        });
        if (importStatus) importStatus.textContent = "3/3 التحقق من الملف وفتح المعاينة…";
        const response = await fetch("/api/assets/download?id=" + encodeURIComponent(saved.assetId), {
          headers: { Authorization: "Bearer " + token }, cache: "no-store"
        });
        if (!response.ok) throw new Error("asset_preview_failed");
        const blob = await response.blob();
        if (savedPreviewUrl) URL.revokeObjectURL(savedPreviewUrl);
        savedPreviewUrl = URL.createObjectURL(blob);
        if (videoPreview) { videoPreview.src = savedPreviewUrl; videoPreview.hidden = false; }
        if (importStatus) importStatus.textContent = "تم حفظ الفيديو بشكل خاص في مكتبة حسابك. الحجم: " + (saved.size / 1024 / 1024).toFixed(1) + "MB. معرّف الملف: " + saved.assetId;
        importButton.textContent = "تم الحفظ ✓";
      } catch (error) {
        const messages = {
          private_storage_not_configured: "التخزين الخاص غير مهيأ على الخادم.",
          database_not_configured: "قاعدة البيانات غير متصلة بالخادم.",
          invalid_upload: "تعذر التحقق من صيغة الملف.",
          file_too_large: "الملف أكبر من 20MB.",
          asset_preview_failed: "تم إرسال الملف لكن تعذرت معاينته. تحقق من مكتبة الأصول."
        };
        if (importStatus) importStatus.textContent = messages[error.message] || "تعذر استيراد الفيديو. لم يتم تأكيد الحفظ؛ أعد المحاولة.";
        importButton.disabled = false;
        importButton.textContent = "رفع الفيديو إلى مكتبة SAM الخاصة";
      }
    });
    byId("openGoogleFlow")?.addEventListener("click", () => {
      const status = byId("flowBridgeStatus");
      let prompt;
      try { prompt = buildPrompt(); }
      catch (error) { if (status) status.textContent = error.message; return; }
      const tab = window.open(FLOW_URL, "_blank");
      if (tab) tab.opener = null;
      if (!tab) { if (status) status.textContent = "المتصفح منع فتح التبويب. اسمح بالنوافذ المنبثقة لهذا الموقع ثم اضغط مرة أخرى."; return; }
      copyText(prompt).then(() => {
        if (status) status.textContent = "تم فتح Google Flow ونسخ وصف المشهد. سجّل الدخول بنفسك ثم الصق الوصف في خانة الإنشاء؛ لا تتم مشاركة جلسة Google مع SAM.";
      }).catch(error => {
        if (status) status.textContent = (error.message || "تعذر نسخ الوصف.") + " بقي Google Flow مفتوحاً؛ استخدم زر تجهيز ونسخ الوصف.";
      });
    });
  });
})();
