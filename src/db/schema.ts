// Keep generated PostgreSQL migrations synchronized with this schema.
// The pull-request migration workflow owns the checked-in SQL baseline.
// Refresh migration generation after workflow hardening.
import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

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

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("sessions_token_hash_uq").on(table.tokenHash),
  index("sessions_user_expiry_idx").on(table.userId, table.expiresAt),
]);

export const authLoginAttempts = pgTable("auth_login_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  identifierHash: varchar("identifier_hash", { length: 64 }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("auth_login_attempts_identifier_uq").on(table.identifierHash),
  check("auth_login_attempts_attempts_check", sql`${table.attempts} >= 0`),
]);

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
  uniqueIndex("accounts_id_company_uq").on(table.id, table.companyId),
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
  uniqueIndex("journal_entries_id_company_uq").on(table.id, table.companyId),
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

export const customers = pgTable("customers", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 40 }).notNull(),
  displayName: varchar("display_name", { length: 180 }).notNull(),
  email: varchar("email", { length: 254 }),
  phone: varchar("phone", { length: 40 }),
  taxNumber: varchar("tax_number", { length: 80 }),
  billingAddress: jsonb("billing_address").$type<Record<string, string>>(),
  currency: varchar("currency", { length: 3 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("customers_company_code_uq").on(table.companyId, table.code),
  uniqueIndex("customers_id_company_uq").on(table.id, table.companyId),
  index("customers_company_name_idx").on(table.companyId, table.displayName),
  check("customers_status_check", sql`${table.status} in ('active','inactive')`),
]);

export const vendors = pgTable("vendors", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 40 }).notNull(),
  displayName: varchar("display_name", { length: 180 }).notNull(),
  email: varchar("email", { length: 254 }),
  phone: varchar("phone", { length: 40 }),
  taxNumber: varchar("tax_number", { length: 80 }),
  billingAddress: jsonb("billing_address").$type<Record<string, string>>(),
  currency: varchar("currency", { length: 3 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("vendors_company_code_uq").on(table.companyId, table.code),
  uniqueIndex("vendors_id_company_uq").on(table.id, table.companyId),
  index("vendors_company_name_idx").on(table.companyId, table.displayName),
  check("vendors_status_check", sql`${table.status} in ('active','inactive')`),
]);

