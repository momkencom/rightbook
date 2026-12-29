import assert from "node:assert/strict";
import { after, test } from "node:test";
import { sql } from "drizzle-orm";
import { client, db } from "@/db";

after(async () => {
  await client.end();
});

test("PostgreSQL migration creates core RightBook tables and tenant-safe foreign keys", async () => {
  const [row] = await db.execute(sql`
    select
      to_regclass('public.users') as users,
      to_regclass('public.sessions') as sessions,
      to_regclass('public.companies') as companies,
      to_regclass('public.journal_entries') as journal_entries,
      to_regclass('public.sales_invoices') as sales_invoices,
      to_regclass('public.customer_payments') as customer_payments,
      to_regclass('public.bank_transactions') as bank_transactions,
      to_regclass('public.inventory_balances') as inventory_balances,
      (select count(*)::int from pg_constraint where contype = 'f'
        and conname in ('bank_accounts_ledger_account_company_fk', 'inventory_balances_warehouse_company_fk')) as composite_foreign_keys
  `);
  assert.equal(row.users, "users");
  assert.equal(row.sessions, "sessions");
  assert.equal(row.companies, "companies");
  assert.equal(row.journal_entries, "journal_entries");
  assert.equal(row.sales_invoices, "sales_invoices");
  assert.equal(row.customer_payments, "customer_payments");
  assert.equal(row.bank_transactions, "bank_transactions");
  assert.equal(row.inventory_balances, "inventory_balances");
  assert.equal(Number(row.composite_foreign_keys), 2);
});
