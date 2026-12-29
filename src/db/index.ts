import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { schema } from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required before accessing the RightBook database.");
}

const client = postgres(connectionString, { max: 10, prepare: false });
export const db = drizzle(client, { schema });
