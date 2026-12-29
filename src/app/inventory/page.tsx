import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { InventoryScreen } from "@/components/inventory-screen";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <InventoryScreen/>;
}
