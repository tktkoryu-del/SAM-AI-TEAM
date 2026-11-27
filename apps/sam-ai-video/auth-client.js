(() => {
  const page = document.body.dataset.page;
  const api = async (path, token, options = {}) => {
    const response = await fetch(path, { ...options, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(options.headers || {}) } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "request_failed");
    return body;
  };
  const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  window.SAMAuth = {
    getAccessToken: async () => {
      const config = await fetch("/api/config", { cache: "no-store" }).then(r => r.json());
      if (!config?.authConfigured || !window.supabase?.createClient) return null;
      const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
      const { data } = await client.auth.getSession();
      return data.session?.access_token || null;
    },
    api
  };
  async function boot() {
    const status = document.getElementById("accountStatus");
    const config = await fetch("/api/config", { cache: "no-store" }).then(r => r.json()).catch(() => null);
    if (!config?.authConfigured) {
      if (status) status.textContent = "تسجيل الدخول غير مهيأ بعد: يلزم إعداد Supabase URL وAnon Key على الخادم.";
      return;
    }
    if (!window.supabase?.createClient) {
      if (status) status.textContent = "تعذر تحميل مكتبة تسجيل الدخول. تحقق من اتصال الإنترنت.";
      return;
    }
    const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    const form = document.getElementById("authForm");
    const message = document.getElementById("authMessage");
    const show = value => { if (message) message.textContent = value; };
    if (form) form.addEventListener("submit", async event => {
      event.preventDefault();
      const email = form.elements.email.value.trim();
      const password = form.elements.password.value;
      const action = form.elements.action.value;
      show("جارٍ تنفيذ الطلب…");
      try {
        const result = action === "signup"
          ? await client.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + "/login.html" } })
          : await client.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        show(action === "signup" ? "تم إنشاء الطلب. افحص بريدك لتأكيد الحساب قبل تسجيل الدخول." : "تم تسجيل الدخول بنجاح.");
        if (action !== "signup") location.href = "./dashboard.html";
      } catch (error) { show(error.message || "تعذر إتمام العملية."); }
    });
    const google = document.getElementById("googleLogin");
    if (google) google.addEventListener("click", async () => {
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/dashboard.html" } });
      if (error) show(error.message);
    });
    const { data: { session } } = await client.auth.getSession();
    if (page === "login" && session) { location.href = "./dashboard.html"; return; }
    if (!session) {
      if (status) status.textContent = "لم يتم تسجيل الدخول. سجّل الدخول لعرض بيانات حسابك ومشاريعك السحابية.";
      return;
    }
    if (status) status.textContent = "تم تسجيل الدخول: " + session.user.email;
    if (page === "dashboard") {
      try {
        const result = await api("/api/me", session.access_token);
        const target = document.getElementById("accountDetails");
        if (target) target.innerHTML = "<p>البريد: " + escapeHtml(result.user.email) + "</p><p>الرصيد المتاح: " + escapeHtml(result.wallet.availableCredits) + "</p><p>الرصيد المحجوز: " + escapeHtml(result.wallet.reservedCredits) + "</p>";
        const wallet = await api("/api/wallet", session.access_token);
        if (target && wallet.entries.length) target.innerHTML += "<section class='portal-card'><h3>آخر حركات الرصيد</h3>" + wallet.entries.map(entry => "<p>" + escapeHtml(entry.type) + " · " + escapeHtml(entry.amount) + " · " + escapeHtml(entry.createdAt) + "</p>").join("") + "</section>";
      } catch (error) { if (status) status.textContent = "تعذر تحميل بيانات الحساب: " + error.message; }
    }
    if (page === "projects") {
      try {
        const result = await api("/api/projects", session.access_token);
        const host = document.getElementById("savedProjects");
        if (host) {
          const cards = result.projects.length ? result.projects.map(p => "<article class='portal-card' data-cloud-id='" + escapeHtml(p.id) + "'><h3>" + escapeHtml(p.title) + "</h3><p class='cloud-prompt'>" + escapeHtml(p.prompt) + "</p><small>" + escapeHtml(p.aspect_ratio) + " · " + escapeHtml(p.duration_seconds) + " ثوانٍ</small><div class='portal-actions'><button type='button' data-edit>تعديل</button><button type='button' data-delete>حذف</button></div></article>").join("") : "<div class='portal-note'>لا توجد مشاريع سحابية محفوظة في حسابك بعد.</div>";
          host.insertAdjacentHTML("afterbegin", "<section class='cloud-projects'><h2>مشاريعي السحابية</h2><div class='portal-grid'>" + cards + "</div></section>");
          host.querySelectorAll("[data-cloud-id]").forEach(article => {
            const id = article.dataset.cloudId;
            article.querySelector("[data-delete]").addEventListener("click", async () => {
              if (!confirm("حذف هذا المشروع من حسابك؟")) return;
              try { await api("/api/projects/" + id, session.access_token, { method: "DELETE" }); article.remove(); }
              catch (error) { alert(error.message); }
            });
            article.querySelector("[data-edit]").addEventListener("click", async () => {
              const current = article.querySelector(".cloud-prompt").textContent;
              const next = prompt("عدّل وصف المشروع:", current);
              if (next === null) return;
              if (!next.trim() || next.trim().length > 2000) { alert("الوصف مطلوب وبحد أقصى 2000 حرف."); return; }
              try {
                const updated = await api("/api/projects/" + id, session.access_token, { method: "PATCH", body: JSON.stringify({ prompt: next }) });
                article.querySelector(".cloud-prompt").textContent = updated.project.prompt;
                article.querySelector("h3").textContent = updated.project.title;
              } catch (error) { alert(error.message); }
            });
          });
        }
        const create = document.getElementById("createCloudProject");
        if (create) create.addEventListener("submit", async event => {
          event.preventDefault();
          try {
            await api("/api/projects", session.access_token, { method: "POST", body: JSON.stringify({ title: create.elements.title.value, prompt: create.elements.prompt.value, aspectRatio: "16:9", durationSeconds: 5 }) });
            location.reload();
          } catch (error) { alert(error.message); }
        });
      } catch (error) { if (status) status.textContent = "تعذر تحميل المشاريع: " + error.message; }
    }
    const logout = document.getElementById("logoutBtn");
    if (logout) logout.addEventListener("click", async () => { await client.auth.signOut(); location.href = "./login.html"; });
  }
  document.addEventListener("DOMContentLoaded", () => boot().catch(error => {
    const status = document.getElementById("accountStatus");
    if (status) status.textContent = "تعذر تهيئة الحساب: " + error.message;
  }));
})();
