"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, RefreshCw } from "lucide-react";

type Company = { id: string; name: string; baseCurrency: string };
type Party = { id: string; displayName: string; currency: string; code: string };
type StatementRow = { id: string; number: string; date: string; kind: "invoice" | "payment"; debit: string; credit: string; balance: string };
type Statement = {
  startDate: string; endDate: string; openingBalance: string; rows: StatementRow[];
  totalDebits: string; totalCredits: string; closingBalance: string;
};
type Props = { kind: "customer" | "vendor" };

const today = new Date().toISOString().slice(0, 10);
const firstDay = today.slice(0, 8) + "01";

export function PartyStatementScreen({ kind }: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [parties, setParties] = useState<Party[]>([]);
  const [partyId, setPartyId] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const customer = kind === "customer";
  const title = customer ? "كشف حساب عميل" : "كشف حساب مورد";
  const partyKey = customer ? "customers" : "vendors";
  const endpoint = customer ? "/api/reports/customer-statement" : "/api/reports/vendor-statement";
  const partyParam = customer ? "customerId" : "vendorId";
  const selectedParty = useMemo(() => parties.find((party) => party.id === partyId), [parties, partyId]);

  useEffect(() => {
    let active = true;
    fetch("/api/companies").then((response) => response.json()).then((result) => {
      if (!active) return;
      const list = (result.companies ?? []) as Company[];
      setCompanies(list);
      if (list.length) setCompanyId(list[0].id);
    }).catch(() => { if (active) setError("تعذر تحميل الشركات."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    fetch("/api/master-data?companyId=" + encodeURIComponent(companyId))
      .then((response) => response.json().then((result) => ({ response, result })))
      .then(({ response, result }) => {
        if (!response.ok) throw new Error(result.error ?? "تعذر تحميل الأطراف.");
        if (!active) return;
        const list = (result.data?.[partyKey] ?? []) as Party[];
        setParties(list);
        if (list.length) {
          setPartyId(list[0].id);
          setCurrency(list[0].currency);
        }
      }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "تعذر تحميل الأطراف."); });
    return () => { active = false; };
  }, [companyId, partyKey]);

  async function loadStatement() {
    if (!companyId || !partyId || !selectedParty) return;
    setLoading(true);
    setError("");
    const query = new URLSearchParams({
      companyId, [partyParam]: partyId, currency: currency.toUpperCase(), startDate, endDate,
    });
    try {
      const response = await fetch(endpoint + "?" + query.toString());
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "تعذر إعداد كشف الحساب.");
      setStatement(result.statement as Statement);
    } catch (cause) {
      setStatement(null);
      setError(cause instanceof Error ? cause.message : "تعذر إعداد كشف الحساب.");
    } finally {
      setLoading(false);
    }
  }

  const money = (value: string) => Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

  return (
    <main className="min-h-screen bg-[#f5f7f8] px-4 py-6 text-[#15231f] sm:px-7 lg:px-10" dir="rtl">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7"><p className="mb-1 text-xs text-[#89958f]">المبيعات والمشتريات</p><h1 className="text-2xl font-bold">{title}</h1><p className="mt-2 text-sm text-[#7b8982]">حركة الحساب والرصيد الافتتاحي والختامي حسب العملة والفترة المحددة.</p></header>
        <section className="mb-6 rounded-2xl border border-[#e5ece7] bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs font-semibold text-[#52635a]">الشركة<select value={companyId} onChange={(event) => { setCompanyId(event.target.value); setPartyId(""); setStatement(null); setError(""); }} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">{customer ? "العميل" : "المورد"}<select value={partyId} onChange={(event) => { const id = event.target.value; setPartyId(id); const party = parties.find((item) => item.id === id); if (party) setCurrency(party.currency); setStatement(null); }} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] bg-white px-3 text-sm">{parties.map((party) => <option key={party.id} value={party.id}>{party.code} · {party.displayName}</option>)}</select></label>
            <label className="text-xs font-semibold text-[#52635a]">العملة<input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} maxLength={3} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm uppercase"/></label>
            <label className="text-xs font-semibold text-[#52635a]">من تاريخ<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
            <label className="text-xs font-semibold text-[#52635a]">إلى تاريخ<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-2 h-10 w-full rounded-xl border border-[#e1e9e4] px-3 text-sm"/></label>
          </div>
          <button onClick={() => void loadStatement()} disabled={!partyId || loading || !/^[A-Z]{3}$/.test(currency)} className="mt-5 flex h-11 items-center gap-2 rounded-xl bg-[#087f5b] px-5 text-sm font-bold text-white disabled:opacity-50"><FileText size={16}/>{loading ? "جارٍ إعداد الكشف..." : "عرض كشف الحساب"}</button>
        </section>
        {error && <p role="alert" className="mb-4 rounded-xl bg-[#fff4f1] p-3 text-xs text-[#a13e32]">{error}</p>}
        {statement && <section className="overflow-hidden rounded-2xl border border-[#e5ece7] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ee] p-5"><div><h2 className="font-bold">{selectedParty?.displayName}</h2><p className="mt-1 text-xs text-[#89958f]">{statement.startDate} — {statement.endDate} · {currency}</p></div><button onClick={() => void loadStatement()} aria-label="تحديث" className="rounded-xl border border-[#e1e9e4] p-2.5 text-[#65756d]"><RefreshCw size={15}/></button></div>
          <div className="grid grid-cols-1 gap-3 border-b border-[#edf1ee] p-5 sm:grid-cols-3">
            <div className="rounded-xl bg-[#f8faf9] p-4"><p className="text-xs text-[#89958f]">الرصيد الافتتاحي</p><b className="mt-2 block text-lg">{money(statement.openingBalance)} {currency}</b></div>
            <div className="rounded-xl bg-[#f8faf9] p-4"><p className="text-xs text-[#89958f]">إجمالي الحركة المدينة</p><b className="mt-2 block text-lg">{money(statement.totalDebits)} {currency}</b></div>
            <div className="rounded-xl bg-[#f8faf9] p-4"><p className="text-xs text-[#89958f]">الرصيد الختامي</p><b className="mt-2 block text-lg">{money(statement.closingBalance)} {currency}</b></div>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-right"><thead className="bg-[#f8faf9] text-[11px] text-[#89958f]"><tr><th className="px-5 py-3">التاريخ</th><th className="px-5 py-3">رقم المستند</th><th className="px-5 py-3">النوع</th><th className="px-5 py-3">مدين</th><th className="px-5 py-3">دائن</th><th className="px-5 py-3">الرصيد</th></tr></thead><tbody>{statement.rows.map((row) => <tr key={row.id} className="border-t border-[#f0f3f1] text-xs"><td className="px-5 py-3">{row.date}</td><td className="px-5 py-3 font-mono">{row.number}</td><td className="px-5 py-3">{row.kind === "invoice" ? "فاتورة" : "دفعة"}</td><td className="px-5 py-3">{money(row.debit)}</td><td className="px-5 py-3">{money(row.credit)}</td><td className="px-5 py-3 font-bold">{money(row.balance)}</td></tr>)}</tbody><tfoot className="border-t-2 border-[#dce6df] bg-[#f8faf9] text-xs font-bold"><tr><td colSpan={3} className="px-5 py-4">الإجمالي</td><td className="px-5 py-4">{money(statement.totalDebits)}</td><td className="px-5 py-4">{money(statement.totalCredits)}</td><td className="px-5 py-4">{money(statement.closingBalance)}</td></tr></tfoot></table></div>
          {statement.rows.length === 0 && <p className="p-8 text-center text-sm text-[#89958f]">لا توجد حركة خلال الفترة المحددة.</p>}
        </section>}
      </div>
    </main>
  );
}