export const taxCodes = pgTable("tax_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 30 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  rate: numeric("rate", { precision: 9, scale: 4 }).notNull().default("0"),
  appliesTo: varchar("applies_to", { length: 12 }).notNull().default("both"),
  liabilityAccountId: uuid("liability_account_id"),
  recoverableAccountId: uuid("recoverable_account_id"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("tax_codes_company_code_uq").on(table.companyId, table.code),
  uniqueIndex("tax_codes_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.liabilityAccountId, table.companyId], foreignColumns: [accounts.id, accounts.companyId], name: "tax_codes_liability_account_company_fk" }),
  foreignKey({ columns: [table.recoverableAccountId, table.companyId], foreignColumns: [accounts.id, accounts.companyId], name: "tax_codes_recoverable_account_company_fk" }),
  check("tax_codes_rate_check", sql`${table.rate} >= 0 and ${table.rate} <= 1000`),
  check("tax_codes_applies_to_check", sql`${table.appliesTo} in ('sales','purchase','both')`),
]);

export const items = pgTable("items", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  sku: varchar("sku", { length: 60 }).notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  description: text("description"),
  kind: varchar("kind", { length: 12 }).notNull().default("service"),
  unit: varchar("unit", { length: 24 }).notNull().default("unit"),
  salesPrice: numeric("sales_price", { precision: 20, scale: 4 }).notNull().default("0"),
  purchasePrice: numeric("purchase_price", { precision: 20, scale: 4 }).notNull().default("0"),
  incomeAccountId: uuid("income_account_id"),
  expenseAccountId: uuid("expense_account_id"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("items_company_sku_uq").on(table.companyId, table.sku),
  uniqueIndex("items_id_company_uq").on(table.id, table.companyId),
  index("items_company_name_idx").on(table.companyId, table.name),
  foreignKey({ columns: [table.incomeAccountId, table.companyId], foreignColumns: [accounts.id, accounts.companyId], name: "items_income_account_company_fk" }),
  foreignKey({ columns: [table.expenseAccountId, table.companyId], foreignColumns: [accounts.id, accounts.companyId], name: "items_expense_account_company_fk" }),
  check("items_kind_check", sql`${table.kind} in ('product','service')`),
  check("items_prices_nonnegative_check", sql`${table.salesPrice} >= 0 and ${table.purchasePrice} >= 0`),
]);

export const salesQuotes = pgTable("sales_quotes", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id").notNull(),
  quoteNumber: varchar("quote_number", { length: 40 }).notNull(),
  issueDate: timestamp("issue_date", { withTimezone: true }).notNull(),
  expiryDate: timestamp("expiry_date", { withTimezone: true }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("draft"),
  subtotal: numeric("subtotal", { precision: 20, scale: 4 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 20, scale: 4 }).notNull().default("0"),
  total: numeric("total", { precision: 20, scale: 4 }).notNull().default("0"),
  memo: text("memo"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("sales_quotes_company_number_uq").on(table.companyId, table.quoteNumber),
  uniqueIndex("sales_quotes_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.customerId, table.companyId], foreignColumns: [customers.id, customers.companyId], name: "sales_quotes_customer_company_fk" }),
  index("sales_quotes_company_date_idx").on(table.companyId, table.issueDate),
  check("sales_quotes_status_check", sql`${table.status} in ('draft','sent','accepted','rejected','expired','converted')`),
  check("sales_quotes_totals_check", sql`${table.subtotal} >= 0 and ${table.taxTotal} >= 0 and ${table.total} = ${table.subtotal} + ${table.taxTotal}`),
]);

export const salesQuoteLines = pgTable("sales_quote_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  quoteId: uuid("quote_id").notNull(),
  itemId: uuid("item_id"),
  taxCodeId: uuid("tax_code_id"),
  description: varchar("description", { length: 240 }).notNull(),
  quantity: numeric("quantity", { precision: 20, scale: 4 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 20, scale: 4 }).notNull(),
  taxRate: numeric("tax_rate", { precision: 9, scale: 4 }).notNull().default("0"),
  lineSubtotal: numeric("line_subtotal", { precision: 20, scale: 4 }).notNull(),
  taxAmount: numeric("tax_amount", { precision: 20, scale: 4 }).notNull(),
  lineTotal: numeric("line_total", { precision: 20, scale: 4 }).notNull(),
}, (table) => [
  foreignKey({ columns: [table.quoteId, table.companyId], foreignColumns: [salesQuotes.id, salesQuotes.companyId], name: "sales_quote_lines_quote_company_fk" }),
  foreignKey({ columns: [table.itemId, table.companyId], foreignColumns: [items.id, items.companyId], name: "sales_quote_lines_item_company_fk" }),
  foreignKey({ columns: [table.taxCodeId, table.companyId], foreignColumns: [taxCodes.id, taxCodes.companyId], name: "sales_quote_lines_tax_company_fk" }),
  index("sales_quote_lines_quote_idx").on(table.companyId, table.quoteId),
  check("sales_quote_lines_values_check", sql`${table.quantity} > 0 and ${table.unitPrice} >= 0 and ${table.taxRate} >= 0 and ${table.taxAmount} >= 0`),
]);

export const salesInvoices = pgTable("sales_invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id").notNull(),
  invoiceNumber: varchar("invoice_number", { length: 40 }).notNull(),
  issueDate: timestamp("issue_date", { withTimezone: true }).notNull(),
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  subtotal: numeric("subtotal", { precision: 20, scale: 4 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 20, scale: 4 }).notNull().default("0"),
  total: numeric("total", { precision: 20, scale: 4 }).notNull().default("0"),
  amountPaid: numeric("amount_paid", { precision: 20, scale: 4 }).notNull().default("0"),
  memo: text("memo"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  journalEntryId: uuid("journal_entry_id"),
}, (table) => [
  uniqueIndex("sales_invoices_company_number_uq").on(table.companyId, table.invoiceNumber),
  uniqueIndex("sales_invoices_journal_entry_uq").on(table.companyId, table.journalEntryId),
  foreignKey({ columns: [table.journalEntryId, table.companyId], foreignColumns: [journalEntries.id, journalEntries.companyId], name: "sales_invoices_journal_entry_company_fk" }),
  uniqueIndex("sales_invoices_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.customerId, table.companyId], foreignColumns: [customers.id, customers.companyId], name: "sales_invoices_customer_company_fk" }),
  index("sales_invoices_company_date_idx").on(table.companyId, table.issueDate),
  index("sales_invoices_customer_due_idx").on(table.companyId, table.customerId, table.dueDate),
  check("sales_invoices_status_check", sql`${table.status} in ('draft','issued','partially_paid','paid','void')`),
  check("sales_invoices_amounts_check", sql`${table.subtotal} >= 0 and ${table.taxTotal} >= 0 and ${table.total} = ${table.subtotal} + ${table.taxTotal} and ${table.amountPaid} >= 0 and ${table.amountPaid} <= ${table.total}`),
]);

export const salesInvoiceLines = pgTable("sales_invoice_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  invoiceId: uuid("invoice_id").notNull(),
  itemId: uuid("item_id"),
  taxCodeId: uuid("tax_code_id"),
  description: varchar("description", { length: 240 }).notNull(),
  quantity: numeric("quantity", { precision: 20, scale: 4 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 20, scale: 4 }).notNull(),
  taxRate: numeric("tax_rate", { precision: 9, scale: 4 }).notNull().default("0"),
  lineSubtotal: numeric("line_subtotal", { precision: 20, scale: 4 }).notNull(),
  taxAmount: numeric("tax_amount", { precision: 20, scale: 4 }).notNull(),
  lineTotal: numeric("line_total", { precision: 20, scale: 4 }).notNull(),
}, (table) => [
  foreignKey({ columns: [table.invoiceId, table.companyId], foreignColumns: [salesInvoices.id, salesInvoices.companyId], name: "sales_invoice_lines_invoice_company_fk" }),
  foreignKey({ columns: [table.itemId, table.companyId], foreignColumns: [items.id, items.companyId], name: "sales_invoice_lines_item_company_fk" }),
  foreignKey({ columns: [table.taxCodeId, table.companyId], foreignColumns: [taxCodes.id, taxCodes.companyId], name: "sales_invoice_lines_tax_company_fk" }),
  index("sales_invoice_lines_invoice_idx").on(table.companyId, table.invoiceId),
  check("sales_invoice_lines_values_check", sql`${table.quantity} > 0 and ${table.unitPrice} >= 0 and ${table.taxRate} >= 0 and ${table.taxAmount} >= 0`),
]);

export const purchaseBills = pgTable("purchase_bills", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  vendorId: uuid("vendor_id").notNull(),
  billNumber: varchar("bill_number", { length: 40 }).notNull(),
  vendorReference: varchar("vendor_reference", { length: 80 }),
  issueDate: timestamp("issue_date", { withTimezone: true }).notNull(),
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  subtotal: numeric("subtotal", { precision: 20, scale: 4 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 20, scale: 4 }).notNull().default("0"),
  total: numeric("total", { precision: 20, scale: 4 }).notNull().default("0"),
  amountPaid: numeric("amount_paid", { precision: 20, scale: 4 }).notNull().default("0"),
  memo: text("memo"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }),
  journalEntryId: uuid("journal_entry_id"),
}, (table) => [
  uniqueIndex("purchase_bills_company_number_uq").on(table.companyId, table.billNumber),
  uniqueIndex("purchase_bills_journal_entry_uq").on(table.companyId, table.journalEntryId),
  foreignKey({ columns: [table.journalEntryId, table.companyId], foreignColumns: [journalEntries.id, journalEntries.companyId], name: "purchase_bills_journal_entry_company_fk" }),
  uniqueIndex("purchase_bills_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.vendorId, table.companyId], foreignColumns: [vendors.id, vendors.companyId], name: "purchase_bills_vendor_company_fk" }),
  index("purchase_bills_company_date_idx").on(table.companyId, table.issueDate),
  index("purchase_bills_vendor_due_idx").on(table.companyId, table.vendorId, table.dueDate),
  check("purchase_bills_status_check", sql`${table.status} in ('draft','recorded','partially_paid','paid','void')`),
  check("purchase_bills_amounts_check", sql`${table.subtotal} >= 0 and ${table.taxTotal} >= 0 and ${table.total} = ${table.subtotal} + ${table.taxTotal} and ${table.amountPaid} >= 0 and ${table.amountPaid} <= ${table.total}`),
]);

