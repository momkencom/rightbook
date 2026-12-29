# Database and migrations

RightBook uses PostgreSQL with Drizzle ORM. The complete current schema is represented by the initial generated SQL migration in the drizzle directory, together with the Drizzle snapshot and journal metadata.

## Local setup
1. Create a PostgreSQL database and set DATABASE_URL in .env.local.
2. Install dependencies with npm install.
3. Apply committed migrations using npm run db:migrate.
4. Configure the RIGHTBOOK_OWNER_* values and company settings in .env.local.
5. Run npm run bootstrap:owner once to create the first owner, organization, company, starter chart of accounts and open fiscal period.
6. Start the app with npm run dev and sign in at /login.

## Migration workflow
- npm run db:generate generates migrations from src/db/schema.ts.
- npm run db:check validates the committed migration history.
- npm run db:migrate applies migrations to the configured PostgreSQL database.
- The Generate Drizzle migrations GitHub Actions workflow regenerates and commits migration files when schema.ts or drizzle.config.ts changes on the feature/foundation pull request branch.
- CI starts an ephemeral PostgreSQL 16 service, validates migration history, applies migrations, checks core tables with an integration test, then runs unit tests and the production build.

Never run schema push against production as a substitute for reviewed migrations. Generate and review a migration, validate it in CI, apply it to a non-production PostgreSQL database, and only then plan production rollout.

## Current deployment boundary
No PostgreSQL instance is connected to this PR and no migration has been applied to a live database. PostgreSQL integration tests and production deployment remain pending.