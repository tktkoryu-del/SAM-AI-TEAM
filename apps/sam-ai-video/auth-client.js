(() => {
  "use strict";
  const page = document.body.dataset.page;
  const tokenKey = "sam_ai_access_token";
  const token = () => sessionStorage.getItem(tokenKey);
  let supabaseClient = null;
  const api = async (path, accessToken, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    if (accessToken) headers.Authorization = "Bearer " + accessToken;
    const response = await fetch(path, { ...options, headers, cache: "no-store" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "request_failed");
    return body;
  };
  const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const storeSession = session => {
    if (session?.access_token) sessionStorage.setItem(tokenKey, session.access_token);
    else sessionStorage.removeItem(tokenKey);
  };
  window.SAMAuth = {
    getAccessToken: async () => {
      if (supabaseClient) {
        const { data } = await supabaseClient.auth.getSession();
        if (data.session?.access_token) storeSession(data.session);
      }
      return token();
    },
    api,
    uploadAsset: async file => {
      const accessToken = token();
      if (!accessToken) throw new Error("authentication_required");
      if (!file || file.size > 8*1024*1024 || !["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("unsupported_file");
      const data = await new Promise((resolve,reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = reject; reader.readAsDataURL(file);
      });
      return api("/api/assets/upload", accessToken, { method:"POST", body:JSON.stringify({contentType:file.type,data}) });
    },
    assetUrl: id => "/api/assets/download?id=" + encodeURIComponent(id)
  };

  async function boot() {
    const status = document.getElementById("accountStatus");
    const configResponse = await fetch("/api/config", {cache:"no-store"});
    if (!configResponse.ok) throw new Error("config_unavailable");
    const config = await configResponse.json();
    const authReady = config.authConfigured === true;
    if (config.authMode === "supabase" && config.supabaseUrl && config.supabaseAnonKey && !window.supabase?.createClient) {
      await new Promise((resolve,reject) => {
        const script=document.createElement("script");
        script.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
        script.onload=resolve; script.onerror=()=>reject(new Error("supabase_sdk_load_failed"));
        document.head.appendChild(script);
      });
    }
    if (config.authMode === "supabase" && config.supabaseUrl && config.supabaseAnonKey && window.supabase?.createClient) {
      supabaseClient = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:"pkce" }
      });
      supabaseClient.auth.onAuthStateChange((_event, session) => { storeSession(session); });
      const { data } = await supabaseClient.auth.getSession();
      if (data.session) storeSession(data.session);
    }

    if (page === "login") {
      const form = document.getElementById("authForm");
      const msg = document.getElementById("authMessage");
      const google = document.getElementById("googleLogin");
      const next = new URLSearchParams(location.search).get("next");
      const destination = next === "studio.html" ? "./studio.html" : "./dashboard.html";
      if (!authReady && status) status.textContent = "خدمة الحسابات غير مهيأة على الخادم. يلزم إعداد مفاتيح المصادقة أولاً.";
      if (token()) { location.replace(destination); return; }

      google?.addEventListener("click", async () => {
        if (!supabaseClient) {
          if (msg) msg.textContent = "تسجيل Google يحتاج تفعيل Supabase Auth وإضافة Google OAuth من إعدادات المشروع.";
          return;
        }
        google.disabled = true;
        if (msg) msg.textContent = "جارٍ تحويلك إلى Google لتأكيد هويتك بأمان…";
        try {
          const { error } = await supabaseClient.auth.signInWithOAuth({
            provider:"google",
            options:{ redirectTo: location.origin + "/login.html" + (next ? "?next=" + encodeURIComponent(next) : "") }
          });
          if (error) throw error;
        } catch (error) {
          if (msg) msg.textContent = "تعذر بدء تسجيل Google: " + (error?.message || "oauth_error");
          google.disabled = false;
        }
      });

      if (form) {
        const action = form.elements.action;
        const password = form.elements.password;
        if (action) action.innerHTML = '<option value="signin">تسجيل الدخول</option><option value="signup">إنشاء حساب جديد</option>';
        if (password) { password.minLength = 10; password.autocomplete = "current-password"; }
        form.addEventListener("submit", async event => {
          event.preventDefault();
          if (!authReady) { if (msg) msg.textContent = "تسجيل الدخول غير متاح حالياً؛ إعدادات المصادقة ناقصة."; return; }
          const email = form.elements.email.value.trim();
          const pass = form.elements.password.value;
          const mode = form.elements.action.value;
          if (pass.length < 10) { msg.textContent = "كلمة المرور يجب أن تكون 10 أحرف على الأقل."; return; }
          const submit = form.querySelector('[type="submit"]'); if (submit) submit.disabled = true;
          if (msg) msg.textContent = "جارٍ التحقق وإنشاء الجلسة…";
          try {
            let session;
            if (supabaseClient) {
              const result = mode === "signup"
                ? await supabaseClient.auth.signUp({email,password:pass})
                : await supabaseClient.auth.signInWithPassword({email,password:pass});
              if (result.error) throw result.error;
              session = result.data.session;
              if (!session) {
                if (msg) msg.textContent = "تم إنشاء الحساب. تحقق من بريدك الإلكتروني ثم سجّل الدخول.";
                return;
              }
              storeSession(session);
            } else {
              const result = await api(mode === "signup" ? "/api/auth/register" : "/api/auth/login", null, {method:"POST",body:JSON.stringify({email,password:pass})});
              sessionStorage.setItem(tokenKey,result.accessToken);
            }
            if (msg) msg.textContent = "تم تسجيل الدخول بنجاح.";
            location.replace(destination);
          } catch (error) {
            const messages = {
              email_already_registered:"هذا البريد مسجل مسبقاً. سجّل الدخول بدلاً من إنشاء حساب.",
              invalid_credentials:"البريد أو كلمة المرور غير صحيحة.",
              weak_password:"اختر كلمة مرور من 10 أحرف على الأقل.",
              invalid_email:"تحقق من كتابة البريد الإلكتروني.",
              too_many_attempts:"محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة.",
              email_not_confirmed:"تحقق من بريدك الإلكتروني قبل تسجيل الدخول."
            };
            if (msg) msg.textContent = messages[error.message] || error.message || "تعذر إتمام العملية. حاول لاحقاً.";
          } finally { if (submit) submit.disabled = false; }
        });
      }
      if (status && authReady) status.textContent = supabaseClient
        ? "الدخول الآمن متاح بالبريد أو بحساب Google."
        : "الدخول بالبريد وكلمة المرور متاح. فعّل Google OAuth من إعدادات المصادقة لإظهار تسجيل Google.";
      return;
    }

    const accessToken = await window.SAMAuth.getAccessToken();
    if (!accessToken) { if (status) status.textContent = "سجّل الدخول للوصول إلى بيانات حسابك."; return; }
    try {
      const me = await api("/api/auth/me", accessToken);
      if (status) status.textContent = "تم تسجيل الدخول: " + me.user.email + (me.emailVerified ? "" : " — البريد غير متحقق منه");
      if (page === "dashboard") {
        const data = await api("/api/me", accessToken);
        const target = document.getElementById("accountDetails");
        if (target) target.innerHTML = "<article class='portal-card'><p>البريد: "+escapeHtml(data.user.email)+"</p><p>الرصيد المتاح: "+escapeHtml(data.wallet.availableCredits)+"</p><p>الرصيد المحجوز: "+escapeHtml(data.wallet.reservedCredits)+"</p></article>";
        const wallet = await api("/api/wallet", accessToken);
        if (target && wallet.entries?.length) target.innerHTML += "<article class='portal-card'><h3>آخر حركات الرصيد</h3>"+wallet.entries.map(e=>"<p>"+escapeHtml(e.type)+" · "+escapeHtml(e.amount)+" · "+escapeHtml(e.createdAt)+"</p>").join("")+"</article>";
      }
      if (page === "projects") {
        const result = await api("/api/projects", accessToken);
        const host = document.getElementById("savedProjects");
        if (host) {
          host.innerHTML = result.projects.length ? result.projects.map(p=>"<article class='portal-card' data-cloud-id='"+escapeHtml(p.id)+"'><h3>"+escapeHtml(p.title)+"</h3><p class='cloud-prompt'>"+escapeHtml(p.prompt)+"</p><small>"+escapeHtml(p.aspect_ratio)+" · "+escapeHtml(p.duration_seconds)+" ثوانٍ</small><div class='portal-actions'><button type='button' data-edit>تعديل</button><button type='button' data-delete>حذف</button></div></article>").join("") : "<p class='portal-note'>لا توجد مشاريع محفوظة في حسابك بعد.</p>";
          host.querySelectorAll("[data-cloud-id]").forEach(article => {
            const id = article.dataset.cloudId;
            article.querySelector("[data-delete]").addEventListener("click", async () => { if(!confirm("حذف هذا المشروع؟"))return; try{await api("/api/projects/"+id,accessToken,{method:"DELETE"});article.remove();}catch{alert("تعذر حذف المشروع.");} });
            article.querySelector("[data-edit]").addEventListener("click", async () => { const nextPrompt=prompt("عدّل وصف المشروع:",article.querySelector(".cloud-prompt").textContent);if(nextPrompt===null)return;if(!nextPrompt.trim()||nextPrompt.trim().length>2000){alert("الوصف مطلوب وبحد أقصى 2000 حرف.");return;}try{const r=await api("/api/projects/"+id,accessToken,{method:"PATCH",body:JSON.stringify({prompt:nextPrompt})});article.querySelector(".cloud-prompt").textContent=r.project.prompt;article.querySelector("h3").textContent=r.project.title;}catch{alert("تعذر تحديث المشروع.");} });
          });
        }
        const form = document.getElementById("createCloudProject");
        form?.addEventListener("submit", async event => { event.preventDefault(); try{await api("/api/projects",accessToken,{method:"POST",body:JSON.stringify({title:form.elements.title.value,prompt:form.elements.prompt.value,aspectRatio:"16:9",durationSeconds:5})});location.reload();}catch{alert("تعذر حفظ المشروع.");} });
      }
    } catch {
      sessionStorage.removeItem(tokenKey);
      if (status) status.textContent = "انتهت الجلسة أو لم تعد صالحة. سجّل الدخول مجدداً.";
    }
    window.dispatchEvent(new CustomEvent("sam:account-ready"));
    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      if (supabaseClient) await supabaseClient.auth.signOut();
      sessionStorage.removeItem(tokenKey); location.href = "./login.html";
    });
  }
  document.addEventListener("DOMContentLoaded", () => boot().catch(() => {
    const status = document.getElementById("accountStatus");
    if (status) status.textContent = "تعذر تحميل الحساب حالياً. تحقق من اتصال الخدمة ثم أعد المحاولة.";
  }));
})();