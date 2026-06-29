import { Router, type IRouter } from "express";
import { desc, eq, and, ilike, type SQL } from "drizzle-orm";
import {
  db,
  contentItemsTable,
  indicatorsTable,
  sourcesTable,
  queriesTable,
  reviewHistoryTable,
  reviewTasksTable,
  type ContentItemRow,
} from "@workspace/db";
import { ListContentQueryParams } from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseQuery, getParam } from "../lib/http";
import { mapContentListItem } from "../lib/mappers";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();
router.use(requireAuth);

async function lookupMaps() {
  const [indicators, sources] = await Promise.all([
    db.select({ id: indicatorsTable.id, name: indicatorsTable.name }).from(indicatorsTable),
    db.select({ id: sourcesTable.id, name: sourcesTable.name, type: sourcesTable.sourceType }).from(sourcesTable),
  ]);
  return {
    indicatorName: new Map(indicators.map((i) => [i.id, i.name])),
    sourceName: new Map(sources.map((s) => [s.id, s.name])),
    sourceType: new Map(sources.map((s) => [s.id, s.type])),
  };
}

function buildLineage(row: ContentItemRow) {
  return [
    { stage: "discovery", label: "Discovered", status: "complete", detail: row.resolutionMethod ?? null },
    {
      stage: "download",
      label: "Download",
      status:
        row.downloadStatus === "downloaded"
          ? "complete"
          : row.downloadStatus === "failed"
            ? "failed"
            : row.downloadStatus === "not_applicable"
              ? "skipped"
              : "pending",
      detail: row.download?.fileName ?? null,
    },
    {
      stage: "extraction",
      label: "Extraction",
      status: row.extractionStatus === "extracted" ? "complete" : row.extractionStatus === "failed" ? "failed" : "pending",
      detail: row.extraction?.method ?? null,
    },
    {
      stage: "review",
      label: "Review",
      status:
        row.reviewStatus === "approved" || row.reviewStatus === "published"
          ? "complete"
          : row.reviewStatus === "rejected" || row.reviewStatus === "irrelevant"
            ? "failed"
            : row.reviewStatus === "awaiting_review"
              ? "in_progress"
              : "pending",
      detail: null,
    },
  ];
}

async function detail(id: string) {
  const [row] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, id));
  if (!row) return null;
  const maps = await lookupMaps();
  let queryName: string | null = null;
  if (row.queryId) {
    const [q] = await db.select({ name: queriesTable.name }).from(queriesTable).where(eq(queriesTable.id, row.queryId));
    queryName = q?.name ?? null;
  }
  const history = await db
    .select()
    .from(reviewHistoryTable)
    .where(eq(reviewHistoryTable.contentId, id))
    .orderBy(desc(reviewHistoryTable.timestamp));

  return {
    ...mapContentListItem(row, {
      indicatorName: row.indicatorId ? maps.indicatorName.get(row.indicatorId) : null,
      sourceName: row.sourceId ? maps.sourceName.get(row.sourceId) : null,
      sourceType: row.sourceId ? maps.sourceType.get(row.sourceId) : null,
    }),
    originalUrl: row.originalUrl ?? null,
    resolvedUrl: row.resolvedUrl ?? null,
    canonicalUrl: row.canonicalUrl ?? null,
    queryName,
    runId: row.runId ?? null,
    resolutionMethod: row.resolutionMethod ?? null,
    indicators: row.indicators,
    download: row.download
      ? { ...row.download, downloadedAt: row.download.downloadedAt ?? null }
      : undefined,
    extraction: row.extraction
      ? { ...row.extraction, extractedAt: row.extraction.extractedAt ?? null }
      : undefined,
    reviewHistory: history.map((h) => ({
      id: h.id,
      reviewer: h.reviewer,
      action: h.action,
      comments: h.comments ?? null,
      timestamp: h.timestamp.toISOString(),
    })),
    lineage: buildLineage(row),
  };
}

