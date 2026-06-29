import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";

export const downloadHistoryTable = pgTable("download_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  filename: text("filename").notNull(),
  source: text("source").notNull(),
  url: text("url").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size").notNull(),
  contentType: text("content_type"),
  method: text("method").notNull(),
  storedPath: text("stored_path").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DownloadHistoryRow = typeof downloadHistoryTable.$inferSelect;