export const purchaseBillLines = pgTable("purchase_bill_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  billId: uuid("bill_id").notNull(),
  itemId: uuid("item_id"),
  taxCodeId: uuid("tax_code_id"),
  description: varchar("description", { length: 240 }).notNull(),
  quantity: numeric("quantity", { precision: 20, scale: 4 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 20, scale: 4 }).notNull(),
  taxRate: numeric("tax_rate", { precision: 9, scale: 4 }).notNull().default("0"),
  lineSubtotal: numeric("line_subtotal", { precision: 20, scale: 4 }).notNull(),
  taxAmount: numeric("tax_amount", { precision: 20, scale: 4 }).notNull(),
  lineTotal: numeric("line_total", { precision: 20, scale: 4 }).notNull(),
}, (table) => [
  foreignKey({ columns: [table.billId, table.companyId], foreignColumns: [purchaseBills.id, purchaseBills.companyId], name: "purchase_bill_lines_bill_company_fk" }),
  foreignKey({ columns: [table.itemId, table.companyId], foreignColumns: [items.id, items.companyId], name: "purchase_bill_lines_item_company_fk" }),
  foreignKey({ columns: [table.taxCodeId, table.companyId], foreignColumns: [taxCodes.id, taxCodes.companyId], name: "purchase_bill_lines_tax_company_fk" }),
  index("purchase_bill_lines_bill_idx").on(table.companyId, table.billId),
  check("purchase_bill_lines_values_check", sql`${table.quantity} > 0 and ${table.unitPrice} >= 0 and ${table.taxRate} >= 0 and ${table.taxAmount} >= 0`),
]);

