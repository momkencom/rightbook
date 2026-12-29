import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ReportsScreen } from "@/components/reports-screen";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <ReportsScreen/>;
}
