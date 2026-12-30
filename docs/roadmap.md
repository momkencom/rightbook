# RightBook delivery roadmap

## Batch 1 — Foundation
- [x] Public repository and project baseline
- [x] Arabic RTL dashboard shell with sample-only metrics
- [x] PostgreSQL/Drizzle initial domain schema
- [x] Health endpoint and CI workflow
- [x] Server-side session login/logout, scrypt password hashing, login throttling and one-time owner bootstrap
- [x] First-run administrator setup page with a persistent ten-minute startup window, atomic owner creation and immediate sign-in
- [x] Safe editing of customer/vendor contact details, item descriptions/prices and tax-code names/rates with company-scoped permissions and audit events

## Batch 2 — Accounting engine
- [x] Exact decimal arithmetic and balanced journal validation
- [x] Transactional journal posting with company and period checks
- [x] Audit event emitted in the posting transaction
- [x] Initial Drizzle PostgreSQL migration generated and committed with automatic schema-change regeneration
- [x] PostgreSQL 16 migration-application and integration-test verification in CI, including tenant-safe composite foreign keys
- [x] Reversal workflow and account ledger
- [x] Organization role-based authorization, owner/admin member management and privilege-escalation safeguards

## Batch 3 — Sales and purchasing
- [x] Company-scoped customers, vendors, items and tax codes
- [x] Sales quotes, customer invoices and vendor bills with line snapshots
- [x] Customer/vendor payment records and invoice/bill allocations
- [x] Exact fixed-point line totals, tax calculation and document validation
- [x] Transactional draft creation with organization membership checks and audit events
- [x] Transactional invoice and bill posting to receivables, payables, income, expense and tax ledger accounts
- [x] Customer receipts and vendor payments with exact allocations, over-allocation prevention and transactional ledger posting
- [x] Receivables and payables aging reports by currency (current, 1–30, 31–60, 61–90, over 90 days)
- [x] Customer and vendor statements with opening/running/closing balances, currency separation and exact four-decimal arithmetic

## Batch 4 — Banking and inventory
- [x] Base-currency bank accounts, idempotent statement-row imports, journal matching and exact statement reconciliation
- [ ] CSV/OFX/QIF parsers, direct bank feeds and multi-currency bank reconciliation
- [x] Warehouses, stock receipts/issues, on-hand balances and moving weighted-average valuation
- [ ] Purchase orders, transfers, stock counts and inventory-to-ledger integration

## Batch 5 — Reporting and controls
- [x] Trial balance, profit and loss and balance sheet calculations and company-scoped ledger queries
- [ ] Cash flow statement and comparative reporting
- [x] Company-scoped audit log API, role matrix and service-layer permission enforcement
- [ ] Multi-currency revaluation and period close

## Batch 6 — Product completion
- [ ] English LTR experience and localization
- [ ] Payroll/projects integrations where legally supported
- [x] Authenticated API routes for master data, sales/purchasing, reports, banking and inventory foundations
- [x] Company-scoped, paginated audit-log API
- [x] Arabic web screens for customers, vendors, catalog/tax codes, sales/purchase drafts, inventory, banking, core financial reports and basic receipt/payment posting
- [x] Organization role-based permission policy and service-layer enforcement for domain operations
- [x] Owner/admin member role management API and Arabic settings screen
- [x] Arabic paginated audit-log UI and receipt/vendor payment workspaces with multi-document allocation
- [x] Transactional edit endpoints for draft sales invoices and purchase bills, including line replacement, totals recalculation, tenant/role checks and audit events
- [ ] Member invitations and master-data edit (non-destructive soft archive/restore delivered for customers, vendors, items and tax codes)
- [x] Invoice and bill detail routes with multi-line draft editing, line item/tax-code preservation, and links from document registers
- [ ] Import/export, observability and deployment hardening

All batches require automated tests and review before merge. Scope is expanded only when the previous accounting invariants remain intact.


## Inventory operations — warehouse transfers
- [x] Add atomic warehouse-to-warehouse transfers with source and destination balances updated in one database transaction.
- [x] Lock both active warehouses in deterministic order and validate company ownership, product status and source availability.
- [x] Carry stock at the source warehouse's moving-average cost; destination weighted average is recalculated.
- [x] Persist paired immutable movement records with a shared transfer reference and an audit event.
- [x] Expose an authenticated transfer API and Arabic RTL inventory form.
- [x] Cover transfer valuation, value preservation and insufficient-stock rejection with unit tests.
- [ ] General-ledger inventory posting and stock-count workflows remain separate follow-up work; transfers currently move subledger quantity/value only and do not create a journal entry.


## Inventory operations — warehouse transfers and physical counts
- [x] Transfer stock between active company warehouses in one transaction, preserving source carrying value and recalculating destination moving average.
- [x] Persist paired immutable movement records under a shared transfer reference and emit an audit event.
- [x] Add an authenticated transfer API and Arabic RTL form.
- [x] Reconcile physical counted quantities against book balances using fixed-point arithmetic.
- [x] Apply count surpluses at the existing moving-average cost; require an explicit unit cost when introducing stock into an empty balance.
- [x] Apply shortages at the current average cost, prevent negative stock, and record immutable adjustment movements plus audit details.
- [x] Record unchanged counts in the audit trail without creating zero-value movement rows.
- [ ] General-ledger inventory posting, count-session drafts/approvals and stock-count sheets remain follow-up work. Current transfers and count adjustments update the inventory subledger and do not create journal entries.
