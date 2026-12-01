import {
  pgSchema,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  primaryKey,
} from "drizzle-orm/pg-core";
export const identity = pgSchema("identity");
export const users = identity.table("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export const roles = identity.table("roles", {
  id: uuid("id").defaultRandom().primaryKey(),

  code: text("code").notNull().unique(),

  name: text("name").notNull(),

  category: text("category").notNull(),

  description: text("description"),

  isActive: boolean("is_active").notNull().default(true),

  isSystemRole: boolean("is_system_role").notNull().default(false),

  sortOrder: integer("sort_order").notNull().default(0),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});
export const permissions = identity.table("permissions", {
  code: text("code").primaryKey(),
});
export const rolePermissions = identity.table(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id),
    permission: text("permission")
      .notNull()
      .references(() => permissions.code),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permission] })],
);
export const assignments = identity.table("user_role_assignments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  roleId: uuid("role_id")
    .notNull()
    .references(() => roles.id),
  scope: text("scope").notNull().default("organisation"),
  scopeId: uuid("scope_id"),
  active: boolean("active").notNull().default(true),
});
export const sessions = identity.table("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  assignmentId: uuid("assignment_id").references(() => assignments.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revoked: boolean("revoked").notNull().default(false),
});
export const refreshTokens = identity.table("refresh_tokens", {
  hash: text("hash").primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => sessions.id),
  used: boolean("used").notNull().default(false),
});
export const challenges = identity.table("challenges", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id),
  kind: text("kind").notNull(),
  secret: text("secret").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  attempts: integer("attempts").notNull().default(0),
  used: boolean("used").notNull().default(false),
});
export const passkeys = identity.table("passkeys", {
  id: text("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  publicKey: text("public_key").notNull(),
  counter: integer("counter").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
