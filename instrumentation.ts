export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureInitialSetupWindow } = await import("@/lib/auth/initial-setup");
    // Keep startup resilient; the first setup request retries initialization if the database is not ready yet.
    await ensureInitialSetupWindow().catch(() => undefined);
  }
}
