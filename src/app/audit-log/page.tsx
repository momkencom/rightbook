import { redirect } from "next/navigation";
import { AuditLogScreen } from "@/components/audit-log-screen";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <AuditLogScreen/>;
}
