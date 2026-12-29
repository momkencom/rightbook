# RightBook architecture (initial)

## Product boundary

RightBook is an independent accounting product. It may pursue functional parity with mainstream small-business accounting suites, but it must not copy proprietary source code, artwork, trademarks, or protected UI assets.

## Initial application shape

A single Next.js application is the first deployable unit. Keep the code modular by domain; do not split services before a measured operational need exists.

- `src/app`: routes, layouts and HTTP handlers
- `src/db`: PostgreSQL schema and database access
- `drizzle`: generated migrations
- `docs`: product and engineering decisions

## Data ownership

Every business record belongs to a company. Companies belong to an organization. Queries that access company data must scope by `company_id`; authorization must verify the active user is a member of the owning organization. Database constraints are necessary but do not replace authorization checks.

## Accounting core

The general ledger is the financial source of truth. Journal entries transition from draft to posted; posting must be atomic and reject unbalanced entries. Posted entries are corrected with reversing entries, never destructive edits. Debit and credit values use PostgreSQL `numeric`, not floating-point types.

## Initial schema

The first schema establishes organizations, users, organization memberships, companies, chart-of-account records, journal entries and journal lines. The schema is a foundation, not a complete accounting implementation. Next increments add transactional posting, audit events, periods, tax configuration, and reports.

## Security and operations

- Enforce tenant scoping in every server-side data access path.
- Hash passwords with a modern password-hashing algorithm; never store plaintext credentials.
- Keep secrets in environment variables and deployment secret stores.
- Record actor, timestamp and before/after context for financial mutations.
- Require automated checks on every pull request.
