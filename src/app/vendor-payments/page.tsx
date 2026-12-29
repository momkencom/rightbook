import { redirect } from "next/navigation";
import { PaymentsScreen } from "@/components/payments-screen";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function VendorPaymentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <PaymentsScreen kind="vendor"/>;
}
