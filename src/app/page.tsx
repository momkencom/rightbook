import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { hasInitialAdministrator } from "@/lib/auth/initial-setup";
import { LogoutButton } from "@/components/logout-button";
import {
  ArrowDownLeft, ArrowLeft, ArrowUpLeft, ArrowUpRight, Bell, BookOpen,
  Building2, CalendarDays, ChartNoAxesCombined, ChevronDown, CircleHelp,
  FileText, Home, Landmark, Package, Plus, Search, Settings2, ShoppingCart,
  Sparkles, Users, Wallet,
} from "lucide-react";

const navigation = [
  { label: "نظرة عامة", icon: Home, href: "/", active: true },
  { label: "المبيعات والفواتير", icon: FileText, href: "/invoices" },
  { label: "سندات القبض", icon: Wallet, href: "/receipts" },
  { label: "المشتريات والمصروفات", icon: ShoppingCart, href: "/bills" },
  { label: "سندات الصرف", icon: ArrowUpLeft, href: "/vendor-payments" },
  { label: "العملاء", icon: Users, href: "/customers" },
  { label: "الموردون", icon: Building2, href: "/vendors" },
  { label: "كشف حساب العملاء", icon: FileText, href: "/statements/customers" },
  { label: "كشف حساب الموردين", icon: FileText, href: "/statements/vendors" },
  { label: "الحسابات والبنوك", icon: Landmark, href: "/banking" },
  { label: "المنتجات والمخزون", icon: Package, href: "/inventory" },
  { label: "المحاسبة العامة", icon: BookOpen, href: "/accounting" },
  { label: "التقارير", icon: ChartNoAxesCombined, href: "/reports" },
  { label: "أعضاء المؤسسة", icon: Settings2, href: "/settings/members" },
  { label: "سجل التدقيق", icon: FileText, href: "/audit-log" },
];

