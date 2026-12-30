"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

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
      .then((status: { available?: boolean } | null) => {
        if (active && status?.available) router.replace("/setup");
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "تعذر تسجيل الدخول.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f7f5] px-4 py-10" dir="rtl">
      <section className="w-full max-w-[420px] rounded-3xl border border-[#e5ece7] bg-white p-7 shadow-[0_18px_55px_rgba(20,55,38,0.07)] sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#087f5b] text-white"><BookOpen size={24}/></span>
          <div><h1 className="text-xl font-bold tracking-tight text-[#183329]">RightBook</h1><p className="mt-1 text-xs text-[#83928a]">إدارة أعمالك بثقة</p></div>
        </div>
        <h2 className="text-2xl font-bold text-[#1b3027]">مرحباً بعودتك</h2>
        <p className="mt-2 text-sm leading-6 text-[#83928a]">سجّل الدخول للوصول إلى مساحة العمل المالية الخاصة بمنشأتك.</p>
        <form className="mt-8 space-y-5" onSubmit={submit}>
          <label className="block">
            <span className="mb-2 block text-xs font-bold text-[#45594f]">البريد الإلكتروني</span>
            <span className="flex items-center gap-3 rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3.5 focus-within:border-[#087f5b]">
              <Mail size={17} className="text-[#8b9a91]"/>
              <input type="email" autoComplete="username" required value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="name@company.com" className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#b1bbb5]" />
            </span>
          </label>
          <label className="block">
            <span className="mb-2 block text-xs font-bold text-[#45594f]">كلمة المرور</span>
            <span className="flex items-center gap-3 rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3.5 focus-within:border-[#087f5b]">
              <LockKeyhole size={17} className="text-[#8b9a91]"/>
              <input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event)=>setPassword(event.target.value)} placeholder="أدخل كلمة المرور" className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#b1bbb5]" />
              <button type="button" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={()=>setShowPassword(!showPassword)} className="text-[#8b9a91]">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
            </span>
          </label>
          {error && <p role="alert" className="rounded-xl border border-[#f3d8d4] bg-[#fff6f4] px-3 py-2.5 text-xs leading-5 text-[#a13e32]">{error}</p>}
          <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#087f5b] text-sm font-bold text-white transition hover:bg-[#066b4d] disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
          </button>
        </form>
        <p className="mt-7 text-center text-[11px] leading-6 text-[#98a49d]">ليس لديك حساب؟ تواصل مع مسؤول المنشأة لإنشاء حسابك.</p>
      </section>
    </main>
  );
}
