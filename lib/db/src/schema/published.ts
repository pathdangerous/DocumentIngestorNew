import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export const publishedRecordsTable = pgTable("published_records", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  contentId: text("content_id"),
  indicatorId: text("indicator_id"),
  indicatorName: text("indicator_name").notNull(),
  institution: text("institution"),
  publicationDate: text("publication_date"),
  targetPeriod: text("target_period"),
  value: text("value"),
  unit: text("unit"),
  kind: text("kind").notNull().default("document"),
  sourceName: text("source_name"),
  version: integer("version").notNull().default(1),
  superseded: boolean("superseded").notNull().default(false),
  publishedBy: text("published_by").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  isDemo: boolean("is_demo").notNull().default(false),
});

export const recordVersionsTable = pgTable("record_versions", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  recordId: text("record_id").notNull(),
  version: integer("version").notNull(),
  value: text("value"),
  unit: text("unit"),
  publishedBy: text("published_by").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  note: text("note"),
});

export type PublishedRecordRow = typeof publishedRecordsTable.$inferSelect;
export type InsertPublishedRecord = typeof publishedRecordsTable.$inferInsert;
export type RecordVersionRow = typeof recordVersionsTable.$inferSelect;
export type InsertRecordVersion = typeof recordVersionsTable.$inferInsert;
