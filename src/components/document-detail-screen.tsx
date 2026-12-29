"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Kind = "invoice" | "bill";
type Company = { id: string; name: string; baseCurrency: string };
type Party = { id: string; displayName: string; currency: string };
type CatalogItem = { id: string; name: string; salesPrice: string; purchasePrice: string };
type TaxCode = { id: string; code: string; name: string; appliesTo: string };
type MasterData = { customers: Party[]; vendors: Party[]; items: CatalogItem[]; taxCodes: TaxCode[] };
type DetailLine = {
  id: string; itemId: string | null; taxCodeId: string | null; description: string;
  quantity: string; unitPrice: string; lineSubtotal: string; taxRate: string;
  taxAmount: string; lineTotal: string; itemName: string | null; taxCodeName: string | null;
};
type Detail = {
  id: string; invoiceNumber?: string; billNumber?: string; customerId?: string; vendorId?: string;
  customerName?: string; vendorName?: string; issueDate: string; dueDate: string; currency: string;
  subtotal: string; taxTotal: string; total: string; amountPaid: string; status: string;
  memo: string | null; vendorReference?: string | null;
};
type LineDraft = { description: string; quantity: string; unitPrice: string; itemId: string; taxCodeId: string };

const emptyMasterData: MasterData = { customers: [], vendors: [], items: [], taxCodes: [] };

