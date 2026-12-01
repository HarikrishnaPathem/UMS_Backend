import pg from "pg";

import { env } from "./env.js";
import { logger } from "./logger.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,

  max: 10,

  min: 0,

  connectionTimeoutMillis: 5000,

  idleTimeoutMillis: 30000,

  statement_timeout: 10000,
});

pool.on("error", (error) => {
  logger.error(
    { err: error },
    "Unexpected PostgreSQL pool error",
  );
});

export async function connectDatabase(): Promise<void> {
  await pool.query("SELECT 1");

  logger.info("PostgreSQL connected successfully");
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await pool.query("SELECT 1");

    return true;
  } catch {
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await pool.end();

  logger.info("PostgreSQL connection closed");
}