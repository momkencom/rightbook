"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, Clock3, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function InitialSetupForm({ initialSeconds }: { initialSeconds: number }) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(initialSeconds);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [fiscalYearStartMonth, setFiscalYearStartMonth] = useState("1");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/auth/setup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password, organizationName, companyName, baseCurrency, fiscalYearStartMonth: Number(fiscalYearStartMonth) }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "تعذر إكمال الإعداد."); if (response.status === 403) setRemaining(0); return; }
      router.replace("/"); router.refresh();
    } catch { setError("تعذر الاتصال بالخادم. حاول مرة أخرى."); }
    finally { setLoading(false); }
  }

  const expired = remaining <= 0;
  return (
    <main className="rb-auth rb-auth-setup" dir="rtl">
      <section className="rb-auth-form-side"><div className="rb-auth-form-card rb-setup-card">
        <div className="mb-7 flex items-center justify-between gap-3"><a href="/login" className="rb-auth-logo"><span><BookOpen size={21} /></span><b>RightBook</b></a><span className={`rb-setup-timer ${expired ? "expired" : ""}`}><Clock3 size={14} />{formatTime(remaining)}</span></div>
        <div className="rb-auth-heading"><span className="rb-auth-eyebrow"><ShieldCheck size={14} /> إعداد أولي آمن</span><h1>أنشئ مساحة عملك</h1><p>أدخل بيانات المسؤول والمؤسسة والشركة لتهيئة RightBook لأول مرة.</p></div>
        {expired ? <div role="alert" className="rb-auth-error mt-7">انتهت مهلة الإعداد الأولي. لم يعد إنشاء المسؤول متاحاً من هذه الصفحة.</div> : <form onSubmit={submit} className="mt-7 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="rb-auth-field"><span>اسم المسؤول</span><div><UserRound size={16} /><input required minLength={2} maxLength={180} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="الاسم الكامل" /></div></label>
            <label className="rb-auth-field"><span>البريد الإلكتروني</span><div><Mail size={16} /><input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@company.com" /></div></label>
          </div>
          <label className="rb-auth-field"><span>كلمة المرور (12 حرفاً على الأقل)</span><div><LockKeyhole size={16} /><input type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={12} maxLength={256} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="كلمة مرور قوية" /><button type="button" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="rb-auth-field"><span>اسم المؤسسة</span><div><input required minLength={2} maxLength={180} value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="اسم المجموعة أو المؤسسة" /></div></label>
            <label className="rb-auth-field"><span>اسم الشركة</span><div><input required minLength={2} maxLength={180} value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="اسم الشركة" /></div></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="rb-auth-field"><span>العملة الأساسية</span><div><select value={baseCurrency} onChange={(event) => setBaseCurrency(event.target.value)}><option value="USD">USD — الدولار الأمريكي</option><option value="SAR">SAR — الريال السعودي</option><option value="YER">YER — الريال اليمني</option><option value="AED">AED — الدرهم الإماراتي</option><option value="EUR">EUR — اليورو</option><option value="GBP">GBP — الجنيه الإسترليني</option></select></div></label>
            <label className="rb-auth-field"><span>بداية السنة المالية</span><div><select value={fiscalYearStartMonth} onChange={(event) => setFiscalYearStartMonth(event.target.value)}>{["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"].map((month, index) => <option key={month} value={String(index + 1)}>{month}</option>)}</select></div></label>
          </div>
          {error && <p role="alert" className="rb-auth-error">{error}</p>}
          <button type="submit" disabled={loading || expired} className="rb-auth-submit">{loading ? "جارٍ إنشاء الحساب..." : <>إنشاء حساب المسؤول وبدء الاستخدام <ArrowLeft size={16} /></>}</button>
        </form>}
        <p className="mt-5 text-center text-[10px] leading-6 text-[#98a49d]">يتم إنشاء المسؤول والمؤسسة والشركة ودليل الحسابات في معاملة قاعدة بيانات واحدة.</p>
      </div></section>
      <aside className="rb-auth-brand"><div className="rb-auth-brand-pattern" /><div className="rb-auth-brand-content"><span className="rb-auth-brand-mark"><BookOpen size={27} /></span><p className="rb-auth-brand-kicker">RIGHTBOOK · GETTING STARTED</p><h2>بداية منظمة،<br />وأعمال أكثر وضوحاً.</h2><p className="rb-auth-brand-copy">تهيئة واحدة تجمع فريقك وبيانات منشأتك في مساحة مالية مترابطة.</p><div className="rb-auth-brand-points"><span><i /> حساب مسؤول رئيسي</span><span><i /> إعداد المؤسسة والشركة</span><span><i /> دليل حسابات جاهز للبدء</span></div></div><div className="rb-auth-brand-footer"><span>RightBook © 2027</span><span>إعداد آمن من البداية</span></div></aside>
    </main>
  );
}