const transactions = [
  { name: "شركة الأفق للتجارة", detail: "فاتورة مبيعات · RB-1048", date: "اليوم، 10:42 ص", amount: "+ 2,450.00 ر.س", positive: true, initials: "أ" },
  { name: "مؤسسة الإمداد", detail: "فاتورة مشتريات · PB-0281", date: "اليوم، 09:18 ص", amount: "− 860.00 ر.س", positive: false, initials: "م" },
  { name: "أحمد للخدمات", detail: "دفعة مستلمة · PAY-091", date: "أمس، 03:30 م", amount: "+ 1,200.00 ر.س", positive: true, initials: "خ" },
  { name: "شركة التقنية الحديثة", detail: "مصروف تشغيلي · EXP-044", date: "أمس، 11:05 ص", amount: "− 325.00 ر.س", positive: false, initials: "ت" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[15px] font-bold text-[#1d3028]">{children}</h2>;
}

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!(await hasInitialAdministrator())) redirect("/setup");
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="dashboard-grid">
      <aside className="sidebar flex flex-col px-4 py-6">
        <a href="#home" className="mb-9 flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087f5b] text-white"><BookOpen size={21} /></span>
          <span><strong className="block text-[19px] tracking-tight">RightBook</strong><small className="text-[10px] text-[#87958e]">إدارة أعمالك بثقة</small></span>
        </a>
        <div className="mb-3 px-3 text-[10px] font-bold text-[#a0aaa5]">القائمة الرئيسية</div>
        <nav className="flex flex-col gap-1">
          {navigation.map(({ label, icon: Icon, href, active }) => <a key={label} href={href} className={`nav-link ${active ? "active" : ""}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span></a>)}
        </nav>
        <div className="mb-3 mt-8 px-3 text-[10px] font-bold text-[#a0aaa5]">الإعدادات</div>
        <a href="#" className="nav-link"><Settings2 size={17} />الإعدادات</a>
        <a href="#" className="nav-link"><CircleHelp size={17} />المساعدة والدعم</a>
        <div className="mt-auto rounded-xl bg-[#f2f8f5] p-4">
          <div className="mb-2 flex items-center gap-2 text-[#087f5b]"><Sparkles size={16}/><span className="text-xs font-bold">RightBook Intelligence</span></div>
          <p className="mb-3 text-[11px] leading-6 text-[#66766f]">مساعدك الذكي لفهم أرقام أعمالك واتخاذ قرارات أفضل.</p>
          <button className="w-full rounded-lg bg-white px-3 py-2 text-[11px] font-bold text-[#087f5b]">اكتشف المساعد <ArrowLeft className="mr-1 inline" size={13}/></button>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-6 md:px-8 lg:px-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div><div className="mb-1 text-xs text-[#89958f]">الثلاثاء، ٢٩ ديسمبر ٢٠٢٦</div><h1 className="text-[23px] font-bold tracking-tight">صباح الخير 👋</h1><p className="mt-1 text-xs text-[#7b8982]">إليك ملخص أداء أعمالك اليوم.</p></div>
          <div className="flex items-center gap-2">
            <button aria-label="بحث" className="rounded-xl border border-[#e7ece9] bg-white p-2.5 text-[#65756d]"><Search size={17}/></button>
            <button aria-label="الإشعارات" className="relative rounded-xl border border-[#e7ece9] bg-white p-2.5 text-[#65756d]"><Bell size={17}/><i className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#e28a46]"/></button>
            <button className="flex items-center gap-2 rounded-xl border border-[#e7ece9] bg-white px-3 py-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e4f3eb] text-xs font-bold text-[#087f5b]">م</span><span className="hidden text-right sm:block"><b className="block text-xs">{user.displayName}</b><small className="text-[10px] text-[#89958f]">الحساب الرئيسي</small></span><ChevronDown size={14} className="text-[#89958f]"/></button><LogoutButton/>
          </div>
        </header>
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-sm font-bold">نظرة عامة على الأداء</h2><p className="mt-1 text-[11px] text-[#89958f]">بيانات توضيحية للمعاينة — ليست بيانات مالية فعلية.</p></div>
          <div className="flex gap-2"><button className="flex items-center gap-2 rounded-lg border border-[#e7ece9] bg-white px-3 py-2 text-[11px] text-[#65756d]"><CalendarDays size={14}/> آخر ٣٠ يوماً <ChevronDown size={13}/></button><button className="flex items-center gap-2 rounded-lg bg-[#087f5b] px-3 py-2 text-[11px] font-bold text-white"><Plus size={15}/> إنشاء جديد</button></div>
        </section>
        <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "إجمالي الدخل", value: "48,250.00", unit: "ر.س", change: "+12.8%", icon: ArrowDownLeft, color: "#087f5b", bg: "#e8f5ee", up: true },
            { label: "إجمالي المصروفات", value: "18,640.00", unit: "ر.س", change: "+4.2%", icon: ArrowUpLeft, color: "#d17a36", bg: "#fff3e8", up: false },
            { label: "صافي الربح", value: "29,610.00", unit: "ر.س", change: "+18.4%", icon: ChartNoAxesCombined, color: "#5278bd", bg: "#edf2fc", up: true },
            { label: "المبالغ المستحقة", value: "7,850.00", unit: "ر.س", change: "5 فواتير", icon: Wallet, color: "#9a70bd", bg: "#f5effa", up: null },
          ].map((item) => <article key={item.label} className="panel p-4"><div className="mb-4 flex items-center justify-between"><span className="text-[11px] text-[#78877f]">{item.label}</span><span className="rounded-lg p-2" style={{background:item.bg,color:item.color}}><item.icon size={17}/></span></div><div className="metric-value text-[25px] font-bold">{item.value}<span className="mr-1 text-[11px] font-normal text-[#89958f]">{item.unit}</span></div><div className="mt-3 flex items-center gap-1 text-[10px]">{item.up !== null && <span className={item.up ? "text-[#087f5b]" : "text-[#d17a36]"}><ArrowUpRight className="inline" size={12}/>{item.change}</span>}{item.up === null && <span className="text-[#9a70bd]">{item.change}</span>}<span className="text-[#9aa59f]">مقارنة بالفترة السابقة</span></div></article>)}
        </section>
        <section className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
          <article className="panel p-5"><div className="mb-5 flex items-center justify-between"><div><SectionTitle>التدفق النقدي</SectionTitle><p className="mt-1 text-[10px] text-[#89958f]">الدخل مقابل المصروفات خلال الفترة</p></div><button className="text-[11px] text-[#087f5b]">عرض التقرير <ArrowLeft className="mr-1 inline" size={12}/></button></div><div className="mb-4 flex gap-5"><div><div className="mb-1 text-[10px] text-[#89958f]">الدخل</div><b className="text-sm">48,250 ر.س</b><span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#087f5b]"/></div><div><div className="mb-1 text-[10px] text-[#89958f]">المصروفات</div><b className="text-sm">18,640 ر.س</b><span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#efb16e]"/></div></div><div className="flex h-[170px] items-end justify-between gap-2 border-b border-[#edf0ee] px-1">{[{m:"يوليو",a:48,b:24},{m:"أغسطس",a:65,b:31},{m:"سبتمبر",a:55,b:27},{m:"أكتوبر",a:76,b:39},{m:"نوفمبر",a:68,b:32},{m:"ديسمبر",a:91,b:43}].map((v)=><div key={v.m} className="flex h-full flex-1 items-end justify-center gap-1"><div className="w-[30%] rounded-t-md bg-[#efb16e]" style={{height:`${v.b}%`}}/><div className="w-[30%] rounded-t-md bg-[#087f5b]" style={{height:`${v.a}%`}}/></div>)}</div><div className="mt-2 flex justify-between text-[9px] text-[#9aa59f]">{["يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"].map(m=><span key={m}>{m}</span>)}</div></article>
          <article className="panel p-5"><div className="mb-5 flex items-center justify-between"><SectionTitle>ملخص الفواتير</SectionTitle><button className="text-[11px] text-[#087f5b]">كل الفواتير</button></div><div className="mb-5 flex items-center gap-5"><div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{background:"conic-gradient(#087f5b 0 61%, #e7b16f 61% 83%, #dce5e0 83% 100%)"}}><div className="flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full bg-white"><b className="text-xl">٢٤</b><small className="text-[9px] text-[#89958f]">فاتورة</small></div></div><div className="flex-1 space-y-3">{[{label:"مدفوعة",n:"١٥",c:"#087f5b"},{label:"قيد الانتظار",n:"٥",c:"#e7b16f"},{label:"متأخرة",n:"٤",c:"#c9d5ce"}].map(x=><div key={x.label} className="flex items-center justify-between text-[11px]"><span className="flex items-center gap-2 text-[#77857e]"><i className="h-2 w-2 rounded-full" style={{background:x.c}}/>{x.label}</span><b>{x.n}</b></div>)}</div></div><button className="w-full rounded-lg border border-[#e7ece9] py-2.5 text-[11px] font-bold text-[#087f5b]">إنشاء فاتورة جديدة <Plus className="mr-1 inline" size={13}/></button></article>
        </section>
        <section className="panel overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 p-5"><div><SectionTitle>أحدث المعاملات</SectionTitle><p className="mt-1 text-[10px] text-[#89958f]">آخر الحركات المالية المسجلة</p></div><button className="text-[11px] font-bold text-[#087f5b]">عرض الكل <ArrowLeft className="mr-1 inline" size={12}/></button></div><div className="overflow-x-auto"><table className="w-full min-w-[570px] text-right"><thead className="bg-[#f8faf9] text-[10px] text-[#89958f]"><tr><th className="px-5 py-3 font-medium">الاسم / الوصف</th><th className="px-4 py-3 font-medium">التاريخ</th><th className="px-4 py-3 font-medium">المبلغ</th><th className="px-5 py-3 font-medium">الحالة</th></tr></thead><tbody>{transactions.map((t)=><tr key={t.detail} className="border-t border-[#f0f3f1]"><td className="px-5 py-3"><div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eef5f1] text-xs font-bold text-[#087f5b]">{t.initials}</span><span><b className="block text-[11px]">{t.name}</b><small className="text-[9px] text-[#9aa59f]">{t.detail}</small></span></div></td><td className="px-4 py-3 text-[10px] text-[#89958f]">{t.date}</td><td className={`px-4 py-3 text-[11px] font-bold ${t.positive ? "text-[#087f5b]" : "text-[#d17a36]"}`}>{t.amount}</td><td className="px-5 py-3"><span className="rounded-full bg-[#eaf6f0] px-2.5 py-1 text-[9px] text-[#087f5b]">{t.positive ? "مكتملة" : "مسجلة"}</span></td></tr>)}</tbody></table></div></section>
        <footer className="py-6 text-center text-[10px] text-[#a0aaa5]">RightBook © 2026 · منصة الإدارة المالية الذكية</footer>
      </main>
    </div>
  );
}
