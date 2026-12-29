"use client";

import { useEffect, useState } from "react";
import { FileBarChart, RefreshCw } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type ReportType = "trial-balance" | "profit-and-loss" | "balance-sheet";
type AccountRow = { accountId: string; code: string; name: string; type: string; debitBalance?: string; creditBalance?: string; amount?: string };
type Report = {
  accounts?: AccountRow[]; income?: AccountRow[]; expenses?: AccountRow[];
  assets?: AccountRow[]; liabilities?: AccountRow[]; equity?: AccountRow[];
  totalDebits?: string; totalCredits?: string; difference?: string; isBalanced?: boolean;
  totalIncome?: string; totalExpenses?: string; netIncome?: string;
  totalAssets?: string; totalLiabilitiesAndEquity?: string; currentEarnings?: string;
};

const today = new Date().toISOString().slice(0, 10);

export function ReportsScreen() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [type, setType] = useState<ReportType>("trial-balance");
  const [asOfDate, setAsOfDate] = useState(today);
  const [startDate, setStartDate] = useState(today.slice(0, 4) + "-01-01");
  const [endDate, setEndDate] = useState(today);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/companies").then((response)=>response.json()).then((result)=>{
      if (!active) return;
      const list = (result.companies ?? []) as Company[];
      setCompanies(list);
      if (list.length) setCompanyId(list[0].id);
    }).catch(()=>{if(active)setError("تعذر تحميل الشركات.");});
    return ()=>{active=false;};
  }, []);

  async function loadReport() {
    if (!companyId) return;
    setLoading(true);
    setError("");
    const endpoint = type === "trial-balance" ? "/api/reports/trial-balance"
      : type === "profit-and-loss" ? "/api/reports/profit-and-loss" : "/api/reports/balance-sheet";
    const query = type === "profit-and-loss"
      ? "&startDate=" + encodeURIComponent(startDate) + "&endDate=" + encodeURIComponent(endDate)
      : "&asOfDate=" + encodeURIComponent(asOfDate);
    try {
      const response = await fetch(endpoint + "?companyId=" + encodeURIComponent(companyId) + query);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء التقرير.");
      setReport(result.report as Report);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء التقرير.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  const money = (value: unknown) => typeof value === "string" ? value : "0.0000";
  const rows = (value: unknown) => Array.isArray(value) ? value as AccountRow[] : [];

  return (
    <main className="min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7"><p className="mb-1 text-xs text-[#89958f]">المحاسبة والتحليل</p><h1 className="text-2xl font-bold">التقارير المالية</h1><p className="mt-2 text-sm text-[#7b8982]">تقارير مستخرجة من قيود اليومية المرحلة فقط.</p></header>
        <section className="mb-6 rounded-2xl border border-[#e5ece7] bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-[#52635a]">الشركة<select value={companyId} onChange={(event)=>setCompanyId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">نوع التقرير<select value={type} onChange={(event)=>{setType(event.target.value as ReportType);setReport(null);}} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="trial-balance">ميزان المراجعة</option><option value="profit-and-loss">الأرباح والخسائر</option><option value="balance-sheet">الميزانية العمومية</option></select></label>
            {type === "profit-and-loss" ? <><label className="text-xs font-semibold text-[#52635a]">من تاريخ<input type="date" value={startDate} onChange={(event)=>setStartDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label><label className="text-xs font-semibold text-[#52635a]">إلى تاريخ<input type="date" value={endDate} onChange={(event)=>setEndDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label></> : <label className="text-xs font-semibold text-[#52635a]">كما في تاريخ<input type="date" value={asOfDate} onChange={(event)=>setAsOfDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>}
          </div>
          <button onClick={()=>void loadReport()} disabled={!companyId || loading} className="mt-5 flex h-11 items-center gap-2 rounded-xl bg-[#087f5b] px-5 text-sm font-bold text-white disabled:opacity-50"><FileBarChart size={16}/>{loading ? "جارٍ إعداد التقرير..." : "عرض التقرير"}</button>
        </section>
        {error && <p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        {report && type === "trial-balance" && <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="font-bold">ميزان المراجعة</h2><p className="mt-1 text-xs text-[#89958f]">حتى {asOfDate}</p></div><button onClick={()=>void loadReport()} className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">رقم الحساب</th><th className="px-5 py-3">اسم الحساب</th><th className="px-5 py-3">مدين</th><th className="px-5 py-3">دائن</th></tr></thead><tbody>{rows(report.accounts).map((row)=><tr key={row.accountId} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-3 font-mono">{row.code}</td><td className="px-5 py-3">{row.name}</td><td className="px-5 py-3">{money(row.debitBalance)}</td><td className="px-5 py-3">{money(row.creditBalance)}</td></tr>)}</tbody><tfoot className="border-t-2 border-[#dce6df] bg-[#f8faf9] text-xs font-bold"><tr><td colSpan={2} className="px-5 py-4">الإجمالي</td><td className="px-5 py-4">{money(report.totalDebits)}</td><td className="px-5 py-4">{money(report.totalCredits)}</td></tr></tfoot></table></div>
          <div className="border-t border-[#edf1ee] p-4 text-xs"><span className="text-[#89958f]">الفرق: </span><b>{money(report.difference)}</b><span className={report.isBalanced ? "mr-3 text-[#087f5b]" : "mr-3 text-[#b45309]"}>{report.isBalanced ? "متوازن" : "غير متوازن"}</span></div>
        </section>}
        {report && type === "profit-and-loss" && <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">الإيرادات</h2>{rows(report.income).map((row)=><div key={row.accountId} className="flex justify-between border-b border-[#f0f3f1] py-3 text-xs"><span>{row.code} · {row.name}</span><b>{money(row.amount)}</b></div>)}<div className="mt-4 flex justify-between text-sm font-bold"><span>إجمالي الإيرادات</span><span>{money(report.totalIncome)}</span></div></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">المصروفات</h2>{rows(report.expenses).map((row)=><div key={row.accountId} className="flex justify-between border-b border-[#f0f3f1] py-3 text-xs"><span>{row.code} · {row.name}</span><b>{money(row.amount)}</b></div>)}<div className="mt-4 flex justify-between text-sm font-bold"><span>إجمالي المصروفات</span><span>{money(report.totalExpenses)}</span></div></div>
          <div className="rounded-2xl border border-[#d9e9df] bg-white p-5 lg:col-span-2"><div className="flex justify-between text-sm font-bold"><span>صافي الربح / (الخسارة)</span><span>{money(report.netIncome)}</span></div></div>
        </section>}
        {report && type === "balance-sheet" && <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">الأصول</h2>{rows(report.assets).map((row)=><div key={row.accountId} className="flex justify-between border-b border-[#f0f3f1] py-3 text-xs"><span>{row.code} · {row.name}</span><b>{money(row.amount)}</b></div>)}<div className="mt-4 flex justify-between text-sm font-bold"><span>إجمالي الأصول</span><span>{money(report.totalAssets)}</span></div></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">الالتزامات وحقوق الملكية</h2>{[...rows(report.liabilities),...rows(report.equity)].map((row)=><div key={row.accountId} className="flex justify-between border-b border-[#f0f3f1] py-3 text-xs"><span>{row.code} · {row.name}</span><b>{money(row.amount)}</b></div>)}<div className="flex justify-between border-b border-[#f0f3f1] py-3 text-xs"><span>أرباح الفترة الحالية</span><b>{money(report.currentEarnings)}</b></div><div className="mt-4 flex justify-between text-sm font-bold"><span>إجمالي الالتزامات وحقوق الملكية</span><span>{money(report.totalLiabilitiesAndEquity)}</span></div></div>
          <div className="rounded-2xl border border-[#e5ece7] bg-white p-5 lg:col-span-2"><div className="flex justify-between text-sm font-bold"><span>فرق التوازن</span><span>{money(report.difference)} · {report.isBalanced ? "متوازن" : "غير متوازن"}</span></div></div>
        </section>}
      </div>
    </main>
  );
}