export const customerPayments = pgTable("customer_payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id").notNull(),
  paymentNumber: varchar("payment_number", { length: 40 }).notNull(),
  paymentDate: timestamp("payment_date", { withTimezone: true }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
  method: varchar("method", { length: 20 }).notNull(),
  reference: varchar("reference", { length: 100 }),
  status: varchar("status", { length: 12 }).notNull().default("draft"),
  journalEntryId: uuid("journal_entry_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("customer_payments_company_number_uq").on(table.companyId, table.paymentNumber),
  uniqueIndex("customer_payments_journal_entry_uq").on(table.companyId, table.journalEntryId),
  foreignKey({ columns: [table.journalEntryId, table.companyId], foreignColumns: [journalEntries.id, journalEntries.companyId], name: "customer_payments_journal_entry_company_fk" }),
  uniqueIndex("customer_payments_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.customerId, table.companyId], foreignColumns: [customers.id, customers.companyId], name: "customer_payments_customer_company_fk" }),
  index("customer_payments_customer_date_idx").on(table.companyId, table.customerId, table.paymentDate),
  check("customer_payments_amount_check", sql`${table.amount} > 0`),
  check("customer_payments_method_check", sql`${table.method} in ('cash','bank_transfer','card','cheque','other')`),
  check("customer_payments_status_check", sql`${table.status} in ('draft','posted','void')`),
]);

export const customerPaymentAllocations = pgTable("customer_payment_allocations", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  paymentId: uuid("payment_id").notNull(),
  invoiceId: uuid("invoice_id").notNull(),
  amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
}, (table) => [
  foreignKey({ columns: [table.paymentId, table.companyId], foreignColumns: [customerPayments.id, customerPayments.companyId], name: "customer_payment_allocations_payment_company_fk" }),
  foreignKey({ columns: [table.invoiceId, table.companyId], foreignColumns: [salesInvoices.id, salesInvoices.companyId], name: "customer_payment_allocations_invoice_company_fk" }),
  uniqueIndex("customer_payment_allocations_payment_invoice_uq").on(table.paymentId, table.invoiceId),
  check("customer_payment_allocations_amount_check", sql`${table.amount} > 0`),
]);

export const vendorPayments = pgTable("vendor_payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  vendorId: uuid("vendor_id").notNull(),
  paymentNumber: varchar("payment_number", { length: 40 }).notNull(),
  paymentDate: timestamp("payment_date", { withTimezone: true }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
  method: varchar("method", { length: 20 }).notNull(),
  reference: varchar("reference", { length: 100 }),
  status: varchar("status", { length: 12 }).notNull().default("draft"),
  journalEntryId: uuid("journal_entry_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("vendor_payments_company_number_uq").on(table.companyId, table.paymentNumber),
  uniqueIndex("vendor_payments_journal_entry_uq").on(table.companyId, table.journalEntryId),
  foreignKey({ columns: [table.journalEntryId, table.companyId], foreignColumns: [journalEntries.id, journalEntries.companyId], name: "vendor_payments_journal_entry_company_fk" }),
  uniqueIndex("vendor_payments_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.vendorId, table.companyId], foreignColumns: [vendors.id, vendors.companyId], name: "vendor_payments_vendor_company_fk" }),
  index("vendor_payments_vendor_date_idx").on(table.companyId, table.vendorId, table.paymentDate),
  check("vendor_payments_amount_check", sql`${table.amount} > 0`),
  check("vendor_payments_method_check", sql`${table.method} in ('cash','bank_transfer','card','cheque','other')`),
  check("vendor_payments_status_check", sql`${table.status} in ('draft','posted','void')`),
]);

export const vendorPaymentAllocations = pgTable("vendor_payment_allocations", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  paymentId: uuid("payment_id").notNull(),
  billId: uuid("bill_id").notNull(),
  amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
}, (table) => [
  foreignKey({ columns: [table.paymentId, table.companyId], foreignColumns: [vendorPayments.id, vendorPayments.companyId], name: "vendor_payment_allocations_payment_company_fk" }),
  foreignKey({ columns: [table.billId, table.companyId], foreignColumns: [purchaseBills.id, purchaseBills.companyId], name: "vendor_payment_allocations_bill_company_fk" }),
  uniqueIndex("vendor_payment_allocations_payment_bill_uq").on(table.paymentId, table.billId),
  check("vendor_payment_allocations_amount_check", sql`${table.amount} > 0`),
]);

export const warehouses = pgTable("warehouses", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 40 }).notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("warehouses_company_code_uq").on(table.companyId, table.code),
  uniqueIndex("warehouses_id_company_uq").on(table.id, table.companyId),
]);

