import { Router, type IRouter } from "express";
import { desc, eq, and, ilike, type SQL } from "drizzle-orm";
import { db, publishedRecordsTable, recordVersionsTable } from "@workspace/db";
import { ListPublishedRecordsQueryParams } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { asyncHandler, parseQuery, getParam } from "../lib/http";
import { mapPublished } from "../lib/mappers";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/published",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListPublishedRecordsQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.search) filters.push(ilike(publishedRecordsTable.indicatorName, `%${q.search}%`));
    if (q.indicatorId) filters.push(eq(publishedRecordsTable.indicatorId, q.indicatorId));
    if (!q.includeSuperseded) filters.push(eq(publishedRecordsTable.superseded, false));
    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(publishedRecordsTable, where);
    const rows = await db
      .select()
      .from(publishedRecordsTable)
      .where(where)
      .orderBy(desc(publishedRecordsTable.publishedAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    res.json({ items: rows.map(mapPublished), total, page: q.page, pageSize: q.pageSize });
  }),
);

router.get(
  "/published/:id",
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db.select().from(publishedRecordsTable).where(eq(publishedRecordsTable.id, id));
    if (!row) {
      res.status(404).json({ error: "Published record not found" });
      return;
    }
    const versions = await db
      .select()
      .from(recordVersionsTable)
      .where(eq(recordVersionsTable.recordId, id))
      .orderBy(desc(recordVersionsTable.version));
    res.json({
      ...mapPublished(row),
      contentId: row.contentId ?? null,
      lineage: [
        { stage: "discovery", label: "Discovered", status: "complete", detail: null },
        { stage: "download", label: "Download", status: "complete", detail: null },
        { stage: "extraction", label: "Extraction", status: "complete", detail: null },
        { stage: "review", label: "Reviewed", status: "complete", detail: null },
        { stage: "publish", label: "Published", status: "complete", detail: `v${row.version}` },
      ],
      versions: versions.map((v) => ({
        version: v.version,
        value: v.value ?? null,
        unit: v.unit ?? null,
        publishedBy: v.publishedBy,
        publishedAt: v.publishedAt.toISOString(),
        note: v.note ?? null,
      })),
    });
  }),
);

router.get(
  "/published/:id/versions",
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const versions = await db
      .select()
      .from(recordVersionsTable)
      .where(eq(recordVersionsTable.recordId, id))
      .orderBy(desc(recordVersionsTable.version));
    res.json({
      items: versions.map((v) => ({
        version: v.version,
        value: v.value ?? null,
        unit: v.unit ?? null,
        publishedBy: v.publishedBy,
        publishedAt: v.publishedAt.toISOString(),
        note: v.note ?? null,
      })),
    });
  }),
);

export default router;
