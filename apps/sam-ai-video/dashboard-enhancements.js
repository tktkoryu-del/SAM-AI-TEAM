(() => {
  const page = document.body.dataset.page;
  if (page !== "dashboard") return;

  const tokenKey = "sam_ai_access_token";
  const status = document.getElementById("accountStatus");
  const target = document.getElementById("accountDetails");
  const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));

  async function load() {
    const token = sessionStorage.getItem(tokenKey);
    if (!token || !window.SAMAuth || !target) return;
    try {
      const [projects, assets, account] = await Promise.all([
        window.SAMAuth.api("/api/projects", token),
        window.SAMAuth.api("/api/assets", token),
        window.SAMAuth.api("/api/me", token)
      ]);
      const projectItems = Array.isArray(projects.projects) ? projects.projects : [];
      const assetItems = Array.isArray(assets.assets) ? assets.assets : [];
      const videoCount = assetItems.filter(item => String(item.mime_type || "").startsWith("video/")).length;
      const imageCount = assetItems.filter(item => String(item.mime_type || "").startsWith("image/")).length;

      const availableCredits = Number(account?.wallet?.availableCredits || 0);
      const stats = document.createElement("section");
      stats.className = "portal-grid";
      stats.setAttribute("aria-label", "ملخص مساحة العمل");
      stats.innerHTML = [
        ["رصيد SAM المتاح", availableCredits, "نقاط متاحة في حسابك"],
        ["المشاريع السحابية", projectItems.length, "مشاريع محفوظة في حسابك"],
        ["الفيديوهات الخاصة", videoCount, "ملفات فيديو محفوظة بشكل خاص"],
        ["الصور الخاصة", imageCount, "صور مرجعية محفوظة بشكل خاص"]
      ].map(([label, value, detail]) =>
        "<article class='portal-card'><h3>" + escape(label) + "</h3><p class='dashboard-stat'>" +
        escape(value) + "</p><small>" + escape(detail) + "</small></article>"
      ).join("");

      const recent = document.createElement("section");
      recent.className = "portal-card";
      recent.innerHTML = "<h3>آخر مشاريعك</h3>";
      if (projectItems.length) {
        const list = document.createElement("div");
        list.className = "dashboard-recent-list";
        projectItems.slice(0, 5).forEach(project => {
          const item = document.createElement("article");
          item.className = "dashboard-recent-item";
          const title = document.createElement("strong");
          title.textContent = project.title || "مشروع بدون عنوان";
          const prompt = document.createElement("p");
          prompt.textContent = project.prompt || "";
          const meta = document.createElement("small");
          meta.textContent = [project.aspect_ratio, project.duration_seconds ? project.duration_seconds + " ثوانٍ" : ""].filter(Boolean).join(" · ");
          item.append(title, prompt, meta);
          list.appendChild(item);
        });
        recent.appendChild(list);
      } else {
        const empty = document.createElement("p");
        empty.textContent = "لم تحفظ مشاريع سحابية بعد. ابدأ مشروعك الأول من الاستوديو.";
        recent.appendChild(empty);
      }
      const links = document.createElement("div");
      links.className = "portal-actions";
      links.innerHTML = "<a class='primary' href='./projects.html'>إدارة المشاريع</a><a href='./index.html#studio'>إنشاء فيديو</a>";
      recent.appendChild(links);
      target.replaceChildren(stats, recent);
      const localCount = (() => {
        try {
          const rows = JSON.parse(localStorage.getItem("sam-ai-video.projects.v1") || "[]");
          return Array.isArray(rows) ? rows.length : 0;
        } catch { return 0; }
      })();
      const local = document.getElementById("dashboardProjectCount");
      if (local) local.textContent = String(localCount);
      if (status) status.textContent = "تم تحديث ملخص حسابك ومشاريعك وملفاتك الخاصة.";
    } catch (error) {
      if (status && error.message !== "authentication_required") {
        status.textContent = "تعذر تحميل ملخص مساحة العمل. بيانات الحساب الأساسية ما زالت متاحة.";
      }
    }
  }

  window.addEventListener("sam:account-ready", () => { void load(); }, { once: true });
})();
