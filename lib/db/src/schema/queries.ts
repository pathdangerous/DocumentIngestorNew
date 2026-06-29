import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export const queriesTable = pgTable("queries", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  name: text("name").notNull(),
  indicatorId: text("indicator_id"),
  queryType: text("query_type").notNull().default("news"),
  channel: text("channel").notNull().default("channel_b"),
  searchTerms: text("search_terms").array().notNull().default([]),
  exactPhrases: text("exact_phrases").array().notNull().default([]),
  includedDomains: text("included_domains").array().notNull().default([]),
  excludedDomains: text("excluded_domains").array().notNull().default([]),
  includedWords: text("included_words").array().notNull().default([]),
  excludedWords: text("excluded_words").array().notNull().default([]),
  titleTerms: text("title_terms").array().notNull().default([]),
  fileType: text("file_type"),
  recencyDays: integer("recency_days"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  maxResults: integer("max_results").notNull().default(25),
  trustedSourcesOnly: boolean("trusted_sources_only").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  isTemplate: boolean("is_template").notNull().default(false),
  isDemo: boolean("is_demo").notNull().default(false),
  generatedQuery: text("generated_query").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type QueryRow = typeof queriesTable.$inferSelect;
export type InsertQuery = typeof queriesTable.$inferInsert;
