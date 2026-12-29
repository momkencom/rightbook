# Authentication and onboarding

## Session model

- Passwords are hashed with Node.js scrypt using a per-password random salt.
- Session tokens are 256-bit random values. Only their SHA-256 hashes are stored in PostgreSQL.
- Session cookies are HttpOnly, SameSite=Lax, path-wide, and Secure in production.
- Sessions expire after 30 days and logout revokes the server-side session.
- Login failures are rate-limited by normalized email identifier: five failures in a 15-minute window trigger a 15-minute lockout.
- Login responses do not reveal whether an email address exists.

## Organization roles

Permissions are enforced in the service layer, not only in the UI or API route. Unknown roles are denied by default.

- owner and admin: all supported permissions.
- accountant: accounting, reports, sales, purchasing and banking operations; inventory read access.
- sales: customer/master-data and sales operations plus reports.
- purchasing: vendor/master-data, purchasing and inventory operations plus reports.
- inventory_manager: catalog and inventory operations plus reports.
- viewer: read-only access to company data, documents, accounting, banking, inventory, reports and audit log.

Role policy is centralized in src/lib/auth/permissions.ts and covered by unit tests. Company-scoped domain services check the required permission on each operation. The bootstrap script creates the initial owner.

## Initial owner setup

There is no public self-registration endpoint. The one-time bootstrap script reads RIGHTBOOK_OWNER_EMAIL, RIGHTBOOK_OWNER_NAME, RIGHTBOOK_OWNER_PASSWORD, RIGHTBOOK_ORGANIZATION_NAME, RIGHTBOOK_COMPANY_NAME, RIGHTBOOK_BASE_CURRENCY and RIGHTBOOK_FISCAL_YEAR_START_MONTH from the environment. It creates the owner user, organization, company, default chart of accounts and an open fiscal year in one transaction.

Use a unique password of at least 12 characters. Run npm run bootstrap:owner once after configuring PostgreSQL and .env.local. Never commit secrets or the local environment file.

## Current boundary

The dashboard requires an authenticated session. Role permissions are enforced for master data, sales, purchasing, accounting, reports, banking, inventory and audit queries. Member invitations, role administration UI, password reset and MFA remain pending. Do not expose domain services through unauthenticated routes.