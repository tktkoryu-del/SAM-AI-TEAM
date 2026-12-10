import { useEffect, useMemo, useState } from "react";
import { auth } from "./auth";
import { ensureAccount, loadDashboard, markNotificationRead, requestRedemption, startTask, updateCountry, updateLanguage, updateDisplayName } from "./data";

const dictionaries = {
  ar: {
    brand: "سام كسب", tagline: "المهام • الإنجاز • المكافآت", login: "تسجيل الدخول", signup: "إنشاء حساب",
    name: "الاسم الكامل", editName: "تعديل الاسم", email: "البريد الإلكتروني", password: "كلمة المرور", otp: "رمز التحقق",
    verify: "تأكيد البريد", send: "متابعة", dashboard: "الرئيسية", tasks: "المهام", wallet: "المحفظة",
    rewards: "المكافآت", account: "حسابي", logout: "تسجيل الخروج", points: "النقاط", cash: "الرصيد النقدي",
    member: "رقم العضوية", country: "البلد", save: "حفظ", activeTasks: "المهام المتاحة",
    noTasks: "لا توجد مهام متاحة حالياً. ستظهر هنا بعد تفعيل مزودي المهام.", noRewards: "لا توجد مكافآت مفعّلة لهذا البلد بعد.",
    noTransactions: "لا توجد حركات في المحفظة حتى الآن.", startTask: "ابدأ المهمة", started: "بدأت المهمة",
    submissions: "مهامي", noSubmissions: "لم تبدأ أي مهمة بعد.", history: "آخر الحركات", notices: "الإشعارات",
    noNotices: "لا توجد إشعارات جديدة.", loading: "جارٍ التحميل…", close: "إغلاق", homeTitle: "كل مهمة تقرّبك من هدفك.",
    intro: "منصة تجمع المهام والاستبيانات والألعاب والمكافآت في تجربة واحدة واضحة.",
    secure: "بياناتك محمية. لا نعرض أرباحاً أو أرصدة وهمية.", verifyHint: "أدخل الرمز المرسل إلى بريدك الإلكتروني.",
    signupHint: "بعد إنشاء الحساب، أدخل رمز التحقق الذي يصلك على البريد.", loginHint: "استخدم بريدك الإلكتروني وكلمة المرور.",
    loginMode: "لديك حساب؟ تسجيل الدخول", signupMode: "ليس لديك حساب؟ إنشاء حساب",
    err: "تعذر إتمام العملية. تحقق من البيانات ثم أعد المحاولة.", updated: "تم حفظ البلد.", countryPlaceholder: "اختر البلد",
    SY: "سوريا", TR: "تركيا", DE: "ألمانيا", AT: "النمسا", GB: "بريطانيا", US: "الولايات المتحدة",
    taskReward: "المكافأة", noCountry: "اختر بلدك لعرض المهام والمكافآت المؤهلة.",
    redemptionNotice: "طلب المكافأة يخصم نقاطها عند إرساله ويدخل المراجعة؛ هذا لا يعني أن الدفع تم. لا توجد جهة صرف مفعّلة حالياً.",
    redeem: "اطلب المكافأة", redemptionSent: "تم تسجيل طلب المكافأة وإحالته للمراجعة.", redemptionHistory: "طلباتي السابقة", noRedemptions: "لا توجد طلبات مكافآت بعد.", insufficient: "نقاطك غير كافية لهذه المكافأة.",
    cashUnavailable: "قيمة الرصيد النقدي صفر حتى وصول مكافآت موثقة.", offerwallTitle: "مركز المهام والعروض", offerwallIntro: "العروض والاستبيانات ومشاهدة الإعلانات والروابط والمهام من مزود خارجي واحد.", offerwallLoading: "جارٍ فتح مركز المهام…", offerwallPending: "مركز المهام جاهز للربط، لكن بيانات مزود Offerwall.me لم تُضف بعد.", offerwallError: "تعذر تحميل مركز المهام. أعد المحاولة لاحقاً."
  },
  tr: {
    brand: "SAM KASB", tagline: "Görevler • Başarı • Ödüller", login: "Giriş yap", signup: "Hesap oluştur",
    name: "Ad soyad", editName: "Adı düzenle", email: "E-posta", password: "Şifre", otp: "Doğrulama kodu", verify: "E-postayı doğrula",
    send: "Devam", dashboard: "Ana sayfa", tasks: "Görevler", wallet: "Cüzdan", rewards: "Ödüller",
    account: "Hesabım", logout: "Çıkış yap", points: "Puan", cash: "Nakit bakiye", member: "Üye numarası",
    country: "Ülke", save: "Kaydet", activeTasks: "Mevcut görevler", noTasks: "Şu anda mevcut görev yok.",
    noRewards: "Bu ülke için henüz etkin ödül yok.", noTransactions: "Henüz cüzdan hareketi yok.",
    startTask: "Göreve başla", started: "Görev başladı", submissions: "Görevlerim", noSubmissions: "Henüz görev başlatmadınız.",
    history: "Son hareketler", notices: "Bildirimler", noNotices: "Yeni bildirim yok.", loading: "Yükleniyor…",
    close: "Kapat", homeTitle: "Her görev hedefinize yaklaştırır.", intro: "Görevleri, anketleri ve ödülleri tek bir yerde toplayan platform.",
    secure: "Verileriniz korunur. Sahte kazanç veya bakiye göstermeyiz.", verifyHint: "E-postanıza gönderilen kodu girin.",
    signupHint: "Hesap oluşturduktan sonra e-postanıza gelen doğrulama kodunu girin.", loginHint: "E-posta ve şifrenizle giriş yapın.",
    loginMode: "Hesabınız var mı? Giriş yap", signupMode: "Hesabınız yok mu? Hesap oluştur",
    err: "İşlem tamamlanamadı. Bilgileri kontrol edip tekrar deneyin.", updated: "Ülke kaydedildi.",
    countryPlaceholder: "Ülke seçin", SY: "Suriye", TR: "Türkiye", DE: "Almanya", AT: "Avusturya",
    GB: "Birleşik Krallık", US: "ABD", taskReward: "Ödül", noCountry: "Uygun görevleri görmek için ülkenizi seçin.",
    redemptionNotice: "Ödül isteğinde puanlar talep sırasında düşülür ve incelemeye alınır; bu, ödemenin yapıldığı anlamına gelmez. Şu anda etkin bir ödeme sağlayıcısı yok.",
    redeem: "Ödül iste", redemptionSent: "Ödül isteği incelemeye kaydedildi.", redemptionHistory: "Önceki isteklerim", noRedemptions: "Henüz ödül isteği yok.", insufficient: "Bu ödül için yeterli puanınız yok.",
    cashUnavailable: "Doğrulanmış ödül yok; nakit bakiye sıfır.", offerwallTitle: "Görev ve Teklif Merkezi", offerwallIntro: "Tek bir sağlayıcıdan teklifler, anketler, reklam izleme, bağlantılar ve görevler.", offerwallLoading: "Görev merkezi açılıyor…", offerwallPending: "Görev merkezi hazır; ancak Offerwall.me sağlayıcı bilgileri henüz eklenmedi.", offerwallError: "Görev merkezi yüklenemedi. Daha sonra tekrar deneyin."
  },
  en: {
    brand: "SAM KASB", tagline: "Tasks • Progress • Rewards", login: "Sign in", signup: "Create account",
    name: "Full name", editName: "Edit name", email: "Email address", password: "Password", otp: "Verification code",
    verify: "Verify email", send: "Continue", dashboard: "Overview", tasks: "Tasks", wallet: "Wallet",
    rewards: "Rewards", account: "My account", logout: "Sign out", points: "Points", cash: "Cash balance",
    member: "Member number", country: "Country", save: "Save", activeTasks: "Available tasks",
    noTasks: "No tasks are available yet. They will appear after task providers are activated.",
    noRewards: "No rewards are active for this country yet.", noTransactions: "No wallet activity yet.",
    startTask: "Start task", started: "Task started", submissions: "My tasks", noSubmissions: "You have not started a task.",
    history: "Recent activity", notices: "Notifications", noNotices: "No new notifications.", loading: "Loading…",
    close: "Close", homeTitle: "Every task brings you closer to your goal.",
    intro: "A clear platform for tasks, surveys, games, and rewards.",
    secure: "Your data is protected. We never show fake earnings or balances.",
    verifyHint: "Enter the code sent to your email.", signupHint: "Create your account, then enter the code sent to your email.",
    loginHint: "Use your email and password.", loginMode: "Already have an account? Sign in",
    signupMode: "New here? Create an account", err: "The operation failed. Check your details and try again.",
    updated: "Country saved.", countryPlaceholder: "Choose a country", SY: "Syria", TR: "Türkiye",
    DE: "Germany", AT: "Austria", GB: "United Kingdom", US: "United States",
    taskReward: "Reward", noCountry: "Choose your country to see eligible tasks and rewards.",
    redemptionNotice: "Submitting a reward request deducts its points and sends it for review; this does not mean payment has been made. No payout provider is active yet.",
    redeem: "Request reward", redemptionSent: "Reward request submitted for review.", redemptionHistory: "Previous requests", noRedemptions: "No reward requests yet.", insufficient: "You do not have enough points for this reward.",
    cashUnavailable: "Cash balance is zero until verified rewards are received.", offerwallTitle: "Tasks & Offers Center", offerwallIntro: "Offers, surveys, ad views, shortlinks, and tasks from one provider.", offerwallLoading: "Opening task center…", offerwallPending: "The task center is ready to connect, but Offerwall.me credentials have not been added yet.", offerwallError: "Could not load the task center. Try again later."
  }
};

