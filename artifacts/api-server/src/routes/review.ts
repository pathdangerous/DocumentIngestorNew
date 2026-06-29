import { Router, type IRouter } from "express";
import { desc, eq, and, type SQL } from "drizzle-orm";
import {
  db,
  reviewTasksTable,
  reviewHistoryTable,
  contentItemsTable,
  indicatorsTable,
  sourcesTable,
  publishedRecordsTable,
  recordVersionsTable,
  type ReviewTaskRow,
  type ExtractionFieldMeta,
} from "@workspace/db";
import {
  ListReviewTasksQueryParams,
  SaveReviewDraftBody,
  SubmitReviewDecisionBody,
  PublishReviewTaskBody,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody, parseQuery, getParam } from "../lib/http";
import { mapContentListItem, mapPublished } from "../lib/mappers";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();
router.use(requireAuth);

async function taskSummary(task: ReviewTaskRow) {
  const [content] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, task.contentId));
  let indicatorName: string | null = null;
  let sourceName: string | null = null;
  let itemType: string | null = null;
  if (content) {
    itemType = content.itemType;
    if (content.indicatorId) {
      const [i] = await db.select({ name: indicatorsTable.name }).from(indicatorsTable).where(eq(indicatorsTable.id, content.indicatorId));
      indicatorName = i?.name ?? null;
    }
    if (content.sourceId) {
      const [s] = await db.select({ name: sourcesTable.name }).from(sourcesTable).where(eq(sourcesTable.id, content.sourceId));
      sourceName = s?.name ?? null;
    }
  }
  return {
    id: task.id,
    contentId: task.contentId,
    title: content?.title ?? "(missing content)",
    status: task.status,
    indicatorName,
    sourceName,
    itemType,
    confidence: task.confidence ?? null,
    warningsCount: task.warningsCount,
    assignedTo: task.assignedTo ?? null,
    createdAt: task.createdAt.toISOString(),
  };
}

async function taskDetail(taskId: string) {
  const [task] = await db.select().from(reviewTasksTable).where(eq(reviewTasksTable.id, taskId));
  if (!task) return null;
  const summary = await taskSummary(task);
  const [content] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, task.contentId));

  let indicatorName: string | null = null;
  let sourceName: string | null = null;
  let sourceType: string | null = null;
  if (content?.indicatorId) {
    const [i] = await db.select({ name: indicatorsTable.name }).from(indicatorsTable).where(eq(indicatorsTable.id, content.indicatorId));
    indicatorName = i?.name ?? null;
  }
  if (content?.sourceId) {
    const [s] = await db.select({ name: sourcesTable.name, type: sourcesTable.sourceType }).from(sourcesTable).where(eq(sourcesTable.id, content.sourceId));
    sourceName = s?.name ?? null;
    sourceType = s?.type ?? null;
  }

  const history = await db
    .select()
    .from(reviewHistoryTable)
    .where(eq(reviewHistoryTable.contentId, task.contentId))
    .orderBy(desc(reviewHistoryTable.timestamp));

  const fields: ExtractionFieldMeta[] =
    task.draftFields ?? content?.extraction?.fields ?? [];

  return {
    ...summary,
    content: content
      ? {
          ...mapContentListItem(content, { indicatorName, sourceName, sourceType }),
          originalUrl: content.originalUrl ?? null,
          resolvedUrl: content.resolvedUrl ?? null,
          canonicalUrl: content.canonicalUrl ?? null,
          runId: content.runId ?? null,
          resolutionMethod: content.resolutionMethod ?? null,
          indicators: content.indicators,
          download: content.download ? { ...content.download, downloadedAt: content.download.downloadedAt ?? null } : undefined,
          extraction: content.extraction ? { ...content.extraction, extractedAt: content.extraction.extractedAt ?? null } : undefined,
        }
      : undefined,
    fields,
    history: history.map((h) => ({
      id: h.id,
      reviewer: h.reviewer,
      action: h.action,
      comments: h.comments ?? null,
      timestamp: h.timestamp.toISOString(),
    })),
  };
}

router.get(
  "/review",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListReviewTasksQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.status) filters.push(eq(reviewTasksTable.status, q.status));
    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(reviewTasksTable, where);
    const rows = await db
      .select()
      .from(reviewTasksTable)
      .where(where)
      .orderBy(desc(reviewTasksTable.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    const items = await Promise.all(rows.map(taskSummary));
    const filtered = q.indicatorId ? items : items;
    res.json({ items: filtered, total, page: q.page, pageSize: q.pageSize });
  }),
);

router.get(
  "/review/:id",
  asyncHandler(async (req, res) => {
    const d = await taskDetail(getParam(req, "id"));
    if (!d) {
      res.status(404).json({ error: "Review task not found" });
      return;
    }
    res.json(d);
  }),
);

