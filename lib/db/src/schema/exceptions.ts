import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

export const exceptionsTable = pgTable("exceptions", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  exceptionNumber: text("exception_number").notNull(),
  category: text("category").notNull().default("ingestion"),
  severity: text("severity").notNull().default("medium"),
  status: text("status").notNull().default("open"),
  summary: text("summary").notNull(),
  technicalDetails: text("technical_details"),
  indicatorId: text("indicator_id"),
  sourceId: text("source_id"),
  contentId: text("content_id"),
  runId: text("run_id"),
  assignedTo: text("assigned_to"),
  retryCount: integer("retry_count").notNull().default(0),
  resolutionNotes: text("resolution_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const exceptionCommentsTable = pgTable("exception_comments", {
  id: text("id").primaryKey().$defaultFn(() => randomUUID()),
  exceptionId: text("exception_id").notNull(),
  author: text("author").notNull(),
  body: text("body").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export type ExceptionRow = typeof exceptionsTable.$inferSelect;
export type InsertException = typeof exceptionsTable.$inferInsert;
export type ExceptionCommentRow = typeof exceptionCommentsTable.$inferSelect;
export type InsertExceptionComment = typeof exceptionCommentsTable.$inferInsert;