const countries = ["SY", "TR", "DE", "AT", "GB", "US"];
const money = (minor, currency) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: (currency || "USD").trim() || "USD"
}).format(Number(minor || 0) / 100);

function errorText(error, t) {
  const message = String(error?.message || "");
  if (/invalid email|email.*invalid/i.test(message)) return "البريد الإلكتروني غير صالح.";
  if (/password/i.test(message) && /short|length|weak/i.test(message)) return "كلمة المرور قصيرة جداً.";
  if (/invalid otp|otp/i.test(message)) return "رمز التحقق غير صحيح أو انتهت صلاحيته.";
  if (/already exists|duplicate|23505/i.test(message)) return "هذا الحساب أو الرقم مستخدم مسبقاً.";
  return message || t.err;
}

export default function App() {
  const [lang, setLang] = useState("ar");
  const t = dictionaries[lang];
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [data, setData] = useState(null);
  const [view, setView] = useState("dashboard");
  const [mode, setMode] = useState("signin");
  const [verifyStep, setVerifyStep] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", otp: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [country, setCountry] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);

  const rtl = lang === "ar";

  async function refreshAccount(currentUser) {
    const account = await ensureAccount(currentUser);
    setProfile(account.profile);
    setDisplayName(account.profile.display_name || currentUser.name || "");
    setCountry(account.profile.country_code || "");
    setLang(["ar", "tr", "en"].includes(account.profile.preferred_language) ? account.profile.preferred_language : "ar");
    const dashboard = await loadDashboard(currentUser.id, account.profile.country_code);
    setData(dashboard);
  }

  useEffect(() => {
    let active = true;
    auth.getSession().then(async ({ data: sessionData, error }) => {
      if (error) throw error;
      const currentUser = sessionData?.session?.user || null;
      if (active && currentUser) {
        setUser(currentUser);
        await refreshAccount(currentUser);
      }
    }).catch(() => {
      if (active) setMessage(t.err);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (verifyStep) {
        const result = await auth.emailOtp.verifyEmail({ email: form.email.trim(), otp: form.otp.trim() });
        if (result?.error) throw result.error;
        const signed = await auth.signIn.email({ email: form.email.trim(), password: form.password });
        if (signed?.error) throw signed.error;
        const session = await auth.getSession();
        const currentUser = session?.data?.session?.user || signed?.data?.user || null;
        if (!currentUser) throw new Error("تم التحقق، لكن تعذر استعادة الجلسة. سجّل الدخول.");
        setUser(currentUser);
        await refreshAccount(currentUser);
      } else if (mode === "signup") {
        const result = await auth.signUp.email({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        if (result?.error) throw result.error;
        setVerifyStep(true);
        setMessage(t.verifyHint);
      } else {
        const result = await auth.signIn.email({ email: form.email.trim(), password: form.password });
        if (result?.error) throw result.error;
        const currentUser = result?.data?.user || (await auth.getSession())?.data?.session?.user;
        if (!currentUser) throw new Error("تعذر قراءة جلسة الحساب.");
        setUser(currentUser);
        await refreshAccount(currentUser);
      }
    } catch (error) {
      setMessage(errorText(error, t));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await auth.signOut();
      setUser(null); setProfile(null); setData(null); setVerifyStep(false);
      setView("dashboard"); setMessage("");
    } catch (error) {
      setMessage(errorText(error, t));
    } finally { setBusy(false); }
  }

  async function changeLanguage(nextLanguage) {
    setLang(nextLanguage);
    setMessage("");
    if (!user) return;
    try {
      await updateLanguage(user.id, nextLanguage);
    } catch (error) {
      setMessage(errorText(error, dictionaries[nextLanguage]));
    }
  }

  async function saveDisplayName() {
    const nextName = displayName.trim();
    if (!user || nextName.length < 2) {
      setMessage(lang === "ar" ? "الاسم يجب أن يكون حرفين على الأقل." : lang === "tr" ? "Ad en az 2 karakter olmalı." : "Name must be at least 2 characters.");
      return;
    }
    setBusy(true); setMessage("");
    try {
      await updateDisplayName(user.id, nextName);
      setProfile((old) => ({ ...old, display_name: nextName }));
      setMessage(lang === "ar" ? "تم تحديث الاسم." : lang === "tr" ? "Ad güncellendi." : "Name updated.");
    } catch (error) { setMessage(errorText(error, t)); }
    finally { setBusy(false); }
  }

  async function saveCountry() {
    if (!user || !country) return;
    setBusy(true); setMessage("");
    try {
      await updateCountry(user.id, country);
      setProfile((old) => ({ ...old, country_code: country }));
      setData(await loadDashboard(user.id, country));
      setMessage(t.updated);
    } catch (error) { setMessage(errorText(error, t)); }
    finally { setBusy(false); }
  }

  async function beginTask(task) {
    setBusy(true); setMessage("");
    try {
      await startTask(user.id, task.id);
      setData(await loadDashboard(user.id, profile?.country_code));
      setMessage(t.started);
    } catch (error) {
      setMessage(error?.code === "23505" ? "سبق أن بدأت هذه المهمة." : errorText(error, t));
    } finally { setBusy(false); }
  }

  async function redeemReward(reward) {
    setBusy(true);
    setMessage("");
    try {
      await requestRedemption(reward.id);
      setData(await loadDashboard(user.id, profile?.country_code));
      setMessage(t.redemptionSent);
    } catch (error) {
      const msg = String(error?.message || "");
      if (/insufficient points/i.test(msg)) setMessage(t.insufficient);
      else setMessage(errorText(error, t));
    } finally {
      setBusy(false);
    }
  }

  async function readNotification(notification) {
    if (notification.read_at) return;
    try {
      await markNotificationRead(notification.id);
      setData((old) => ({ ...old, notifications: old.notifications.map((n) =>
        n.id === notification.id ? { ...n, read_at: new Date().toISOString() } : n) }));
    } catch (error) { setMessage(errorText(error, t)); }
  }

  const activeSubmissionIds = useMemo(() => new Set((data?.submissions || []).map((s) => s.task_id)), [data]);

  if (loading) return <div className="boot"><div className="spinner" /><span>{t.loading}</span></div>;

  return (
    <div className="app-shell" dir={rtl ? "rtl" : "ltr"}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">S</div>
          <div><strong>SAM KASB</strong><small>{t.tagline}</small></div>
        </div>
        <div className="top-actions">
          <select className="language" value={lang} onChange={(e) => changeLanguage(e.target.value)} aria-label="Language">
            <option value="ar">العربية</option><option value="tr">Türkçe</option><option value="en">English</option>
          </select>
          {user ? <button className="button ghost" onClick={signOut} disabled={busy}>{t.logout}</button> : null}
        </div>
      </header>

      {!user ? (
        <main className="auth-layout">
          <section className="hero-copy">
            <span className="eyebrow">SAM • TASKS • REWARDS</span>
            <h1>{t.homeTitle}</h1>
            <p>{t.intro}</p>
            <div className="hero-points">
              <span>✓ {t.secure}</span>
              <span>✓ {lang === "ar" ? "عربي • Türkçe • English" : "Arabic • Turkish • English"}</span>
            </div>
          </section>
          <section className="auth-card">
            <div className="card-head"><span className="eyebrow">YOUR ACCOUNT</span><h2>{verifyStep ? t.verify : mode === "signup" ? t.signup : t.login}</h2><p>{verifyStep ? t.signupHint : mode === "signup" ? t.signupHint : t.loginHint}</p></div>
            <form onSubmit={submitAuth} className="auth-form">
              {mode === "signup" && !verifyStep && <label>{t.name}<input autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} /></label>}
              <label>{t.email}<input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
              {!verifyStep && <label>{t.password}<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></label>}
              {verifyStep && <label>{t.otp}<input inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={form.otp} onChange={(e) => setForm({ ...form, otp: e.target.value })} required /></label>}
              {message && <div className="notice">{message}</div>}
              <button className="button primary wide" disabled={busy}>{busy ? t.loading : verifyStep ? t.verify : t.send}</button>
            </form>
            {!verifyStep && <button className="text-button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setMessage(""); }}>{mode === "signup" ? t.loginMode : t.signupMode}</button>}
            {verifyStep && <button className="text-button" onClick={() => { setVerifyStep(false); setForm({ ...form, otp: "" }); }}>{t.close}</button>}
          </section>
        </main>
      ) : (
        <div className="workspace">
          <aside className="sidebar">
            <div className="user-chip"><div className="avatar">{(user.name || user.email || "S").slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{profile?.display_name || user.name || "SAM User"}</strong><small>{user.email}</small></div></div>
            <nav className="nav-list">
              {[
                ["dashboard","⌂",t.dashboard],["tasks","▦",t.tasks],["wallet","◈",t.wallet],["rewards","✧",t.rewards],["account","◎",t.account],
              ].map(([key,icon,label]) => <button key={key} className={view===key ? "nav-item active" : "nav-item"} onClick={() => setView(key)}><span>{icon}</span>{label}</button>)}
            </nav>
            <div className="sidebar-note"><span className="pulse" /> {lang==="ar" ? "الحساب متصل" : lang==="tr" ? "Hesap bağlı" : "Account connected"}</div>
          </aside>
          <main className="content">
            <div className="content-heading">
              <div><span className="eyebrow">SAM KASB / {view.toUpperCase()}</span><h1>{view==="dashboard" ? t.dashboard : view==="tasks" ? t.tasks : view==="wallet" ? t.wallet : view==="rewards" ? t.rewards : t.account}</h1></div>
              <button className="button ghost" onClick={() => refreshAccount(user).catch((e) => setMessage(errorText(e,t)))} disabled={busy}>↻</button>
            </div>
            {message && <div className="notice global-notice">{message}</div>}

            {view === "dashboard" && <>
              <section className="welcome-panel"><div><span className="eyebrow">{lang==="ar" ? "أهلاً بك في SAM KASB" : "WELCOME TO SAM KASB"}</span><h2>{profile?.display_name || user.name || "SAM"}</h2><p>{t.secure}</p></div><div className="welcome-mark">S</div></section>
              <Stats data={data} t={t} />
              <section className="section"><div className="section-title"><h2>{t.activeTasks}</h2><button className="text-button" onClick={() => setView("tasks")}>{t.tasks} ←</button></div><TaskList tasks={(data?.tasks || []).slice(0,3)} submissions={activeSubmissionIds} onStart={beginTask} t={t} busy={busy}/></section>
              <section className="section"><div className="section-title"><h2>{t.notices}</h2></div><Notifications items={data?.notifications || []} t={t} onRead={readNotification}/></section>
            </>}

            {view === "tasks" && <><section className="section offerwall-section"><div className="section-title"><h2>{t.offerwallTitle}</h2></div><p className="muted-note">{t.offerwallIntro}</p><OfferwallPanel t={t} /></section><section className="section"><div className="section-title"><h2>{t.activeTasks}</h2></div><TaskList tasks={data?.tasks || []} submissions={activeSubmissionIds} onStart={beginTask} t={t} busy={busy}/><div className="section-title sub-title"><h2>{t.submissions}</h2></div><div className="list-card">{(data?.submissions || []).length ? data.submissions.map((s) => <div className="list-row" key={s.id}><span>{s.task_id.slice(0,8)}</span><span className="status-tag">{s.status}</span></div>) : <Empty text={t.noSubmissions}/>}</div></section></>}

            {view === "wallet" && <><Stats data={data} t={t}/><section className="section"><div className="section-title"><h2>{t.history}</h2></div><div className="list-card">{(data?.transactions || []).length ? data.transactions.map((tx) => <div className="list-row" key={tx.id}><div><strong>{tx.description || tx.kind}</strong><small>{new Date(tx.created_at).toLocaleString()}</small></div><div className="delta">{Number(tx.points_delta || 0) !== 0 ? <span>{Number(tx.points_delta) > 0 ? "+" : ""}{tx.points_delta} {t.points}</span> : null}{Number(tx.cash_delta_minor || 0) !== 0 ? <small className="delta-cash">{Number(tx.cash_delta_minor) > 0 ? "+" : ""}{money(tx.cash_delta_minor, tx.currency)}</small> : null}</div></div>) : <Empty text={t.noTransactions}/>}</div><p className="muted-note">{t.redemptionNotice}</p></section></>}

            {view === "rewards" && <section className="section"><div className="section-title"><h2>{t.rewards}</h2></div><div className="grid-cards">{(data?.rewards || []).map((r) => {
              const enough = Number(data?.wallet?.points_balance || 0) >= Number(r.cost_points || 0);
              return <article className="reward-card" key={r.id}><span className="reward-icon">✧</span><h3>{r.title}</h3><p>{r.cost_points} {t.points}</p><button className="button primary wide" disabled={busy || !enough} onClick={() => redeemReward(r)}>{enough ? t.redeem : t.insufficient}</button></article>;
            })}</div>{!(data?.rewards || []).length && <Empty text={t.noRewards}/>}<p className="muted-note">{t.redemptionNotice}</p><div className="section-title sub-title"><h2>{t.redemptionHistory}</h2></div><div className="list-card">{(data?.redemptions || []).length ? data.redemptions.map((request) => <div className="list-row" key={request.id}><div><strong>{request.points_cost} {t.points}</strong><small>{new Date(request.created_at).toLocaleString()}</small></div><span className="status-tag">{request.status}</span></div>) : <Empty text={t.noRedemptions}/>}</div></section>}

            {view === "account" && <section className="section account-card"><div className="section-title"><h2>{t.account}</h2></div><label className="country-field">{t.editName}<input value={displayName} onChange={(e)=>setDisplayName(e.target.value)} minLength={2} maxLength={80} /></label><button className="button primary" onClick={saveDisplayName} disabled={busy || displayName.trim().length < 2}>{t.save}</button><div className="account-field"><span>{t.email}</span><strong>{user.email}</strong></div><div className="account-field"><span>{t.member}</span><strong className="number">{profile?.public_user_no || "—"}</strong></div><label className="country-field">{t.country}<select value={country} onChange={(e)=>setCountry(e.target.value)}><option value="">{t.countryPlaceholder}</option>{countries.map((code)=><option key={code} value={code}>{t[code]}</option>)}</select></label><button className="button primary" onClick={saveCountry} disabled={busy || !country}>{t.save}</button></section>}
          </main>
        </div>
      )}
      <footer className="footer"><span>© {new Date().getFullYear()} SAM KASB</span><span>{t.secure}</span></footer>
    </div>
  );
}

function OfferwallPanel({ t }) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const sessionResult = await auth.getSession();
        const accessToken = sessionResult?.data?.session?.access_token;
        if (!accessToken) throw new Error("No active session");
        const response = await fetch("/api/offerwall-link", {
          method: "GET",
          headers: { Authorization: "Bearer " + accessToken, Accept: "application/json" },
          cache: "no-store",
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 503) {
            if (active) setStatus("pending");
            return;
          }
          throw new Error(payload?.error || "Offerwall request failed");
        }
        if (!payload?.url) throw new Error("Missing offerwall URL");
        if (active) { setUrl(payload.url); setStatus("ready"); }
      } catch {
        if (active) setStatus("error");
      }
    })();
    return () => { active = false; };
  }, []);

  if (status === "loading") return <div className="offerwall-state">{t.offerwallLoading}</div>;
  if (status === "pending") return <div className="empty-state"><span>◌</span><p>{t.offerwallPending}</p></div>;
  if (status === "error") return <div className="empty-state"><span>!</span><p>{t.offerwallError}</p></div>;
  return <div className="offerwall-frame"><iframe src={url} title="SAM KASB Offerwall" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="fullscreen" /></div>;
}

