import { pgTable, text, integer, boolean, doublePrecision, timestamp, jsonb } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export interface DownloadMeta {
  fileName?: string | null;
  mimeType?: string | null;
  extension?: string | null;
  sizeBytes?: number | null;
  checksum?: string | null;
  downloadedAt?: string | null;
  storagePath?: string | null;
  status?: string | null;
}

export interface ExtractionFieldMeta {
  name: string;
  value?: string | null;
  confidence?: number | null;
  method?: string | null;
  sourceReference?: string | null;
  correctedValue?: string | null;
  approvedValue?: string | null;
}

export interface ExtractionMeta {
  text?: string | null;
  confidence?: number | null;
  method?: string | null;
  warnings?: string[];
  extractedAt?: string | null;
  fields?: ExtractionFieldMeta[];
}

export const contentItemsTable = pgTable("content_items", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  title: text("title").notNull(),
  indicatorId: text("indicator_id"),
  sourceId: text("source_id"),
  queryId: text("query_id"),
  runId: text("run_id"),
  itemType: text("item_type").notNull().default("article"),
  fetchChannel: text("fetch_channel").notNull().default("channel_b"),
  originalUrl: text("original_url"),
  resolvedUrl: text("resolved_url"),
  canonicalUrl: text("canonical_url"),
  domain: text("domain"),
  resolutionMethod: text("resolution_method"),
  publicationDate: text("publication_date"),
  discoveryDate: timestamp("discovery_date", { withTimezone: true }).notNull().defaultNow(),
  trustStatus: text("trust_status").notNull().default("untrusted"),
  downloadStatus: text("download_status").notNull().default("pending"),
  extractionStatus: text("extraction_status").notNull().default("pending"),
  reviewStatus: text("review_status").notNull().default("not_submitted"),
  contentHash: text("content_hash"),
  indicators: text("indicators").array().notNull().default([]),
  download: jsonb("download").$type<DownloadMeta>(),
  extraction: jsonb("extraction").$type<ExtractionMeta>(),
  value: text("value"),
  unit: text("unit"),
  targetPeriod: text("target_period"),
  institution: text("institution"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const reviewTasksTable = pgTable("review_tasks", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  contentId: text("content_id").notNull(),
  status: text("status").notNull().default("pending"),
  assignedTo: text("assigned_to"),
  confidence: doublePrecision("confidence"),
  warningsCount: integer("warnings_count").notNull().default(0),
  draftFields: jsonb("draft_fields").$type<ExtractionFieldMeta[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const reviewHistoryTable = pgTable("review_history", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  contentId: text("content_id").notNull(),
  reviewTaskId: text("review_task_id"),
  reviewer: text("reviewer").notNull(),
  action: text("action").notNull(),
  comments: text("comments"),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export type ContentItemRow = typeof contentItemsTable.$inferSelect;
export type InsertContentItem = typeof contentItemsTable.$inferInsert;
export type ReviewTaskRow = typeof reviewTasksTable.$inferSelect;
export type InsertReviewTask = typeof reviewTasksTable.$inferInsert;
export type ReviewHistoryRow = typeof reviewHistoryTable.$inferSelect;
export type InsertReviewHistory = typeof reviewHistoryTable.$inferInsert;
