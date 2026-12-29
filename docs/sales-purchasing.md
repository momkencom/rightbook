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

## Deliberately pending

Issuing/recording documents and posting the related journal entries, applying and posting payments, enforcing allocation totals, credit notes, quote conversion, aging reports, and authenticated HTTP endpoints remain separate increments. Do not expose the service through unauthenticated routes.
