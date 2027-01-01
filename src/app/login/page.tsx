"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/setup", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((status: { available?: boolean } | null) => { if (active && status?.available) router.replace("/setup"); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "تعذر تسجيل الدخول."); return; }
      router.replace("/"); router.refresh();
    } catch { setError("تعذر الاتصال بالخادم. حاول مرة أخرى."); }
    finally { setLoading(false); }
  }

  return (
    <main className="rb-auth" dir="rtl">
      <section className="rb-auth-form-side"><div className="rb-auth-form-card">
        <a href="/login" className="rb-auth-logo"><span><BookOpen size={21} /></span><b>RightBook</b></a>
        <div className="rb-auth-heading"><span className="rb-auth-eyebrow"><ShieldCheck size={14} /> مساحة عمل آمنة</span><h1>مرحباً بعودتك</h1><p>سجّل الدخول لمتابعة حسابات منشأتك وإدارة عملياتك المالية.</p></div>
        <form className="mt-8 space-y-5" onSubmit={submit}>
          <label className="rb-auth-field"><span>البريد الإلكتروني</span><div><Mail size={17} /><input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" /></div></label>
          <label className="rb-auth-field"><span>كلمة المرور</span><div><LockKeyhole size={17} /><input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="أدخل كلمة المرور" /><button type="button" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
          {error && <p role="alert" className="rb-auth-error">{error}</p>}
          <button type="submit" disabled={loading} className="rb-auth-submit">{loading ? "جارٍ تسجيل الدخول..." : <>تسجيل الدخول <ArrowLeft size={16} /></>}</button>
        </form>
        <p className="rb-auth-footnote">ليس لديك حساب؟ تواصل مع مسؤول المنشأة لإنشاء حسابك.</p>
      </div></section>
      <aside className="rb-auth-brand"><div className="rb-auth-brand-pattern" /><div className="rb-auth-brand-content"><span className="rb-auth-brand-mark"><BookOpen size={27} /></span><p className="rb-auth-brand-kicker">RIGHTBOOK · BUSINESS FINANCE</p><h2>كل أرقامك،<br />في صورة أوضح.</h2><p className="rb-auth-brand-copy">من الفواتير والتحصيل إلى التقارير والقيود المحاسبية، مساحة واحدة تمنحك رؤية متكاملة لأعمالك.</p><div className="rb-auth-brand-points"><span><i /> محاسبة دقيقة ومنظمة</span><span><i /> متابعة واضحة للتدفقات المالية</span><span><i /> صلاحيات آمنة لفريقك</span></div></div><div className="rb-auth-brand-footer"><span>RightBook © 2027</span><span>إدارة أعمالك بثقة</span></div></aside>
    </main>
  );
}
