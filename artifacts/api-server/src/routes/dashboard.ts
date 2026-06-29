import { Router, type IRouter } from "express";
import { desc, eq, gte, sql } from "drizzle-orm";
import {
  db,
  indicatorsTable,
  sourcesTable,
  contentItemsTable,
  exceptionsTable,
  ingestionRunsTable,
  reviewTasksTable,
  publishedRecordsTable,
} from "@workspace/db";
import { requireAuth } from "../lib/auth";
import { asyncHandler } from "../lib/http";

const router: IRouter = Router();
router.use(requireAuth);

const dayAgo = () => new Date(Date.now() - 24 * 60 * 60 * 1000);

router.get(
  "/dashboard/summary",
  asyncHandler(async (_req, res) => {
    const [activeIndicators, activeSources, articles24, documents24, awaitingReview, openExceptions, published] =
      await Promise.all([
        db.$count(indicatorsTable, eq(indicatorsTable.isActive, true)),
        db.$count(sourcesTable, eq(sourcesTable.isActive, true)),
        db.$count(
          contentItemsTable,
          sql`${contentItemsTable.itemType} = 'article' and ${contentItemsTable.discoveryDate} >= ${dayAgo()}`,
        ),
        db.$count(
          contentItemsTable,
          sql`${contentItemsTable.itemType} = 'document' and ${contentItemsTable.discoveryDate} >= ${dayAgo()}`,
        ),
        db.$count(reviewTasksTable, eq(reviewTasksTable.status, "pending")),
        db.$count(exceptionsTable, eq(exceptionsTable.status, "open")),
        db.$count(publishedRecordsTable),
      ]);

    const [lastRun] = await db
      .select()
      .from(ingestionRunsTable)
      .orderBy(desc(ingestionRunsTable.createdAt))
      .limit(1);

    const officialReleases = await db.$count(
      contentItemsTable,
      eq(contentItemsTable.trustStatus, "trusted"),
    );

    res.json({
      activeIndicators,
      activeSources,
      articlesLast24h: articles24,
      documentsLast24h: documents24,
      officialReleases,
      awaitingReview,
      openExceptions,
      lastRunStatus: lastRun?.status ?? null,
      lastRunAt: lastRun?.createdAt ? lastRun.createdAt.toISOString() : null,
      publishedRecords: published,
    });
  }),
);

router.get(
  "/dashboard/trends",
  asyncHandler(async (_req, res) => {
    const items = await db.select().from(contentItemsTable);
    const runs = await db.select().from(ingestionRunsTable);
    const indicators = await db.select().from(indicatorsTable);
    const sources = await db.select().from(sourcesTable);
    const reviews = await db.select().from(reviewTasksTable);

    const indicatorName = new Map(indicators.map((i) => [i.id, i.name]));
    const sourceType = new Map(sources.map((s) => [s.id, s.sourceType]));

    const byDay = new Map<string, number>();
    for (let d = 6; d >= 0; d--) {
      const key = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
      byDay.set(key, 0);
    }
    for (const it of items) {
      const key = it.discoveryDate.toISOString().slice(0, 10);
      if (byDay.has(key)) byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }

    const byIndicator = new Map<string, number>();
    const bySourceType = new Map<string, number>();
    const byChannel = new Map<string, number>();
    const byReviewStatus = new Map<string, number>();
    for (const it of items) {
      const iname = it.indicatorId ? (indicatorName.get(it.indicatorId) ?? "Unassigned") : "Unassigned";
      byIndicator.set(iname, (byIndicator.get(iname) ?? 0) + 1);
      const stype = it.sourceId ? (sourceType.get(it.sourceId) ?? "Other") : "Other";
      bySourceType.set(stype, (bySourceType.get(stype) ?? 0) + 1);
      byChannel.set(it.fetchChannel, (byChannel.get(it.fetchChannel) ?? 0) + 1);
    }
    for (const r of reviews) {
      byReviewStatus.set(r.status, (byReviewStatus.get(r.status) ?? 0) + 1);
    }

    const succeeded = runs.filter((r) => r.status === "succeeded").length;
    const failed = runs.filter((r) => r.status === "failed").length;

    const toArr = (m: Map<string, number>) =>
      Array.from(m.entries()).map(([name, count]) => ({ name, count }));

    res.json({
      itemsByDay: Array.from(byDay.entries()).map(([date, count]) => ({ date, count })),
      itemsByIndicator: toArr(byIndicator),
      itemsBySourceType: toArr(bySourceType),
      ingestionSuccessFailure: [
        { name: "Succeeded", count: succeeded },
        { name: "Failed", count: failed },
      ],
      channelUsage: toArr(byChannel),
      reviewStatusDistribution: toArr(byReviewStatus),
    });
  }),
);

router.get(
  "/dashboard/activity",
  asyncHandler(async (_req, res) => {
    const [runs, content, exceptions, reviews] = await Promise.all([
      db.select().from(ingestionRunsTable).orderBy(desc(ingestionRunsTable.createdAt)).limit(5),
      db.select().from(contentItemsTable).orderBy(desc(contentItemsTable.discoveryDate)).limit(5),
      db.select().from(exceptionsTable).orderBy(desc(exceptionsTable.createdAt)).limit(5),
      db.select().from(reviewTasksTable).orderBy(desc(reviewTasksTable.createdAt)).limit(5),
    ]);

    res.json({
      recentRuns: runs.map((r) => ({
        id: r.id,
        type: "run",
        title: `Ingestion run (${r.scope})`,
        subtitle: `${r.articlesDiscovered} articles · ${r.documentsDiscovered} documents`,
        status: r.status,
        timestamp: r.createdAt.toISOString(),
      })),
      recentContent: content.map((c) => ({
        id: c.id,
        type: "content",
        title: c.title,
        subtitle: c.domain ?? null,
        status: c.reviewStatus,
        timestamp: c.discoveryDate.toISOString(),
      })),
      recentExceptions: exceptions.map((e) => ({
        id: e.id,
        type: "exception",
        title: e.summary,
        subtitle: e.exceptionNumber,
        status: e.status,
        timestamp: e.createdAt.toISOString(),
      })),
      recentReviews: reviews.map((r) => ({
        id: r.id,
        type: "review",
        title: "Review task",
        subtitle: `confidence ${r.confidence ?? "n/a"}`,
        status: r.status,
        timestamp: r.createdAt.toISOString(),
      })),
    });
  }),
);

export default router;
