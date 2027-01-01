"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Company = { id: string; name: string; baseCurrency: string };
type Account = { id: string; code: string; name: string; type: string };
type CatalogItem = { id: string; sku: string; name: string; description?: string | null; unit: string; kind: string; salesPrice: string; purchasePrice: string; active: boolean };
type TaxCode = { id: string; code: string; name: string; rate: string; appliesTo: string; active: boolean };
type Data = { items: CatalogItem[]; taxCodes: TaxCode[]; accounts: Account[] };

export function CatalogScreen() {
  const [companies,setCompanies]=useState<Company[]>([]);
  const [companyId,setCompanyId]=useState("");
  const [data,setData]=useState<Data>({items:[],taxCodes:[],accounts:[]});
  const [sku,setSku]=useState("");
  const [itemName,setItemName]=useState("");
  const [itemKind,setItemKind]=useState<"product"|"service">("product");
  const [unit,setUnit]=useState("وحدة");
  const [salesPrice,setSalesPrice]=useState("0.0000");
  const [purchasePrice,setPurchasePrice]=useState("0.0000");
  const [incomeAccountId,setIncomeAccountId]=useState("");
  const [expenseAccountId,setExpenseAccountId]=useState("");
  const [taxCode,setTaxCode]=useState("");
  const [taxName,setTaxName]=useState("");
  const [taxRate,setTaxRate]=useState("0.0000");
  const [appliesTo,setAppliesTo]=useState<"sales"|"purchase"|"both">("both");
  const [liabilityAccountId,setLiabilityAccountId]=useState("");
  const [recoverableAccountId,setRecoverableAccountId]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [actionId,setActionId]=useState("");
  const [editingItem,setEditingItem]=useState<CatalogItem|null>(null);
  const [editItemName,setEditItemName]=useState("");
  const [editDescription,setEditDescription]=useState("");
  const [editUnit,setEditUnit]=useState("");
  const [editSalesPrice,setEditSalesPrice]=useState("");
  const [editPurchasePrice,setEditPurchasePrice]=useState("");
  const [editingTax,setEditingTax]=useState<TaxCode|null>(null);
  const [editTaxName,setEditTaxName]=useState("");
  const [editTaxRate,setEditTaxRate]=useState("");

  async function loadData(id:string) {
    const response=await fetch("/api/master-data?companyId="+encodeURIComponent(id));
    const result=await response.json();
    if(!response.ok)throw new Error(result.error??"تعذر تحميل دليل الأصناف.");
    const next=result.data as Data;
    setData(next);
    setIncomeAccountId(next.accounts.find((account)=>account.type==="income")?.id??"");
    setExpenseAccountId(next.accounts.find((account)=>account.type==="expense")?.id??"");
    setLiabilityAccountId(next.accounts.find((account)=>account.type==="liability")?.id??"");
    setRecoverableAccountId(next.accounts.find((account)=>account.type==="asset"&&account.code==="1300")?.id??next.accounts.find((account)=>account.type==="asset")?.id??"");
  }

  useEffect(()=>{
    let active=true;
    fetch("/api/companies").then((response)=>response.json()).then(async(result)=>{
      if(!active)return;
      const list=(result.companies??[]) as Company[];
      setCompanies(list);
      if(list.length){setCompanyId(list[0].id);await loadData(list[0].id);}
    }).catch((cause:unknown)=>{if(active)setError(cause instanceof Error?cause.message:"تعذر تحميل الشركات.");});
    return ()=>{active=false;};
  },[]);

  async function switchCompany(id:string){
    setCompanyId(id);setError("");
    try{await loadData(id);}catch(cause){setError(cause instanceof Error?cause.message:"تعذر تحميل بيانات الشركة.");}
  }


  async function toggleArchive(kind: "items" | "tax-codes", id: string, active: boolean) {
    if (!companyId || actionId) return;
    if (!window.confirm(active ? "إعادة تنشيط هذا السجل؟" : "أرشفة هذا السجل؟ سيظل محفوظاً في المستندات والحركات السابقة.")) return;
    setActionId(id); setError("");
    try {
      const response = await fetch("/api/master-data/" + kind + "/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, active: !active }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تحديث حالة السجل.");
      await loadData(companyId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحديث حالة السجل.");
    } finally { setActionId(""); }
  }

  function beginEditItem(item: CatalogItem) {
    setEditingItem(item); setEditItemName(item.name); setEditDescription(item.description ?? "");
    setEditUnit(item.unit); setEditSalesPrice(item.salesPrice); setEditPurchasePrice(item.purchasePrice);
  }

  async function saveItemEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!companyId || !editingItem) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/master-data/items/" + editingItem.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, changes: { name: editItemName, description: editDescription || null, unit: editUnit, salesPrice: editSalesPrice, purchasePrice: editPurchasePrice } }),
      });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "تعذر حفظ تعديل الصنف.");
      setEditingItem(null); await loadData(companyId);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر حفظ تعديل الصنف."); }
    finally { setSaving(false); }
  }

  function beginEditTax(tax: TaxCode) {
    setEditingTax(tax); setEditTaxName(tax.name); setEditTaxRate(tax.rate);
  }

  async function saveTaxEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!companyId || !editingTax) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/master-data/tax-codes/" + editingTax.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, changes: { name: editTaxName, rate: editTaxRate } }),
      });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "تعذر حفظ تعديل الضريبة.");
      setEditingTax(null); await loadData(companyId);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "تعذر حفظ تعديل الضريبة."); }
    finally { setSaving(false); }
  }

  async function submitItem(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!companyId)return;
    setSaving(true);setError("");
    try{
      const response=await fetch("/api/master-data/items",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        companyId,sku,name:itemName,kind:itemKind,unit,salesPrice,purchasePrice,incomeAccountId,expenseAccountId
      })});
      const result=await response.json();if(!response.ok)throw new Error(result.error??"تعذر حفظ الصنف.");
      setSku("");setItemName("");await loadData(companyId);
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر حفظ الصنف.");}
    finally{setSaving(false);}
  }

  async function submitTax(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!companyId)return;
    setSaving(true);setError("");
    try{
      const response=await fetch("/api/master-data/tax-codes",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        companyId,code:taxCode,name:taxName,rate:taxRate,appliesTo,
        ...(appliesTo!=="purchase"?{liabilityAccountId}:{}),
        ...(appliesTo!=="sales"?{recoverableAccountId}:{}),
      })});
      const result=await response.json();if(!response.ok)throw new Error(result.error??"تعذر حفظ الرمز الضريبي.");
      setTaxCode("");setTaxName("");await loadData(companyId);
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر حفظ الرمز الضريبي.");}
    finally{setSaving(false);}
  }

  return(
    <main className="rb-screen rb-screen min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="rb-screen-inner rb-screen-inner mx-auto max-w-6xl">
        <header className="rb-page-heading rb-page-heading mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs text-[#89958f]">البيانات الأساسية</p><h1 className="text-2xl font-bold">الأصناف والضرائب</h1><p className="mt-2 text-sm text-[#7b8982]">إعداد الأصناف والخدمات وربطها بحسابات دفتر الأستاذ والرموز الضريبية.</p></div><label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>void switchCompany(event.target.value)} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label></header>
        {error&&<p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rb-panel p-5"><h2 className="mb-4 font-bold">إضافة صنف أو خدمة</h2><form onSubmit={submitItem} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#52635a]">SKU<input required value={sku} onChange={(event)=>setSku(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">الاسم<input required value={itemName} onChange={(event)=>setItemName(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">النوع<select value={itemKind} onChange={(event)=>setItemKind(event.target.value as "product"|"service")} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="product">منتج مخزني</option><option value="service">خدمة</option></select></label>
            <label className="text-xs font-semibold text-[#52635a]">وحدة القياس<input required value={unit} onChange={(event)=>setUnit(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">سعر البيع<input required value={salesPrice} onChange={(event)=>setSalesPrice(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">سعر الشراء<input required value={purchasePrice} onChange={(event)=>setPurchasePrice(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">حساب الإيرادات<select required value={incomeAccountId} onChange={(event)=>setIncomeAccountId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{data.accounts.filter((account)=>account.type==="income").map((account)=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">حساب المصروفات<select required value={expenseAccountId} onChange={(event)=>setExpenseAccountId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{data.accounts.filter((account)=>account.type==="expense").map((account)=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></label>
            <button disabled={saving||!incomeAccountId||!expenseAccountId} className="h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{saving?"جارٍ الحفظ...":"حفظ الصنف"}</button>
          </form>{editingItem && <form onSubmit={saveItemEdit} className="mb-4 grid gap-2 rounded-xl border border-[#e5ece7] bg-[#f8fbf9] p-3 sm:grid-cols-2">
            <div className="text-xs font-bold sm:col-span-2">تعديل الصنف · {editingItem.sku}<button type="button" onClick={()=>setEditingItem(null)} className="mr-3 text-[#87948d]">إلغاء</button></div>
            <label className="text-xs">الاسم<input required value={editItemName} onChange={(event)=>setEditItemName(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <label className="text-xs">وحدة القياس<input required value={editUnit} onChange={(event)=>setEditUnit(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <label className="text-xs">الوصف<input value={editDescription} onChange={(event)=>setEditDescription(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <label className="text-xs">سعر البيع<input required value={editSalesPrice} onChange={(event)=>setEditSalesPrice(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <label className="text-xs">سعر الشراء<input required value={editPurchasePrice} onChange={(event)=>setEditPurchasePrice(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <button disabled={saving} className="h-9 rounded-lg bg-[#087f5b] px-3 text-xs font-bold text-white disabled:opacity-50">حفظ تعديل الصنف</button>
            <p className="text-[10px] leading-5 text-[#89958f] sm:col-span-2">تغييرات الأسعار تطبق على المستندات الجديدة فقط؛ أسعار ووصف المستندات السابقة تبقى محفوظة كلقطات تاريخية. نوع الصنف وحسابات الأستاذ غير قابلة للتعديل هنا.</p>
          </form>}
          <div className="mt-5 space-y-2">{data.items.map((item)=><div key={item.id} className="flex justify-between rounded-xl bg-[#f8faf9] px-3 py-3 text-xs"><span><b>{item.name}</b><span className="mr-2 font-mono text-[#89958f]">{item.sku}</span></span><span className="flex items-center gap-3">{item.kind==="product"?"منتج":"خدمة"}<button onClick={()=>beginEditItem(item)} className="font-semibold text-[#526b5d]">تعديل</button><button disabled={actionId===item.id} onClick={()=>void toggleArchive("items",item.id,item.active)} className="font-semibold text-[#087f5b] disabled:opacity-50">{item.active?"أرشفة":"إعادة تنشيط"}</button></span></div>)}</div></section>
          <section className="rb-panel p-5"><h2 className="mb-4 font-bold">إضافة رمز ضريبي</h2><form onSubmit={submitTax} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#52635a]">الرمز<input required value={taxCode} onChange={(event)=>setTaxCode(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">اسم الضريبة<input required value={taxName} onChange={(event)=>setTaxName(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">النسبة<input required value={taxRate} onChange={(event)=>setTaxRate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">التطبيق<select value={appliesTo} onChange={(event)=>setAppliesTo(event.target.value as "sales"|"purchase"|"both")} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="both">مبيعات ومشتريات</option><option value="sales">مبيعات فقط</option><option value="purchase">مشتريات فقط</option></select></label>
            {appliesTo!=="purchase"&&<label className="text-xs font-semibold text-[#52635a]">حساب ضريبة المخرجات<select required value={liabilityAccountId} onChange={(event)=>setLiabilityAccountId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{data.accounts.filter((account)=>account.type==="liability").map((account)=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></label>}
            {appliesTo!=="sales"&&<label className="text-xs font-semibold text-[#52635a]">حساب الضريبة القابلة للاسترداد<select required value={recoverableAccountId} onChange={(event)=>setRecoverableAccountId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{data.accounts.filter((account)=>account.type==="asset").map((account)=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></label>}
            <button disabled={saving} className="h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{saving?"جارٍ الحفظ...":"حفظ الرمز الضريبي"}</button>
          </form>{editingTax && <form onSubmit={saveTaxEdit} className="mb-4 grid gap-2 rounded-xl border border-[#e5ece7] bg-[#f8fbf9] p-3 sm:grid-cols-2">
            <div className="text-xs font-bold sm:col-span-2">تعديل الضريبة · {editingTax.code}<button type="button" onClick={()=>setEditingTax(null)} className="mr-3 text-[#87948d]">إلغاء</button></div>
            <label className="text-xs">اسم الضريبة<input required value={editTaxName} onChange={(event)=>setEditTaxName(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <label className="text-xs">النسبة %<input required value={editTaxRate} onChange={(event)=>setEditTaxRate(event.target.value)} className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"/></label>
            <button disabled={saving} className="h-9 rounded-lg bg-[#087f5b] px-3 text-xs font-bold text-white disabled:opacity-50">حفظ تعديل الضريبة</button>
            <p className="text-[10px] leading-5 text-[#89958f]">تُحفظ نسب الضرائب داخل بنود المستندات السابقة؛ التغيير يؤثر على المستندات الجديدة فقط.</p>
          </form>}
          <div className="mt-5 space-y-2">{data.taxCodes.map((tax)=><div key={tax.id} className="flex justify-between rounded-xl bg-[#f8faf9] px-3 py-3 text-xs"><span><b>{tax.code}</b><span className="mr-2">{tax.name}</span></span><span className="flex items-center gap-3">{tax.rate}%<button onClick={()=>beginEditTax(tax)} className="font-semibold text-[#526b5d]">تعديل</button><button disabled={actionId===tax.id} onClick={()=>void toggleArchive("tax-codes",tax.id,tax.active)} className="font-semibold text-[#087f5b] disabled:opacity-50">{tax.active?"أرشفة":"إعادة تنشيط"}</button></span></div>)}</div></section>
        </div>
      </div>
    </main>
  );
}
