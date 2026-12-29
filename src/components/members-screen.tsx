"use client";

import { useEffect, useState } from "react";

type Company = { id: string; name: string; role: string };
type Member = { memberId: string; userId: string; displayName: string; email: string; role: string; joinedAt: string };
const roles = [
  ["owner","مالك"],["admin","مدير"],["accountant","محاسب"],["sales","مبيعات"],
  ["purchasing","مشتريات"],["inventory_manager","مسؤول مخزون"],["viewer","مشاهد"],
] as const;

export function MembersScreen() {
  const [companies,setCompanies]=useState<Company[]>([]);
  const [companyId,setCompanyId]=useState("");
  const [members,setMembers]=useState<Member[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [savingId,setSavingId]=useState("");

  useEffect(()=>{
    let active=true;
    fetch("/api/companies").then((r)=>r.json()).then((result)=>{
      if(!active)return;
      const list=(result.companies??[]) as Company[];
      setCompanies(list);
      if(list.length)setCompanyId(list[0].id);
    }).catch(()=>{if(active)setError("تعذر تحميل الشركات.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  useEffect(()=>{
    if(!companyId)return;
    let active=true;
    fetch("/api/companies/"+companyId+"/members").then((r)=>r.json()).then((result)=>{
      if(!active)return;
      if(!Array.isArray(result.members))throw new Error(result.error??"تعذر تحميل أعضاء المؤسسة.");
      setMembers(result.members);
    }).catch((cause:unknown)=>{if(active)setError(cause instanceof Error?cause.message:"تعذر تحميل الأعضاء.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[companyId]);

  const selectedCompany=companies.find((company)=>company.id===companyId);
  const canManage=selectedCompany?.role==="owner"||selectedCompany?.role==="admin";

  async function changeRole(member:Member,role:string){
    setSavingId(member.memberId);setError("");
    try{
      const response=await fetch("/api/companies/"+companyId+"/members/"+member.memberId,{
        method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({role}),
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error??"تعذر تغيير دور العضو.");
      setMembers((current)=>current.map((row)=>row.memberId===member.memberId?{...row,role:result.member.role}:row));
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر تغيير دور العضو.");}
    finally{setSavingId("");}
  }

  return(
    <main className="min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs text-[#89958f]">إعدادات المؤسسة</p><h1 className="text-2xl font-bold">أعضاء المؤسسة والصلاحيات</h1><p className="mt-2 text-sm text-[#7b8982]">تعيين الأدوار وتطبيق الصلاحيات على عمليات النظام.</p></div><label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>{setLoading(true);setCompanyId(event.target.value);}} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label></header>
        {!canManage&&<p className="mb-4 rounded-xl border border-[#e5ece7] bg-white p-4 text-xs text-[#65756d]">يمكنك عرض الأعضاء، لكن تغيير الأدوار متاح للمالك والمدير فقط.</p>}
        {error&&<p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
          <div className="border-b border-[#edf1ee] p-5"><h2 className="font-bold">قائمة الأعضاء</h2><p className="mt-1 text-xs text-[#89958f]">{members.length} عضو</p></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">العضو</th><th className="px-5 py-3">البريد الإلكتروني</th><th className="px-5 py-3">تاريخ الانضمام</th><th className="px-5 py-3">الدور</th></tr></thead><tbody>{loading?<tr><td colSpan={4} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr>:members.map((member)=><tr key={member.memberId} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-4 font-semibold">{member.displayName}</td><td className="px-5 py-4 text-[#89958f]">{member.email}</td><td className="px-5 py-4">{new Date(member.joinedAt).toLocaleDateString("ar")}</td><td className="px-5 py-4"><select disabled={!canManage||savingId===member.memberId} value={member.role} onChange={(event)=>void changeRole(member,event.target.value)} className="h-9 rounded-lg border border-[#e1e9e4] bg-white px-3 text-xs disabled:bg-[#f8faf9]">{roles.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></td></tr>)}</tbody></table></div>
        </section>
        <section className="mt-5 rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-3 font-bold">ملخص الأدوار</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{roles.map(([value,label])=><div key={value} className="rounded-xl bg-[#f8faf9] p-3"><b className="text-xs">{label}</b><p className="mt-1 text-[11px] leading-5 text-[#89958f]">{value==="owner"||value==="admin"?"إدارة كاملة للمؤسسة وجميع المجالات.":value==="accountant"?"المحاسبة والتقارير والمبيعات والمشتريات والبنوك.":value==="sales"?"العملاء والمبيعات والتحصيل والتقارير.":value==="purchasing"?"الموردون والمشتريات والمخزون والتقارير.":value==="inventory_manager"?"الأصناف والمستودعات وحركات المخزون.":"عرض البيانات والتقارير دون تعديل."}</p></div>)}</div></section>
      </div>
    </main>
  );
}