export function DocumentDetailScreen({ kind, documentId }: { kind: Kind; documentId: string }) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [masterData, setMasterData] = useState<MasterData>(emptyMasterData);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [memo, setMemo] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [vendorReference, setVendorReference] = useState("");
  const [partyId, setPartyId] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [currency, setCurrency] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const endpoint = kind === "invoice" ? "/api/sales/invoices/" : "/api/purchasing/bills/";
  const title = kind === "invoice" ? "فاتورة المبيعات" : "فاتورة المشتريات";
  const parties = kind === "invoice" ? masterData.customers : masterData.vendors;
  const editable = detail?.status === "draft";

  useEffect(() => {
    let active = true;
    fetch("/api/companies").then((response) => response.json()).then((result) => {
      if (!active) return;
      const list = (result.companies ?? []) as Company[];
      setCompanies(list);
      if (list.length) setCompanyId(list[0].id);
      else setLoading(false);
    }).catch(() => { if (active) { setError("تعذر تحميل الشركات."); setLoading(false); } });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetch("/api/master-data?companyId=" + encodeURIComponent(companyId)).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل البيانات الأساسية.");
        return result.data as MasterData;
      }),
      fetch(endpoint + documentId + "?companyId=" + encodeURIComponent(companyId)).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل تفاصيل المستند.");
        return result.data as { invoice?: Detail; bill?: Detail; lines: DetailLine[] };
      }),
    ]).then(([catalog, result]) => {
      if (!active) return;
      const record = (kind === "invoice" ? result.invoice : result.bill) ?? null;
      if (!record) throw new Error("لم يتم العثور على المستند.");
      setMasterData(catalog);
      setDetail(record);
      setDocumentNumber(kind === "invoice" ? record.invoiceNumber ?? "" : record.billNumber ?? "");
      setVendorReference(record.vendorReference ?? "");
      setPartyId(kind === "invoice" ? record.customerId ?? "" : record.vendorId ?? "");
      setIssueDate(record.issueDate.slice(0, 10));
      setDueDate(record.dueDate.slice(0, 10));
      setCurrency(record.currency);
      setMemo(record.memo ?? "");
      setLines(result.lines.map((line) => ({
        description: line.description, quantity: line.quantity, unitPrice: line.unitPrice,
        itemId: line.itemId ?? "", taxCodeId: line.taxCodeId ?? "",
      })));
      setEditing(false);
      setError("");
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "تعذر تحميل المستند.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [companyId, documentId, endpoint, kind]);

  function updateLine(index: number, field: keyof LineDraft, value: string) {
    setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, [field]: value } : line));
  }

  function changeItem(index: number, itemId: string) {
    const item = masterData.items.find((entry) => entry.id === itemId);
    setLines((current) => current.map((line, lineIndex) => lineIndex === index ? {
      ...line, itemId, description: item?.name ?? line.description,
      unitPrice: item ? (kind === "invoice" ? item.salesPrice : item.purchasePrice) : line.unitPrice,
    } : line));
  }

  async function cancelEditing() {
    setEditing(false);
    setError("");
    if (!companyId) return;
    try {
      const response = await fetch(endpoint + documentId + "?companyId=" + encodeURIComponent(companyId));
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر استعادة بيانات المستند.");
      const record = (kind === "invoice" ? result.data.invoice : result.data.bill) as Detail;
      setDetail(record);
      setDocumentNumber(kind === "invoice" ? record.invoiceNumber ?? "" : record.billNumber ?? "");
      setVendorReference(record.vendorReference ?? "");
      setPartyId(kind === "invoice" ? record.customerId ?? "" : record.vendorId ?? "");
      setIssueDate(record.issueDate.slice(0, 10));
      setDueDate(record.dueDate.slice(0, 10));
      setCurrency(record.currency);
      setMemo(record.memo ?? "");
      setLines(result.data.lines.map((line: DetailLine) => ({
        description: line.description, quantity: line.quantity, unitPrice: line.unitPrice,
        itemId: line.itemId ?? "", taxCodeId: line.taxCodeId ?? "",
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر استعادة بيانات المستند.");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !companyId) return;
    setSaving(true);
    setError("");
    const payload = {
      companyId, documentNumber, issueDate, dueDate, currency, memo,
      ...(kind === "invoice" ? { customerId: partyId } : { vendorId: partyId, vendorReference }),
      lines: lines.map((line) => ({
        description: line.description, quantity: line.quantity, unitPrice: line.unitPrice,
        ...(line.itemId ? { itemId: line.itemId } : {}),
        ...(line.taxCodeId ? { taxCodeId: line.taxCodeId } : {}),
      })),
    };
    try {
      const response = await fetch(endpoint + documentId, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر حفظ التعديلات.");
      setEditing(false);
      const refresh = await fetch(endpoint + documentId + "?companyId=" + encodeURIComponent(companyId));
      const refreshed = await refresh.json();
      if (!refresh.ok) throw new Error(refreshed.error ?? "تم الحفظ، لكن تعذر تحديث العرض.");
      const record = (kind === "invoice" ? refreshed.data.invoice : refreshed.data.bill) as Detail;
      setDetail(record);
      setDocumentNumber(kind === "invoice" ? record.invoiceNumber ?? "" : record.billNumber ?? "");
      setLines(refreshed.data.lines.map((line: DetailLine) => ({
        description: line.description, quantity: line.quantity, unitPrice: line.unitPrice,
        itemId: line.itemId ?? "", taxCodeId: line.taxCodeId ?? "",
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ التعديلات.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main dir="rtl" className="min-h-screen bg-[#f5f7f8] p-8 text-sm text-[#65756d]">جارٍ تحميل تفاصيل المستند...</main>;

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f7f8] px-4 py-7 text-[#15231f] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div><a href={kind === "invoice" ? "/invoices" : "/bills"} className="text-xs font-bold text-[#087f5b]">← العودة إلى القائمة</a><p className="mt-4 text-xs text-[#89958f]">المبيعات والمشتريات</p><h1 className="mt-1 text-2xl font-bold">{title}</h1></div>
          <label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event) => setCompanyId(event.target.value)} className="h-10 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
        </header>
        {error && <p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        {!detail ? <section className="rounded-2xl border border-[#e5ece7] bg-white p-8 text-center text-sm text-[#89958f]">تعذر العثور على المستند في الشركة المحددة.</section> : (
          <form onSubmit={save} className="space-y-5">
            <section className="rounded-2xl border border-[#e5ece7] bg-white p-5 sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-lg font-bold">{documentNumber || "—"}</h2><p className="mt-1 text-xs text-[#89958f]">{kind === "invoice" ? detail.customerName : detail.vendorName} · {detail.status}</p></div>
                {editable && !editing && <button type="button" onClick={() => setEditing(true)} className="h-10 rounded-xl bg-[#087f5b] px-4 text-xs font-bold text-white">تعديل المسودة</button>}
                {editing && <div className="flex gap-2"><button type="button" onClick={() => void cancelEditing()} className="h-10 rounded-xl border border-[#e1e9e4] px-4 text-xs">إلغاء</button><button disabled={saving} className="h-10 rounded-xl bg-[#087f5b] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? "جارٍ الحفظ..." : "حفظ التعديلات"}</button></div>}
              </div>
              {!editable && <p className="mb-4 rounded-xl bg-[#f8faf9] p-3 text-xs text-[#65756d]">هذا المستند غير قابل للتحرير بعد الترحيل. استخدم إجراء عكس القيد عند الحاجة إلى تصحيح محاسبي.</p>}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-semibold text-[#52635a]">رقم المستند<input disabled={!editing} required value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>
                <label className="text-xs font-semibold text-[#52635a]">{kind === "invoice" ? "العميل" : "المورد"}<select disabled={!editing} required value={partyId} onChange={(event) => setPartyId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm disabled:bg-[#f8faf9]">{parties.map((party) => <option key={party.id} value={party.id}>{party.displayName}</option>)}</select></label>
                <label className="text-xs font-semibold text-[#52635a]">تاريخ المستند<input disabled={!editing} type="date" required value={issueDate} onChange={(event) => setIssueDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>
                <label className="text-xs font-semibold text-[#52635a]">تاريخ الاستحقاق<input disabled={!editing} type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>
                <label className="text-xs font-semibold text-[#52635a]">العملة<input disabled={!editing} required maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm uppercase disabled:bg-[#f8faf9]"/></label>
                {kind === "bill" && <label className="text-xs font-semibold text-[#52635a]">مرجع المورد<input disabled={!editing} value={vendorReference} onChange={(event) => setVendorReference(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>}
                <label className="text-xs font-semibold text-[#52635a] sm:col-span-2 lg:col-span-2">ملاحظات<textarea disabled={!editing} value={memo} onChange={(event) => setMemo(event.target.value)} rows={2} className="mt-2 w-full rounded-xl border border-[#e1e9e4] p-3 text-sm disabled:bg-[#f8faf9]"/></label>
              </div>
            </section>
            <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
              <div className="flex items-center justify-between border-b border-[#edf1ee] p-5"><h2 className="font-bold">بنود المستند</h2>{editing && <button type="button" onClick={() => setLines((current) => [...current, { description: "", quantity: "1.0000", unitPrice: "0.0000", itemId: "", taxCodeId: "" }])} className="text-xs font-bold text-[#087f5b]">+ إضافة بند</button>}</div>
              <div className="space-y-4 p-5">
                {lines.map((line, index) => <div key={index} className="grid grid-cols-1 gap-3 rounded-xl border border-[#edf1ee] p-4 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="text-xs text-[#65756d] lg:col-span-2">الوصف<input disabled={!editing} required value={line.description} onChange={(event) => updateLine(index, "description", event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>
                  <label className="text-xs text-[#65756d]">الصنف<select disabled={!editing} value={line.itemId} onChange={(event) => changeItem(index, event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e1e9e4] bg-white px-2 text-sm disabled:bg-[#f8faf9]"><option value="">بدون صنف</option>{masterData.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <label className="text-xs text-[#65756d]">الكمية<input disabled={!editing} required value={line.quantity} onChange={(event) => updateLine(index, "quantity", event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>
                  <label className="text-xs text-[#65756d]">سعر الوحدة<input disabled={!editing} required value={line.unitPrice} onChange={(event) => updateLine(index, "unitPrice", event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e1e9e4] px-3 text-sm disabled:bg-[#f8faf9]"/></label>
                  <label className="text-xs text-[#65756d]">الضريبة<select disabled={!editing} value={line.taxCodeId} onChange={(event) => updateLine(index, "taxCodeId", event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e1e9e4] bg-white px-2 text-sm disabled:bg-[#f8faf9]"><option value="">بدون ضريبة</option>{masterData.taxCodes.filter((tax) => tax.appliesTo === "both" || tax.appliesTo === (kind === "invoice" ? "sales" : "purchase")).map((tax) => <option key={tax.id} value={tax.id}>{tax.code} · {tax.name}</option>)}</select></label>
                  {editing && lines.length > 1 && <button type="button" onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))} className="self-end text-xs text-[#a13e32]">حذف البند</button>}
                </div>)}
              </div>
            </section>
            <section className="rounded-2xl border border-[#e5ece7] bg-white p-5">
              <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4"><div><p className="text-xs text-[#89958f]">الإجمالي الحالي</p><p className="mt-1 font-bold">{detail.total} {detail.currency}</p></div><div><p className="text-xs text-[#89958f]">المسدد</p><p className="mt-1 font-bold">{detail.amountPaid} {detail.currency}</p></div><div><p className="text-xs text-[#89958f]">عدد البنود</p><p className="mt-1 font-bold">{lines.length}</p></div><div><p className="text-xs text-[#89958f]">احتساب الإجمالي</p><p className="mt-1 font-bold">يُحدّث عند الحفظ</p></div></div>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}
