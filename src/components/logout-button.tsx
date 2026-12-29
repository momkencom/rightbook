"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={logout} aria-label="تسجيل الخروج"
      className="rounded-xl border border-[#e7ece9] bg-white p-2.5 text-[#65756d] transition hover:border-[#f0d5d2] hover:text-[#a13e32]">
      <LogOut size={17}/>
    </button>
  );
}
