import { pgTable, text, integer, boolean, doublePrecision, timestamp } from "drizzle-orm/pg-core";

export const settingsTable = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  appName: text("app_name").notNull().default("US Macro Source Discovery & Ingestion Console"),
  defaultGeography: text("default_geography").notNull().default("United States"),
  defaultTimezone: text("default_timezone").notNull().default("America/New_York"),
  defaultDateFormat: text("default_date_format").notNull().default("YYYY-MM-DD"),
  mode: text("mode").notNull().default("demo"),
  rssRequestDelayMs: integer("rss_request_delay_ms").notNull().default(1500),
  rssFallbackThreshold: integer("rss_fallback_threshold").notNull().default(2),
  dateWindowDays: integer("date_window_days").notNull().default(14),
  requestTimeoutSeconds: integer("request_timeout_seconds").notNull().default(20),
  maxResults: integer("max_results").notNull().default(25),
  retryCount: integer("retry_count").notNull().default(3),
  backoffIntervalMs: integer("backoff_interval_ms").notNull().default(2000),
  allowedFileTypes: text("allowed_file_types").array().notNull().default(["pdf", "html", "xlsx", "csv"]),
  maxDownloadMb: integer("max_download_mb").notNull().default(25),
  downloadTimeoutSeconds: integer("download_timeout_seconds").notNull().default(30),
  maxExtractedTextLength: integer("max_extracted_text_length").notNull().default(100000),
  defaultConfidenceThreshold: doublePrecision("default_confidence_threshold").notNull().default(0.6),
  autoSendLowConfidence: boolean("auto_send_low_confidence").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type SettingsRow = typeof settingsTable.$inferSelect;
export type InsertSettings = typeof settingsTable.$inferInsert;
