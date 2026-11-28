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
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }
    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    if (!copied) throw new Error("تعذر نسخ الوصف تلقائياً. حدّد النص وانسخه يدوياً.");
  }
  document.addEventListener("DOMContentLoaded", () => {
    byId("prepareFlowPrompt")?.addEventListener("click", async () => {
      const status = byId("flowBridgeStatus");
      try {
        await copyText(buildPrompt());
        if (status) status.textContent = "تم تجهيز الوصف ونسخه. افتح Google Flow والصقه في خانة الإنشاء.";
      } catch (error) {
        if (status) status.textContent = error.message || "تعذر تجهيز الوصف.";
      }
    });
    byId("openGoogleFlow")?.addEventListener("click", () => {
      const tab = window.open(FLOW_URL, "_blank");
      if (tab) tab.opener = null;
      const status = byId("flowBridgeStatus");
      if (status) status.textContent = tab ? "فتحنا Google Flow في تبويب جديد. سجّل الدخول بنفسك ثم الصق الوصف الذي جهزته من SAM." : "المتصفح منع فتح التبويب. اسمح بالنوافذ المنبثقة لهذا الموقع ثم اضغط مرة أخرى.";
    });
  });
})();