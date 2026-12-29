import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { MembersScreen } from "@/components/members-screen";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <MembersScreen/>;
}
