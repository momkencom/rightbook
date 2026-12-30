import assert from "node:assert/strict";
import test from "node:test";
import { resolveDatabaseConfig } from "../../db/provider";

test("SQLite is the default even when a legacy PostgreSQL URL is present", () => {
  assert.deepEqual(resolveDatabaseConfig({
    DATABASE_URL: "postgresql://localhost:5432/legacy",
  }), {
    provider: "sqlite",
    url: "file:./data/rightbook.db",
  });
});

test("SQLite accepts an explicit persistent file URL", () => {
  assert.deepEqual(resolveDatabaseConfig({
    DB_PROVIDER: "sqlite",
    SQLITE_DATABASE_URL: "file:/var/lib/rightbook/rightbook.db",
  }), {
    provider: "sqlite",
    url: "file:/var/lib/rightbook/rightbook.db",
  });
});

test("PostgreSQL is available only when explicitly selected", () => {
  assert.deepEqual(resolveDatabaseConfig({
    DB_PROVIDER: "postgres",
    DATABASE_URL: "postgresql://db.internal/rightbook",
  }), {
    provider: "postgres",
    url: "postgresql://db.internal/rightbook",
  });
});

test("rejects PostgreSQL selection without a PostgreSQL URL", () => {
  assert.throws(
    () => resolveDatabaseConfig({ DB_PROVIDER: "postgres" }),
    /DATABASE_URL is required/,
  );
});

test("rejects unsupported database providers", () => {
  assert.throws(
    () => resolveDatabaseConfig({ DB_PROVIDER: "mysql" }),
    /DB_PROVIDER must be sqlite or postgres/,
  );
});
