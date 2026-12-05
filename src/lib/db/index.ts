import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var enMargePool: Pool | undefined;
}

export function getDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const pool = globalThis.enMargePool ?? new Pool({
    connectionString,
    max: 1,
    idleTimeoutMillis: 10_000,
  });

  if (!globalThis.enMargePool) {
    globalThis.enMargePool = pool;
    attachDatabasePool(pool);
  }

  return drizzle(pool, { schema });
}
