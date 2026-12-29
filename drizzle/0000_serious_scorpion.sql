CREATE TABLE "accounting_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" varchar(80) NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" varchar(12) DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounting_periods_date_range_check" CHECK ("accounting_periods"."ends_at" >= "accounting_periods"."starts_at"),
	CONSTRAINT "accounting_periods_status_check" CHECK ("accounting_periods"."status" in ('open','closed'))
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(180) NOT NULL,
	"type" varchar(24) NOT NULL,
	"normal_balance" varchar(6) NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_type_check" CHECK ("accounts"."type" in ('asset','liability','equity','income','expense')),
	CONSTRAINT "accounts_normal_balance_check" CHECK ("accounts"."normal_balance" in ('debit','credit'))
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"entity_type" varchar(60) NOT NULL,
	"entity_id" uuid NOT NULL,
	"action" varchar(60) NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_login_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier_hash" varchar(64) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"locked_until" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_login_attempts_attempts_check" CHECK ("auth_login_attempts"."attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bank_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"ledger_account_id" uuid NOT NULL,
	"name" varchar(180) NOT NULL,
	"bank_name" varchar(180),
	"account_number_last4" varchar(4),
	"currency" varchar(3) NOT NULL,
	"opening_balance" numeric(20, 4) DEFAULT '0' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bank_accounts_opening_balance_check" CHECK ("bank_accounts"."opening_balance" >= 0)
);
--> statement-breakpoint
CREATE TABLE "bank_reconciliation_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"reconciliation_id" uuid NOT NULL,
	"bank_transaction_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_reconciliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"statement_date" timestamp with time zone NOT NULL,
	"opening_balance" numeric(20, 4) NOT NULL,
	"statement_ending_balance" numeric(20, 4) NOT NULL,
	"status" varchar(12) DEFAULT 'completed' NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bank_reconciliations_status_check" CHECK ("bank_reconciliations"."status" in ('draft','completed'))
);
--> statement-breakpoint
CREATE TABLE "bank_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"external_id" varchar(120) NOT NULL,
	"transaction_date" timestamp with time zone NOT NULL,
	"description" varchar(240) NOT NULL,
	"reference" varchar(120),
	"direction" varchar(3) NOT NULL,
	"amount" numeric(20, 4) NOT NULL,
	"status" varchar(12) DEFAULT 'imported' NOT NULL,
	"matched_journal_entry_id" uuid,
	"reconciled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bank_transactions_direction_check" CHECK ("bank_transactions"."direction" in ('in','out')),
	CONSTRAINT "bank_transactions_amount_check" CHECK ("bank_transactions"."amount" > 0),
	CONSTRAINT "bank_transactions_status_check" CHECK ("bank_transactions"."status" in ('imported','matched','reconciled','ignored'))
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" varchar(180) NOT NULL,
	"legal_name" varchar(220),
	"base_currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"fiscal_year_start_month" varchar(2) DEFAULT '01' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_payment_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"amount" numeric(20, 4) NOT NULL,
	CONSTRAINT "customer_payment_allocations_amount_check" CHECK ("customer_payment_allocations"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "customer_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"payment_number" varchar(40) NOT NULL,
	"payment_date" timestamp with time zone NOT NULL,
	"currency" varchar(3) NOT NULL,
	"amount" numeric(20, 4) NOT NULL,
	"method" varchar(20) NOT NULL,
	"reference" varchar(100),
	"status" varchar(12) DEFAULT 'draft' NOT NULL,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_payments_amount_check" CHECK ("customer_payments"."amount" > 0),
	CONSTRAINT "customer_payments_method_check" CHECK ("customer_payments"."method" in ('cash','bank_transfer','card','cheque','other')),
	CONSTRAINT "customer_payments_status_check" CHECK ("customer_payments"."status" in ('draft','posted','void'))
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"code" varchar(40) NOT NULL,
	"display_name" varchar(180) NOT NULL,
	"email" varchar(254),
	"phone" varchar(40),
	"tax_number" varchar(80),
	"billing_address" jsonb,
	"currency" varchar(3) NOT NULL,
	"status" varchar(12) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_status_check" CHECK ("customers"."status" in ('active','inactive'))
);
--> statement-breakpoint
CREATE TABLE "inventory_balances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"quantity_on_hand" numeric(20, 4) DEFAULT '0' NOT NULL,
	"average_unit_cost" numeric(20, 4) DEFAULT '0' NOT NULL,
	"inventory_value" numeric(20, 4) DEFAULT '0' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_balances_nonnegative_check" CHECK ("inventory_balances"."quantity_on_hand" >= 0 and "inventory_balances"."average_unit_cost" >= 0 and "inventory_balances"."inventory_value" >= 0)
);
--> statement-breakpoint
CREATE TABLE "inventory_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"movement_date" timestamp with time zone NOT NULL,
	"movement_type" varchar(16) NOT NULL,
	"direction" varchar(3) NOT NULL,
	"quantity" numeric(20, 4) NOT NULL,
	"unit_cost" numeric(20, 4) NOT NULL,
	"total_cost" numeric(20, 4) NOT NULL,
	"reference_type" varchar(40),
	"reference_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_movements_type_check" CHECK ("inventory_movements"."movement_type" in ('receipt','issue','adjustment')),
	CONSTRAINT "inventory_movements_direction_check" CHECK ("inventory_movements"."direction" in ('in','out')),
	CONSTRAINT "inventory_movements_amounts_check" CHECK ("inventory_movements"."quantity" > 0 and "inventory_movements"."unit_cost" >= 0 and "inventory_movements"."total_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"sku" varchar(60) NOT NULL,
	"name" varchar(180) NOT NULL,
	"description" text,
	"kind" varchar(12) DEFAULT 'service' NOT NULL,
	"unit" varchar(24) DEFAULT 'unit' NOT NULL,
	"sales_price" numeric(20, 4) DEFAULT '0' NOT NULL,
	"purchase_price" numeric(20, 4) DEFAULT '0' NOT NULL,
	"income_account_id" uuid,
	"expense_account_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_kind_check" CHECK ("items"."kind" in ('product','service')),
	CONSTRAINT "items_prices_nonnegative_check" CHECK ("items"."sales_price" >= 0 and "items"."purchase_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"entry_number" varchar(40) NOT NULL,
	"entry_date" timestamp with time zone NOT NULL,
	"memo" text,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"currency" varchar(3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"posted_at" timestamp with time zone,
	CONSTRAINT "journal_entries_status_check" CHECK ("journal_entries"."status" in ('draft','posted','void'))
);
--> statement-breakpoint
CREATE TABLE "journal_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"journal_entry_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"description" text,
	"debit" numeric(20, 4) DEFAULT '0' NOT NULL,
	"credit" numeric(20, 4) DEFAULT '0' NOT NULL,
	CONSTRAINT "journal_lines_nonnegative_check" CHECK ("journal_lines"."debit" >= 0 and "journal_lines"."credit" >= 0),
	CONSTRAINT "journal_lines_one_side_check" CHECK (not ("journal_lines"."debit" > 0 and "journal_lines"."credit" > 0))
);
--> statement-breakpoint
CREATE TABLE "organization_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" varchar(40) DEFAULT 'member' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(180) NOT NULL,
	"slug" varchar(80) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_bill_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"bill_id" uuid NOT NULL,
	"item_id" uuid,
	"tax_code_id" uuid,
	"description" varchar(240) NOT NULL,
	"quantity" numeric(20, 4) NOT NULL,
	"unit_price" numeric(20, 4) NOT NULL,
	"tax_rate" numeric(9, 4) DEFAULT '0' NOT NULL,
	"line_subtotal" numeric(20, 4) NOT NULL,
	"tax_amount" numeric(20, 4) NOT NULL,
	"line_total" numeric(20, 4) NOT NULL,
	CONSTRAINT "purchase_bill_lines_values_check" CHECK ("purchase_bill_lines"."quantity" > 0 and "purchase_bill_lines"."unit_price" >= 0 and "purchase_bill_lines"."tax_rate" >= 0 and "purchase_bill_lines"."tax_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "purchase_bills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"vendor_id" uuid NOT NULL,
	"bill_number" varchar(40) NOT NULL,
	"vendor_reference" varchar(80),
	"issue_date" timestamp with time zone NOT NULL,
	"due_date" timestamp with time zone NOT NULL,
	"currency" varchar(3) NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"subtotal" numeric(20, 4) DEFAULT '0' NOT NULL,
	"tax_total" numeric(20, 4) DEFAULT '0' NOT NULL,
	"total" numeric(20, 4) DEFAULT '0' NOT NULL,
	"amount_paid" numeric(20, 4) DEFAULT '0' NOT NULL,
	"memo" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recorded_at" timestamp with time zone,
	"journal_entry_id" uuid,
	CONSTRAINT "purchase_bills_status_check" CHECK ("purchase_bills"."status" in ('draft','recorded','partially_paid','paid','void')),
	CONSTRAINT "purchase_bills_amounts_check" CHECK ("purchase_bills"."subtotal" >= 0 and "purchase_bills"."tax_total" >= 0 and "purchase_bills"."total" = "purchase_bills"."subtotal" + "purchase_bills"."tax_total" and "purchase_bills"."amount_paid" >= 0 and "purchase_bills"."amount_paid" <= "purchase_bills"."total")
);
--> statement-breakpoint
CREATE TABLE "sales_invoice_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"item_id" uuid,
	"tax_code_id" uuid,
	"description" varchar(240) NOT NULL,
	"quantity" numeric(20, 4) NOT NULL,
	"unit_price" numeric(20, 4) NOT NULL,
	"tax_rate" numeric(9, 4) DEFAULT '0' NOT NULL,
	"line_subtotal" numeric(20, 4) NOT NULL,
	"tax_amount" numeric(20, 4) NOT NULL,
	"line_total" numeric(20, 4) NOT NULL,
	CONSTRAINT "sales_invoice_lines_values_check" CHECK ("sales_invoice_lines"."quantity" > 0 and "sales_invoice_lines"."unit_price" >= 0 and "sales_invoice_lines"."tax_rate" >= 0 and "sales_invoice_lines"."tax_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sales_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"invoice_number" varchar(40) NOT NULL,
	"issue_date" timestamp with time zone NOT NULL,
	"due_date" timestamp with time zone NOT NULL,
	"currency" varchar(3) NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"subtotal" numeric(20, 4) DEFAULT '0' NOT NULL,
	"tax_total" numeric(20, 4) DEFAULT '0' NOT NULL,
	"total" numeric(20, 4) DEFAULT '0' NOT NULL,
	"amount_paid" numeric(20, 4) DEFAULT '0' NOT NULL,
	"memo" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"issued_at" timestamp with time zone,
	"journal_entry_id" uuid,
	CONSTRAINT "sales_invoices_status_check" CHECK ("sales_invoices"."status" in ('draft','issued','partially_paid','paid','void')),
	CONSTRAINT "sales_invoices_amounts_check" CHECK ("sales_invoices"."subtotal" >= 0 and "sales_invoices"."tax_total" >= 0 and "sales_invoices"."total" = "sales_invoices"."subtotal" + "sales_invoices"."tax_total" and "sales_invoices"."amount_paid" >= 0 and "sales_invoices"."amount_paid" <= "sales_invoices"."total")
);
--> statement-breakpoint
CREATE TABLE "sales_quote_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"quote_id" uuid NOT NULL,
	"item_id" uuid,
	"tax_code_id" uuid,
	"description" varchar(240) NOT NULL,
	"quantity" numeric(20, 4) NOT NULL,
	"unit_price" numeric(20, 4) NOT NULL,
	"tax_rate" numeric(9, 4) DEFAULT '0' NOT NULL,
	"line_subtotal" numeric(20, 4) NOT NULL,
	"tax_amount" numeric(20, 4) NOT NULL,
	"line_total" numeric(20, 4) NOT NULL,
	CONSTRAINT "sales_quote_lines_values_check" CHECK ("sales_quote_lines"."quantity" > 0 and "sales_quote_lines"."unit_price" >= 0 and "sales_quote_lines"."tax_rate" >= 0 and "sales_quote_lines"."tax_amount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sales_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"quote_number" varchar(40) NOT NULL,
	"issue_date" timestamp with time zone NOT NULL,
	"expiry_date" timestamp with time zone NOT NULL,
	"currency" varchar(3) NOT NULL,
	"status" varchar(12) DEFAULT 'draft' NOT NULL,
	"subtotal" numeric(20, 4) DEFAULT '0' NOT NULL,
	"tax_total" numeric(20, 4) DEFAULT '0' NOT NULL,
	"total" numeric(20, 4) DEFAULT '0' NOT NULL,
	"memo" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_quotes_status_check" CHECK ("sales_quotes"."status" in ('draft','sent','accepted','rejected','expired','converted')),
	CONSTRAINT "sales_quotes_totals_check" CHECK ("sales_quotes"."subtotal" >= 0 and "sales_quotes"."tax_total" >= 0 and "sales_quotes"."total" = "sales_quotes"."subtotal" + "sales_quotes"."tax_total")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tax_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"code" varchar(30) NOT NULL,
	"name" varchar(120) NOT NULL,
	"rate" numeric(9, 4) DEFAULT '0' NOT NULL,
	"applies_to" varchar(12) DEFAULT 'both' NOT NULL,
	"liability_account_id" uuid,
	"recoverable_account_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tax_codes_rate_check" CHECK ("tax_codes"."rate" >= 0 and "tax_codes"."rate" <= 1000),
	CONSTRAINT "tax_codes_applies_to_check" CHECK ("tax_codes"."applies_to" in ('sales','purchase','both'))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"display_name" varchar(180) NOT NULL,
	"password_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendor_payment_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"bill_id" uuid NOT NULL,
	"amount" numeric(20, 4) NOT NULL,
	CONSTRAINT "vendor_payment_allocations_amount_check" CHECK ("vendor_payment_allocations"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "vendor_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"vendor_id" uuid NOT NULL,
	"payment_number" varchar(40) NOT NULL,
	"payment_date" timestamp with time zone NOT NULL,
	"currency" varchar(3) NOT NULL,
	"amount" numeric(20, 4) NOT NULL,
	"method" varchar(20) NOT NULL,
	"reference" varchar(100),
	"status" varchar(12) DEFAULT 'draft' NOT NULL,
	"journal_entry_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_payments_amount_check" CHECK ("vendor_payments"."amount" > 0),
	CONSTRAINT "vendor_payments_method_check" CHECK ("vendor_payments"."method" in ('cash','bank_transfer','card','cheque','other')),
	CONSTRAINT "vendor_payments_status_check" CHECK ("vendor_payments"."status" in ('draft','posted','void'))
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"code" varchar(40) NOT NULL,
	"display_name" varchar(180) NOT NULL,
	"email" varchar(254),
	"phone" varchar(40),
	"tax_number" varchar(80),
	"billing_address" jsonb,
	"currency" varchar(3) NOT NULL,
	"status" varchar(12) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendors_status_check" CHECK ("vendors"."status" in ('active','inactive'))
);
--> statement-breakpoint
CREATE TABLE "warehouses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"code" varchar(40) NOT NULL,
	"name" varchar(180) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "accounting_periods_company_name_uq" ON "accounting_periods" USING btree ("company_id","name");--> statement-breakpoint
CREATE INDEX "accounting_periods_company_dates_idx" ON "accounting_periods" USING btree ("company_id","starts_at","ends_at");--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_company_code_uq" ON "accounts" USING btree ("company_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_id_company_uq" ON "accounts" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "accounts_company_type_idx" ON "accounts" USING btree ("company_id","type");--> statement-breakpoint
CREATE INDEX "audit_events_company_created_idx" ON "audit_events" USING btree ("company_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_events_entity_idx" ON "audit_events" USING btree ("company_id","entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "auth_login_attempts_identifier_uq" ON "auth_login_attempts" USING btree ("identifier_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_accounts_company_ledger_account_uq" ON "bank_accounts" USING btree ("company_id","ledger_account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_accounts_id_company_uq" ON "bank_accounts" USING btree ("id","company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_reconciliation_transactions_transaction_uq" ON "bank_reconciliation_transactions" USING btree ("company_id","bank_transaction_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_reconciliations_id_company_uq" ON "bank_reconciliations" USING btree ("id","company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_reconciliations_account_date_uq" ON "bank_reconciliations" USING btree ("company_id","bank_account_id","statement_date");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_transactions_external_id_uq" ON "bank_transactions" USING btree ("company_id","bank_account_id","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_transactions_id_company_uq" ON "bank_transactions" USING btree ("id","company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bank_transactions_journal_match_uq" ON "bank_transactions" USING btree ("company_id","bank_account_id","matched_journal_entry_id");--> statement-breakpoint
CREATE INDEX "bank_transactions_account_date_idx" ON "bank_transactions" USING btree ("company_id","bank_account_id","transaction_date");--> statement-breakpoint
CREATE INDEX "companies_organization_idx" ON "companies" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_payment_allocations_payment_invoice_uq" ON "customer_payment_allocations" USING btree ("payment_id","invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_payments_company_number_uq" ON "customer_payments" USING btree ("company_id","payment_number");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_payments_journal_entry_uq" ON "customer_payments" USING btree ("company_id","journal_entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_payments_id_company_uq" ON "customer_payments" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "customer_payments_customer_date_idx" ON "customer_payments" USING btree ("company_id","customer_id","payment_date");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_company_code_uq" ON "customers" USING btree ("company_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_id_company_uq" ON "customers" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "customers_company_name_idx" ON "customers" USING btree ("company_id","display_name");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_balances_company_item_warehouse_uq" ON "inventory_balances" USING btree ("company_id","item_id","warehouse_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_balances_id_company_uq" ON "inventory_balances" USING btree ("id","company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_movements_id_company_uq" ON "inventory_movements" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "inventory_movements_company_item_date_idx" ON "inventory_movements" USING btree ("company_id","item_id","movement_date");--> statement-breakpoint
CREATE INDEX "inventory_movements_warehouse_date_idx" ON "inventory_movements" USING btree ("company_id","warehouse_id","movement_date");--> statement-breakpoint
CREATE UNIQUE INDEX "items_company_sku_uq" ON "items" USING btree ("company_id","sku");--> statement-breakpoint
CREATE UNIQUE INDEX "items_id_company_uq" ON "items" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "items_company_name_idx" ON "items" USING btree ("company_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_company_number_uq" ON "journal_entries" USING btree ("company_id","entry_number");--> statement-breakpoint
CREATE UNIQUE INDEX "journal_entries_id_company_uq" ON "journal_entries" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "journal_entries_company_date_idx" ON "journal_entries" USING btree ("company_id","entry_date");--> statement-breakpoint
CREATE INDEX "journal_lines_entry_idx" ON "journal_lines" USING btree ("company_id","journal_entry_id");--> statement-breakpoint
CREATE INDEX "journal_lines_account_idx" ON "journal_lines" USING btree ("company_id","account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_members_org_user_uq" ON "organization_members" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_uq" ON "organizations" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "purchase_bill_lines_bill_idx" ON "purchase_bill_lines" USING btree ("company_id","bill_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_bills_company_number_uq" ON "purchase_bills" USING btree ("company_id","bill_number");--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_bills_journal_entry_uq" ON "purchase_bills" USING btree ("company_id","journal_entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_bills_id_company_uq" ON "purchase_bills" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "purchase_bills_company_date_idx" ON "purchase_bills" USING btree ("company_id","issue_date");--> statement-breakpoint
CREATE INDEX "purchase_bills_vendor_due_idx" ON "purchase_bills" USING btree ("company_id","vendor_id","due_date");--> statement-breakpoint
CREATE INDEX "sales_invoice_lines_invoice_idx" ON "sales_invoice_lines" USING btree ("company_id","invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_invoices_company_number_uq" ON "sales_invoices" USING btree ("company_id","invoice_number");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_invoices_journal_entry_uq" ON "sales_invoices" USING btree ("company_id","journal_entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_invoices_id_company_uq" ON "sales_invoices" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "sales_invoices_company_date_idx" ON "sales_invoices" USING btree ("company_id","issue_date");--> statement-breakpoint
CREATE INDEX "sales_invoices_customer_due_idx" ON "sales_invoices" USING btree ("company_id","customer_id","due_date");--> statement-breakpoint
CREATE INDEX "sales_quote_lines_quote_idx" ON "sales_quote_lines" USING btree ("company_id","quote_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_quotes_company_number_uq" ON "sales_quotes" USING btree ("company_id","quote_number");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_quotes_id_company_uq" ON "sales_quotes" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "sales_quotes_company_date_idx" ON "sales_quotes" USING btree ("company_id","issue_date");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_uq" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessions_user_expiry_idx" ON "sessions" USING btree ("user_id","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tax_codes_company_code_uq" ON "tax_codes" USING btree ("company_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "tax_codes_id_company_uq" ON "tax_codes" USING btree ("id","company_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uq" ON "users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "vendor_payment_allocations_payment_bill_uq" ON "vendor_payment_allocations" USING btree ("payment_id","bill_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vendor_payments_company_number_uq" ON "vendor_payments" USING btree ("company_id","payment_number");--> statement-breakpoint
CREATE UNIQUE INDEX "vendor_payments_journal_entry_uq" ON "vendor_payments" USING btree ("company_id","journal_entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vendor_payments_id_company_uq" ON "vendor_payments" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "vendor_payments_vendor_date_idx" ON "vendor_payments" USING btree ("company_id","vendor_id","payment_date");--> statement-breakpoint
CREATE UNIQUE INDEX "vendors_company_code_uq" ON "vendors" USING btree ("company_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "vendors_id_company_uq" ON "vendors" USING btree ("id","company_id");--> statement-breakpoint
CREATE INDEX "vendors_company_name_idx" ON "vendors" USING btree ("company_id","display_name");--> statement-breakpoint
CREATE UNIQUE INDEX "warehouses_company_code_uq" ON "warehouses" USING btree ("company_id","code");--> statement-breakpoint
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_ledger_account_company_fk" FOREIGN KEY ("ledger_account_id","company_id") REFERENCES "public"."accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliation_transactions" ADD CONSTRAINT "bank_reconciliation_transactions_reconciliation_company_fk" FOREIGN KEY ("reconciliation_id","company_id") REFERENCES "public"."bank_reconciliations"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliation_transactions" ADD CONSTRAINT "bank_reconciliation_transactions_transaction_company_fk" FOREIGN KEY ("bank_transaction_id","company_id") REFERENCES "public"."bank_transactions"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_reconciliations" ADD CONSTRAINT "bank_reconciliations_bank_account_company_fk" FOREIGN KEY ("bank_account_id","company_id") REFERENCES "public"."bank_accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_bank_account_company_fk" FOREIGN KEY ("bank_account_id","company_id") REFERENCES "public"."bank_accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_transactions" ADD CONSTRAINT "bank_transactions_journal_entry_company_fk" FOREIGN KEY ("matched_journal_entry_id","company_id") REFERENCES "public"."journal_entries"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_payment_allocations" ADD CONSTRAINT "customer_payment_allocations_payment_company_fk" FOREIGN KEY ("payment_id","company_id") REFERENCES "public"."customer_payments"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_payment_allocations" ADD CONSTRAINT "customer_payment_allocations_invoice_company_fk" FOREIGN KEY ("invoice_id","company_id") REFERENCES "public"."sales_invoices"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_journal_entry_company_fk" FOREIGN KEY ("journal_entry_id","company_id") REFERENCES "public"."journal_entries"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_customer_company_fk" FOREIGN KEY ("customer_id","company_id") REFERENCES "public"."customers"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_balances" ADD CONSTRAINT "inventory_balances_item_company_fk" FOREIGN KEY ("item_id","company_id") REFERENCES "public"."items"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_balances" ADD CONSTRAINT "inventory_balances_warehouse_company_fk" FOREIGN KEY ("warehouse_id","company_id") REFERENCES "public"."warehouses"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_item_company_fk" FOREIGN KEY ("item_id","company_id") REFERENCES "public"."items"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_warehouse_company_fk" FOREIGN KEY ("warehouse_id","company_id") REFERENCES "public"."warehouses"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_income_account_company_fk" FOREIGN KEY ("income_account_id","company_id") REFERENCES "public"."accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_expense_account_company_fk" FOREIGN KEY ("expense_account_id","company_id") REFERENCES "public"."accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_journal_entry_id_journal_entries_id_fk" FOREIGN KEY ("journal_entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bill_lines" ADD CONSTRAINT "purchase_bill_lines_bill_company_fk" FOREIGN KEY ("bill_id","company_id") REFERENCES "public"."purchase_bills"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bill_lines" ADD CONSTRAINT "purchase_bill_lines_item_company_fk" FOREIGN KEY ("item_id","company_id") REFERENCES "public"."items"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bill_lines" ADD CONSTRAINT "purchase_bill_lines_tax_company_fk" FOREIGN KEY ("tax_code_id","company_id") REFERENCES "public"."tax_codes"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bills" ADD CONSTRAINT "purchase_bills_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bills" ADD CONSTRAINT "purchase_bills_journal_entry_company_fk" FOREIGN KEY ("journal_entry_id","company_id") REFERENCES "public"."journal_entries"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_bills" ADD CONSTRAINT "purchase_bills_vendor_company_fk" FOREIGN KEY ("vendor_id","company_id") REFERENCES "public"."vendors"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_invoice_company_fk" FOREIGN KEY ("invoice_id","company_id") REFERENCES "public"."sales_invoices"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_item_company_fk" FOREIGN KEY ("item_id","company_id") REFERENCES "public"."items"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_tax_company_fk" FOREIGN KEY ("tax_code_id","company_id") REFERENCES "public"."tax_codes"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_journal_entry_company_fk" FOREIGN KEY ("journal_entry_id","company_id") REFERENCES "public"."journal_entries"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_customer_company_fk" FOREIGN KEY ("customer_id","company_id") REFERENCES "public"."customers"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_quote_lines" ADD CONSTRAINT "sales_quote_lines_quote_company_fk" FOREIGN KEY ("quote_id","company_id") REFERENCES "public"."sales_quotes"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_quote_lines" ADD CONSTRAINT "sales_quote_lines_item_company_fk" FOREIGN KEY ("item_id","company_id") REFERENCES "public"."items"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_quote_lines" ADD CONSTRAINT "sales_quote_lines_tax_company_fk" FOREIGN KEY ("tax_code_id","company_id") REFERENCES "public"."tax_codes"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_quotes" ADD CONSTRAINT "sales_quotes_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales_quotes" ADD CONSTRAINT "sales_quotes_customer_company_fk" FOREIGN KEY ("customer_id","company_id") REFERENCES "public"."customers"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_codes" ADD CONSTRAINT "tax_codes_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_codes" ADD CONSTRAINT "tax_codes_liability_account_company_fk" FOREIGN KEY ("liability_account_id","company_id") REFERENCES "public"."accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_codes" ADD CONSTRAINT "tax_codes_recoverable_account_company_fk" FOREIGN KEY ("recoverable_account_id","company_id") REFERENCES "public"."accounts"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payment_allocations" ADD CONSTRAINT "vendor_payment_allocations_payment_company_fk" FOREIGN KEY ("payment_id","company_id") REFERENCES "public"."vendor_payments"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payment_allocations" ADD CONSTRAINT "vendor_payment_allocations_bill_company_fk" FOREIGN KEY ("bill_id","company_id") REFERENCES "public"."purchase_bills"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_journal_entry_company_fk" FOREIGN KEY ("journal_entry_id","company_id") REFERENCES "public"."journal_entries"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_payments" ADD CONSTRAINT "vendor_payments_vendor_company_fk" FOREIGN KEY ("vendor_id","company_id") REFERENCES "public"."vendors"("id","company_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

CREATE UNIQUE INDEX "warehouses_id_company_uq" ON "warehouses" USING btree ("id","company_id");