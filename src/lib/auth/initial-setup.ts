import { createHash, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  accountingPeriods, accounts, authLoginAttempts, auditEvents, companies,
  organizationMembers, organizations, users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { canCreateInitialAdministrator, getSetupSecondsRemaining } from "./initial-setup-policy";

const SETUP_SENTINEL = createHash("sha256").update("rightbook:initial-setup-window").digest("hex");

export async function ensureInitialSetupWindow(): Promise<void> {
  await db.insert(authLoginAttempts).values({
    identifierHash: SETUP_SENTINEL,
    attempts: 0,
    windowStartedAt: new Date(),
  }).onConflictDoNothing({ target: authLoginAttempts.identifierHash });
}

async function readSetupState() {
  await ensureInitialSetupWindow();
  const [state] = await db.select({
    startedAt: authLoginAttempts.windowStartedAt,
  }).from(authLoginAttempts).where(eq(authLoginAttempts.identifierHash, SETUP_SENTINEL)).limit(1);
  if (!state) throw new Error("Initial setup state could not be initialized.");
  const [administrator] = await db.select({ id: organizationMembers.id })
    .from(organizationMembers)
    .where(inArray(organizationMembers.role, ["owner", "admin"]))
    .limit(1);
  return { startedAt: state.startedAt, hasAdministrator: Boolean(administrator) };
}

export async function getInitialSetupStatus(now = new Date()) {
  const state = await readSetupState();
  const available = canCreateInitialAdministrator({ ...state, now });
  return {
    available,
    completed: state.hasAdministrator,
    remainingSeconds: available ? getSetupSecondsRemaining(state.startedAt, now) : 0,
  };
}

function slugify(value: string): string {
  const base = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return (base || "rightbook-organization") + "-" + randomUUID().slice(0, 8);
}

export async function createInitialAdministrator(input: {
  email: string;
  displayName: string;
  password: string;
  organizationName: string;
  companyName: string;
  baseCurrency: string;
  fiscalYearStartMonth: number;
}) {
  const email = input.email.trim().toLowerCase();
  const status = await getInitialSetupStatus();
  if (!status.available) throw new Error("Initial setup has expired or an administrator already exists.");
  const passwordHash = await hashPassword(input.password);
  const now = new Date();
  const fiscalMonth = input.fiscalYearStartMonth;
  const monthIndex = fiscalMonth - 1;
  const startYear = now.getUTCMonth() < monthIndex ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  const startsAt = new Date(Date.UTC(startYear, monthIndex, 1));
  const endsAt = new Date(Date.UTC(startYear + 1, monthIndex, 1) - 1);

  const result = await db.transaction(async (tx) => {
    // Lock the persisted setup sentinel: simultaneous first-run requests cannot create two administrators.
    const [state] = await tx.select({
      startedAt: authLoginAttempts.windowStartedAt,
    }).from(authLoginAttempts)
      .where(eq(authLoginAttempts.identifierHash, SETUP_SENTINEL))
      .for("update");
    if (!state) throw new Error("Initial setup is unavailable.");
    const [administrator] = await tx.select({ id: organizationMembers.id })
      .from(organizationMembers)
      .where(inArray(organizationMembers.role, ["owner", "admin"]))
      .limit(1);
    if (!canCreateInitialAdministrator({ startedAt: state.startedAt, now, hasAdministrator: Boolean(administrator) })) {
      throw new Error("Initial setup has expired or an administrator already exists.");
    }

    const [existingUser] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existingUser) throw new Error("An account with this email already exists.");

    const [organization] = await tx.insert(organizations).values({
      name: input.organizationName.trim(),
      slug: slugify(input.organizationName),
    }).returning({ id: organizations.id });
    const [user] = await tx.insert(users).values({
      email,
      displayName: input.displayName.trim(),
      passwordHash,
    }).returning({ id: users.id });
    await tx.insert(organizationMembers).values({
      organizationId: organization.id,
      userId: user.id,
      role: "owner",
    });
    const [company] = await tx.insert(companies).values({
      organizationId: organization.id,
      name: input.companyName.trim(),
      baseCurrency: input.baseCurrency,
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
      companyId: company.id,
      name: "FY-" + startYear,
      startsAt,
      endsAt,
      status: "open",
    });
    await tx.insert(auditEvents).values({
      companyId: company.id,
      actorUserId: user.id,
      entityType: "organization",
      entityId: organization.id,
      action: "initial_administrator_created",
      details: { userId: user.id, email },
    });
    return { userId: user.id, organizationId: organization.id, companyId: company.id };
  });
  return result;
}
