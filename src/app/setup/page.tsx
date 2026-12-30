import { redirect } from "next/navigation";
import { getInitialSetupStatus } from "@/lib/auth/initial-setup";
import { InitialSetupForm } from "@/components/initial-setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const status = await getInitialSetupStatus();
  if (!status.available) redirect("/login");
  return <InitialSetupForm initialSeconds={status.remainingSeconds} />;
}
