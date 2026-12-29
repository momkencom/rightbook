# Financial reporting

RightBook reporting services are company-scoped and require organization membership. They read posted journal entries only; drafts and void entries are excluded.

## Trial balance

The trial balance aggregates posted debit and credit movements by account through the selected as-of date. Each account is presented with its net debit or credit balance. The report exposes total debits, total credits, the difference and an explicit balanced flag.

## Profit and loss

The profit-and-loss report aggregates income and expense account balances over an inclusive start/end date range. Net income is calculated using exact four-decimal integer arithmetic.

## Balance sheet

The balance sheet presents asset, liability and equity balances through the selected as-of date. Current earnings are derived from posted income and expense activity through that date and are included in liabilities-and-equity reconciliation. The report exposes its difference and balanced flag.

## Receivables and payables aging

Aging reports include issued/partially-paid invoices and recorded/partially-paid bills with outstanding balances. Buckets are current, 1–30, 31–60, 61–90 and over 90 days past due. Results are separated by currency; amounts in different currencies are never summed together.

## Customer and vendor statements

Authenticated customer and vendor statement endpoints and Arabic workspaces are available. Statements are company- and party-scoped, require sales.read or purchasing.read, and are filtered to one currency. They include issued/recorded, partially paid and paid documents plus posted receipts/payments through the selected end date. The opening balance includes all earlier posted activity; period rows show debit, credit and running balance. Customer receipts and vendor payments are shown at their posted amount, including unapplied amounts, so a credit/prepayment balance remains visible.

## Important limitations

Core financial reports and aging reports are exposed through authenticated, company-scoped endpoints and the Arabic reporting workspace; party statements have dedicated customer/vendor screens. No exchange-rate conversion, foreign-currency consolidation, cash-flow statement, or accounting-period closing/retained-earnings process is implied. Reports must be reviewed against a configured chart of accounts and live database before operational use.
\n## Account ledger and reversals\n\nThe account ledger lists posted movements chronologically and calculates a running balance using the account's normal balance. Period views preserve the opening balance from all earlier movements. Posted journal entries can be reversed through a new, balanced reversal entry dated in an open period; the original entry is retained and an audit event records the reversal reason and reference. Reversal entries cannot themselves be reversed, and a source entry can only be reversed once.\n