import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const searchHistoryTable = pgTable("search_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchId: text("batch_id"),
  indicatorId: text("indicator_id"),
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
  selectedIndicators: jsonb("selected_indicators").$type<string[]>(),
  selectAllUsed: boolean("select_all_used").notNull().default(false),
  context: jsonb("context").$type<string[]>(),
  customContext: jsonb("custom_context").$type<string[]>(),
  generatedQueries: jsonb("generated_queries").$type<Record<string, string>>(),
  totalRequests: integer("total_requests").notNull().default(1),
  completedRequests: integer("completed_requests").notNull().default(1),
  failedRequests: integer("failed_requests").notNull().default(0),
  status: text("status").notNull().default("completed"),
  error: text("error"),
  resultCount: integer("result_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type SearchHistoryRow = typeof searchHistoryTable.$inferSelect;
