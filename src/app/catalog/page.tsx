import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { CatalogScreen } from "@/components/catalog-screen";

export const dynamic = "force-dynamic";

export default async function CatalogPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <CatalogScreen/>;
}
