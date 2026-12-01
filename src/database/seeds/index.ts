import { db } from "../client.js";

import { systemSettings } from "../schema/index.js";

import { pool } from "../../config/database.js";

import { logger } from "../../config/logger.js";

async function seed(): Promise<void> {
  try {
    await db
      .insert(systemSettings)
      .values([
        {
          key: "application_name",
          value: "University Management System",
          description: "Default application name",
        },
        {
          key: "application_version",
          value: "1.0.0",
          description: "Current application version",
        },
        {
          key: "default_timezone",
          value: "Asia/Kolkata",
          description: "Default application timezone",
        },
        {
          key: "maintenance_mode",
          value: "false",
          description: "Application maintenance status",
        },
      ])
      .onConflictDoNothing({
        target: systemSettings.key,
      });

    logger.info("Database seed completed successfully");
  } catch (error) {
    logger.error(
      { err: error },
      "Database seed failed",
    );

    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

void seed();