router.get(
  "/content",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListContentQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.search) filters.push(ilike(contentItemsTable.title, `%${q.search}%`));
    if (q.indicatorId) filters.push(eq(contentItemsTable.indicatorId, q.indicatorId));
    if (q.sourceId) filters.push(eq(contentItemsTable.sourceId, q.sourceId));
    if (q.itemType) filters.push(eq(contentItemsTable.itemType, q.itemType));
    if (q.trustStatus) filters.push(eq(contentItemsTable.trustStatus, q.trustStatus));
    if (q.reviewStatus) filters.push(eq(contentItemsTable.reviewStatus, q.reviewStatus));
    if (q.extractionStatus) filters.push(eq(contentItemsTable.extractionStatus, q.extractionStatus));
    if (q.fetchChannel) filters.push(eq(contentItemsTable.fetchChannel, q.fetchChannel));
    if (q.runId) filters.push(eq(contentItemsTable.runId, q.runId));

    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(contentItemsTable, where);
    const rows = await db
      .select()
      .from(contentItemsTable)
      .where(where)
      .orderBy(desc(contentItemsTable.discoveryDate))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);

    const maps = await lookupMaps();
    res.json({
      items: rows.map((r) =>
        mapContentListItem(r, {
          indicatorName: r.indicatorId ? maps.indicatorName.get(r.indicatorId) : null,
          sourceName: r.sourceId ? maps.sourceName.get(r.sourceId) : null,
          sourceType: r.sourceId ? maps.sourceType.get(r.sourceId) : null,
        }),
      ),
      total,
      page: q.page,
      pageSize: q.pageSize,
    });
  }),
);

router.get(
  "/content/:id",
  asyncHandler(async (req, res) => {
    const d = await detail(getParam(req, "id"));
    if (!d) {
      res.status(404).json({ error: "Content item not found" });
      return;
    }
    res.json(d);
  }),
);

router.post(
  "/content/:id/download",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, id));
    if (!row) {
      res.status(404).json({ error: "Content item not found" });
      return;
    }
    const checksum = (row.contentHash ?? id).slice(0, 16);
    await db
      .update(contentItemsTable)
      .set({
        downloadStatus: "downloaded",
        download: {
          fileName: `${(row.domain ?? "source").split(".")[0]}-document.pdf`,
          mimeType: "application/pdf",
          extension: "pdf",
          sizeBytes: 320000,
          checksum,
          downloadedAt: new Date().toISOString(),
          storagePath: `storage/${checksum}.pdf`,
          status: "downloaded",
        },
      })
      .where(eq(contentItemsTable.id, id));
    await recordAudit({ action: "download", entityType: "content", entityId: id, user: req.user });
    res.json(await detail(id));
  }),
);

router.post(
  "/content/:id/extract",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, id));
    if (!row) {
      res.status(404).json({ error: "Content item not found" });
      return;
    }
    const confidence = 0.82;
    await db
      .update(contentItemsTable)
      .set({
        extractionStatus: "extracted",
        extraction: {
          text: row.extraction?.text ?? row.title,
          confidence,
          method: row.itemType === "document" ? "pdf_text_layer" : "rss_snippet",
          warnings: [],
          extractedAt: new Date().toISOString(),
          fields: [{ name: "headline", value: row.title, confidence, method: "heuristic" }],
        },
      })
      .where(eq(contentItemsTable.id, id));
    await recordAudit({ action: "extract", entityType: "content", entityId: id, user: req.user });
    res.json(await detail(id));
  }),
);

router.post(
  "/content/:id/mark-irrelevant",
  requireRole("administrator", "analyst", "reviewer"),
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db
      .update(contentItemsTable)
      .set({ reviewStatus: "irrelevant" })
      .where(eq(contentItemsTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Content item not found" });
      return;
    }
    await db.update(reviewTasksTable).set({ status: "irrelevant" }).where(eq(reviewTasksTable.contentId, id));
    await db.insert(reviewHistoryTable).values({
      contentId: id,
      reviewer: req.user?.username ?? "system",
      action: "marked_irrelevant",
    });
    await recordAudit({ action: "mark_irrelevant", entityType: "content", entityId: id, user: req.user });
    res.json(await detail(id));
  }),
);

router.post(
  "/content/:id/send-to-review",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db.select().from(contentItemsTable).where(eq(contentItemsTable.id, id));
    if (!row) {
      res.status(404).json({ error: "Content item not found" });
      return;
    }
    const existingTask = await db.select().from(reviewTasksTable).where(eq(reviewTasksTable.contentId, id));
    if (existingTask.length === 0) {
      await db.insert(reviewTasksTable).values({
        contentId: id,
        status: "pending",
        confidence: row.extraction?.confidence ?? null,
        warningsCount: row.extraction?.warnings?.length ?? 0,
      });
    } else {
      await db.update(reviewTasksTable).set({ status: "pending" }).where(eq(reviewTasksTable.contentId, id));
    }
    await db.update(contentItemsTable).set({ reviewStatus: "awaiting_review" }).where(eq(contentItemsTable.id, id));
    await recordAudit({ action: "send_to_review", entityType: "content", entityId: id, user: req.user });
    res.json(await detail(id));
  }),
);

export default router;
