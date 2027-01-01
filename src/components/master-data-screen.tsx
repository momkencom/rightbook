"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Plus, RefreshCw, Search } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type Customer = { id: string; code: string; displayName: string; currency: string; email?: string | null; phone?: string | null; taxNumber?: string | null; status: string };

type Props = { kind: "customers" | "vendors" };

const labels = {
  customers: { title: "العملاء", singular: "عميل", endpoint: "/api/master-data/customers", empty: "لا يوجد عملاء بعد." },
  vendors: { title: "الموردون", singular: "مورد", endpoint: "/api/master-data/vendors", empty: "لا يوجد موردون بعد." },
};

export function MasterDataScreen({ kind }: Props) {
  const config = labels[kind];
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [rows, setRows] = useState<Customer[]>([]);
  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editTaxNumber, setEditTaxNumber] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/companies").then((response) => response.json()).then((result) => {
      if (!active) return;
      const list = (result.companies ?? []) as Company[];
      setCompanies(list);
      if (list.length) {
        setCompanyId(list[0].id);
        setCurrency(list[0].baseCurrency);
      }
    }).catch(() => { if (active) setError("تعذر تحميل الشركات."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function loadRows() {
    if (!companyId) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/master-data?companyId=" + encodeURIComponent(companyId));
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تحميل البيانات.");
      setRows((result.data?.[kind] ?? []) as Customer[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحميل البيانات.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    fetch("/api/master-data?companyId=" + encodeURIComponent(companyId))
      .then((response) => response.json().then((result) => ({ response, result })))
      .then(({ response, result }) => {
        if (!active) return;
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل البيانات.");
        setRows((result.data?.[kind] ?? []) as Customer[]);
        setError("");
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "تعذر تحميل البيانات.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [companyId, kind]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, code, displayName, currency, email: email || undefined }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ السجل.");
      setCode("");
      setDisplayName("");
      setEmail("");
      await loadRows();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ السجل.");
    } finally {
      setSaving(false);
    }
  }


  function beginEdit(row: Customer) {
    setEditing(row);
    setEditName(row.displayName);
    setEditEmail(row.email ?? "");
    setEditPhone(row.phone ?? "");
    setEditTaxNumber(row.taxNumber ?? "");
    setError("");
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId || !editing) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/master-data/" + kind + "/" + editing.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, changes: {
          displayName: editName, email: editEmail || null,
          phone: editPhone || null, taxNumber: editTaxNumber || null,
        } }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ التعديلات.");
      setEditing(null);
      await loadRows();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ التعديلات.");
    } finally { setSaving(false); }
  }

  async function toggleArchive(row: Customer) {
    if (!companyId || actionId) return;
    const active = row.status !== "active";
    const confirmation = active ? "إعادة تنشيط هذا السجل؟" : "أرشفة هذا السجل؟ لن يظهر ضمن السجلات النشطة للاستخدام في معاملات جديدة.";
    if (!window.confirm(confirmation)) return;
    setActionId(row.id);
    setError("");
    try {
      const response = await fetch("/api/master-data/" + kind + "/" + row.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تحديث حالة السجل.");
      await loadRows();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحديث حالة السجل.");
    } finally {
      setActionId("");
    }
  }

  const filtered = rows.filter((row) => (row.displayName + " " + row.code).toLowerCase().includes(search.toLowerCase()));

  return (
    <main className="rb-screen rb-screen min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="rb-screen-inner rb-screen-inner mx-auto max-w-6xl">
        <header className="rb-page-heading rb-page-heading mb-7 flex flex-wrap items-end justify-between gap-4">
          <div><p className="mb-1 text-xs text-[#89958f]">إدارة البيانات الأساسية</p><h1 className="text-2xl font-bold">{config.title}</h1><p className="mt-2 text-sm text-[#7b8982]">إضافة وعرض {config.title.toLowerCase()} المرتبطين بالشركة المحددة.</p></div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-[#65756d]">الشركة</label>
            <select value={companyId} onChange={(event)=>{const next=event.target.value;setLoading(true);setCompanyId(next);const selected=companies.find((company)=>company.id===next);if(selected)setCurrency(selected.baseCurrency);}} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm outline-none focus:border-[#087f5b]">
              {companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}
            </select>
          </div>
        </header>

        <section className="mb-6 rb-panel p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2"><span className="rounded-lg bg-[#eaf6f0] p-2 text-[#087f5b]"><Plus size={17}/></span><h2 className="font-bold">إضافة {config.singular} جديد</h2></div>
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-[#52635a]">الرمز<input required value={code} onChange={(event)=>setCode(event.target.value)} placeholder="CUS-001" className="mt-2 h-11 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm font-normal outline-none focus:border-[#087f5b]"/></label>
            <label className="text-xs font-semibold text-[#52635a]">الاسم<input required value={displayName} onChange={(event)=>setDisplayName(event.target.value)} placeholder="اسم العميل أو المورد" className="mt-2 h-11 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm font-normal outline-none focus:border-[#087f5b]"/></label>
            <label className="text-xs font-semibold text-[#52635a]">العملة<input required maxLength={3} value={currency} onChange={(event)=>setCurrency(event.target.value.toUpperCase())} className="mt-2 h-11 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm font-normal uppercase outline-none focus:border-[#087f5b]"/></label>
            <label className="text-xs font-semibold text-[#52635a]">البريد الإلكتروني<input type="email" value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="name@example.com" className="mt-2 h-11 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm font-normal outline-none focus:border-[#087f5b]"/></label>
            <div className="sm:col-span-2 lg:col-span-4"><button disabled={saving || !companyId} className="h-11 rounded-xl bg-[#087f5b] px-6 text-sm font-bold text-white transition hover:bg-[#066b4d] disabled:opacity-50">{saving ? "جارٍ الحفظ..." : "حفظ " + config.singular}</button></div>
          </form>
        </section>

        <section className="overflow-hidden rb-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] p-5">
            <div><h2 className="font-bold">قائمة {config.title}</h2><p className="mt-1 text-xs text-[#89958f]">{rows.length} سجل</p></div>
            <div className="flex items-center gap-2">
              <div className="flex h-10 items-center gap-2 rounded-xl border border-[#e1e9e4] px-3"><Search size={15} className="text-[#89958f]"/><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="بحث بالاسم أو الرمز" className="w-40 bg-transparent text-xs outline-none sm:w-52"/></div>
              <button onClick={()=>void loadRows()} aria-label="تحديث" className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button>
            </div>
          </div>
          {error && <p role="alert" className="m-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
          {editing && <section className="border-b border-[#edf1ee] bg-[#f8fbf9] p-5">
            <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">تعديل {config.singular}: {editing.code}</h3><button type="button" onClick={()=>setEditing(null)} className="text-xs text-[#65756d]">إلغاء</button></div>
            <form onSubmit={saveEdit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-semibold text-[#52635a]">الاسم<input required value={editName} onChange={(event)=>setEditName(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"/></label>
              <label className="text-xs font-semibold text-[#52635a]">البريد الإلكتروني<input type="email" value={editEmail} onChange={(event)=>setEditEmail(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"/></label>
              <label className="text-xs font-semibold text-[#52635a]">الهاتف<input value={editPhone} onChange={(event)=>setEditPhone(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"/></label>
              <label className="text-xs font-semibold text-[#52635a]">الرقم الضريبي<input value={editTaxNumber} onChange={(event)=>setEditTaxNumber(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"/></label>
              <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4"><button disabled={saving} className="h-10 rounded-xl bg-[#087f5b] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? "جارٍ الحفظ..." : "حفظ التعديلات"}</button><span className="text-[11px] text-[#89958f]">الرمز والعملة محفوظان دون تغيير لحماية أرصدة المعاملات السابقة.</span></div>
            </form>
          </section>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] text-right">
              <thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">الرمز</th><th className="px-5 py-3">الاسم</th><th className="px-5 py-3">البريد الإلكتروني</th><th className="px-5 py-3">العملة</th><th className="px-5 py-3">الحالة</th><th className="px-5 py-3">إجراء</th></tr></thead>
              <tbody>{loading ? <tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr> : filtered.length === 0 ? <tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">{config.empty}</td></tr> : filtered.map((row)=><tr key={row.id} className="border-t border-[#f0f3f1] text-sm"><td className="px-5 py-4 font-mono text-xs text-[#687871]">{row.code}</td><td className="px-5 py-4 font-semibold">{row.displayName}</td><td className="px-5 py-4 text-xs text-[#89958f]">{row.email || "—"}</td><td className="px-5 py-4 text-xs">{row.currency}</td><td className="px-5 py-4"><span className={"rounded-full px-3 py-1 text-[10px] " + (row.status === "active" ? "bg-[#eaf6f0] text-[#087f5b]" : "bg-[#f1f3f2] text-[#65756d]")}>{row.status === "active" ? "نشط" : "مؤرشف"}</span></td><td className="px-5 py-4"><div className="flex items-center gap-3"><button onClick={()=>beginEdit(row)} className="text-xs font-semibold text-[#526b5d]">تعديل</button><button disabled={actionId === row.id} onClick={() => void toggleArchive(row)} className="text-xs font-semibold text-[#087f5b] disabled:opacity-50">{actionId === row.id ? "جارٍ التحديث..." : row.status === "active" ? "أرشفة" : "إعادة تنشيط"}</button></div></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
