import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { PaymentsScreen } from "@/components/payments-screen";

export const dynamic = "force-dynamic";

export default async function VendorPaymentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <PaymentsScreen kind="vendor"/>;
}
