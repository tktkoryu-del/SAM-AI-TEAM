(() => {
  const status = document.getElementById("adminStatus");
  const metrics = document.getElementById("adminMetrics");
  const grantForm = document.getElementById("grantForm");
  const grantStatus = document.getElementById("grantStatus");
  const esc = value => String(value ?? "0").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const card = (title, value, detail = "") => "<article class='portal-card'><h3>"+esc(title)+"</h3><p style='font-size:28px;color:white;font-weight:700'>"+esc(value)+"</p><small>"+esc(detail)+"</small></article>";
  async function boot() {
    try {
      const token = await window.SAMAuth.getAccessToken();
      if (!token) { status.textContent = "سجّل الدخول بحساب مدير مفعّل أولاً."; return; }
      const data = await window.SAMAuth.api("/api/admin/overview", token);
      status.textContent = "تم التحقق من صلاحية المدير وتحميل المؤشرات.";
      metrics.innerHTML = [
        card("المستخدمون",data.users?.total,"نشط: "+(data.users?.active ?? "0")),
        card("مهام الفيديو",data.generations?.total,"ناجح: "+(data.generations?.succeeded ?? "0")+" · فاشل: "+(data.generations?.failed ?? "0")),
        card("الأرصدة المتاحة",data.wallets?.available,"محجوز: "+(data.wallets?.reserved ?? "0")),
        card("الأصول",data.assets?.total,"الحجم بالبايت: "+(data.assets?.bytes ?? "0"))
      ].join("");
    } catch (error) {
      status.textContent = error.message === "admin_required" ? "هذا الحساب لا يملك صلاحية المدير." : "تعذر تحميل لوحة الإدارة: "+error.message;
      if (error.message === "admin_required") grantForm.hidden = true;
    }
  }
  grantForm.addEventListener("submit", async event => {
    event.preventDefault();
    grantStatus.textContent = "جارٍ تنفيذ المنح…";
    try {
      const token = await window.SAMAuth.getAccessToken();
      if (!token) throw new Error("يجب تسجيل الدخول أولاً.");
      const payload = { userId: grantForm.elements.userId.value.trim(), amount: grantForm.elements.amount.value, idempotencyKey: "manual-"+crypto.randomUUID() };
      const result = await window.SAMAuth.api("/api/admin/credits/grant",token,{method:"POST",body:JSON.stringify(payload)});
      grantStatus.textContent = (result.replayed ? "طلب مكرر — " : "تم تسجيل المنح — ")+"الرصيد المتاح: "+result.availableCredits;
      grantForm.reset();
      await boot();
    } catch (error) { grantStatus.textContent = "لم يكتمل الطلب: "+error.message; }
  });
  boot();
})();
