import {
  pgSchema,
  uuid,
  varchar,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const platformSchema = pgSchema("platform");

export const systemSettings = platformSchema.table(
  "system_settings",
  {
    id: uuid("id")
      .defaultRandom()
      .primaryKey(),

    key: varchar("key", {
      length: 100,
    })
      .notNull()
      .unique(),

    value: text("value")
      .notNull(),

    description: text("description"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
);

export type SystemSetting =
  typeof systemSettings.$inferSelect;

export type NewSystemSetting =
  typeof systemSettings.$inferInsert;