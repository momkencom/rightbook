"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

const initialPaymentDate = new Date().toISOString().slice(0, 10);
type Company = { id: string; name: string; baseCurrency: string };
type Party = { id: string; displayName: string; currency: string };
type DocumentRow = { id: string; invoiceNumber?: string; billNumber?: string; customerId?: string; vendorId?: string; total: string; amountPaid: string; currency: string; status: string };
type PaymentRow = { id: string; paymentNumber: string; customerName?: string; vendorName?: string; paymentDate: string; amount: string; currency: string; method: string; status: string };
type Account = { id: string; code: string; name: string; type: string };

function units(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole || "0") * 10_000n + BigInt(fraction.padEnd(4, "0").slice(0, 4));
}
function money(value: bigint) {
  return (value / 10_000n).toString() + "." + (value % 10_000n).toString().padStart(4, "0");
}
function safeUnits(value: string): bigint | null {
  if (!/^(0|[1-9]\\d*)(\\.\\d{1,4})?$/.test(value)) return null;
  return units(value);
}
function sumAllocations(values: Record<string, string>): bigint {
  return Object.values(values).reduce((total, value) => total + (safeUnits(value) ?? 0n), 0n);
}

export function PaymentsScreen({ kind }: { kind: "receipts" | "vendor" }) {
  const isReceipt = kind === "receipts";
  const title = isReceipt ? "سندات القبض" : "سندات الصرف";
  const documentEndpoint = isReceipt ? "/api/sales/invoices" : "/api/purchasing/bills";
  const paymentEndpoint = isReceipt ? "/api/sales/customer-payments" : "/api/purchasing/vendor-payments";
  const paymentPostPath = isReceipt ? "/api/sales/customer-payments/" : "/api/purchasing/vendor-payments/";
  const [companies,setCompanies]=useState<Company[]>([]);
  const [companyId,setCompanyId]=useState("");
  const [parties,setParties]=useState<Party[]>([]);
  const [documents,setDocuments]=useState<DocumentRow[]>([]);
  const [payments,setPayments]=useState<PaymentRow[]>([]);
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [partyId,setPartyId]=useState("");
  const [allocationAmounts,setAllocationAmounts]=useState<Record<string,string>>({});
  const [paymentNumber,setPaymentNumber]=useState("");
  const [paymentDate,setPaymentDate]=useState(initialPaymentDate);
  const [amount,setAmount]=useState("");
  const [method,setMethod]=useState("bank_transfer");
  const [saving,setSaving]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  const loadCompanyData = useCallback(async (id:string) => {
    const [masterResponse,docsResponse,paysResponse]=await Promise.all([
      fetch("/api/master-data?companyId="+encodeURIComponent(id)),
      fetch(documentEndpoint+"?companyId="+encodeURIComponent(id)+"&limit=100"),
      fetch(paymentEndpoint+"?companyId="+encodeURIComponent(id)+"&limit=100"),
    ]);
    const [master,docs,pays]=await Promise.all([
      masterResponse.json(),docsResponse.json(),paysResponse.json(),
    ]);
    if(!masterResponse.ok)throw new Error(master.error??"تعذر تحميل بيانات الحسابات.");
    if(!docsResponse.ok)throw new Error(docs.error??"تعذر تحميل المستندات المفتوحة.");
    if(!paysResponse.ok)throw new Error(pays.error??"تعذر تحميل سجل السندات.");
    const partyRows=(isReceipt?master.data?.customers:master.data?.vendors)??[];
    const documentRows=(isReceipt?docs.invoices?.rows:docs.bills?.rows)??[];
    setParties(partyRows);
    setDocuments(documentRows.filter((row:DocumentRow)=>(isReceipt?["issued","partially_paid"]:["recorded","partially_paid"]).includes(row.status)));
    setPayments(pays.payments?.rows??[]);
    setAccounts(master.data?.accounts??[]);
    setPartyId(partyRows[0]?.id??"");
    const firstDoc=documentRows.find((row:DocumentRow)=>(isReceipt?row.customerId:row.vendorId)===partyRows[0]?.id && (isReceipt?["issued","partially_paid"]:["recorded","partially_paid"]).includes(row.status));
    if(firstDoc){const outstanding=money(units(firstDoc.total)-units(firstDoc.amountPaid));setAllocationAmounts({[firstDoc.id]:outstanding});setAmount(outstanding);}else{setAllocationAmounts({});setAmount("");}
  }, [documentEndpoint, isReceipt, paymentEndpoint]);

  useEffect(()=>{
    let active=true;
    fetch("/api/companies").then((r)=>r.json()).then(async(result)=>{
      if(!active)return;
      const list=(result.companies??[]) as Company[];
      setCompanies(list);
      if(list.length){setCompanyId(list[0].id);await loadCompanyData(list[0].id);}
    }).catch((cause:unknown)=>{if(active)setError(cause instanceof Error?cause.message:"تعذر تحميل بيانات الشركة.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[loadCompanyData]);

  async function switchCompany(id:string){
    setCompanyId(id);setLoading(true);setError("");
    try{await loadCompanyData(id);}catch(cause){setError(cause instanceof Error?cause.message:"تعذر تحميل البيانات.");}
    finally{setLoading(false);}
  }

  const availableDocuments=documents.filter((doc)=>isReceipt?doc.customerId===partyId:doc.vendorId===partyId);
  const selectedDocuments=availableDocuments.filter((doc)=>Object.hasOwn(allocationAmounts,doc.id));
  const allocationTotal=selectedDocuments.reduce((total,doc)=>total+(safeUnits(allocationAmounts[doc.id])??0n),0n);
  const invalidAllocation=selectedDocuments.some((doc)=>{const value=safeUnits(allocationAmounts[doc.id]);return value===null||value<=0n||value>units(doc.total)-units(doc.amountPaid);});
  const currency=selectedDocuments[0]?.currency ?? availableDocuments[0]?.currency ?? parties.find((party)=>party.id===partyId)?.currency ?? "USD";
  const cashAccount=accounts.find((account)=>account.code==="1000"&&account.type==="asset");
  const controlAccount=accounts.find((account)=>account.code===(isReceipt?"1100":"2000")&&account.type===(isReceipt?"asset":"liability"));

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!companyId||!partyId||selectedDocuments.length===0||invalidAllocation||!cashAccount||!controlAccount)return;
    setSaving(true);setError("");
    try{
      const draftPayload={
        companyId,
        ...(isReceipt?{customerId:partyId}:{vendorId:partyId}),
        paymentNumber,paymentDate,currency,amount:money(allocationTotal),method,
        allocations:selectedDocuments.map((doc)=>({documentId:doc.id,amount:allocationAmounts[doc.id]})),
      };
      const created=await fetch(paymentEndpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(draftPayload)});
      const draft=await created.json();
      if(!created.ok)throw new Error(draft.error??"تعذر إنشاء المسودة.");
      const posted=await fetch(paymentPostPath+draft.payment.id+"/post",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        companyId,cashAccountId:cashAccount.id,
        ...(isReceipt?{receivableAccountId:controlAccount.id}:{payableAccountId:controlAccount.id}),
      })});
      const result=await posted.json();
      if(!posted.ok)throw new Error("تم إنشاء المسودة ولكن تعذر ترحيلها: "+(result.error??"خطأ غير معروف"));
      setPaymentNumber("");
      await loadCompanyData(companyId);
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر تسجيل الدفعة.");}
    finally{setSaving(false);}
  }

  return(
    <main className="rb-screen rb-screen min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="rb-screen-inner rb-screen-inner mx-auto max-w-6xl">
        <header className="rb-page-heading rb-page-heading mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs text-[#89958f]">إدارة التحصيل والسداد</p><h1 className="text-2xl font-bold">{title}</h1><p className="mt-2 text-sm text-[#7b8982]">إنشاء الدفعات وتوزيعها وترحيلها إلى دفتر الأستاذ.</p></div><label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>void switchCompany(event.target.value)} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label></header>
        <section className="mb-5 rb-panel p-5"><h2 className="mb-4 font-bold">تسجيل {isReceipt?"سند قبض":"سند صرف"}</h2><form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-[#52635a]">رقم السند<input required value={paymentNumber} onChange={(e)=>setPaymentNumber(e.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
          <label className="text-xs font-semibold text-[#52635a]">{isReceipt?"العميل":"المورد"}<select required value={partyId} onChange={(e)=>{setPartyId(e.target.value);const doc=documents.find((row)=>(isReceipt?row.customerId:row.vendorId)===e.target.value);if(doc){const outstanding=money(units(doc.total)-units(doc.amountPaid));setAllocationAmounts({[doc.id]:outstanding});setAmount(outstanding);}else{setAllocationAmounts({});setAmount("");}}} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{parties.map((party)=><option key={party.id} value={party.id}>{party.displayName}</option>)}</select></label>
          <div className="text-xs font-semibold text-[#52635a] sm:col-span-2 lg:col-span-4">
            <p className="mb-2">{isReceipt?"الفواتير المفتوحة للعميل":"فواتير المورد المفتوحة"} — اختر مستنداً واحداً أو أكثر وحدد مبلغ التخصيص لكل مستند.</p>
            <div className="grid gap-2 md:grid-cols-2">
              {availableDocuments.map((doc)=>{const outstanding=units(doc.total)-units(doc.amountPaid);const selected=Boolean(allocationAmounts[doc.id]);return <div key={doc.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e5ece7] p-3">
                <input type="checkbox" checked={selected} aria-label={"تخصيص "+(doc.invoiceNumber??doc.billNumber)} onChange={(event)=>{const next={...allocationAmounts};if(event.target.checked)next[doc.id]=money(outstanding);else delete next[doc.id];setAllocationAmounts(next);setAmount(money(sumAllocations(next)));}}/>
                <span className="min-w-28 flex-1">{doc.invoiceNumber??doc.billNumber}<small className="block mt-1 font-normal text-[#89958f]">المتبقي {money(outstanding)} {doc.currency}</small></span>
                {selected&&<input aria-label="مبلغ التخصيص" inputMode="decimal" value={allocationAmounts[doc.id]} onChange={(event)=>{const next={...allocationAmounts,[doc.id]:event.target.value};setAllocationAmounts(next);setAmount(money(sumAllocations(next)));}} className="h-9 w-32 rounded-lg border border-[#e1e9e4] px-2 text-sm" />}
              </div>;})}
              {availableDocuments.length===0&&<p className="rounded-xl bg-[#f8faf9] p-4 font-normal text-[#89958f]">لا توجد مستندات مفتوحة لهذا الطرف.</p>}
            </div>
          </div>
          <label className="text-xs font-semibold text-[#52635a]">التاريخ<input type="date" required value={paymentDate} onChange={(e)=>setPaymentDate(e.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
          <div className="text-xs font-semibold text-[#52635a]">إجمالي المبلغ المخصص<input readOnly value={amount} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-[#f8faf9] px-3 text-sm"/><small className="mt-1 block font-normal text-[#89958f]">مجموع المبالغ الموزعة على المستندات</small></div>
          <label className="text-xs font-semibold text-[#52635a]">طريقة الدفع<select value={method} onChange={(e)=>setMethod(e.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="bank_transfer">تحويل بنكي</option><option value="cash">نقداً</option><option value="card">بطاقة</option><option value="cheque">شيك</option><option value="other">أخرى</option></select></label>
          <div className="flex items-end sm:col-span-2 lg:col-span-4"><button disabled={saving||selectedDocuments.length===0||invalidAllocation||!cashAccount||!controlAccount} className="h-11 rounded-xl bg-[#087f5b] px-6 text-sm font-bold text-white disabled:opacity-50">{saving?"جارٍ التسجيل والترحيل...":"حفظ وترحيل السند"}</button></div>
        </form></section>
        {error&&<p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        <section className="overflow-hidden rb-panel"><div className="p-5"><h2 className="font-bold">سجل {title}</h2><p className="mt-1 text-xs text-[#89958f]">{payments.length} سند</p></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">رقم السند</th><th className="px-5 py-3">{isReceipt?"العميل":"المورد"}</th><th className="px-5 py-3">التاريخ</th><th className="px-5 py-3">المبلغ</th><th className="px-5 py-3">الطريقة</th><th className="px-5 py-3">الحالة</th></tr></thead><tbody>{loading?<tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr>:payments.length===0?<tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">لا توجد سندات بعد.</td></tr>:payments.map((row)=><tr key={row.id} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-4 font-semibold">{row.paymentNumber}</td><td className="px-5 py-4">{isReceipt?row.customerName:row.vendorName}</td><td className="px-5 py-4">{new Date(row.paymentDate).toLocaleDateString("ar")}</td><td className="px-5 py-4 font-bold">{row.amount} {row.currency}</td><td className="px-5 py-4">{row.method}</td><td className="px-5 py-4">{row.status==="posted"?"مرحّل":row.status==="draft"?"مسودة":row.status}</td></tr>)}</tbody></table></div></section>
      </div>
    </main>
  );
}