export const inventoryBalances = pgTable("inventory_balances", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  itemId: uuid("item_id").notNull(),
  warehouseId: uuid("warehouse_id").notNull(),
  quantityOnHand: numeric("quantity_on_hand", { precision: 20, scale: 4 }).notNull().default("0"),
  averageUnitCost: numeric("average_unit_cost", { precision: 20, scale: 4 }).notNull().default("0"),
  inventoryValue: numeric("inventory_value", { precision: 20, scale: 4 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("inventory_balances_company_item_warehouse_uq").on(table.companyId, table.itemId, table.warehouseId),
  uniqueIndex("inventory_balances_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.itemId, table.companyId], foreignColumns: [items.id, items.companyId], name: "inventory_balances_item_company_fk" }),
  foreignKey({ columns: [table.warehouseId, table.companyId], foreignColumns: [warehouses.id, warehouses.companyId], name: "inventory_balances_warehouse_company_fk" }),
  check("inventory_balances_nonnegative_check", sql`${table.quantityOnHand} >= 0 and ${table.averageUnitCost} >= 0 and ${table.inventoryValue} >= 0`),
]);

export const inventoryMovements = pgTable("inventory_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  itemId: uuid("item_id").notNull(),
  warehouseId: uuid("warehouse_id").notNull(),
  movementDate: timestamp("movement_date", { withTimezone: true }).notNull(),
  movementType: varchar("movement_type", { length: 16 }).notNull(),
  direction: varchar("direction", { length: 3 }).notNull(),
  quantity: numeric("quantity", { precision: 20, scale: 4 }).notNull(),
  unitCost: numeric("unit_cost", { precision: 20, scale: 4 }).notNull(),
  totalCost: numeric("total_cost", { precision: 20, scale: 4 }).notNull(),
  referenceType: varchar("reference_type", { length: 40 }),
  referenceId: uuid("reference_id"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("inventory_movements_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.itemId, table.companyId], foreignColumns: [items.id, items.companyId], name: "inventory_movements_item_company_fk" }),
  foreignKey({ columns: [table.warehouseId, table.companyId], foreignColumns: [warehouses.id, warehouses.companyId], name: "inventory_movements_warehouse_company_fk" }),
  index("inventory_movements_company_item_date_idx").on(table.companyId, table.itemId, table.movementDate),
  index("inventory_movements_warehouse_date_idx").on(table.companyId, table.warehouseId, table.movementDate),
  check("inventory_movements_type_check", sql`${table.movementType} in ('receipt','issue','adjustment')`),
  check("inventory_movements_direction_check", sql`${table.direction} in ('in','out')`),
  check("inventory_movements_amounts_check", sql`${table.quantity} > 0 and ${table.unitCost} >= 0 and ${table.totalCost} >= 0`),
]);

export const bankAccounts = pgTable("bank_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  ledgerAccountId: uuid("ledger_account_id").notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  bankName: varchar("bank_name", { length: 180 }),
  accountNumberLast4: varchar("account_number_last4", { length: 4 }),
  currency: varchar("currency", { length: 3 }).notNull(),
  openingBalance: numeric("opening_balance", { precision: 20, scale: 4 }).notNull().default("0"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("bank_accounts_company_ledger_account_uq").on(table.companyId, table.ledgerAccountId),
  uniqueIndex("bank_accounts_id_company_uq").on(table.id, table.companyId),
  foreignKey({ columns: [table.ledgerAccountId, table.companyId], foreignColumns: [accounts.id, accounts.companyId], name: "bank_accounts_ledger_account_company_fk" }),
  check("bank_accounts_opening_balance_check", sql`${table.openingBalance} >= 0`),
]);

export const bankTransactions = pgTable("bank_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  bankAccountId: uuid("bank_account_id").notNull(),
  externalId: varchar("external_id", { length: 120 }).notNull(),
  transactionDate: timestamp("transaction_date", { withTimezone: true }).notNull(),
  description: varchar("description", { length: 240 }).notNull(),
  reference: varchar("reference", { length: 120 }),
  direction: varchar("direction", { length: 3 }).notNull(),
  amount: numeric("amount", { precision: 20, scale: 4 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("imported"),
  matchedJournalEntryId: uuid("matched_journal_entry_id"),
  reconciledAt: timestamp("reconciled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("bank_transactions_external_id_uq").on(table.companyId, table.bankAccountId, table.externalId),
  uniqueIndex("bank_transactions_id_company_uq").on(table.id, table.companyId),
  uniqueIndex("bank_transactions_journal_match_uq").on(table.companyId, table.bankAccountId, table.matchedJournalEntryId),
  foreignKey({ columns: [table.bankAccountId, table.companyId], foreignColumns: [bankAccounts.id, bankAccounts.companyId], name: "bank_transactions_bank_account_company_fk" }),
  foreignKey({ columns: [table.matchedJournalEntryId, table.companyId], foreignColumns: [journalEntries.id, journalEntries.companyId], name: "bank_transactions_journal_entry_company_fk" }),
  index("bank_transactions_account_date_idx").on(table.companyId, table.bankAccountId, table.transactionDate),
  check("bank_transactions_direction_check", sql`${table.direction} in ('in','out')`),
  check("bank_transactions_amount_check", sql`${table.amount} > 0`),
  check("bank_transactions_status_check", sql`${table.status} in ('imported','matched','reconciled','ignored')`),
]);

export const bankReconciliations = pgTable("bank_reconciliations", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  bankAccountId: uuid("bank_account_id").notNull(),
  statementDate: timestamp("statement_date", { withTimezone: true }).notNull(),
  openingBalance: numeric("opening_balance", { precision: 20, scale: 4 }).notNull(),
  statementEndingBalance: numeric("statement_ending_balance", { precision: 20, scale: 4 }).notNull(),
  status: varchar("status", { length: 12 }).notNull().default("completed"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("bank_reconciliations_id_company_uq").on(table.id, table.companyId),
  uniqueIndex("bank_reconciliations_account_date_uq").on(table.companyId, table.bankAccountId, table.statementDate),
  foreignKey({ columns: [table.bankAccountId, table.companyId], foreignColumns: [bankAccounts.id, bankAccounts.companyId], name: "bank_reconciliations_bank_account_company_fk" }),
  check("bank_reconciliations_status_check", sql`${table.status} in ('draft','completed')`),
]);

export const bankReconciliationTransactions = pgTable("bank_reconciliation_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id").notNull(),
  reconciliationId: uuid("reconciliation_id").notNull(),
  bankTransactionId: uuid("bank_transaction_id").notNull(),
}, (table) => [
  uniqueIndex("bank_reconciliation_transactions_transaction_uq").on(table.companyId, table.bankTransactionId),
  foreignKey({ columns: [table.reconciliationId, table.companyId], foreignColumns: [bankReconciliations.id, bankReconciliations.companyId], name: "bank_reconciliation_transactions_reconciliation_company_fk" }),
  foreignKey({ columns: [table.bankTransactionId, table.companyId], foreignColumns: [bankTransactions.id, bankTransactions.companyId], name: "bank_reconciliation_transactions_transaction_company_fk" }),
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

export const schema = {
  organizations, users, sessions, authLoginAttempts, organizationMembers, companies, accounts, accountingPeriods,
  journalEntries, journalLines, customers, vendors, taxCodes, items, salesQuotes,
  salesQuoteLines, salesInvoices, salesInvoiceLines, purchaseBills, purchaseBillLines,
  customerPayments, customerPaymentAllocations, vendorPayments, vendorPaymentAllocations,
  warehouses, inventoryBalances, inventoryMovements,
  bankAccounts, bankTransactions, bankReconciliations, bankReconciliationTransactions, auditEvents,
};
