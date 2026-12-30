import { redirect } from "next/navigation";
import { getInitialSetupStatus } from "@/lib/auth/initial-setup";
import { InitialSetupForm } from "@/components/initial-setup-form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  let available = false;
  let remainingSeconds = 0;
  try {
    const status = await getInitialSetupStatus();
    available = status.available;
    remainingSeconds = status.remainingSeconds;
  } catch {
    redirect("/login");
  }
  if (!available) redirect("/login");
  return <InitialSetupForm initialSeconds={remainingSeconds} />;
}
