import { redirect } from "next/navigation";
import { PartyStatementScreen } from "@/components/party-statement-screen";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CustomerStatementsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <PartyStatementScreen kind="customer"/>;
}
