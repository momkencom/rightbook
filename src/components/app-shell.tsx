"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine, ArrowLeftRight, Banknote, BookOpen, Boxes,
  Building2, ChevronDown, CircleHelp, FileBarChart, FileClock, FileText,
  Landmark, LayoutDashboard, Menu, Package, Search, Settings,
  ShoppingBag, Users, Wallet,
} from "lucide-react";
import { LogoutButton } from "@/components/logout-button";

type NavItem = { label: string; href: string; icon: typeof LayoutDashboard };
type NavGroup = { label: string; items: NavItem[] };

const groups: NavGroup[] = [
  { label: "مساحة العمل", items: [
    { label: "نظرة عامة", href: "/", icon: LayoutDashboard },
    { label: "فواتير المبيعات", href: "/invoices", icon: FileText },
    { label: "سندات القبض", href: "/receipts", icon: ArrowDownToLine },
    { label: "فواتير المشتريات", href: "/bills", icon: ShoppingBag },
    { label: "سندات الصرف", href: "/vendor-payments", icon: Banknote },
  ] },
  { label: "الأطراف والمنتجات", items: [
    { label: "العملاء", href: "/customers", icon: Users },
    { label: "الموردون", href: "/vendors", icon: Building2 },
    { label: "المنتجات والخدمات", href: "/catalog", icon: Package },
    { label: "المخزون والمستودعات", href: "/inventory", icon: Boxes },
  ] },
  { label: "المالية والتقارير", items: [
    { label: "الحسابات والبنوك", href: "/banking", icon: Landmark },
    { label: "التقارير المالية", href: "/reports", icon: FileBarChart },
    { label: "كشف حساب العملاء", href: "/statements/customers", icon: Wallet },
    { label: "كشف حساب الموردين", href: "/statements/vendors", icon: ArrowLeftRight },
    { label: "سجل التدقيق", href: "/audit-log", icon: FileClock },
  ] },
  { label: "الإدارة", items: [
    { label: "أعضاء المؤسسة", href: "/settings/members", icon: Settings },
  ] },
];

const allItems = groups.flatMap((group) => group.items);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [displayName, setDisplayName] = useState("مساحة العمل");
  const isPublic = pathname === "/login" || pathname === "/setup";
  const active = allItems.find((item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href)));
  const matches = useMemo(() => search.trim() ? allItems.filter((item) => item.label.includes(search.trim())) : [], [search]);

  useEffect(() => {
    if (isPublic) return;
    let activeRequest = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((result: { user?: { displayName?: string } } | null) => {
        if (activeRequest && result?.user?.displayName) setDisplayName(result.user.displayName);
      })
      .catch(() => undefined);
    return () => { activeRequest = false; };
  }, [isPublic]);


  if (isPublic) return <>{children}</>;

  return (
    <div className="rb-shell" dir="rtl">
      <a className="rb-skip-link" href="#rb-main-content">تجاوز إلى المحتوى الرئيسي</a>
      {mobileOpen && <button type="button" aria-label="إغلاق القائمة" className="rb-overlay" onClick={() => setMobileOpen(false)} />}
      <aside className={`rb-sidebar ${mobileOpen ? "is-open" : ""}`} aria-label="التنقل الرئيسي">
        <Link href="/" className="rb-brand" onClick={() => setMobileOpen(false)}>
          <span className="rb-brand-mark"><BookOpen size={21} strokeWidth={2.2} /></span>
          <span className="min-w-0"><strong>RightBook</strong><small>منصة الإدارة المالية</small></span>
        </Link>
        <div className="rb-workspace"><span className="rb-workspace-icon"><Building2 size={17} /></span><span><b>المؤسسة الحالية</b><small>مساحة العمل الرئيسية</small></span><ChevronDown size={15} /></div>
        <nav id="rb-primary-navigation" className="rb-nav">
          {groups.map((group) => <section className="rb-nav-group" key={group.label}>
            <h2>{group.label}</h2>
            {group.items.map(({ label, href, icon: Icon }) => {
              const selected = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
              return <Link key={href} href={href} aria-current={selected ? "page" : undefined} className={`rb-nav-link ${selected ? "active" : ""}`} onClick={() => setMobileOpen(false)}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{selected && <i />}</Link>;
            })}
          </section>)}
        </nav>
        <div className="rb-sidebar-footer"><div className="rb-help-icon"><CircleHelp size={16} /></div><div><b>هل تحتاج إلى مساعدة؟</b><span>مركز المساعدة والدعم</span></div><ArrowLeftRight size={14} /></div>
        <div className="rb-sidebar-meta"><span className="rb-status-dot" /> جميع الأنظمة تعمل <span>v0.1</span></div>
      </aside>

      <div className="rb-main">
        <header className="rb-topbar">
          <div className="rb-topbar-leading"><button type="button" className="rb-menu-button" aria-label="فتح القائمة" aria-controls="rb-primary-navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu size={20} /></button><div className="rb-breadcrumb"><span>RightBook</span><b>/</b><strong>{active?.label ?? "نظرة عامة"}</strong></div></div>
          <div className="rb-topbar-actions">
            <div className="rb-search-wrap"><Search size={16} /><input aria-label="البحث في القوائم" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث في القوائم..." />{search && <div className="rb-search-results">{matches.length ? matches.map((item) => <Link key={item.href} href={item.href} onClick={() => setSearch("")}><item.icon size={15} />{item.label}</Link>) : <span>لا توجد نتائج</span>}</div>}</div>
            <span className="rb-topbar-divider" />
            <div className="rb-user-chip"><span className="rb-avatar">{displayName.trim().charAt(0) || "ر"}</span><span><b>{displayName}</b><small>حساب المؤسسة</small></span></div>
            <LogoutButton />
          </div>
        </header>
        <div id="rb-main-content" className="rb-content" tabIndex={-1}>{children}</div>
        <footer className="rb-footer"><span>RightBook © 2027</span><span>إدارة أعمالك بثقة ووضوح</span></footer>
      </div>
    </div>
  );
}
