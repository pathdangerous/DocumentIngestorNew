import { Router, type IRouter } from "express";
import { desc, eq, and, ilike, type SQL } from "drizzle-orm";
import { db, queriesTable, indicatorsTable } from "@workspace/db";
import {
  ListQueriesQueryParams,
  CreateQueryBody,
  UpdateQueryBody,
  BuildQueryPreviewBody,
  TestQueryBody,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody, parseQuery, getParam } from "../lib/http";
import { mapQuery } from "../lib/mappers";
import { recordAudit } from "../lib/audit";
import { buildQueryString } from "../lib/queryBuilder";
import { fetchGoogleNewsRss, extractDomain } from "../lib/rss";
import { DEMO_ARTICLES } from "../lib/fixtures";
import { settingsTable } from "@workspace/db";

const router: IRouter = Router();
router.use(requireAuth);

async function indicatorNameFor(id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const [row] = await db.select({ name: indicatorsTable.name }).from(indicatorsTable).where(eq(indicatorsTable.id, id));
  return row?.name ?? null;
}

router.get(
  "/queries",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListQueriesQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.search) {
      const cond = ilike(queriesTable.name, `%${q.search}%`);
      filters.push(cond);
    }
    if (q.indicatorId) filters.push(eq(queriesTable.indicatorId, q.indicatorId));
    if (q.channel) filters.push(eq(queriesTable.channel, q.channel));
    if (q.status === "active") filters.push(eq(queriesTable.isActive, true));
    if (q.status === "inactive") filters.push(eq(queriesTable.isActive, false));

    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(queriesTable, where);
    const rows = await db
      .select()
      .from(queriesTable)
      .where(where)
      .orderBy(desc(queriesTable.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);

    const indicators = await db.select({ id: indicatorsTable.id, name: indicatorsTable.name }).from(indicatorsTable);
    const nameMap = new Map(indicators.map((i) => [i.id, i.name]));
    res.json({
      items: rows.map((r) => mapQuery(r, r.indicatorId ? nameMap.get(r.indicatorId) : null)),
      total,
      page: q.page,
      pageSize: q.pageSize,
    });
  }),
);

router.post(
  "/queries/preview",
  asyncHandler(async (req, res) => {
    const body = parseBody(BuildQueryPreviewBody, req, res);
    if (!body) return;
    res.json({ generatedQuery: buildQueryString(body) });
  }),
);

router.post(
  "/queries/test",
  asyncHandler(async (req, res) => {
    const body = parseBody(TestQueryBody, req, res);
    if (!body) return;
    const generated = buildQueryString(body);
    const [settings] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
    const isDemo = (settings?.mode ?? "demo") !== "live";

    if (isDemo) {
      res.json({
        generatedQuery: generated,
        mode: "demo",
        results: DEMO_ARTICLES.slice(0, body.maxResults ?? 8).map((a) => ({
          title: a.title,
          source: a.source,
          url: a.url,
          domain: a.domain,
          publicationDate: new Date().toISOString(),
          snippet: a.snippet,
        })),
      });
      return;
    }

    const results = await fetchGoogleNewsRss(generated, (settings?.requestTimeoutSeconds ?? 20) * 1000);
    res.json({
      generatedQuery: generated,
      mode: "live",
      results: results.slice(0, body.maxResults ?? 15).map((r) => ({
        title: r.title,
        source: r.source,
        url: r.url,
        domain: extractDomain(r.url),
        publicationDate: r.publicationDate,
        snippet: r.snippet,
      })),
    });
  }),
);

router.post(
  "/queries",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(CreateQueryBody, req, res);
    if (!body) return;
    const generatedQuery = buildQueryString(body);
    const [row] = await db
      .insert(queriesTable)
      .values({ ...body, indicatorId: body.indicatorId ?? null, generatedQuery })
      .returning();
    await recordAudit({ action: "create", entityType: "query", entityId: row.id, user: req.user, newValue: body });
    res.status(201).json(mapQuery(row, await indicatorNameFor(row.indicatorId)));
  }),
);

router.get(
  "/queries/:id",
  asyncHandler(async (req, res) => {
    const [row] = await db.select().from(queriesTable).where(eq(queriesTable.id, getParam(req, "id")));
    if (!row) {
      res.status(404).json({ error: "Query not found" });
      return;
    }
    res.json(mapQuery(row, await indicatorNameFor(row.indicatorId)));
  }),
);

router.patch(
  "/queries/:id",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(UpdateQueryBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [existing] = await db.select().from(queriesTable).where(eq(queriesTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Query not found" });
      return;
    }
    const merged = { ...existing, ...body };
    const generatedQuery = buildQueryString(merged);
    const [row] = await db
      .update(queriesTable)
      .set({ ...body, indicatorId: body.indicatorId ?? existing.indicatorId, generatedQuery })
      .where(eq(queriesTable.id, id))
      .returning();
    await recordAudit({
      action: "update",
      entityType: "query",
      entityId: id,
      user: req.user,
      previousValue: mapQuery(existing),
      newValue: body,
    });
    res.json(mapQuery(row, await indicatorNameFor(row.indicatorId)));
  }),
);

for (const [suffix, active] of [["activate", true] as const, ["deactivate", false] as const]) {
  router.post(
    `/queries/:id/${suffix}`,
    requireRole("administrator", "analyst"),
    asyncHandler(async (req, res) => {
      const id = getParam(req, "id");
      const [row] = await db
        .update(queriesTable)
        .set({ isActive: active })
        .where(eq(queriesTable.id, id))
        .returning();
      if (!row) {
        res.status(404).json({ error: "Query not found" });
        return;
      }
      await recordAudit({ action: suffix, entityType: "query", entityId: id, user: req.user });
      res.json(mapQuery(row, await indicatorNameFor(row.indicatorId)));
    }),
  );
}

export default router;
