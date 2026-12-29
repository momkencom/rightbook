import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  accountingPeriods, accounts, companies, organizationMembers, organizations, users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(name + " is required.");
  return value;
}

function slugify(value: string): string {
  const slug = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72);
  return slug || "rightbook-organization";
}

async function main() {
  const email = required("RIGHTBOOK_OWNER_EMAIL").toLowerCase();
  const displayName = required("RIGHTBOOK_OWNER_NAME");
  const password = required("RIGHTBOOK_OWNER_PASSWORD");
  const organizationName = required("RIGHTBOOK_ORGANIZATION_NAME");
  const companyName = required("RIGHTBOOK_COMPANY_NAME");
  const baseCurrency = (process.env.RIGHTBOOK_BASE_CURRENCY ?? "USD").trim().toUpperCase();
  const fiscalMonth = Number(process.env.RIGHTBOOK_FISCAL_YEAR_START_MONTH ?? "1");
  if (!/^[A-Z]{3}$/.test(baseCurrency)) throw new Error("RIGHTBOOK_BASE_CURRENCY must be a three-letter ISO currency code.");
  if (!Number.isInteger(fiscalMonth) || fiscalMonth < 1 || fiscalMonth > 12) throw new Error("RIGHTBOOK_FISCAL_YEAR_START_MONTH must be between 1 and 12.");
  const passwordHash = await hashPassword(password);
  const now = new Date();
  const monthIndex = fiscalMonth - 1;
  const startYear = now.getUTCMonth() < monthIndex ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  const startsAt = new Date(Date.UTC(startYear, monthIndex, 1));
  const endsAt = new Date(Date.UTC(startYear + 1, monthIndex, 1) - 1);
  const organizationSlug = slugify(organizationName);

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing) throw new Error("A user with this email already exists; bootstrap is a one-time operation.");
    const [organization] = await tx.insert(organizations).values({
      name: organizationName, slug: organizationSlug,
    }).returning({ id: organizations.id });
    const [user] = await tx.insert(users).values({
      email, displayName, passwordHash,
    }).returning({ id: users.id });
    await tx.insert(organizationMembers).values({
      organizationId: organization.id, userId: user.id, role: "owner",
    });
    const [company] = await tx.insert(companies).values({
      organizationId: organization.id, name: companyName, baseCurrency,
      fiscalYearStartMonth: String(fiscalMonth).padStart(2, "0"),
    }).returning({ id: companies.id });
    const chart = [
      ["1000", "Cash and bank", "asset", "debit"],
      ["1100", "Accounts receivable", "asset", "debit"],
      ["1200", "Inventory", "asset", "debit"],
      ["1300", "Recoverable input tax", "asset", "debit"],
      ["2000", "Accounts payable", "liability", "credit"],
      ["2100", "Output tax payable", "liability", "credit"],
      ["3000", "Owner equity", "equity", "credit"],
      ["4000", "Sales revenue", "income", "credit"],
      ["5000", "Cost of goods sold", "expense", "debit"],
      ["5100", "Operating expenses", "expense", "debit"],
    ] as const;
    await tx.insert(accounts).values(chart.map(([code, name, type, normalBalance]) => ({
      companyId: company.id, code, name, type, normalBalance,
    })));
    await tx.insert(accountingPeriods).values({
      companyId: company.id, name: "FY-" + startYear,
      startsAt, endsAt, status: "open",
    });
    return { userId: user.id, organizationId: organization.id, companyId: company.id };
  });
  process.stdout.write("RightBook owner bootstrapped. User: " + result.userId + ", company: " + result.companyId + "\n");
}

main().catch((error: unknown) => {
  process.stderr.write((error instanceof Error ? error.message : "Bootstrap failed.") + "\n");
  process.exitCode = 1;
});
