"use client";

import { useEffect, useState } from "react";

type Company={id:string;name:string};
type AuditRow={id:string;actorName:string|null;entityType:string;entityId:string;action:string;details:Record<string,unknown>;createdAt:string};
const entityLabels:Record<string,string>={sales_invoice:"فاتورة مبيعات",purchase_bill:"فاتورة مشتريات",customer_payment:"سند قبض",vendor_payment:"سند صرف",customer:"عميل",vendor:"مورد",item:"صنف",tax_code:"رمز ضريبي",journal_entry:"قيد يومية",bank_account:"حساب بنكي",bank_transaction:"حركة بنكية",inventory_movement:"حركة مخزون",warehouse:"مستودع",organization_member:"عضو مؤسسة"};
const actionLabels:Record<string,string>={created:"إنشاء",draft_created:"إنشاء مسودة",posted:"ترحيل",matched:"مطابقة",reconciled:"تسوية",role_changed:"تغيير صلاحية",receipt:"استلام مخزون",issue:"صرف مخزون",reversed:"عكس قيد"};

export function AuditLogScreen(){
  const [companies,setCompanies]=useState<Company[]>([]);
  const [companyId,setCompanyId]=useState("");
  const [entityType,setEntityType]=useState("");
  const [rows,setRows]=useState<AuditRow[]>([]);
  const [offset,setOffset]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const limit=50;

  useEffect(()=>{
    let active=true;
    fetch("/api/companies").then(r=>r.json()).then(data=>{
      if(!active)return;
      const list=(data.companies??[]) as Company[];
      setCompanies(list);
      if(list.length)setCompanyId(list[0].id);
    }).catch(()=>{if(active)setError("تعذر تحميل الشركات.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  useEffect(()=>{
    if(!companyId)return;
    let active=true;
    const params=new URLSearchParams({companyId,limit:String(limit),offset:String(offset)});
    if(entityType)params.set("entityType",entityType);
    fetch("/api/audit-log?"+params.toString()).then(r=>r.json().then(data=>({r,data}))).then(({r,data})=>{
      if(!active)return;
      if(!r.ok)throw new Error(data.error??"تعذر تحميل سجل التدقيق.");
      setRows((data.auditLog?.rows??[]) as AuditRow[]);
    }).catch((cause:unknown)=>{if(active)setError(cause instanceof Error?cause.message:"تعذر تحميل سجل التدقيق.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[companyId,entityType,offset]);

  return <main dir="rtl" className="rb-screen rb-screen min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10">
    <div className="rb-screen-inner rb-screen-inner mx-auto max-w-6xl">
      <header className="rb-page-heading rb-page-heading mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs text-[#89958f]">الرقابة والحوكمة</p><h1 className="text-2xl font-bold">سجل التدقيق</h1><p className="mt-2 text-sm text-[#7b8982]">سجل زمني للعمليات والتغييرات المنفذة على بيانات الشركة.</p></div>
        <div className="flex flex-wrap gap-2"><label className="grid gap-1 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={e=>{setLoading(true);setError("");setOffset(0);setCompanyId(e.target.value);}} className="h-10 min-w-40 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="grid gap-1 text-xs text-[#65756d]">نوع العملية<select value={entityType} onChange={e=>{setLoading(true);setError("");setOffset(0);setEntityType(e.target.value);}} className="h-10 min-w-40 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="">جميع العمليات</option>{Object.entries(entityLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>
      </header>
      {error&&<p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
      <section className="overflow-hidden rb-panel">
        <div className="flex items-center justify-between border-b border-[#edf1ee] p-5"><div><h2 className="font-bold">العمليات الأخيرة</h2><p className="mt-1 text-xs text-[#89958f]">عرض {rows.length} عملية في هذه الصفحة</p></div><button onClick={()=>{setLoading(true);setOffset(0);}} className="rounded-lg border border-[#e1e9e4] px-3 py-2 text-xs">الأحدث</button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">التاريخ والوقت</th><th className="px-5 py-3">المستخدم</th><th className="px-5 py-3">النوع</th><th className="px-5 py-3">العملية</th><th className="px-5 py-3">التفاصيل</th><th className="px-5 py-3">معرّف السجل</th></tr></thead><tbody>{loading?<tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr>:rows.length===0?<tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">لا توجد عمليات مسجلة.</td></tr>:rows.map(row=><tr key={row.id} className="border-t border-[#f0f3f1] align-top text-xs"><td className="whitespace-nowrap px-5 py-4">{new Date(row.createdAt).toLocaleString("ar")}</td><td className="px-5 py-4 font-semibold">{row.actorName??"مستخدم محذوف"}</td><td className="px-5 py-4">{entityLabels[row.entityType]??row.entityType}</td><td className="px-5 py-4">{actionLabels[row.action]??row.action}</td><td className="max-w-sm px-5 py-4"><pre className="whitespace-pre-wrap break-words font-sans text-[11px] leading-5 text-[#65756d]">{JSON.stringify(row.details,null,2)}</pre></td><td className="px-5 py-4 font-mono text-[10px] text-[#89958f]">{row.entityId.slice(0,8)}…</td></tr>)}</tbody></table></div>
        <div className="flex items-center justify-between border-t border-[#edf1ee] p-4"><button disabled={offset===0||loading} onClick={()=>{setLoading(true);setOffset(Math.max(0,offset-limit));}} className="rounded-lg border border-[#e1e9e4] px-4 py-2 text-xs disabled:opacity-40">السابق</button><span className="text-xs text-[#89958f]">السجلات {offset+1}–{offset+rows.length}</span><button disabled={loading||rows.length<limit} onClick={()=>{setLoading(true);setOffset(offset+limit);}} className="rounded-lg border border-[#e1e9e4] px-4 py-2 text-xs disabled:opacity-40">التالي</button></div>
      </section>
    </div>
  </main>;
}
