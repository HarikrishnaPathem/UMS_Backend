import "dotenv/config";

import { eq, and, sql } from "drizzle-orm";

import { db } from "../client.js";
import { pool } from "../../config/database.js";

import {
  users,
  roles,
  permissions,
  rolePermissions,
  assignments,
} from "../schema/auth.schema.js";

import { ROLE_CATALOGUE } from "../../platform/authorization/constants/role-catalogue.js";

// ==========================================
// DEVELOPMENT SUPER ADMIN CONFIGURATION
// ==========================================

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || "harikrishna@kernn.ai";
const SUPER_ADMIN_NAME = process.env.SUPER_ADMIN_NAME || "Harikrishna Pathem";
const SUPER_ADMIN_ROLE = process.env.SUPER_ADMIN_ROLE || "SUPER_ADMIN";

// ==========================================
// AUTHENTICATION SEED
// ==========================================

async function seed(): Promise<void> {
  // Restrict seed execution to development
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Authentication seed is restricted to development");
  }

  console.log("Starting authentication seed...");

  await db.transaction(async (tx) => {
    // ==========================================
    // 1. CREATE DEVELOPMENT SUPER ADMIN USER
    // ==========================================

    await tx
      .insert(users)
      .values({
        email: SUPER_ADMIN_EMAIL,
        name: SUPER_ADMIN_NAME,
        active: true,
      })
      .onConflictDoNothing({
        target: users.email,
      });

    console.log("Super Admin user processed");

    // ==========================================
    // 2. SEED ALL ROLES WITH CATEGORIES
    // ==========================================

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

    console.log(`${ROLE_CATALOGUE.length} starter roles processed`);

    // ==========================================
    // 3. CREATE WILDCARD PERMISSION
    // ==========================================

    await tx
      .insert(permissions)
      .values({
        code: "*",
      })
      .onConflictDoNothing({
        target: permissions.code,
      });

    console.log("Wildcard permission processed");

    // ==========================================
    // 4. RETRIEVE SUPER ADMIN USER
    // ==========================================

    const [superAdminUser] = await tx
      .select()
      .from(users)
      .where(eq(users.email, SUPER_ADMIN_EMAIL))
      .limit(1);

    if (!superAdminUser) {
      throw new Error("Failed to retrieve Super Admin user");
    }

    // ==========================================
    // 5. RETRIEVE SUPER ADMIN ROLE
    // ==========================================

    const [superAdminRole] = await tx
      .select()
      .from(roles)
      .where(eq(roles.code, SUPER_ADMIN_ROLE))
      .limit(1);

    if (!superAdminRole) {
      throw new Error("Failed to retrieve Super Admin role");
    }

    // ==========================================
    // 6. ASSIGN WILDCARD PERMISSION
    // ==========================================

    await tx
      .insert(rolePermissions)
      .values({
        roleId: superAdminRole.id,
        permission: "*",
      })
      .onConflictDoNothing();

    console.log("Super Admin wildcard permission processed");

    // ==========================================
    // 7. CHECK EXISTING ROLE ASSIGNMENT
    // ==========================================

    const [existingAssignment] = await tx
      .select()
      .from(assignments)
      .where(
        and(
          eq(assignments.userId, superAdminUser.id),
          eq(assignments.roleId, superAdminRole.id),
          eq(assignments.scope, "organisation"),
          sql`${assignments.scopeId} IS NULL`,
        ),
      )
      .limit(1);

    // ==========================================
    // 8. CREATE SUPER ADMIN ROLE ASSIGNMENT
    // ==========================================

    if (!existingAssignment) {
      await tx.insert(assignments).values({
        userId: superAdminUser.id,
        roleId: superAdminRole.id,
        scope: "organisation",
        scopeId: null,
        active: true,
      });

      console.log("Super Admin role assigned successfully");
    } else {
      console.log("Super Admin role assignment already exists");
    }
  });

  // ==========================================
  // 9. DISPLAY ROLE CATEGORY SUMMARY
  // ==========================================

  const categorySummary = await db
    .select({
      category: roles.category,
      totalRoles: sql<number>`count(*)::int`,
    })
    .from(roles)
    .where(eq(roles.isActive, true))
    .groupBy(roles.category)
    .orderBy(roles.category);

  console.log("\nRole category summary:");

  console.table(categorySummary);

  console.log("\n========================================");
  console.log("AUTHENTICATION SEED COMPLETED");
  console.log("========================================");
  console.log(`Name        : ${SUPER_ADMIN_NAME}`);
  console.log(`Email       : ${SUPER_ADMIN_EMAIL}`);
  console.log(`Role        : ${SUPER_ADMIN_ROLE}`);
  console.log(`Category    : ADMIN_IT`);
  console.log(`Scope       : Organisation`);
  console.log(`Permissions : *`);
  console.log("========================================");
}

// ==========================================
// EXECUTE SEED
// ==========================================

seed()
  .catch((error: unknown) => {
    console.error("Authentication seed failed:", error);

    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
