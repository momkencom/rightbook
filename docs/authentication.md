# Authentication and onboarding

## Session model

- Passwords are hashed with Node.js scrypt using a per-password random salt.
- Session tokens are 256-bit random values. Only their SHA-256 hashes are stored in PostgreSQL.
- Session cookies are HttpOnly, SameSite=Lax, path-wide, and Secure in production.
- Sessions expire after 30 days and logout revokes the server-side session.
- Login failures are rate-limited by normalized email identifier: five failures in a 15-minute window trigger a 15-minute lockout.
- Login responses do not reveal whether an email address exists.

## Initial owner setup

There is no public self-registration endpoint. The one-time bootstrap script reads RIGHTBOOK_OWNER_EMAIL, RIGHTBOOK_OWNER_NAME, RIGHTBOOK_OWNER_PASSWORD, RIGHTBOOK_ORGANIZATION_NAME, RIGHTBOOK_COMPANY_NAME, RIGHTBOOK_BASE_CURRENCY and RIGHTBOOK_FISCAL_YEAR_START_MONTH from the environment. It creates the owner user, organization, company, default chart of accounts and an open fiscal year in one transaction.

Use a unique password of at least 12 characters. Run npm run bootstrap:owner once after configuring PostgreSQL and .env.local. Never commit secrets or the local environment file.

## Current boundary

The dashboard requires an authenticated session. The accounting, sales, inventory, banking and reporting services enforce organization membership when called, but authenticated HTTP endpoints and role/permission checks for those domains remain pending. Do not expose them through unauthenticated routes.