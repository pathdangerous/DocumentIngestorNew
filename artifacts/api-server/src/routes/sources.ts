import { Router, type IRouter } from "express";
import { desc, eq, and, or, ilike, type SQL } from "drizzle-orm";
import { db, sourcesTable } from "@workspace/db";
import { ListSourcesQueryParams, CreateSourceBody, UpdateSourceBody } from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody, parseQuery, getParam } from "../lib/http";
import { mapSource } from "../lib/mappers";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/sources",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListSourcesQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.search) {
      const cond = or(
        ilike(sourcesTable.name, `%${q.search}%`),
        ilike(sourcesTable.canonicalDomain, `%${q.search}%`),
      );
      if (cond) filters.push(cond);
    }
    if (q.sourceType) filters.push(eq(sourcesTable.sourceType, q.sourceType));
    if (q.status === "active") filters.push(eq(sourcesTable.isActive, true));
    if (q.status === "inactive") filters.push(eq(sourcesTable.isActive, false));

    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(sourcesTable, where);
    const rows = await db
      .select()
      .from(sourcesTable)
      .where(where)
      .orderBy(desc(sourcesTable.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    res.json({ items: rows.map(mapSource), total, page: q.page, pageSize: q.pageSize });
  }),
);

router.post(
  "/sources",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(CreateSourceBody, req, res);
    if (!body) return;
    const [row] = await db.insert(sourcesTable).values(body).returning();
    await recordAudit({ action: "create", entityType: "source", entityId: row.id, user: req.user, newValue: body });
    res.status(201).json(mapSource(row));
  }),
);

router.get(
  "/sources/:id",
  asyncHandler(async (req, res) => {
    const [row] = await db.select().from(sourcesTable).where(eq(sourcesTable.id, getParam(req, "id")));
    if (!row) {
      res.status(404).json({ error: "Source not found" });
      return;
    }
    res.json(mapSource(row));
  }),
);

router.patch(
  "/sources/:id",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(UpdateSourceBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [existing] = await db.select().from(sourcesTable).where(eq(sourcesTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Source not found" });
      return;
    }
    const [row] = await db.update(sourcesTable).set(body).where(eq(sourcesTable.id, id)).returning();
    await recordAudit({
      action: "update",
      entityType: "source",
      entityId: id,
      user: req.user,
      previousValue: mapSource(existing),
      newValue: body,
    });
    res.json(mapSource(row));
  }),
);

for (const [suffix, active] of [["activate", true] as const, ["deactivate", false] as const]) {
  router.post(
    `/sources/:id/${suffix}`,
    requireRole("administrator", "analyst"),
    asyncHandler(async (req, res) => {
      const id = getParam(req, "id");
      const [row] = await db
        .update(sourcesTable)
        .set({ isActive: active })
        .where(eq(sourcesTable.id, id))
        .returning();
      if (!row) {
        res.status(404).json({ error: "Source not found" });
        return;
      }
      await recordAudit({ action: suffix, entityType: "source", entityId: id, user: req.user });
      res.json(mapSource(row));
    }),
  );
}

export default router;
