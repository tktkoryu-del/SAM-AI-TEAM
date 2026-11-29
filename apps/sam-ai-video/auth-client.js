(() => {
  const page=document.body.dataset.page;
  const tokenKey="sam_ai_access_token";
  const token=()=>sessionStorage.getItem(tokenKey);
  let supabaseClient=null;
  const api=async(path,accessToken,options={})=>{
    const headers={...(options.headers||{})};
    if(options.body && !headers["Content-Type"])headers["Content-Type"]="application/json";
    if(accessToken)headers.Authorization="Bearer "+accessToken;
    const response=await fetch(path,{...options,headers,cache:"no-store"});
    const body=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(body.error||"request_failed");
    return body;
  };
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  window.SAMAuth={getAccessToken:async()=>{if(supabaseClient){const {data}=await supabaseClient.auth.getSession();const access=data?.session?.access_token;if(access){sessionStorage.setItem(tokenKey,access);return access;}}return token();},api,uploadAsset:async file=>{const accessToken=token();if(!accessToken)throw new Error("authentication_required");if(!file||file.size>8*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("unsupported_file");const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);});return api("/api/assets/upload",accessToken,{method:"POST",body:JSON.stringify({contentType:file.type,data})});},assetUrl:id=>"/api/assets/download?id="+encodeURIComponent(id)};
  const signOut=async()=>{try{if(supabaseClient)await supabaseClient.auth.signOut();}finally{sessionStorage.removeItem(tokenKey);location.replace("./login.html");}};
  window.SAMAuth.signOut=signOut;
  document.addEventListener("click",event=>{
    const target=event.target instanceof Element?event.target.closest(".ref-logout, #logoutBtn, [data-sam-logout]"):null;
    if(!target)return;
    event.preventDefault();
    void signOut();
  });
  async function boot(){
    const status=document.getElementById("accountStatus");
    const config=await fetch("/api/config",{cache:"no-store"}).then(r=>r.json());
    if(config.authMode==="supabase"&&config.supabaseUrl&&config.supabaseAnonKey&&window.supabase?.createClient){
      supabaseClient=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      const {data}=await supabaseClient.auth.getSession();
      if(data?.session?.access_token){sessionStorage.setItem(tokenKey,data.session.access_token);if(page==="login"){location.replace("./dashboard.html");return;}}
    }
    if(!config.authConfigured){if(status)status.textContent="خدمة الحسابات غير مهيأة على الخادم.";return;}
    if(page==="login"){
      const form=document.getElementById("authForm");
      const msg=document.getElementById("authMessage");
      const providers=[["googleLogin","google"],["appleLogin","apple"]];
      const socialStatus=document.getElementById("socialAuthStatus");
      if(socialStatus)socialStatus.textContent=supabaseClient?"اختر Google أو Apple للمتابعة بأمان.":"تسجيل Google وApple غير مهيأ حالياً؛ يمكنك الدخول أو إنشاء حساب بالبريد الإلكتروني.";
      for(const [buttonId,provider] of providers){
        const button=document.getElementById(buttonId);
        if(!button)continue;
        button.disabled=!supabaseClient;
        if(!supabaseClient){button.title="يلزم ربط Supabase وإعداد مزوّد تسجيل الدخول من لوحة المصادقة.";continue;}
        button.addEventListener("click",async()=>{
          button.disabled=true;
          if(msg)msg.textContent=provider==="google"?"جارٍ تحويلك إلى Google بأمان…":"جارٍ تحويلك إلى Apple بأمان…";
          try{
            const {error}=await supabaseClient.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+"/login.html",queryParams:provider==="google"?{prompt:"select_account"}:undefined}});
            if(error)throw error;
          }catch(error){
            button.disabled=false;
            if(msg)msg.textContent=provider==="google"?"تعذر تسجيل الدخول عبر Google. تحقق من إعداد OAuth وروابط إعادة التوجيه.":"تعذر تسجيل الدخول عبر Apple. تحقق من إعداد Apple OAuth وService ID وReturn URL.";
          }
        });
      }
      const modeButtons=[...document.querySelectorAll("[data-auth-mode]")];
      const submitButton=document.querySelector(".sam-auth-submit");
      const setMode=mode=>{
        if(form?.elements.action)form.elements.action.value=mode;
        modeButtons.forEach(button=>{const active=button.dataset.authMode===mode;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
        if(submitButton)submitButton.textContent=mode==="signup"?"إنشاء حساب جديد":"تسجيل الدخول";
        const password=form?.elements.password;
        if(password)password.autocomplete=mode==="signup"?"new-password":"current-password";
        if(msg)msg.textContent="";
      };
      modeButtons.forEach(button=>button.addEventListener("click",()=>setMode(button.dataset.authMode)));
      document.getElementById("togglePassword")?.addEventListener("click",event=>{
        const password=form?.elements.password;
        if(!password)return;
        const visible=password.type==="password";password.type=visible?"text":"password";
        event.currentTarget.textContent=visible?"إخفاء":"إظهار";
        event.currentTarget.setAttribute("aria-label",visible?"إخفاء كلمة المرور":"إظهار كلمة المرور");
      });
      if(form){
        const action=form.elements.action;
        const password=form.elements.password;
        if(password){password.minLength=10;password.autocomplete="current-password";}
        setMode(action?.value||"signin");
        form.addEventListener("submit",async event=>{
          event.preventDefault();
          const email=form.elements.email.value.trim();
          const pass=form.elements.password.value;
          const mode=form.elements.action.value;
          if(pass.length<10){msg.textContent="كلمة المرور يجب أن تكون 10 أحرف على الأقل.";return;}
          msg.textContent="جارٍ التحقق وإنشاء الجلسة…";
          try{
            if(config.authMode==="supabase"&&supabaseClient){
              const result=mode==="signup"
                ? await supabaseClient.auth.signUp({email,password:pass,options:{emailRedirectTo:location.origin+"/login.html"}})
                : await supabaseClient.auth.signInWithPassword({email,password:pass});
              if(result.error)throw result.error;
              const access=result.data?.session?.access_token;
              if(!access){
                msg.textContent="تم إرسال رسالة تأكيد إلى بريدك الإلكتروني. افتحها ثم ارجع لتسجيل الدخول.";
                return;
              }
              sessionStorage.setItem(tokenKey,access);
            }else{
              const result=await api(mode==="signup"?"/api/auth/register":"/api/auth/login",null,{method:"POST",body:JSON.stringify({email,password:pass})});
              sessionStorage.setItem(tokenKey,result.accessToken);
            }
            msg.textContent=mode==="signup"?"تم إنشاء الحساب بنجاح.":"تم تسجيل الدخول بنجاح.";
            location.href="./dashboard.html";
          }catch(error){
            const messages={email_already_registered:"هذا البريد مسجل مسبقاً. سجّل الدخول بدلاً من إنشاء حساب.",invalid_credentials:"البريد أو كلمة المرور غير صحيحة.",weak_password:"اختر كلمة مرور من 10 أحرف على الأقل.",invalid_email:"تحقق من كتابة البريد الإلكتروني.",too_many_attempts:"محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة."};
            msg.textContent=messages[error.message]||"تعذر إتمام العملية. حاول لاحقاً.";
          }
        });
      }
      const existingToken=token();
      if(existingToken){
        try{await api("/api/auth/me",existingToken);location.replace("./dashboard.html");return;}
        catch{sessionStorage.removeItem(tokenKey);}
      }
      if(status)status.textContent=config.authMode==="supabase"?"الحسابات متصلة عبر Supabase. يمكنك الدخول بالبريد أو Google عند تفعيل المزوّد.":"الحسابات تعمل على خادم SAM. استخدم بريدك وكلمة مرور لا تقل عن 10 أحرف.";
      return;
    }
    const accessToken=token();
    if(!accessToken){if(status)status.textContent="سجّل الدخول للوصول إلى بيانات حسابك.";return;}
    try{
      const me=await api("/api/auth/me",accessToken);
      if(status)status.textContent="تم تسجيل الدخول: "+me.user.email+(me.emailVerified?"":" — البريد غير متحقق منه");
      if(page==="dashboard"){
        const data=await api("/api/me",accessToken);
        const target=document.getElementById("accountDetails");
        if(target)target.innerHTML="<article class='portal-card'><p>البريد: "+escapeHtml(data.user.email)+"</p><p>الرصيد المتاح: "+escapeHtml(data.wallet.availableCredits)+"</p><p>الرصيد المحجوز: "+escapeHtml(data.wallet.reservedCredits)+"</p></article>";
        const wallet=await api("/api/wallet",accessToken);
        if(target&&wallet.entries.length)target.innerHTML+="<article class='portal-card'><h3>آخر حركات الرصيد</h3>"+wallet.entries.map(e=>"<p>"+escapeHtml(e.type)+" · "+escapeHtml(e.amount)+" · "+escapeHtml(e.createdAt)+"</p>").join("")+"</article>";
      }
      if(page==="projects"){
        const result=await api("/api/projects",accessToken);
        const host=document.getElementById("savedProjects");
        if(host){
          host.innerHTML=result.projects.length?result.projects.map(p=>"<article class='portal-card' data-cloud-id='"+escapeHtml(p.id)+"'><h3>"+escapeHtml(p.title)+"</h3><p class='cloud-prompt'>"+escapeHtml(p.prompt)+"</p><small>"+escapeHtml(p.aspect_ratio)+" · "+escapeHtml(p.duration_seconds)+" ثوانٍ</small><div class='portal-actions'><button type='button' data-edit>تعديل</button><button type='button' data-delete>حذف</button></div></article>").join(""):"<p class='portal-note'>لا توجد مشاريع محفوظة في حسابك بعد.</p>";
          host.querySelectorAll("[data-cloud-id]").forEach(article=>{
            const id=article.dataset.cloudId;
            article.querySelector("[data-delete]").addEventListener("click",async()=>{if(!confirm("حذف هذا المشروع؟"))return;try{await api("/api/projects/"+id,accessToken,{method:"DELETE"});article.remove();}catch{alert("تعذر حذف المشروع.");}});
            article.querySelector("[data-edit]").addEventListener("click",async()=>{const next=prompt("عدّل وصف المشروع:",article.querySelector(".cloud-prompt").textContent);if(next===null)return;if(!next.trim()||next.trim().length>2000){alert("الوصف مطلوب وبحد أقصى 2000 حرف.");return;}try{const r=await api("/api/projects/"+id,accessToken,{method:"PATCH",body:JSON.stringify({prompt:next})});article.querySelector(".cloud-prompt").textContent=r.project.prompt;article.querySelector("h3").textContent=r.project.title;}catch{alert("تعذر تحديث المشروع.");}});
          });
        }
        const form=document.getElementById("createCloudProject");
        if(form)form.addEventListener("submit",async event=>{event.preventDefault();try{await api("/api/projects",accessToken,{method:"POST",body:JSON.stringify({title:form.elements.title.value,prompt:form.elements.prompt.value,aspectRatio:"16:9",durationSeconds:5})});location.reload();}catch{alert("تعذر حفظ المشروع.");}});
      }
    }catch(error){
      sessionStorage.removeItem(tokenKey);
      if(status)status.textContent="انتهت الجلسة أو لم تعد صالحة. سجّل الدخول مجدداً.";
    }
    window.dispatchEvent(new CustomEvent("sam:account-ready"));
  }
  document.addEventListener("DOMContentLoaded",()=>boot().catch(()=>{const s=document.getElementById("accountStatus");if(s)s.textContent="تعذر تحميل الحساب حالياً.";}));
})();
