"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Plus } from "lucide-react";
import { RefreshCw, Search } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type Party = { id: string; displayName: string; currency: string };
type CatalogItem = { id: string; name: string; salesPrice: string; purchasePrice: string };
type TaxCode = { id: string; code: string; name: string; appliesTo: string };
type MasterData = { customers: Party[]; vendors: Party[]; items: CatalogItem[]; taxCodes: TaxCode[]; accounts: Array<{ id: string; code: string; type: string }> };
type DocumentRow = {
  id: string; invoiceNumber?: string; billNumber?: string; customerName?: string; vendorName?: string;
  issueDate: string; dueDate: string; currency: string; total: string; amountPaid: string; status: string;
};

const config = {
  invoices: { title: "فواتير المبيعات", endpoint: "/api/sales/invoices", key: "invoices" },
  bills: { title: "فواتير المشتريات", endpoint: "/api/purchasing/bills", key: "bills" },
} as const;

const initialIssueDate = new Date().toISOString().slice(0, 10);
const initialDueDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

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
  const [masterData, setMasterData] = useState<MasterData>({ customers: [], vendors: [], items: [], taxCodes: [], accounts: [] });
  const [showCreate, setShowCreate] = useState(false);
  const [partyId, setPartyId] = useState("");
  const [itemId, setItemId] = useState("");
  const [taxCodeId, setTaxCodeId] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [issueDate, setIssueDate] = useState(initialIssueDate);
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [quantity, setQuantity] = useState("1.0000");
  const [unitPrice, setUnitPrice] = useState("0.0000");
  const [saving, setSaving] = useState(false);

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

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    fetch("/api/master-data?companyId=" + encodeURIComponent(companyId))
      .then((response) => response.json().then((result) => ({ response, result })))
      .then(({ response, result }) => {
        if (!active) return;
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل بيانات إنشاء المستند.");
        const data = result.data as MasterData;
        setMasterData(data);
        const parties = kind === "invoices" ? data.customers : data.vendors;
        if (parties.length) setPartyId(parties[0].id);
        if (data.items.length) {
          setItemId(data.items[0].id);
          setUnitPrice(kind === "invoices" ? data.items[0].salesPrice : data.items[0].purchasePrice);
        }
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "تعذر تحميل بيانات إنشاء المستند."); });
    return () => { active = false; };
  }, [companyId, kind]);

  const parties = kind === "invoices" ? masterData.customers : masterData.vendors;
  const selectedParty = parties.find((party) => party.id === partyId);
  const selectedItem = masterData.items.find((item) => item.id === itemId);
  const applicableTaxCodes = masterData.taxCodes.filter((tax) => tax.appliesTo === "both" || tax.appliesTo === (kind === "invoices" ? "sales" : "purchase"));

  function changeItem(nextId: string) {
    setItemId(nextId);
    const item = masterData.items.find((entry) => entry.id === nextId);
    if (item) setUnitPrice(kind === "invoices" ? item.salesPrice : item.purchasePrice);
  }

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId || !partyId || !selectedItem) return;
    setSaving(true);
    setError("");
    const payload = {
      companyId,
      ...(kind === "invoices" ? { customerId: partyId } : { vendorId: partyId }),
      documentNumber, issueDate, dueDate,
      currency: selectedParty?.currency ?? companies.find((company) => company.id === companyId)?.baseCurrency ?? "USD",
      lines: [{ description: selectedItem.name, quantity, unitPrice, itemId, ...(taxCodeId ? { taxCodeId } : {}) }],
    };
    try {
      const response = await fetch(view.endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء المسودة.");
      setShowCreate(false);
      setDocumentNumber("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر إنشاء المسودة.");
    } finally {
      setSaving(false);
    }
  }

  async function postDocument(row: DocumentRow) {
    if (!companyId) return;
    const account = masterData.accounts.find((entry) => entry.code === (kind === "invoices" ? "1100" : "2000") &&
      entry.type === (kind === "invoices" ? "asset" : "liability"));
    if (!account) {
      setError("الحساب الافتراضي للذمم غير موجود في دليل الحسابات.");
      return;
    }
    setError("");
    try {
      const id = row.id;
      const response = await fetch(view.endpoint + "/" + id + "/post", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          ...(kind === "invoices" ? { receivableAccountId: account.id } : { payableAccountId: account.id }),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر ترحيل المستند.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر ترحيل المستند.");
    }
  }

  const filtered = rows.filter((row)=>{
    const number = kind === "invoices" ? row.invoiceNumber : row.billNumber;
    const party = kind === "invoices" ? row.customerName : row.vendorName;
    return (number + " " + party).toLowerCase().includes(search.toLowerCase());
  });

  return (
    <main className="rb-screen rb-screen min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="rb-screen-inner rb-screen-inner mx-auto max-w-6xl">
        <header className="rb-page-heading rb-page-heading mb-7 flex flex-wrap items-end justify-between gap-4">
          <div><p className="mb-1 text-xs text-[#89958f]">المبيعات والمشتريات</p><h1 className="text-2xl font-bold">{view.title}</h1><p className="mt-2 text-sm text-[#7b8982]">متابعة المستندات وحالات السداد للشركة المحددة.</p><a href={kind==="invoices"?"/payments/receipts":"/payments/vendor"} className="mt-3 inline-flex text-xs font-bold text-[#087f5b]">{kind==="invoices"?"إدارة سندات القبض ←":"إدارة سندات الصرف ←"}</a></div>
          <label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>{setLoading(true);setCompanyId(event.target.value);}} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm outline-none focus:border-[#087f5b]">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
        </header>
        {showCreate && <section className="mb-6 rb-panel p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">إنشاء مسودة {kind === "invoices" ? "فاتورة مبيعات" : "فاتورة مشتريات"}</h2><button type="button" onClick={()=>setShowCreate(false)} className="text-xs text-[#89958f]">إغلاق</button></div>
          <form onSubmit={createDraft} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-[#52635a]">رقم المستند<input required value={documentNumber} onChange={(event)=>setDocumentNumber(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm outline-none focus:border-[#087f5b]"/></label>
            <label className="text-xs font-semibold text-[#52635a]">{kind === "invoices" ? "العميل" : "المورد"}<select required value={partyId} onChange={(event)=>setPartyId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{parties.map((party)=><option key={party.id} value={party.id}>{party.displayName} · {party.currency}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">تاريخ المستند<input type="date" required value={issueDate} onChange={(event)=>setIssueDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">تاريخ الاستحقاق<input type="date" required value={dueDate} onChange={(event)=>setDueDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">الصنف أو الخدمة<select required value={itemId} onChange={(event)=>changeItem(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{masterData.items.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">الكمية<input required value={quantity} onChange={(event)=>setQuantity(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">سعر الوحدة<input required value={unitPrice} onChange={(event)=>setUnitPrice(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">الضريبة<select value={taxCodeId} onChange={(event)=>setTaxCodeId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="">بدون ضريبة</option>{applicableTaxCodes.map((tax)=><option key={tax.id} value={tax.id}>{tax.code} · {tax.name}</option>)}</select></label>
            <div className="flex items-end sm:col-span-2 lg:col-span-4"><button disabled={saving || !parties.length || !masterData.items.length} className="h-11 rounded-xl bg-[#087f5b] px-6 text-sm font-bold text-white disabled:opacity-50">{saving ? "جارٍ الحفظ..." : "حفظ كمسودة"}</button></div>
          </form>
        </section>}
        <section className="overflow-hidden rb-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] p-5">
            <div><h2 className="font-bold">كل المستندات</h2><p className="mt-1 text-xs text-[#89958f]">{rows.length} مستند</p></div>
            <div className="flex items-center gap-2"><button onClick={()=>setShowCreate(!showCreate)} className="flex h-10 items-center gap-2 rounded-xl bg-[#087f5b] px-3 text-xs font-bold text-white"><Plus size={15}/> مسودة جديدة</button><div className="flex h-10 items-center gap-2 rounded-xl border border-[#e1e9e4] px-3"><Search size={15} className="text-[#89958f]"/><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="بحث بالرقم أو الاسم" className="w-40 bg-transparent text-xs outline-none sm:w-52"/></div><button onClick={()=>void load()} aria-label="تحديث" className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button></div>
          </div>
          {error && <p role="alert" className="m-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
          <div className="overflow-x-auto">
            <table className="rb-data-table rb-data-table w-full min-w-[760px] text-right">
              <thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">رقم المستند</th><th className="px-5 py-3">العميل / المورد</th><th className="px-5 py-3">التاريخ</th><th className="px-5 py-3">الاستحقاق</th><th className="px-5 py-3">الإجمالي</th><th className="px-5 py-3">المسدد</th><th className="px-5 py-3">الحالة</th><th className="px-5 py-3">إجراء</th></tr></thead>
              <tbody>{loading ? <tr><td colSpan={8} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr> : filtered.length===0 ? <tr><td colSpan={7} className="p-8 text-center text-sm text-[#89958f]">لا توجد مستندات لعرضها.</td></tr> : filtered.map((row)=><tr key={row.id} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-4 font-semibold text-[#087f5b]"><a className="hover:underline" href={(kind === "invoices" ? "/invoices/" : "/bills/") + row.id}>{kind==="invoices"?row.invoiceNumber:row.billNumber}</a></td><td className="px-5 py-4">{kind==="invoices"?row.customerName:row.vendorName}</td><td className="px-5 py-4 text-[#89958f]">{new Date(row.issueDate).toLocaleDateString("ar")}</td><td className="px-5 py-4 text-[#89958f]">{new Date(row.dueDate).toLocaleDateString("ar")}</td><td className="px-5 py-4 font-bold">{row.total} {row.currency}</td><td className="px-5 py-4">{row.amountPaid} {row.currency}</td><td className="px-5 py-4"><span className="rounded-full bg-[#eaf6f0] px-3 py-1 text-[10px] text-[#087f5b]">{statusLabels[row.status] ?? row.status}</span></td><td className="px-5 py-4">{row.status === "draft" ? <button onClick={()=>void postDocument(row)} className="rounded-lg bg-[#087f5b] px-3 py-1.5 text-[10px] font-bold text-white">ترحيل</button> : <span className="text-[#a2ada6]">—</span>}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
