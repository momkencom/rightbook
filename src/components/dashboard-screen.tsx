"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowLeft, ArrowUpLeft, ArrowUpRight, Banknote,
  Building2, CalendarDays, FilePlus2, FileText, RefreshCw, ShoppingCart,
  TrendingUp, Wallet,
} from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type DocumentRow = {
  id: string; invoiceNumber?: string; billNumber?: string; customerName?: string; vendorName?: string;
  issueDate: string; currency: string; total: string; amountPaid: string; status: string;
};
type ProfitAndLoss = { totalIncome?: string; totalExpenses?: string; netIncome?: string };
type AgingReport = { totals?: { total?: string } };
type ActivityRow = DocumentRow & { kind: "invoice" | "bill" };

const number = (value: string | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

function money(value: number, currency: string) {
  return new Intl.NumberFormat("ar", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + " " + currency;
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("ar", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

const statusLabel: Record<string, string> = {
  draft: "مسودة", issued: "صادرة", recorded: "مسجلة", partially_paid: "مدفوعة جزئياً", paid: "مدفوعة",
};

export function DashboardScreen() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [profit, setProfit] = useState<ProfitAndLoss | null>(null);
  const [receivables, setReceivables] = useState<AgingReport | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [invoices, setInvoices] = useState<DocumentRow[]>([]);
  const [bills, setBills] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const company = companies.find((item) => item.id === companyId);
  const currency = company?.baseCurrency ?? "USD";
  const activity = useMemo<ActivityRow[]>(() => [
    ...invoices.map((row) => ({ ...row, kind: "invoice" as const })),
    ...bills.map((row) => ({ ...row, kind: "bill" as const })),
  ].sort((a, b) => b.issueDate.localeCompare(a.issueDate)).slice(0, 8), [invoices, bills]);
  const outstanding = number(receivables?.totals?.total);
  const today = new Date();
  const greeting = today.getHours() < 12 ? "صباح الخير" : today.getHours() < 17 ? "مساء الخير" : "أهلاً بعودتك";

  useEffect(() => {
    let active = true;
    fetch("/api/companies", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل المؤسسات.");
        return result.companies as Company[];
      })
      .then((list) => {
        if (!active) return;
        setCompanies(list);
        setCompanyId(list[0]?.id ?? "");
        if (!list.length) setLoading(false);
      })
      .catch((cause: unknown) => {
        if (active) { setError(cause instanceof Error ? cause.message : "تعذر تحميل المؤسسات."); setLoading(false); }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    const endDate = new Date().toISOString().slice(0, 10);
    const startDate = `${endDate.slice(0, 4)}-01-01`;
    const query = `?companyId=${encodeURIComponent(companyId)}&limit=100`;
    Promise.all([
      fetch(`/api/reports/profit-and-loss?companyId=${encodeURIComponent(companyId)}&startDate=${startDate}&endDate=${endDate}`, { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل ملخص الأرباح والخسائر.");
        return result.report as ProfitAndLoss;
      }),
      fetch(`/api/sales/invoices${query}`, { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل فواتير المبيعات.");
        return (result.invoices?.rows ?? []) as DocumentRow[];
      }),
      fetch(`/api/purchasing/bills${query}`, { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل فواتير المشتريات.");
        return (result.bills?.rows ?? []) as DocumentRow[];
      }),
      fetch(`/api/reports/aging/receivables?companyId=${encodeURIComponent(companyId)}`, { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل الذمم المدينة.");
        return result.report as AgingReport;
      }),

    ]).then(([report, sales, purchases, aging]) => {
      if (!active) return;
      setProfit(report);
      setInvoices(sales);
      setBills(purchases);
      setReceivables(aging);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "تعذر تحميل بيانات لوحة المعلومات.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [companyId, refreshKey, setReceivables]);

  return (
    <main className="rb-dashboard px-4 py-6 text-[#17211d] sm:px-6 lg:px-8" dir="rtl">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div><p className="mb-2 text-[11px] text-[#87938c]">{new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(today)}</p><h1 className="text-[25px] font-bold tracking-tight">{greeting} <span aria-hidden="true">✦</span></h1><p className="mt-2 text-[12px] text-[#7b8982]">هذه صورة واضحة لأداء منشأتك وحركتها المالية.</p></div>
        <div className="flex flex-wrap items-center gap-2"><label className="flex h-10 items-center gap-2 rounded-xl border border-[#e5eae7] bg-white px-3 text-[11px] text-[#64736b]"><Building2 size={15} /><select aria-label="اختيار المؤسسة" value={companyId} onChange={(event) => { setLoading(true); setCompanyId(event.target.value); }} className="max-w-[180px] bg-transparent font-semibold outline-none" disabled={!companies.length}>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="button" onClick={() => { setLoading(true); setRefreshKey((value) => value + 1); }} className="grid h-10 w-10 place-items-center rounded-xl border border-[#e5eae7] bg-white text-[#64736b] hover:bg-[#f7faf8]" aria-label="تحديث البيانات"><RefreshCw size={15} /></button></div>
      </header>

      <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "إجمالي الإيرادات", value: number(profit?.totalIncome), icon: ArrowDownLeft, tone: "green", hint: "من القيود المرحلة منذ بداية السنة" },
          { label: "إجمالي المصروفات", value: number(profit?.totalExpenses), icon: ArrowUpLeft, tone: "amber", hint: "من القيود المرحلة منذ بداية السنة" },
          { label: "صافي الربح", value: number(profit?.netIncome), icon: TrendingUp, tone: "blue", hint: "الإيرادات ناقص المصروفات" },
          { label: "ذمم العملاء المفتوحة", value: outstanding, icon: Wallet, tone: "violet", hint: `${invoices.filter((row) => number(row.total) > number(row.amountPaid)).length} فاتورة ضمن أحدث 100 فاتورة` },
        ].map((metric) => <article key={metric.label} className="rb-metric-card"><div className="mb-5 flex items-center justify-between"><span className="text-[11px] font-medium text-[#77857d]">{metric.label}</span><span className={`rb-metric-icon ${metric.tone}`}><metric.icon size={17} /></span></div><div className="text-[23px] font-bold tracking-tight tabular-nums">{loading || error ? "—" : money(metric.value, currency)}</div><p className="mt-3 text-[9px] text-[#98a29c]">{metric.hint}</p></article>)}
      </section>

      <section className="mb-6 grid gap-4 xl:grid-cols-[1.3fr_.7fr]">
        <article className="rb-panel p-5"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-[13px] font-bold">آخر المستندات</h2><p className="mt-1 text-[10px] text-[#929c96]">أحدث فواتير المبيعات والمشتريات</p></div><Link href="/invoices" className="flex items-center gap-1 text-[10px] font-bold text-[#087f5b]">كل الفواتير <ArrowLeft size={13} /></Link></div>
          {error ? <p role="alert" className="rounded-xl border border-[#f1d9d5] bg-[#fff7f5] p-3 text-xs text-[#a13e32]">{error}</p> : loading ? <div className="space-y-3 py-4">{[1,2,3].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-[#f4f6f5]" />)}</div> : activity.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-right"><thead><tr className="border-b border-[#edf0ee] text-[9px] text-[#98a29c]"><th className="pb-3 font-medium">المستند</th><th className="pb-3 font-medium">الطرف</th><th className="pb-3 font-medium">التاريخ</th><th className="pb-3 font-medium">الإجمالي</th><th className="pb-3 font-medium">الحالة</th></tr></thead><tbody>{activity.map((row) => <tr key={`${row.kind}-${row.id}`} className="border-b border-[#f1f3f2] last:border-0"><td className="py-3"><span className="flex items-center gap-2"><span className={`grid h-8 w-8 place-items-center rounded-lg ${row.kind === "invoice" ? "bg-[#eaf5ef] text-[#087f5b]" : "bg-[#fff3e8] text-[#bd783b]"}`}>{row.kind === "invoice" ? <ArrowDownLeft size={15} /> : <ShoppingCart size={14} />}</span><span><b className="block text-[10px]">{row.invoiceNumber ?? row.billNumber ?? "مستند"}</b><small className="text-[9px] text-[#9aa49e]">{row.kind === "invoice" ? "فاتورة مبيعات" : "فاتورة مشتريات"}</small></span></span></td><td className="py-3 text-[10px]">{row.customerName ?? row.vendorName ?? "—"}</td><td className="py-3 text-[9px] text-[#89958f]">{dateLabel(row.issueDate)}</td><td className="py-3 text-[10px] font-bold tabular-nums">{money(number(row.total), row.currency)}</td><td className="py-3"><span className="rounded-full bg-[#f1f5f2] px-2 py-1 text-[9px] text-[#64736b]">{statusLabel[row.status] ?? row.status}</span></td></tr>)}</tbody></table></div> : <div className="py-10 text-center"><FileText className="mx-auto mb-2 text-[#b6c0ba]" size={24} /><p className="text-xs font-semibold text-[#69766f]">لا توجد مستندات حتى الآن</p><p className="mt-1 text-[10px] text-[#9aa49e]">ستظهر أحدث الفواتير هنا بعد تسجيلها.</p></div>}
        </article>
        <article className="rb-panel p-5"><div className="mb-4"><h2 className="text-[13px] font-bold">إنجاز سريع</h2><p className="mt-1 text-[10px] text-[#929c96]">ابدأ إجراءً شائعاً مباشرة</p></div><div className="space-y-2">
          <Link href="/invoices" className="rb-quick-link"><span className="bg-[#eaf5ef] text-[#087f5b]"><FilePlus2 size={17} /></span><span><b>إنشاء فاتورة مبيعات</b><small>تسجيل عملية بيع جديدة</small></span><ArrowUpRight size={15} /></Link>
          <Link href="/bills" className="rb-quick-link"><span className="bg-[#fff3e8] text-[#bd783b]"><ShoppingCart size={17} /></span><span><b>تسجيل فاتورة مشتريات</b><small>إضافة التزام أو مشتريات</small></span><ArrowUpRight size={15} /></Link>
          <Link href="/receipts" className="rb-quick-link"><span className="bg-[#edf2fc] text-[#5278bd]"><Banknote size={17} /></span><span><b>تسجيل سند قبض</b><small>تسجيل مبلغ مستلم من عميل</small></span><ArrowUpRight size={15} /></Link>
          <Link href="/reports" className="rb-quick-link"><span className="bg-[#f4effa] text-[#8b69ad]"><CalendarDays size={17} /></span><span><b>عرض التقارير المالية</b><small>متابعة الأداء والنتائج</small></span><ArrowUpRight size={15} /></Link>
        </div><div className="mt-5 rounded-xl bg-[#f4f8f5] p-3"><div className="flex items-center gap-2 text-[#087f5b]"><Activity size={14} /><b className="text-[10px]">مؤشرات موثوقة</b></div><p className="mt-1 text-[9px] leading-5 text-[#77857d]">تُحتسب النتائج المالية من قيود اليومية المرحلة، ولا تُعرض أرقام افتراضية.</p></div></article>
      </section>

      <section className="grid gap-4 sm:grid-cols-2"><article className="rb-panel flex items-center gap-4 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#eaf5ef] text-[#087f5b]"><FileText size={20} /></span><div className="min-w-0 flex-1"><b className="text-[12px]">فواتير المبيعات</b><p className="mt-1 text-[10px] text-[#929c96]">{invoices.length} مستند في القائمة الحالية</p></div><Link href="/invoices" aria-label="فتح فواتير المبيعات" className="rounded-lg border border-[#e7ece9] p-2 text-[#64736b]"><ArrowLeft size={15} /></Link></article><article className="rb-panel flex items-center gap-4 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#fff3e8] text-[#bd783b]"><ShoppingCart size={20} /></span><div className="min-w-0 flex-1"><b className="text-[12px]">فواتير المشتريات</b><p className="mt-1 text-[10px] text-[#929c96]">{bills.length} مستند في القائمة الحالية</p></div><Link href="/bills" aria-label="فتح فواتير المشتريات" className="rounded-lg border border-[#e7ece9] p-2 text-[#64736b]"><ArrowLeft size={15} /></Link></article></section>
      <div className="mt-5 flex items-center justify-between text-[9px] text-[#a0aaa4]"><span>البيانات المالية مرتبطة بالمؤسسة المحددة.</span><span>تحديث مباشر عند إعادة تحميل الصفحة</span></div>
    </main>
  );
}

