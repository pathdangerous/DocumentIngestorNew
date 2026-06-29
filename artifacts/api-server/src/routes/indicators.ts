import { Router, type IRouter } from "express";
import { desc, eq, and, or, ilike, type SQL } from "drizzle-orm";
import { db, indicatorsTable } from "@workspace/db";
import {
  ListIndicatorsQueryParams,
  CreateIndicatorBody,
  UpdateIndicatorBody,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody, parseQuery, getParam } from "../lib/http";
import { mapIndicator } from "../lib/mappers";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/indicators",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListIndicatorsQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.search) {
      const cond = or(
        ilike(indicatorsTable.name, `%${q.search}%`),
        ilike(indicatorsTable.code, `%${q.search}%`),
      );
      if (cond) filters.push(cond);
    }
    if (q.category) filters.push(eq(indicatorsTable.category, q.category));
    if (q.status === "active") filters.push(eq(indicatorsTable.isActive, true));
    if (q.status === "inactive") filters.push(eq(indicatorsTable.isActive, false));

    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(indicatorsTable, where);
    const rows = await db
      .select()
      .from(indicatorsTable)
      .where(where)
      .orderBy(desc(indicatorsTable.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);

    res.json({ items: rows.map(mapIndicator), total, page: q.page, pageSize: q.pageSize });
  }),
);

router.post(
  "/indicators",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(CreateIndicatorBody, req, res);
    if (!body) return;
    const [row] = await db.insert(indicatorsTable).values(body).returning();
    await recordAudit({ action: "create", entityType: "indicator", entityId: row.id, user: req.user, newValue: body });
    res.status(201).json(mapIndicator(row));
  }),
);

router.get(
  "/indicators/:id",
  asyncHandler(async (req, res) => {
    const [row] = await db.select().from(indicatorsTable).where(eq(indicatorsTable.id, getParam(req, "id")));
    if (!row) {
      res.status(404).json({ error: "Indicator not found" });
      return;
    }
    res.json(mapIndicator(row));
  }),
);

router.patch(
  "/indicators/:id",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(UpdateIndicatorBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [existing] = await db.select().from(indicatorsTable).where(eq(indicatorsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Indicator not found" });
      return;
    }
    const [row] = await db.update(indicatorsTable).set(body).where(eq(indicatorsTable.id, id)).returning();
    await recordAudit({
      action: "update",
      entityType: "indicator",
      entityId: id,
      user: req.user,
      previousValue: mapIndicator(existing),
      newValue: body,
    });
    res.json(mapIndicator(row));
  }),
);

for (const [suffix, active] of [["activate", true] as const, ["deactivate", false] as const]) {
  router.post(
    `/indicators/:id/${suffix}`,
    requireRole("administrator", "analyst"),
    asyncHandler(async (req, res) => {
      const id = getParam(req, "id");
      const [row] = await db
        .update(indicatorsTable)
        .set({ isActive: active })
        .where(eq(indicatorsTable.id, id))
        .returning();
      if (!row) {
        res.status(404).json({ error: "Indicator not found" });
        return;
      }
      await recordAudit({ action: suffix, entityType: "indicator", entityId: id, user: req.user });
      res.json(mapIndicator(row));
    }),
  );
}

export default router;
