# Banking and reconciliation foundation

## Bank accounts

Each bank account maps to one asset ledger account in the same company. The current implementation restricts bank-account currency to the company's base currency until FX accounting is implemented. An optional account-number suffix stores only the final four digits.

## Statement transactions

The import service accepts normalized statement rows with a provider/external ID, transaction date, direction, positive amount, description and optional reference. External IDs are unique per bank account; repeated imports are idempotent and duplicates are skipped.

## Matching

A bank transaction can be matched to one posted journal entry. The service verifies currency and compares the exact movement on the bank account's mapped ledger account with the statement amount and direction.

## Reconciliation

A statement reconciliation starts from the previous completed statement's ending balance, or the bank account opening balance for the first statement. Every imported/matched transaction in the statement period must be matched and included; ignored rows are excluded. Reconciliation completes only when opening balance plus deposits less withdrawals equals the statement ending balance exactly. The reconciliation, selected rows, statuses and audit event are committed atomically.

## Boundaries

The current import contract accepts normalized rows; CSV/OFX/QIF parsing and direct bank feeds are not yet included. Bank reconciliation matches to posted journal entries but does not create accounting entries. Opening balances must agree with the corresponding general-ledger account. Foreign-currency bank accounts and FX revaluation remain pending.
