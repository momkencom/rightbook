"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { RefreshCw, Warehouse } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type Item = { id: string; name: string; kind: string; purchasePrice: string };
type WarehouseRow = { id: string; code: string; name: string; active: boolean };
const initialMovementDate = new Date().toISOString().slice(0, 10);
type BalanceRow = { itemId: string; itemName: string; sku: string; warehouseId: string; warehouseName: string; quantityOnHand: string; averageUnitCost: string; inventoryValue: string };

export function InventoryScreen() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [warehouseCode, setWarehouseCode] = useState("");
  const [warehouseName, setWarehouseName] = useState("");
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [transferSource, setTransferSource] = useState("");
  const [transferDestination, setTransferDestination] = useState("");
  const [transferQuantity, setTransferQuantity] = useState("1.0000");
  const [countedQuantity, setCountedQuantity] = useState("0.0000");
  const [countUnitCost, setCountUnitCost] = useState("");
  const [itemId, setItemId] = useState("");
  const [movementType, setMovementType] = useState<"receipt" | "issue">("receipt");
  const [quantity, setQuantity] = useState("1.0000");
  const [unitCost, setUnitCost] = useState("0.0000");
  const [movementDate, setMovementDate] = useState(initialMovementDate);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    Promise.all([
      fetch("/api/master-data?companyId=" + encodeURIComponent(companyId)).then((response)=>response.json()),
      fetch("/api/inventory/warehouses?companyId=" + encodeURIComponent(companyId)).then((response)=>response.json()),
      fetch("/api/inventory/balances?companyId=" + encodeURIComponent(companyId)).then((response)=>response.json()),
    ]).then(([master, warehouseResult, balanceResult])=>{
      if (!active) return;
      setItems((master.data?.items ?? []).filter((item: Item)=>item.kind==="product"));
      setWarehouses(warehouseResult.warehouses ?? []);
      setBalances(balanceResult.balances ?? []);
      setSelectedWarehouse(warehouseResult.warehouses?.[0]?.id ?? "");
      setTransferSource(warehouseResult.warehouses?.[0]?.id ?? "");
      setTransferDestination(warehouseResult.warehouses?.[1]?.id ?? "");
      const first = master.data?.items?.find((item: Item)=>item.kind==="product");
      setItemId(first?.id ?? "");
    }).catch((cause: unknown)=>{if(active)setError(cause instanceof Error?cause.message:"تعذر تحميل بيانات المخزون.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  }, [companyId]);

  async function refresh() {
    if (!companyId) return;
    setLoading(true);
    try {
      const [warehouseResult, balanceResult] = await Promise.all([
        fetch("/api/inventory/warehouses?companyId=" + encodeURIComponent(companyId)).then((response)=>response.json()),
        fetch("/api/inventory/balances?companyId=" + encodeURIComponent(companyId)).then((response)=>response.json()),
      ]);
      setWarehouses(warehouseResult.warehouses ?? []);
      setBalances(balanceResult.balances ?? []);
    } catch {
      setError("تعذر تحديث أرصدة المخزون.");
    } finally {
      setLoading(false);
    }
  }

  async function createWarehouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/inventory/warehouses", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({companyId,code:warehouseCode,name:warehouseName}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر إنشاء المستودع.");
      setWarehouseCode(""); setWarehouseName("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error?cause.message:"تعذر إنشاء المستودع.");
    } finally { setSaving(false); }
  }

  async function transferStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId || !transferSource || !transferDestination || !itemId || transferSource === transferDestination) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/inventory/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId, itemId, sourceWarehouseId: transferSource,
          destinationWarehouseId: transferDestination, movementDate, quantity: transferQuantity,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تحويل المخزون.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تحويل المخزون.");
    } finally {
      setSaving(false);
    }
  }

  async function recordCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId || !selectedWarehouse || !itemId) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/inventory/counts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId, itemId, warehouseId: selectedWarehouse,
          countDate: movementDate, countedQuantity,
          ...(countUnitCost.trim() ? { unitCostWhenEmpty: countUnitCost.trim() } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تسجيل الجرد.");
      setCountUnitCost("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الجرد.");
    } finally {
      setSaving(false);
    }
  }

  async function recordMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyId || !selectedWarehouse || !itemId) return;
    setSaving(true);
    setError("");
    try {
      const endpoint = movementType === "receipt" ? "/api/inventory/receipts" : "/api/inventory/issues";
      const payload = {companyId,itemId,warehouseId:selectedWarehouse,movementDate,quantity,...(movementType==="receipt"?{unitCost}: {})};
      const response = await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر تسجيل حركة المخزون.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error?cause.message:"تعذر تسجيل حركة المخزون.");
    } finally { setSaving(false); }
  }

  return (
    <main className="min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs text-[#89958f]">إدارة المنتجات</p><h1 className="text-2xl font-bold">المخزون والمستودعات</h1><p className="mt-2 text-sm text-[#7b8982]">متابعة الكميات والتكلفة المتوسطة المتحركة حسب المستودع.</p><a href="/catalog" className="mt-3 inline-flex text-xs font-bold text-[#087f5b]">إدارة الأصناف والضرائب ←</a></div><label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>{setLoading(true);setCompanyId(event.target.value);}} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label></header>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5"><div className="mb-4 flex items-center gap-2"><Warehouse size={18} className="text-[#087f5b]"/><h2 className="font-bold">إضافة مستودع</h2></div><form onSubmit={createWarehouse} className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-[#52635a]">رمز المستودع<input required value={warehouseCode} onChange={(event)=>setWarehouseCode(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label><label className="text-xs font-semibold text-[#52635a]">اسم المستودع<input required value={warehouseName} onChange={(event)=>setWarehouseName(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label><button disabled={saving||!companyId} className="h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{saving?"جارٍ الحفظ...":"حفظ المستودع"}</button></form><div className="mt-4 space-y-2">{warehouses.map((warehouse)=><div key={warehouse.id} className="flex justify-between rounded-xl bg-[#f8faf9] px-3 py-2 text-xs"><b>{warehouse.name}</b><span className="text-[#89958f]">{warehouse.code}</span></div>)}</div></section>
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">تسجيل حركة مخزون</h2><form onSubmit={recordMovement} className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-[#52635a]">نوع الحركة<select value={movementType} onChange={(event)=>setMovementType(event.target.value as "receipt"|"issue")} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="receipt">استلام</option><option value="issue">صرف</option></select></label><label className="text-xs font-semibold text-[#52635a]">المستودع<select required value={selectedWarehouse} onChange={(event)=>setSelectedWarehouse(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{warehouses.map((warehouse)=><option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><label className="text-xs font-semibold text-[#52635a]">الصنف<select required value={itemId} onChange={(event)=>setItemId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{items.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-xs font-semibold text-[#52635a]">تاريخ الحركة<input type="date" required value={movementDate} onChange={(event)=>setMovementDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label><label className="text-xs font-semibold text-[#52635a]">الكمية<input required value={quantity} onChange={(event)=>setQuantity(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>{movementType==="receipt"&&<label className="text-xs font-semibold text-[#52635a]">تكلفة الوحدة<input required value={unitCost} onChange={(event)=>setUnitCost(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>}<button disabled={saving||!warehouses.length||!items.length} className="h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{saving?"جارٍ التسجيل...":movementType==="receipt"?"تسجيل الاستلام":"تسجيل الصرف"}</button></form></section>
        </div>
        <section className="mt-5 rounded-2xl border border-[#e5ece7] bg-white p-5">
          <h2 className="mb-2 font-bold">تحويل بين المستودعات</h2>
          <p className="mb-4 text-xs text-[#89958f]">ينقل الكمية بتكلفة المتوسط المتحرك للمستودع المصدر، ضمن معاملة واحدة.</p>
          <form onSubmit={transferStock} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs font-semibold text-[#52635a]">الصنف<select required value={itemId} onChange={(event)=>setItemId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{items.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">من مستودع<select required value={transferSource} onChange={(event)=>setTransferSource(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{warehouses.map((warehouse)=><option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">إلى مستودع<select required value={transferDestination} onChange={(event)=>setTransferDestination(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{warehouses.filter((warehouse)=>warehouse.id!==transferSource).map((warehouse)=><option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">الكمية<input required value={transferQuantity} onChange={(event)=>setTransferQuantity(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <button disabled={saving||warehouses.length<2||!items.length||transferSource===transferDestination} className="mt-auto h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50">{saving?"جارٍ التحويل...":"تنفيذ التحويل"}</button>
          </form>
        </section>
        <section className="mt-5 rounded-2xl border border-[#e5ece7] bg-white p-5">
          <h2 className="mb-2 font-bold">الجرد الفعلي وتسوية الرصيد</h2>
          <p className="mb-4 text-xs text-[#89958f]">أدخل الكمية التي تم عدّها فعليًا. ينشئ النظام حركة تسوية عند وجود فرق فقط، ويحتفظ بالتكلفة المتوسطة.</p>
          <form onSubmit={recordCount} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-[#52635a]">المستودع<select required value={selectedWarehouse} onChange={(event)=>setSelectedWarehouse(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{warehouses.map((warehouse)=><option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">الصنف<select required value={itemId} onChange={(event)=>setItemId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{items.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">الكمية المعدودة<input required value={countedQuantity} onChange={(event)=>setCountedQuantity(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">تكلفة الوحدة عند رصيد صفري (اختياري)<input value={countUnitCost} onChange={(event)=>setCountUnitCost(event.target.value)} placeholder="مثال: 2.5000" className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <button disabled={saving||!warehouses.length||!items.length} className="h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-4">{saving?"جارٍ تسجيل الجرد...":"اعتماد الجرد وتسوية الفرق"}</button>
          </form>
        </section>
        {error&&<p role="alert" className="my-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        <section className="mt-5 overflow-hidden rounded-2xl border border-[#e5ece7] bg-white"><div className="flex items-center justify-between p-5"><div><h2 className="font-bold">أرصدة المخزون</h2><p className="mt-1 text-xs text-[#89958f]">{balances.length} رصيد</p></div><button onClick={()=>void refresh()} className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">الصنف</th><th className="px-5 py-3">المستودع</th><th className="px-5 py-3">الكمية المتاحة</th><th className="px-5 py-3">متوسط التكلفة</th><th className="px-5 py-3">قيمة المخزون</th></tr></thead><tbody>{loading?<tr><td colSpan={5} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr>:balances.length===0?<tr><td colSpan={5} className="p-8 text-center text-sm text-[#89958f]">لا توجد أرصدة مخزون بعد.</td></tr>:balances.map((row,index)=><tr key={row.itemId+row.warehouseId+index} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-4"><b>{row.itemName}</b><span className="mr-2 font-mono text-[#89958f]">{row.sku}</span></td><td className="px-5 py-4">{row.warehouseName}</td><td className="px-5 py-4">{row.quantityOnHand}</td><td className="px-5 py-4">{row.averageUnitCost}</td><td className="px-5 py-4 font-bold">{row.inventoryValue}</td></tr>)}</tbody></table></div></section>
      </div>
    </main>
  );
}
