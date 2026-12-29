import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { DocumentListScreen } from "@/components/document-list-screen";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <DocumentListScreen kind="invoices"/>;
}
