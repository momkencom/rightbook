# RightBook

RightBook is an open, multilingual business accounting and financial management platform by Momken.

> The project is under active development. The current dashboard uses clearly labelled sample figures; it is not connected to live financial records.

## Product direction

- Double-entry accounting and general ledger
- Invoicing, receivables, payables, expenses and purchasing
- Inventory, banking and reconciliation
- Financial statements and operational reporting
- Multi-company, multi-currency and multi-tenant foundations
- Arabic RTL and English LTR user experiences
- Auditable workflows and role-based access

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- PostgreSQL + Drizzle ORM
- GitHub Actions CI

## Getting started

```bash
cp .env.example .env.local
npm install
npm run dev
```

Set `DATABASE_URL` to a PostgreSQL database before running database operations. The dashboard remains illustrative until connected to a configured company. The domain services support transactional posting of sales invoices, purchase bills, customer receipts and vendor payments, subject to configured ledger accounts and open accounting periods.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Accounting invariants

Financial posting must be implemented transactionally. Every posted journal entry must balance (total debits equal total credits), use one company and one currency, and preserve immutable audit history. Monetary values must never use floating-point arithmetic.

## License

MIT
\n\n## Implemented accounting workflows\n\n- Sales invoice and purchase bill posting to balanced general-ledger entries.\n- Customer receipt and vendor payment drafts with exact document allocations and over-allocation prevention.\n- Transactional payment posting with outstanding-balance updates and audit events.\n- Receivables and payables aging reports, kept separate by currency.\n- Foreign-currency posting remains disabled until exchange-rate accounting is delivered.\n