"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type DocumentRow = {
  id: string; invoiceNumber?: string; billNumber?: string; customerName?: string; vendorName?: string;
  issueDate: string; dueDate: string; currency: string; total: string; amountPaid: string; status: string;
};

const config = {
  invoices: { title: "فواتير المبيعات", endpoint: "/api/sales/invoices", key: "invoices" },
  bills: { title: "فواتير المشتريات", endpoint: "/api/purchasing/bills", key: "bills" },
} as const;

const statusLabels: Record<string, string> = {
  draft: "مسودة", issued: "صادرة", recorded: "مسجلة", partially_paid: "مدفوعة جزئياً", paid: "مدفوعة",
};

export function DocumentListScreen({ kind }: { kind: "invoices" | "bills" }) {
  const view = config[kind];
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/companies").then((response)=>response.json()).then((result)=>{
      if (!active) return;
      const list = (result.companies ?? []) as Company[];
      setCompanies(list);
      if (list.length) setCompanyId(list[0].id);
    }).catch(()=>{if(active)setError("تعذر تحميل الشركات.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  }, []);

  async function load() {
    if (!companyId) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(view.endpoint + "?companyId=" + encodeURIComponent(companyId) + "&limit=100");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تحميل المستندات.");
      const payload = result[view.key];
      setRows((payload?.rows ?? []) as DocumentRow[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحميل المستندات.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    fetch(view.endpoint + "?companyId=" + encodeURIComponent(companyId) + "&limit=100")
      .then((response) => response.json().then((result) => ({ response, result })))
      .then(({ response, result }) => {
        if (!active) return;
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل المستندات.");
        setRows((result[view.key]?.rows ?? []) as DocumentRow[]);
        setError("");
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "تعذر تحميل المستندات.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [companyId, kind, view.endpoint, view.key]);

  const filtered = rows.filter((row)=>{
    const number = kind === "invoices" ? row.invoiceNumber : row.billNumber;
    const party = kind === "invoices" ? row.customerName : row.vendorName;
    return (number + " " + party).toLowerCase().includes(search.toLowerCase());
  });

  return (
    <main className="min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div><p className="mb-1 text-xs text-[#89958f]">المبيعات والمشتريات</p><h1 className="text-2xl font-bold">{view.title}</h1><p className="mt-2 text-sm text-[#7b8982]">متابعة المستندات وحالات السداد للشركة المحددة.</p></div>
          <label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>{setLoading(true);setCompanyId(event.target.value);}} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm outline-none focus:border-[#087f5b]">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
        </header>
        <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] p-5">
            <div><h2 className="font-bold">كل المستندات</h2><p className="mt-1 text-xs text-[#89958f]">{rows.length} مستند</p></div>
            <div className="flex items-center gap-2"><div className="flex h-10 items-center gap-2 rounded-xl border border-[#e1e9e4] px-3"><Search size={15} className="text-[#89958f]"/><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="بحث بالرقم أو الاسم" className="w-40 bg-transparent text-xs outline-none sm:w-52"/></div><button onClick={()=>void load()} aria-label="تحديث" className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button></div>
          </div>
          {error && <p role="alert" className="m-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right">
              <thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">رقم المستند</th><th className="px-5 py-3">العميل / المورد</th><th className="px-5 py-3">التاريخ</th><th className="px-5 py-3">الاستحقاق</th><th className="px-5 py-3">الإجمالي</th><th className="px-5 py-3">المسدد</th><th className="px-5 py-3">الحالة</th></tr></thead>
              <tbody>{loading ? <tr><td colSpan={7} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr> : filtered.length===0 ? <tr><td colSpan={7} className="p-8 text-center text-sm text-[#89958f]">لا توجد مستندات لعرضها.</td></tr> : filtered.map((row)=><tr key={row.id} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-4 font-semibold text-[#087f5b]">{kind==="invoices"?row.invoiceNumber:row.billNumber}</td><td className="px-5 py-4">{kind==="invoices"?row.customerName:row.vendorName}</td><td className="px-5 py-4 text-[#89958f]">{new Date(row.issueDate).toLocaleDateString("ar")}</td><td className="px-5 py-4 text-[#89958f]">{new Date(row.dueDate).toLocaleDateString("ar")}</td><td className="px-5 py-4 font-bold">{row.total} {row.currency}</td><td className="px-5 py-4">{row.amountPaid} {row.currency}</td><td className="px-5 py-4"><span className="rounded-full bg-[#eaf6f0] px-3 py-1 text-[10px] text-[#087f5b]">{statusLabels[row.status] ?? row.status}</span></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
