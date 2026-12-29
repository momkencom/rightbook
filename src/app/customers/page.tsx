import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { MasterDataScreen } from "@/components/master-data-screen";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <MasterDataScreen kind="customers"/>;
}
