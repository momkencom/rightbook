"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { RefreshCw } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type LedgerAccount = { id: string; code: string; name: string; type: string };
type BankAccount = { id: string; name: string; bankName?: string; accountNumberLast4?: string; currency: string; ledgerAccountId: string; ledgerAccountName: string };
const initialTransactionDate = new Date().toISOString().slice(0, 10);
type BankTransaction = { id: string; transactionDate: string; description: string; reference?: string; direction: string; amount: string; status: string; externalId: string };

export function BankingScreen() {
  const [companies,setCompanies]=useState<Company[]>([]);
  const [companyId,setCompanyId]=useState("");
  const [baseCurrency,setBaseCurrency]=useState("USD");
  const [accounts,setAccounts]=useState<LedgerAccount[]>([]);
  const [bankAccounts,setBankAccounts]=useState<BankAccount[]>([]);
  const [selectedAccountId,setSelectedAccountId]=useState("");
  const [transactions,setTransactions]=useState<BankTransaction[]>([]);
  const [ledgerAccountId,setLedgerAccountId]=useState("");
  const [accountName,setAccountName]=useState("");
  const [bankName,setBankName]=useState("");
  const [last4,setLast4]=useState("");
  const [externalId,setExternalId]=useState("");
  const [transactionDate,setTransactionDate]=useState(new Date().toISOString().slice(0,10));
  const [description,setDescription]=useState("");
  const [direction,setDirection]=useState<"in"|"out">("in");
  const [amount,setAmount]=useState("0.0000");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{
    let active=true;
    fetch("/api/companies").then((response)=>response.json()).then((result)=>{
      if(!active)return;
      const list=(result.companies??[]) as Company[];
      setCompanies(list);
      if(list.length){setCompanyId(list[0].id);setBaseCurrency(list[0].baseCurrency);}
    }).catch(()=>{if(active)setError("تعذر تحميل الشركات.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  useEffect(()=>{
    if(!companyId)return;
    let active=true;
    Promise.all([
      fetch("/api/master-data?companyId="+encodeURIComponent(companyId)).then((response)=>response.json()),
      fetch("/api/banking/accounts?companyId="+encodeURIComponent(companyId)).then((response)=>response.json()),
    ]).then(([master,bank])=>{
      if(!active)return;
      const ledger=(master.data?.accounts??[]).filter((account:LedgerAccount)=>account.type==="asset") as LedgerAccount[];
      setAccounts(ledger);
      setBankAccounts(bank.bankAccounts??[]);
      setSelectedAccountId(bank.bankAccounts?.[0]?.id??"");
      if (!bank.bankAccounts?.length) setTransactions([]);
      setLedgerAccountId(ledger.find((account)=>account.code==="1000")?.id??ledger[0]?.id??"");
    }).catch((cause:unknown)=>{if(active)setError(cause instanceof Error?cause.message:"تعذر تحميل الحسابات البنكية.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[companyId]);

  useEffect(()=>{
    if(!companyId||!selectedAccountId)return;
    let active=true;
    fetch("/api/banking/accounts/"+selectedAccountId+"/transactions?companyId="+encodeURIComponent(companyId))
      .then((response)=>response.json()).then((result)=>{if(active)setTransactions(result.transactions?.rows??[]);})
      .catch(()=>{if(active)setError("تعذر تحميل حركات الحساب البنكي.");});
    return ()=>{active=false;};
  },[companyId,selectedAccountId]);

  async function refreshAccounts(){
    if(!companyId)return;
    const result=await fetch("/api/banking/accounts?companyId="+encodeURIComponent(companyId)).then((response)=>response.json());
    setBankAccounts(result.bankAccounts??[]);
  }

  async function createAccount(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!companyId)return;
    setSaving(true);setError("");
    try{
      const response=await fetch("/api/banking/accounts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        companyId,ledgerAccountId,name:accountName,bankName:bankName||undefined,accountNumberLast4:last4||undefined,currency:baseCurrency,openingBalance:"0.0000"
      })});
      const result=await response.json();if(!response.ok)throw new Error(result.error??"تعذر إنشاء الحساب البنكي.");
      setAccountName("");setBankName("");setLast4("");await refreshAccounts();setSelectedAccountId(result.bankAccount.id);
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر إنشاء الحساب البنكي.");}
    finally{setSaving(false);}
  }

  async function importTransaction(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!companyId||!selectedAccountId)return;
    setSaving(true);setError("");
    try{
      const response=await fetch("/api/banking/accounts/"+selectedAccountId+"/transactions/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        companyId,transactions:[{externalId,transactionDate,description,direction,amount}]
      })});
      const result=await response.json();if(!response.ok)throw new Error(result.error??"تعذر استيراد الحركة.");
      setExternalId("");setDescription("");setAmount("0.0000");
      const rows=await fetch("/api/banking/accounts/"+selectedAccountId+"/transactions?companyId="+encodeURIComponent(companyId)).then((r)=>r.json());
      setTransactions(rows.transactions?.rows??[]);
    }catch(cause){setError(cause instanceof Error?cause.message:"تعذر استيراد الحركة.");}
    finally{setSaving(false);}
  }

  const statusLabel:Record<string,string>={imported:"مستوردة",matched:"مطابقة",reconciled:"تمت التسوية",ignored:"مستبعدة"};

  return(
    <main className="min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs text-[#89958f]">إدارة النقدية</p><h1 className="text-2xl font-bold">الحسابات البنكية</h1><p className="mt-2 text-sm text-[#7b8982]">استيراد الحركات وربطها بحسابات دفتر الأستاذ.</p></div><label className="flex items-center gap-2 text-xs text-[#65756d]">الشركة<select value={companyId} onChange={(event)=>{setLoading(true);const company=companies.find((row)=>row.id===event.target.value);setCompanyId(event.target.value);if(company)setBaseCurrency(company.baseCurrency);}} className="h-10 min-w-44 rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company)=><option key={company.id} value={company.id}>{company.name}</option>)}</select></label></header>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">إضافة حساب بنكي</h2><form onSubmit={createAccount} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#52635a]">اسم الحساب<input required value={accountName} onChange={(event)=>setAccountName(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">البنك<input value={bankName} onChange={(event)=>setBankName(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">آخر أربعة أرقام<input maxLength={4} value={last4} onChange={(event)=>setLast4(event.target.value.replace(/\D/g,""))} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">حساب دفتر الأستاذ<select required value={ledgerAccountId} onChange={(event)=>setLedgerAccountId(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{accounts.map((account)=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></label>
            <p className="text-[11px] text-[#89958f] sm:col-span-2">العملة الأساسية: {baseCurrency}. يجب أن يطابق رصيد الافتتاح رصيد حساب الأستاذ.</p>
            <button disabled={saving||!accounts.length} className="h-10 rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{saving?"جارٍ الحفظ...":"حفظ الحساب البنكي"}</button>
          </form><div className="mt-4 space-y-2">{bankAccounts.map((account)=><button key={account.id} onClick={()=>setSelectedAccountId(account.id)} className={"flex w-full justify-between rounded-xl border px-3 py-3 text-right text-xs "+(selectedAccountId===account.id?"border-[#9bd3b9] bg-[#f0faf4]":"border-[#edf1ee] bg-[#fbfcfb]")}><span><b>{account.name}</b><span className="mr-2 text-[#89958f]">{account.bankName??""} {account.accountNumberLast4?"••"+account.accountNumberLast4:""}</span></span><span>{account.currency}</span></button>)}</div></section>
          <section className="rounded-2xl border border-[#e5ece7] bg-white p-5"><h2 className="mb-4 font-bold">استيراد حركة كشف حساب</h2><form onSubmit={importTransaction} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#52635a]">معرّف خارجي<input required value={externalId} onChange={(event)=>setExternalId(event.target.value)} placeholder="BANK-TXN-001" className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">التاريخ<input type="date" required value={transactionDate} onChange={(event)=>setTransactionDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">الوصف<input required value={description} onChange={(event)=>setDescription(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">نوع الحركة<select value={direction} onChange={(event)=>setDirection(event.target.value as "in"|"out")} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm"><option value="in">إيداع</option><option value="out">سحب</option></select></label>
            <label className="text-xs font-semibold text-[#52635a]">المبلغ<input required value={amount} onChange={(event)=>setAmount(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <button disabled={saving||!selectedAccountId} className="h-10 self-end rounded-xl bg-[#087f5b] px-4 text-sm font-bold text-white disabled:opacity-50">{saving?"جارٍ الاستيراد...":"استيراد الحركة"}</button>
          </form></section>
        </div>
        {error&&<p role="alert" className="my-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        <section className="mt-5 overflow-hidden rounded-2xl border border-[#e5ece7] bg-white"><div className="flex items-center justify-between p-5"><div><h2 className="font-bold">حركات الحساب المحدد</h2><p className="mt-1 text-xs text-[#89958f]">{transactions.length} حركة</p></div><button onClick={()=>{if(!selectedAccountId)return;setLoading(true);fetch("/api/banking/accounts/"+selectedAccountId+"/transactions?companyId="+encodeURIComponent(companyId)).then((r)=>r.json()).then((r)=>setTransactions(r.transactions?.rows??[])).finally(()=>setLoading(false));}} className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button></div><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">التاريخ</th><th className="px-5 py-3">الوصف</th><th className="px-5 py-3">المعرف</th><th className="px-5 py-3">الاتجاه</th><th className="px-5 py-3">المبلغ</th><th className="px-5 py-3">الحالة</th></tr></thead><tbody>{loading?<tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">جارٍ التحميل...</td></tr>:transactions.length===0?<tr><td colSpan={6} className="p-8 text-center text-sm text-[#89958f]">لا توجد حركات لهذا الحساب.</td></tr>:transactions.map((row)=><tr key={row.id} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-4">{new Date(row.transactionDate).toLocaleDateString("ar")}</td><td className="px-5 py-4">{row.description}</td><td className="px-5 py-4 font-mono">{row.externalId}</td><td className="px-5 py-4">{row.direction==="in"?"إيداع":"سحب"}</td><td className="px-5 py-4 font-bold">{row.amount}</td><td className="px-5 py-4">{statusLabel[row.status]??row.status}</td></tr>)}</tbody></table></div></section>
      </div>
    </main>
  );
}
