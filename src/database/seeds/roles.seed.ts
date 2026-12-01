import "dotenv/config";

import { sql } from "drizzle-orm";

import { db } from "../client.js";

import { pool } from "../../config/database.js";

import { roles } from "../schema/auth.schema.js";

import {
  ROLE_CATALOGUE,
} from "../../platform/authorization/constants/role-catalogue.js";

async function seedRoles(): Promise<void> {
  if (process.env.NODE_ENV !== "development") {
    throw new Error(
      "Role seeding is restricted to development",
    );
  }

  console.log("Seeding UMS roles and categories...");

  await db.transaction(async (tx) => {
    await tx
      .insert(roles)
      .values(
        ROLE_CATALOGUE.map((role) => ({
          code: role.code,
          name: role.name,
          category: role.category,
          sortOrder: role.sortOrder,
          isActive: true,
          isSystemRole: true,
        })),
      )
      .onConflictDoUpdate({
        target: roles.code,
        set: {
          category: sql`excluded.category`,
          sortOrder: sql`excluded.sort_order`,
          isSystemRole: true,
          updatedAt: new Date(),
        },
      });
  });

  const allRoles = await db
    .select({
      code: roles.code,
      name: roles.name,
      category: roles.category,
      isActive: roles.isActive,
    })
    .from(roles)
    .orderBy(
      roles.category,
      roles.sortOrder,
    );

  console.table(allRoles);

  console.log(
    `Processed ${ROLE_CATALOGUE.length} starter roles`,
  );

  console.log(
    `Total database roles: ${allRoles.length}`,
  );

  console.log("Role seeding completed successfully.");
}

seedRoles()
  .catch((error: unknown) => {
    console.error("Role seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });