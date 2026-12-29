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
# Configure the RIGHTBOOK_OWNER_* values in .env.local, then run once:
npm run bootstrap:owner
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
## Authentication and first-time setup

RightBook includes email/password login, opaque random session tokens stored only as SHA-256 hashes, HttpOnly/SameSite cookies, 30-day expiry, logout revocation and account-level login throttling. The dashboard redirects unauthenticated users to `/login`. There is no public self-registration endpoint. Configure the owner bootstrap variables in `.env.local` and run `npm run bootstrap:owner` once to create the first owner, organization, company, default chart of accounts and an open fiscal period. Use a unique password of at least 12 characters; do not commit `.env.local`.

The current API surface exposes authentication routes only. Accounting, sales, inventory and banking services remain server-side modules until authenticated business endpoints and permission checks are added.

## Project documentation

- [Authenticated API reference](docs/api.md)
- [Authentication and onboarding](docs/authentication.md)
- [Database and migration workflow](docs/database.md)
- [Sales and purchasing domain](docs/sales-purchasing.md)
- [Project roadmap](docs/roadmap.md)
