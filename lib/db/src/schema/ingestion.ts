import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export const ingestionRunsTable = pgTable("ingestion_runs", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  status: text("status").notNull().default("queued"),
  scope: text("scope").notNull().default("all"),
  indicatorId: text("indicator_id"),
  queryId: text("query_id"),
  startedBy: text("started_by").notNull().default("system"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  durationMs: integer("duration_ms"),
  queriesExecuted: integer("queries_executed").notNull().default(0),
  articlesDiscovered: integer("articles_discovered").notNull().default(0),
  documentsDiscovered: integer("documents_discovered").notNull().default(0),
  officialObservations: integer("official_observations").notNull().default(0),
  duplicatesSkipped: integer("duplicates_skipped").notNull().default(0),
  itemsDownloaded: integer("items_downloaded").notNull().default(0),
  itemsExtracted: integer("items_extracted").notNull().default(0),
  exceptionsCreated: integer("exceptions_created").notNull().default(0),
  rssCalls: integer("rss_calls").notNull().default(0),
  serpApiCalls: integer("serp_api_calls").notNull().default(0),
  apiCalls: integer("api_calls").notNull().default(0),
  errorSummary: text("error_summary"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const runLogsTable = pgTable("run_logs", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  runId: text("run_id").notNull(),
  level: text("level").notNull().default("info"),
  message: text("message").notNull(),
  detail: text("detail"),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export type IngestionRunRow = typeof ingestionRunsTable.$inferSelect;
export type InsertIngestionRun = typeof ingestionRunsTable.$inferInsert;
export type RunLogRow = typeof runLogsTable.$inferSelect;
export type InsertRunLog = typeof runLogsTable.$inferInsert;