function Stats({data,t}) {
  return <section className="stats-grid">
    <article className="stat-card"><div className="stat-icon">✧</div><span>{t.points}</span><strong>{Number(data?.wallet?.points_balance || 0).toLocaleString()}</strong></article>
    <article className="stat-card"><div className="stat-icon">◈</div><span>{t.cash}</span><strong>{money(data?.wallet?.cash_balance_minor, data?.wallet?.currency)}</strong></article>
    <article className="stat-card"><div className="stat-icon">▦</div><span>{t.activeTasks}</span><strong>{(data?.tasks || []).length}</strong></article>
  </section>;
}

function TaskList({tasks,submissions,onStart,t,busy}) {
  if (!tasks.length) return <Empty text={t.noTasks}/>;
  return <div className="task-list">{tasks.map((task)=> {
    const started = submissions.has(task.id);
    return <article className="task-card" key={task.id}><div className="task-type">{task.task_type}</div><div className="task-info"><h3>{task.title}</h3><p>{task.description || "—"}</p><small>{t.taskReward}: {task.reward_points} {t.points}</small></div><button className={started ? "button ghost" : "button primary"} disabled={busy || started} onClick={()=>onStart(task)}>{started ? t.started : t.startTask}</button></article>;
  })}</div>;
}

function Notifications({items,t,onRead}) {
  if (!items.length) return <Empty text={t.noNotices}/>;
  return <div className="list-card">{items.map((item)=><button className={item.read_at ? "notification read" : "notification"} key={item.id} onClick={()=>onRead(item)}><strong>{item.title}</strong><span>{item.body}</span><small>{new Date(item.created_at).toLocaleString()}</small></button>)}</div>;
}

function Empty({text}) { return <div className="empty-state"><span>◌</span><p>{text}</p></div>; }