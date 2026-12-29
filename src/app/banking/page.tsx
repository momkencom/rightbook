import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { BankingScreen } from "@/components/banking-screen";

export const dynamic = "force-dynamic";

export default async function BankingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <BankingScreen/>;
}
