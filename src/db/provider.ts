export type DatabaseConfig =
  | { provider: "sqlite"; url: string }
  | { provider: "postgres"; url: string };

export interface DatabaseEnvironment {
  DB_PROVIDER?: string;
  SQLITE_DATABASE_URL?: string;
  DATABASE_URL?: string;
}

const DEFAULT_SQLITE_URL = "file:./data/rightbook.db";

export function resolveDatabaseConfig(
  env: DatabaseEnvironment = process.env,
): DatabaseConfig {
  const provider = (env.DB_PROVIDER ?? "sqlite").trim().toLowerCase();

  if (provider === "sqlite") {
    const url = env.SQLITE_DATABASE_URL?.trim() || DEFAULT_SQLITE_URL;
    if (!url.startsWith("file:")) {
      throw new Error("SQLITE_DATABASE_URL must be a file: URL.");
    }
    return { provider: "sqlite", url };
  }

  if (provider === "postgres") {
    const url = env.DATABASE_URL?.trim();
    if (!url) {
      throw new Error("DATABASE_URL is required when DB_PROVIDER=postgres.");
    }
    if (!/^postgres(?:ql)?:\/\//i.test(url)) {
      throw new Error("DATABASE_URL must use the postgres:// or postgresql:// scheme.");
    }
    return { provider: "postgres", url };
  }

  throw new Error("DB_PROVIDER must be sqlite or postgres.");
}
