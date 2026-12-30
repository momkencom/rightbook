"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";

export function InitialSetupForm() {
  const router = useRouter();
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName, email, password, organizationName, companyName,
          baseCurrency, fiscalYearStartMonth: Number(fiscalYearStartMonth),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "تعذر إكمال الإعداد.");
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
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#f4f7f5] px-4 py-10">
      <section className="w-full max-w-[560px] rounded-3xl border border-[#e5ece7] bg-white p-6 shadow-[0_18px_55px_rgba(20,55,38,0.07)] sm:p-9">
        <div className="mb-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#087f5b] text-white"><BookOpen size={24}/></span>
            <div><h1 className="text-xl font-bold text-[#183329]">RightBook</h1><p className="mt-1 text-xs text-[#83928a]">الإعداد الأولي الآمن</p></div>
          </div>
          <span className="rounded-xl bg-[#edf7f1] px-3 py-2 text-xs font-bold text-[#087f5b]">إعداد أول مرة</span>
        </div>
        <div className="mb-7">
          <div className="mb-2 flex items-center gap-2 text-[#087f5b]"><ShieldCheck size={18}/><span className="text-xs font-bold">إنشاء حساب المسؤول الرئيسي</span></div>
          <h2 className="text-2xl font-bold text-[#1b3027]">مرحباً بك في RightBook</h2>
          <p className="mt-2 text-sm leading-6 text-[#83928a]">أنشئ حساب المسؤول وبيانات مؤسستك لبدء استخدام النظام. تظل هذه الصفحة متاحة حتى إنشاء أول حساب مسؤول في قاعدة البيانات.</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">اسم المسؤول</span><span className="flex items-center gap-2 rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3"><UserRound size={16} className="text-[#8b9a91]"/><input required minLength={2} maxLength={180} value={displayName} onChange={(e)=>setDisplayName(e.target.value)} className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="الاسم الكامل"/></span></label>
              <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">البريد الإلكتروني</span><span className="flex items-center gap-2 rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3"><Mail size={16} className="text-[#8b9a91]"/><input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(e)=>setEmail(e.target.value)} className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="admin@company.com"/></span></label>
            </div>
            <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">كلمة المرور (12 حرفاً على الأقل)</span><span className="flex items-center gap-2 rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3"><LockKeyhole size={16} className="text-[#8b9a91]"/><input type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={12} maxLength={256} value={password} onChange={(e)=>setPassword(e.target.value)} className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="كلمة مرور قوية"/><button type="button" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={()=>setShowPassword(!showPassword)} className="text-[#8b9a91]">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">اسم المؤسسة</span><input required minLength={2} maxLength={180} value={organizationName} onChange={(e)=>setOrganizationName(e.target.value)} className="h-12 w-full rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3 text-sm outline-none focus:border-[#087f5b]" placeholder="اسم المجموعة أو المؤسسة"/></label>
              <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">اسم الشركة</span><input required minLength={2} maxLength={180} value={companyName} onChange={(e)=>setCompanyName(e.target.value)} className="h-12 w-full rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3 text-sm outline-none focus:border-[#087f5b]" placeholder="اسم الشركة"/></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">العملة الأساسية</span><select value={baseCurrency} onChange={(e)=>setBaseCurrency(e.target.value)} className="h-12 w-full rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3 text-sm"><option value="USD">USD — الدولار الأمريكي</option><option value="SAR">SAR — الريال السعودي</option><option value="YER">YER — الريال اليمني</option><option value="AED">AED — الدرهم الإماراتي</option><option value="EUR">EUR — اليورو</option><option value="GBP">GBP — الجنيه الإسترليني</option></select></label>
              <label className="block"><span className="mb-2 block text-xs font-bold text-[#45594f]">بداية السنة المالية</span><select value={fiscalYearStartMonth} onChange={(e)=>setFiscalYearStartMonth(e.target.value)} className="h-12 w-full rounded-xl border border-[#e3eae5] bg-[#fbfcfb] px-3 text-sm">{["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"].map((month,index)=><option key={month} value={String(index+1)}>{month}</option>)}</select></label>
            </div>
            {error && <p role="alert" className="rounded-xl border border-[#f3d8d4] bg-[#fff6f4] px-3 py-2.5 text-xs leading-5 text-[#a13e32]">{error}</p>}
            <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#087f5b] text-sm font-bold text-white transition hover:bg-[#066b4d] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "جارٍ إنشاء الحساب..." : "إنشاء حساب المسؤول وبدء الاستخدام"}</button>
          </form>
        <p className="mt-6 text-center text-[11px] leading-6 text-[#98a49d]">يتم إنشاء المسؤول والمؤسسة والشركة ودليل الحسابات في معاملة قاعدة بيانات واحدة.</p>
      </section>
    </main>
  );
}
