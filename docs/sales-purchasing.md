# Sales and purchasing domain

## Delivered data model

- Customers and vendors are company-scoped, with independent codes, contact details, tax identifiers, billing addresses, currency and active state.
- Items support product and service types, units, sales and purchase prices, and optional company-scoped income/expense accounts.
- Tax codes hold a rate, sales/purchase applicability, optional liability/recoverable accounts, and an active flag.
- Sales quotes, customer invoices and vendor bills retain document-level totals and line-level snapshots of description, quantity, price, tax rate and calculated amounts.
- Customer receipts and vendor payments have separate records and explicit allocations to invoices or bills.

## Draft creation invariants

- A caller must supply a company and actor; the service verifies organization membership.
- Customer/vendor, item and tax code references must be active and belong to the same company.
- The document currency must match the customer/vendor configured currency.
- Tax rates are read from the selected company tax code, never trusted from the request.
- Calculations use fixed-point BigInt arithmetic with four decimal places.
- Header, lines and audit event are written in one transaction.
- Draft creation does not post to the general ledger or alter receivable/payable balances.

## Document posting invariants

- Sales invoices post as debit accounts receivable, credit each item's configured income account, and credit the tax code's output-tax liability account where tax applies.
- Purchase bills post as debit each item's configured expense account, debit the tax code's recoverable-tax asset account where tax applies, and credit accounts payable.
- Posting requires an explicit company-scoped receivable/payable control account; account types are validated against their ledger roles.
- Every line must reference an item with its corresponding income/expense account configured. Taxable lines require the relevant tax ledger account.
- Journal lines are aggregated by account and validated with exact four-decimal arithmetic before any write.
- Posting locks the source document, checks organization membership and an open accounting period, and writes the posted journal entry, journal lines, document status/timestamp and audit event in one transaction.
- Posting is currently restricted to the company's base currency. Foreign-currency documents are rejected until exchange-rate accounting is implemented.
- Repeated posting is rejected because only draft documents can be posted.

## Payment posting and allocation

- Customer receipts and vendor payments are created as drafts with one or more document allocations. Duplicate document allocations are rejected.
- Allocation totals must equal the payment amount; every allocation must be positive and no greater than the document's current outstanding balance.
- Customer receipts may only allocate to issued or partially paid invoices belonging to the same customer, company and currency. Vendor payments follow the equivalent recorded-bill rules.
- Posting re-locks the payment and allocated documents, rechecks outstanding balances, company membership, open accounting period and base currency, and validates cash/control account ownership and types.
- Customer receipts debit cash/bank and credit receivables. Vendor payments debit payables and credit cash/bank. Journal entry, allocation balance updates, payment status, journal link and audit event are committed in one transaction.
- A payment cannot be posted twice. Foreign-currency payment posting remains disabled until exchange-rate accounting is implemented.
- The Arabic receipt and vendor-payment workspaces support selecting multiple open invoices/bills, entering a separate allocation per document, and calculating the payment total using exact four-decimal integer arithmetic.

## Receivables and payables aging

Aging queries are company-scoped and membership-checked. Outstanding balances are reported separately per currency to avoid invalid cross-currency aggregation. Buckets are current, 1–30, 31–60, 61–90 and over 90 days past due. Fully settled documents are excluded.

## Customer and vendor statements

Authenticated statements are company-, party- and currency-scoped. They include issued/recorded, partially paid and paid documents, plus posted receipts/payments through the selected end date. The opening balance includes prior activity; period rows show debit, credit and running balance. Unapplied payment amounts remain visible as credit/prepayment balances.


## Master-data lifecycle

- Customers, vendors, items and tax codes support non-destructive archive and reactivation through a company-scoped API.
- Archive/restore requires the `master_data.write` permission and records an audit event in the same database transaction.
- Archiving changes only the active/status flag. It does not delete or rewrite historical invoices, bills, payment allocations, inventory movements, journal entries or statement history.
- Existing draft creation validation requires active customer/vendor, item and tax-code references, so archived records cannot be selected for new drafts.
- Existing records remain queryable for history and reporting; reactivation makes the record available for new operations again.


## Safe master-data editing

- Customer and vendor display names, email addresses, phone numbers and tax identifiers can be updated in place. Their currency and codes remain immutable after creation to protect account statements and historic references.
- Item names, descriptions, units and default sales/purchase prices can be updated for future documents. Existing invoice and bill lines retain their own description, quantity, price, tax rate and calculated amount snapshots. Item type, SKU and ledger account mappings are not editable through this workflow.
- Tax-code names and rates can be updated for future documents. Existing document lines retain their tax-rate and tax-amount snapshots. Tax code identity, applicability and ledger-account mappings remain immutable.
- Every update is company-scoped, requires `master_data.write`, and records an audit event in the same transaction.
- The edit API accepts only an explicit allowlist of fields and rejects empty or unknown changes.
