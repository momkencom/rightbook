import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { schema } from "./schema";

const connectionString = process.env.DATABASE_URL ?? "postgresql://localhost:5432/rightbook";
export const client = postgres(connectionString, { max: 10, prepare: false });
export const db = drizzle(client, { schema });
