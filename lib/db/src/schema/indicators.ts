import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export const indicatorsTable = pgTable("indicators", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  name: text("name").notNull(),
  code: text("code").notNull(),
  category: text("category").notNull(),
  geography: text("geography").notNull().default("United States"),
  description: text("description"),
  unit: text("unit").notNull().default(""),
  frequency: text("frequency").notNull().default("monthly"),
  officialSource: text("official_source").notNull().default(""),
  releaseType: text("release_type").notNull().default("data_release"),
  defaultRecencyDays: integer("default_recency_days").notNull().default(14),
  isActive: boolean("is_active").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type Indicator = typeof indicatorsTable.$inferSelect;
export type InsertIndicator = typeof indicatorsTable.$inferInsert;
