(() => {
  if (document.body.dataset.page !== "gallery") return;
  const tokenKey = "sam_ai_access_token";
  const host = document.querySelector(".portal-main");
  if (!host) return;
  const section = document.createElement("section");
  section.className = "gallery-library";
  section.innerHTML = "<div class='portal-kicker'>YOUR PRIVATE LIBRARY</div><h2>مكتبة ملفاتك الخاصة</h2><p class='portal-lead'>هذه الملفات تظهر لك وحدك بعد تسجيل الدخول. لا يتم نشرها في معرض عام.</p><p class='portal-note' id='galleryStatus' role='status'>جارٍ تحميل مكتبتك…</p><div class='gallery-assets' id='galleryAssets'></div>";
  host.appendChild(section);
  const status = section.querySelector("#galleryStatus");
  const grid = section.querySelector("#galleryAssets");
  const revoke = [];
  const cleanup = () => revoke.forEach(URL.revokeObjectURL);
  window.addEventListener("pagehide", cleanup);
  const empty = text => { const p=document.createElement("p");p.className="portal-note";p.textContent=text;grid.replaceChildren(p); };
  async function load() {
    const token = sessionStorage.getItem(tokenKey);
    if (!token || !window.SAMAuth) { status.textContent="سجّل الدخول لعرض ملفاتك الخاصة."; empty("بعد تسجيل الدخول ستظهر هنا الفيديوهات والصور المحفوظة في حسابك."); return; }
    try {
      const result = await window.SAMAuth.api("/api/assets", token);
      const assets = Array.isArray(result.assets) ? result.assets : [];
      if (!assets.length) { status.textContent="مكتبتك جاهزة."; empty("لا توجد ملفات محفوظة بعد. أنشئ فيديو أو ارفع صورة مرجعية من الاستوديو."); return; }
      const supported = assets.filter(a => /^video\//.test(a.mime_type) || /^image\//.test(a.mime_type));
      if (!supported.length) { status.textContent="لا توجد ملفات قابلة للمعاينة."; empty("لا توجد فيديوهات أو صور في مكتبتك حالياً."); return; }
      status.textContent="تم العثور على "+supported.length+" ملف خاص.";
      for (const asset of supported) {
        const card=document.createElement("article");card.className="gallery-asset";
        const media=document.createElement(asset.mime_type.startsWith("video/")?"video":"img");
        media.controls=asset.mime_type.startsWith("video/");
        media.preload="metadata";
        if(media.tagName==="IMG")media.alt="صورة محفوظة في مكتبتك الخاصة";
        const info=document.createElement("div");info.className="gallery-asset-info";
        const name=document.createElement("strong");name.textContent=asset.mime_type.startsWith("video/")?"فيديو محفوظ":"صورة محفوظة";
        const meta=document.createElement("small");meta.textContent=(asset.mime_type||"ملف")+" · "+(Number(asset.byte_size||0)/1024/1024).toFixed(2)+" MB";
        const download=document.createElement("a");download.textContent="تنزيل الملف";download.className="button";download.href="#";
        download.addEventListener("click",event=>{event.preventDefault();const a=document.createElement("a");a.href=media.src;a.download="sam-ai-"+asset.id+(asset.mime_type.startsWith("video/")?".mp4":".image");a.click();});
        info.append(name,meta,download);card.append(media,info);grid.append(card);
        try {
          const response=await fetch(window.SAMAuth.assetUrl(asset.id),{headers:{Authorization:"Bearer "+token},cache:"no-store"});
          if(!response.ok)throw new Error("asset_unavailable");
          const url=URL.createObjectURL(await response.blob());revoke.push(url);media.src=url;
        } catch {
          const unavailable=document.createElement("small");unavailable.textContent="تعذرت معاينة هذا الملف حالياً.";info.append(unavailable);
          download.remove();
        }
      }
    } catch(error) {
      status.textContent=error.message==="authentication_required"?"سجّل الدخول لعرض مكتبتك.":"تعذر تحميل المكتبة حالياً.";
      empty("تحقق من اتصالك ثم أعد تحميل الصفحة.");
    }
  }
  document.addEventListener("DOMContentLoaded",()=>void load());
})();
