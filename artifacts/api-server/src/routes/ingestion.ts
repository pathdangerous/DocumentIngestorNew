import { Router, type IRouter } from "express";
import { desc, eq, and, type SQL } from "drizzle-orm";
import { db, ingestionRunsTable, runLogsTable } from "@workspace/db";
import { ListIngestionRunsQueryParams, StartIngestionRunBody } from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody, parseQuery, getParam } from "../lib/http";
import { mapRun } from "../lib/mappers";
import { recordAudit } from "../lib/audit";
import { executeRun } from "../lib/ingestion";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/ingestion-runs",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListIngestionRunsQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.status) filters.push(eq(ingestionRunsTable.status, q.status));
    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(ingestionRunsTable, where);
    const rows = await db
      .select()
      .from(ingestionRunsTable)
      .where(where)
      .orderBy(desc(ingestionRunsTable.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    res.json({ items: rows.map(mapRun), total, page: q.page, pageSize: q.pageSize });
  }),
);

router.post(
  "/ingestion-runs",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(StartIngestionRunBody, req, res);
    if (!body) return;
    const [run] = await db
      .insert(ingestionRunsTable)
      .values({
        scope: body.scope,
        queryId: body.queryId ?? null,
        indicatorId: body.indicatorId ?? null,
        startedBy: req.user?.username ?? "system",
        status: "queued",
      })
      .returning();
    await recordAudit({ action: "start_run", entityType: "ingestion_run", entityId: run.id, user: req.user, newValue: body });

    // Execute synchronously so the pipeline fully completes before returning.
    await executeRun(run.id);
    const [final] = await db.select().from(ingestionRunsTable).where(eq(ingestionRunsTable.id, run.id));
    res.status(201).json(mapRun(final));
  }),
);

router.get(
  "/ingestion-runs/:id",
  asyncHandler(async (req, res) => {
    const [row] = await db.select().from(ingestionRunsTable).where(eq(ingestionRunsTable.id, getParam(req, "id")));
    if (!row) {
      res.status(404).json({ error: "Run not found" });
      return;
    }
    res.json(mapRun(row));
  }),
);

router.get(
  "/ingestion-runs/:id/logs",
  asyncHandler(async (req, res) => {
    const logs = await db
      .select()
      .from(runLogsTable)
      .where(eq(runLogsTable.runId, getParam(req, "id")))
      .orderBy(runLogsTable.timestamp);
    res.json({
      items: logs.map((l) => ({
        id: l.id,
        level: l.level,
        message: l.message,
        detail: l.detail ?? null,
        timestamp: l.timestamp.toISOString(),
      })),
    });
  }),
);

router.post(
  "/ingestion-runs/:id/retry",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [existing] = await db.select().from(ingestionRunsTable).where(eq(ingestionRunsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Run not found" });
      return;
    }
    const [run] = await db
      .insert(ingestionRunsTable)
      .values({
        scope: existing.scope,
        queryId: existing.queryId,
        indicatorId: existing.indicatorId,
        startedBy: req.user?.username ?? "system",
        status: "queued",
      })
      .returning();
    await recordAudit({ action: "retry_run", entityType: "ingestion_run", entityId: run.id, user: req.user });
    await executeRun(run.id);
    const [final] = await db.select().from(ingestionRunsTable).where(eq(ingestionRunsTable.id, run.id));
    res.status(201).json(mapRun(final));
  }),
);

router.post(
  "/ingestion-runs/:id/cancel",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db
      .update(ingestionRunsTable)
      .set({ status: "cancelled", endedAt: new Date() })
      .where(eq(ingestionRunsTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Run not found" });
      return;
    }
    await recordAudit({ action: "cancel_run", entityType: "ingestion_run", entityId: id, user: req.user });
    res.json(mapRun(row));
  }),
);

export default router;