router.post(
  "/review/:id/save-draft",
  requireRole("administrator", "analyst", "reviewer"),
  asyncHandler(async (req, res) => {
    const body = parseBody(SaveReviewDraftBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [task] = await db.select().from(reviewTasksTable).where(eq(reviewTasksTable.id, id));
    if (!task) {
      res.status(404).json({ error: "Review task not found" });
      return;
    }
    if (body.fields) {
      const merged: ExtractionFieldMeta[] = body.fields.map((f) => ({
        name: f.name,
        value: f.value,
        correctedValue: f.value,
      }));
      await db.update(reviewTasksTable).set({ draftFields: merged }).where(eq(reviewTasksTable.id, id));
    }
    if (body.comment) {
      await db.insert(reviewHistoryTable).values({
        contentId: task.contentId,
        reviewTaskId: id,
        reviewer: req.user?.username ?? "system",
        action: "draft_saved",
        comments: body.comment,
      });
    }
    await recordAudit({ action: "save_draft", entityType: "review_task", entityId: id, user: req.user });
    res.json(await taskDetail(id));
  }),
);

router.post(
  "/review/:id/decision",
  requireRole("administrator", "reviewer"),
  asyncHandler(async (req, res) => {
    const body = parseBody(SubmitReviewDecisionBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [task] = await db.select().from(reviewTasksTable).where(eq(reviewTasksTable.id, id));
    if (!task) {
      res.status(404).json({ error: "Review task not found" });
      return;
    }

    const decisionToStatus: Record<string, { task: string; content: string }> = {
      approve: { task: "approved", content: "approved" },
      reject: { task: "rejected", content: "rejected" },
      request_correction: { task: "needs_correction", content: "needs_correction" },
      return_to_analyst: { task: "returned", content: "returned" },
      mark_irrelevant: { task: "irrelevant", content: "irrelevant" },
    };
    const mapping = decisionToStatus[body.decision];

    if (body.fields) {
      const merged: ExtractionFieldMeta[] = body.fields.map((f) => ({
        name: f.name,
        value: f.value,
        approvedValue: f.value,
      }));
      await db.update(reviewTasksTable).set({ draftFields: merged }).where(eq(reviewTasksTable.id, id));
    }
    await db.update(reviewTasksTable).set({ status: mapping.task }).where(eq(reviewTasksTable.id, id));
    await db.update(contentItemsTable).set({ reviewStatus: mapping.content }).where(eq(contentItemsTable.id, task.contentId));
    await db.insert(reviewHistoryTable).values({
      contentId: task.contentId,
      reviewTaskId: id,
      reviewer: req.user?.username ?? "system",
      action: body.decision,
      comments: body.comment ?? null,
    });
    await recordAudit({ action: `review_${body.decision}`, entityType: "review_task", entityId: id, user: req.user, newValue: body });
    res.json(await taskDetail(id));
  }),
);

router.post(
  "/review/:id/publish",
  requireRole("administrator", "reviewer"),
  asyncHandler(async (req, res) => {
    const body = parseBody(PublishReviewTaskBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [task] = await db.select().from(reviewTasksTable).where(eq(reviewTasksTable.id, id));
    if (!task) {
      res.status(404).json({ error: "Review task not found" });
      return;
    }
    const [content] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, task.contentId));
    if (!content) {
      res.status(404).json({ error: "Content not found" });
      return;
    }
    if (task.warningsCount > 0 && !body.acknowledgeWarnings) {
      res.status(409).json({ error: "Unacknowledged warnings present. Acknowledge them before publishing." });
      return;
    }

    let indicatorName = "Unknown indicator";
    if (content.indicatorId) {
      const [i] = await db.select({ name: indicatorsTable.name }).from(indicatorsTable).where(eq(indicatorsTable.id, content.indicatorId));
      indicatorName = i?.name ?? indicatorName;
    }
    let sourceName: string | null = null;
    if (content.sourceId) {
      const [s] = await db.select({ name: sourcesTable.name }).from(sourcesTable).where(eq(sourcesTable.id, content.sourceId));
      sourceName = s?.name ?? null;
    }

    const fields = body.fields ?? task.draftFields ?? content.extraction?.fields ?? [];
    const valueField = fields.find((f) => f.name === "value" || f.name === "headline");
    const value = valueField?.value ?? content.value ?? null;

    // Supersede any existing active record for this content/indicator
    const existing = await db
      .select()
      .from(publishedRecordsTable)
      .where(and(eq(publishedRecordsTable.contentId, content.id), eq(publishedRecordsTable.superseded, false)));
    const nextVersion = existing.length > 0 ? Math.max(...existing.map((e) => e.version)) + 1 : 1;
    for (const e of existing) {
      await db.update(publishedRecordsTable).set({ superseded: true }).where(eq(publishedRecordsTable.id, e.id));
    }

    const [record] = await db
      .insert(publishedRecordsTable)
      .values({
        contentId: content.id,
        indicatorId: content.indicatorId ?? null,
        indicatorName,
        institution: content.institution ?? sourceName,
        publicationDate: content.publicationDate,
        targetPeriod: content.targetPeriod ?? null,
        value,
        unit: content.unit ?? null,
        kind: content.itemType === "document" ? "document" : "observation",
        sourceName,
        version: nextVersion,
        publishedBy: req.user?.username ?? "system",
        isDemo: content.isDemo,
      })
      .returning();

    await db.insert(recordVersionsTable).values({
      recordId: record.id,
      version: nextVersion,
      value,
      unit: content.unit ?? null,
      publishedBy: req.user?.username ?? "system",
      note: body.comment ?? null,
    });

    await db.update(reviewTasksTable).set({ status: "published" }).where(eq(reviewTasksTable.id, id));
    await db.update(contentItemsTable).set({ reviewStatus: "published" }).where(eq(contentItemsTable.id, content.id));
    await db.insert(reviewHistoryTable).values({
      contentId: content.id,
      reviewTaskId: id,
      reviewer: req.user?.username ?? "system",
      action: "published",
      comments: body.comment ?? null,
    });
    await recordAudit({ action: "publish", entityType: "published_record", entityId: record.id, user: req.user, newValue: { version: nextVersion } });

    res.status(201).json(mapPublished(record));
  }),
);

export default router;
