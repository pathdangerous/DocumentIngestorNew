import { pgTable, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export const sourcesTable = pgTable("sources", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  name: text("name").notNull(),
  canonicalDomain: text("canonical_domain").notNull(),
  sourceType: text("source_type").notNull().default("news"),
  trustLevel: text("trust_level").notNull().default("trusted"),
  country: text("country").notNull().default("United States"),
  isActive: boolean("is_active").notNull().default(true),
  supportedContentTypes: text("supported_content_types").array().notNull().default([]),
  aliases: text("aliases").array().notNull().default([]),
  indicatorCoverage: text("indicator_coverage").array().notNull().default([]),
  apiAvailable: boolean("api_available").notNull().default(false),
  apiBaseIdentifier: text("api_base_identifier"),
  notes: text("notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type Source = typeof sourcesTable.$inferSelect;
export type InsertSource = typeof sourcesTable.$inferInsert;
