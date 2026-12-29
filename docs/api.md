# Authenticated API surface

All routes below require the RightBook session cookie except login and health checks. Company-scoped services validate that the session user belongs to the organization that owns the requested company. The current implementation returns JSON and does not yet provide full CRUD/update/delete coverage.

## Authentication
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- GET /api/companies

## Organization members
- GET /api/companies/{companyId}/members
- PATCH /api/companies/{companyId}/members/{memberId} (owner/admin only)

## Master data
- GET /api/master-data?companyId=...
- POST /api/master-data/customers
- POST /api/master-data/vendors
- POST /api/master-data/items
- POST /api/master-data/tax-codes

## Sales and purchasing
- GET /api/sales/invoices?companyId=...&status=draft&limit=50&offset=0
- POST /api/sales/invoices
- GET /api/sales/invoices/{invoiceId}?companyId=...
- POST /api/sales/invoices/{invoiceId}/post
- GET /api/purchasing/bills?companyId=...&status=draft&limit=50&offset=0
- POST /api/purchasing/bills
- GET /api/purchasing/bills/{billId}?companyId=...
- POST /api/purchasing/bills/{billId}/post
- GET /api/sales/customer-payments?companyId=...&limit=50&offset=0
- POST /api/sales/customer-payments
- POST /api/sales/customer-payments/{paymentId}/post
- GET /api/purchasing/vendor-payments?companyId=...&limit=50&offset=0
- POST /api/purchasing/vendor-payments
- POST /api/purchasing/vendor-payments/{paymentId}/post
- GET /api/reports/customer-statement?companyId=...&customerId=...&currency=...&startDate=...&endDate=...
- GET /api/reports/vendor-statement?companyId=...&vendorId=...&currency=...&startDate=...&endDate=...

## Audit log
- GET /api/audit-log?companyId=...&limit=50&offset=0&entityType=...

## Accounting and reports
- GET /api/accounting/accounts/{accountId}/ledger?companyId=...&endDate=...&startDate=...
- POST /api/accounting/journal-entries/{journalEntryId}/reverse
- GET /api/reports/trial-balance?companyId=...&asOfDate=...
- GET /api/reports/profit-and-loss?companyId=...&startDate=...&endDate=...
- GET /api/reports/balance-sheet?companyId=...&asOfDate=...
- GET /api/reports/aging/receivables?companyId=...&asOfDate=...
- GET /api/reports/aging/payables?companyId=...&asOfDate=...

## Banking
- POST /api/banking/accounts
- GET /api/banking/accounts?companyId=...
- GET /api/banking/accounts/{bankAccountId}/transactions?companyId=...&limit=100&offset=0
- POST /api/banking/accounts/{bankAccountId}/transactions/import
- POST /api/banking/transactions/{bankTransactionId}/match
- POST /api/banking/accounts/{bankAccountId}/reconcile

## Inventory
- GET /api/inventory/warehouses?companyId=...
- POST /api/inventory/warehouses
- POST /api/inventory/receipts
- POST /api/inventory/issues
- GET /api/inventory/balances?companyId=...&warehouseId=...

## Known API gaps
- Customer/vendor/item/tax-code update and archive endpoints.
- Bank account and bank transaction listing endpoints; CSV/OFX/QIF parsers and feeds.
- Purchase orders, transfers, stock counts, inventory-to-ledger posting and COGS automation.
- Invitation lifecycle, password reset and MFA; service-layer role/permission checks are implemented for the current API surface.
- Pagination, idempotency keys for write APIs, structured error codes, OpenAPI generation and API integration tests.
- Remaining full CRUD/detail screens and live dashboard data binding.