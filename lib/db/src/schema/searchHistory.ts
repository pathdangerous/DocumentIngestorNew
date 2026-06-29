import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";

export const searchHistoryTable = pgTable("search_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  indicator: text("indicator").notNull(),
  geography: text("geography").notNull().default("us"),
  searchTerms: text("search_terms").notNull(),
  method: text("method").notNull(),
  source: text("source"),
  fileType: text("file_type"),
  dateFrom: text("date_from"),
  dateTo: text("date_to"),
  maxResults: integer("max_results").notNull(),
  generatedQuery: text("generated_query").notNull(),
  resultCount: integer("result_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SearchHistoryRow = typeof searchHistoryTable.$inferSelect;
