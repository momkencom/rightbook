import { sql } from "drizzle-orm";
import { check, index, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("organizations_slug_uq").on(table.slug)]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 254 }).notNull(),
  displayName: varchar("display_name", { length: 180 }).notNull(),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("users_email_uq").on(table.email)]);

export const organizationMembers = pgTable("organization_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 40 }).notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("organization_members_org_user_uq").on(table.organizationId, table.userId)]);

export const companies = pgTable("companies", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 180 }).notNull(),
  legalName: varchar("legal_name", { length: 220 }),
  baseCurrency: varchar("base_currency", { length: 3 }).notNull().default("USD"),
  fiscalYearStartMonth: varchar("fiscal_year_start_month", { length: 2 }).notNull().default("01"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("companies_organization_idx").on(table.organizationId)]);

export const accounts = pgTable("accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 30 }).notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  type: varchar("type", { length: 24 }).notNull(),
  normalBalance: varchar("normal_balance", { length: 6 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("accounts_company_code_uq").on(table.companyId, table.code),
  index("accounts_company_type_idx").on(table.companyId, table.type),
  check("accounts_type_check", sql`${table.type} in ('asset','liability','equity','income','expense')`),
  check("accounts_normal_balance_check", sql`${table.normalBalance} in ('debit','credit')`),
]);

export const accountingPeriods = pgTable("accounting_periods", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("accounting_periods_company_name_uq").on(table.companyId, table.name),
  index("accounting_periods_company_dates_idx").on(table.companyId, table.startsAt, table.endsAt),
  check("accounting_periods_date_range_check", sql`${table.endsAt} >= ${table.startsAt}`),
  check("accounting_periods_status_check", sql`${table.status} in ('open','closed')`),
]);

export const journalEntries = pgTable("journal_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  entryNumber: varchar("entry_number", { length: 40 }).notNull(),
  entryDate: timestamp("entry_date", { withTimezone: true }).notNull(),
  memo: text("memo"),
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  currency: varchar("currency", { length: 3 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  postedAt: timestamp("posted_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("journal_entries_company_number_uq").on(table.companyId, table.entryNumber),
  index("journal_entries_company_date_idx").on(table.companyId, table.entryDate),
  check("journal_entries_status_check", sql`${table.status} in ('draft','posted','void')`),
]);

export const journalLines = pgTable("journal_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  journalEntryId: uuid("journal_entry_id").notNull().references(() => journalEntries.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull().references(() => accounts.id),
  description: text("description"),
  debit: numeric("debit", { precision: 20, scale: 4 }).notNull().default("0"),
  credit: numeric("credit", { precision: 20, scale: 4 }).notNull().default("0"),
}, (table) => [
  index("journal_lines_entry_idx").on(table.companyId, table.journalEntryId),
  index("journal_lines_account_idx").on(table.companyId, table.accountId),
  check("journal_lines_nonnegative_check", sql`${table.debit} >= 0 and ${table.credit} >= 0`),
  check("journal_lines_one_side_check", sql`not (${table.debit} > 0 and ${table.credit} > 0)`),
]);

export const auditEvents = pgTable("audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  actorUserId: uuid("actor_user_id").notNull().references(() => users.id),
  entityType: varchar("entity_type", { length: 60 }).notNull(),
  entityId: uuid("entity_id").notNull(),
  action: varchar("action", { length: 60 }).notNull(),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("audit_events_company_created_idx").on(table.companyId, table.createdAt),
  index("audit_events_entity_idx").on(table.companyId, table.entityType, table.entityId),
]);

export const schema = { organizations, users, organizationMembers, companies, accounts, accountingPeriods, journalEntries, journalLines, auditEvents };
