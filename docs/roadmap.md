# RightBook delivery roadmap

## Batch 1 — Foundation
- [x] Public repository and project baseline
- [x] Arabic RTL dashboard shell with sample-only metrics
- [x] PostgreSQL/Drizzle initial domain schema
- [x] Health endpoint and CI workflow

## Batch 2 — Accounting engine
- [ ] Chart of accounts management and seed templates
- [ ] Journal entry drafts and transactional posting
- [ ] Balanced-entry invariant and immutable reversal workflow
- [ ] Fiscal periods and account ledger
- [ ] Automated accounting tests

## Batch 3 — Sales and purchasing
- [ ] Customers, vendors, items and tax codes
- [ ] Quotes, invoices, bills, receipts and payments
- [ ] Receivable/payable aging

## Batch 4 — Banking and inventory
- [ ] Bank accounts, imports and reconciliation
- [ ] Stock movements, valuation and purchase orders

## Batch 5 — Reporting and controls
- [ ] Trial balance, profit and loss, balance sheet and cash flow
- [ ] Audit log, roles and permission matrix
- [ ] Multi-currency revaluation and period close

## Batch 6 — Product completion
- [ ] English LTR experience and localization
- [ ] Payroll/projects integrations where legally supported
- [ ] Import/export, APIs, observability and deployment hardening

All batches require automated tests and review before merge. Scope is expanded only when the previous accounting invariants remain intact.
