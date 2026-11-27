(() => {
  const page = document.body.dataset.page;
  const api = async (path, token, options={}) => {
    const response = await fetch(path, { ...options, headers: { "Content-Type":"application/json", Authorization:"Bearer "+token, ...(options.headers||{}) } });
    const body = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(body.error || "request_failed");
    return body;
  };
  async function boot() {
    const status = document.getElementById("accountStatus");
    const config = await fetch("/api/config", {cache:"no-store"}).then(r=>r.json()).catch(()=>null);
    if (!config?.authConfigured) {
      if(status) status.textContent="تسجيل الدخول غير مهيأ بعد: يلزم إعداد Supabase URL وAnon Key على الخادم.";
      return;
    }
    if (!window.supabase?.createClient) {
      if(status) status.textContent="تعذر تحميل مكتبة تسجيل الدخول. تحقق من اتصال الإنترنت.";
      return;
    }
    const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
    const form = document.getElementById("authForm");
    const message = document.getElementById("authMessage");
    const show = text => { if(message) message.textContent=text; };
    if(form) form.addEventListener("submit", async event => {
      event.preventDefault();
      const email=form.elements.email.value.trim();
      const password=form.elements.password.value;
      const action=form.elements.action.value;
      show("جارٍ تنفيذ الطلب…");
      try {
        const result = action==="signup"
          ? await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+"/login.html"}})
          : await client.auth.signInWithPassword({email,password});
        if(result.error) throw result.error;
        show(action==="signup" ? "تم إنشاء الطلب. افحص بريدك لتأكيد الحساب قبل تسجيل الدخول." : "تم تسجيل الدخول بنجاح.");
        if(action!=="signup") location.href="./dashboard.html";
      } catch(error) { show(error.message || "تعذر إتمام العملية."); }
    });
    const google=document.getElementById("googleLogin");
    if(google) google.addEventListener("click",async()=>{
      const {error}=await client.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+"/dashboard.html"}});
      if(error) show(error.message);
    });
    const {data:{session}}=await client.auth.getSession();
    if(page==="login" && session) { location.href="./dashboard.html"; return; }
    if(status) status.textContent=session ? "تم تسجيل الدخول: "+session.user.email : "لم يتم تسجيل الدخول.";
    if(page==="dashboard" && session) {
      try {
        const result=await api("/api/me",session.access_token);
        const target=document.getElementById("accountDetails");
        if(target) target.innerHTML="<p>البريد: "+escapeHtml(result.user.email)+"</p><p>الرصيد المتاح: "+escapeHtml(result.wallet.availableCredits)+"</p><p>الرصيد المحجوز: "+escapeHtml(result.wallet.reservedCredits)+"</p>";
      } catch(error) { if(status) status.textContent="تعذر تحميل بيانات الحساب: "+error.message; }
    }
    if(page==="projects" && session) {
      try {
        const result=await api("/api/projects",session.access_token);
        const host=document.getElementById("savedProjects");
        if(host) host.innerHTML=result.projects.length ? result.projects.map(p=>"<article class='portal-card'><h3>"+escapeHtml(p.title)+"</h3><p>"+escapeHtml(p.prompt)+"</p><small>"+escapeHtml(p.aspect_ratio)+" · "+escapeHtml(p.duration_seconds)+" ثوانٍ</small><div class='portal-actions'><button data-delete='"+escapeHtml(p.id)+"'>حذف</button></div></article>").join("") : "<div class='portal-note'>لا توجد مشاريع محفوظة في حسابك بعد.</div>";
        host?.querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",async()=>{if(!confirm("حذف هذا المشروع؟"))return;try{await api("/api/projects/"+button.dataset.delete,session.access_token,{method:"DELETE"});button.closest(".portal-card").remove();}catch(e){alert(e.message)}}));
        const create=document.getElementById("createCloudProject");
        if(create) create.addEventListener("submit",async event=>{event.preventDefault();try{await api("/api/projects",session.access_token,{method:"POST",body:JSON.stringify({title:create.elements.title.value,prompt:create.elements.prompt.value,aspectRatio:"16:9",durationSeconds:5})});location.reload();}catch(e){alert(e.message)}});
      } catch(error) { if(status) status.textContent="تعذر تحميل المشاريع: "+error.message; }
    }
    const logout=document.getElementById("logoutBtn");
    if(logout) logout.addEventListener("click",async()=>{await client.auth.signOut();location.href="./login.html";});
  }
  function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  document.addEventListener("DOMContentLoaded",()=>boot().catch(error=>{const s=document.getElementById("accountStatus");if(s)s.textContent="تعذر تهيئة الحساب: "+error.message;}));
})();
