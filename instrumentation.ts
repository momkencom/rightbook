import { ensureInitialSetupWindow } from "@/lib/auth/initial-setup";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Keep startup resilient; the first setup request retries initialization if the database is not ready yet.
    await ensureInitialSetupWindow().catch(() => undefined);
  }
}
