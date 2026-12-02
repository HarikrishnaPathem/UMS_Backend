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
// AUTHENTICATION SEED
// ==========================================

async function seed(): Promise<void> {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_SUPER_ADMIN_SEED !== "true"
  ) {
    throw new Error(
      "Set ALLOW_SUPER_ADMIN_SEED=true to explicitly enable production super-admin seeding",
    );
  }

  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const superAdminName = process.env.SUPER_ADMIN_NAME?.trim();
  const superAdminRoleCode =
    process.env.SUPER_ADMIN_ROLE?.trim() || "SUPER_ADMIN";

  if (!superAdminEmail || !superAdminName) {
    throw new Error(
      "SUPER_ADMIN_EMAIL and SUPER_ADMIN_NAME must be set before seeding",
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(superAdminEmail)) {
    throw new Error("SUPER_ADMIN_EMAIL must be a valid email address");
  }

  await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`ums-super-admin-seed:${superAdminEmail}`}))`,
    );

    // ==========================================
    // 1. CREATE INITIAL SUPER ADMIN USER
    // ==========================================

    await tx
      .insert(users)
      .values({
        email: superAdminEmail,
        name: superAdminName,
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
      .where(eq(users.email, superAdminEmail))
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
      .where(eq(roles.code, superAdminRoleCode))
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
  console.log(`Name        : ${superAdminName}`);
  console.log(`Email       : ${superAdminEmail}`);
  console.log(`Role        : ${superAdminRoleCode}`);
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
