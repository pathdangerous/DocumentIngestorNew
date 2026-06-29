import { Router, type IRouter } from "express";
import { desc, eq, and, type SQL } from "drizzle-orm";
import {
  db,
  exceptionsTable,
  exceptionCommentsTable,
  indicatorsTable,
  sourcesTable,
  type ExceptionRow,
} from "@workspace/db";
import {
  ListExceptionsQueryParams,
  AssignExceptionBody,
  CommentExceptionBody,
  TransitionExceptionBody,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody, parseQuery, getParam } from "../lib/http";
import { mapException } from "../lib/mappers";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();
router.use(requireAuth);

async function names(row: ExceptionRow) {
  let indicatorName: string | null = null;
  let sourceName: string | null = null;
  if (row.indicatorId) {
    const [i] = await db.select({ name: indicatorsTable.name }).from(indicatorsTable).where(eq(indicatorsTable.id, row.indicatorId));
    indicatorName = i?.name ?? null;
  }
  if (row.sourceId) {
    const [s] = await db.select({ name: sourcesTable.name }).from(sourcesTable).where(eq(sourcesTable.id, row.sourceId));
    sourceName = s?.name ?? null;
  }
  return { indicatorName, sourceName };
}

async function detail(id: string) {
  const [row] = await db.select().from(exceptionsTable).where(eq(exceptionsTable.id, id));
  if (!row) return null;
  const { indicatorName, sourceName } = await names(row);
  const comments = await db
    .select()
    .from(exceptionCommentsTable)
    .where(eq(exceptionCommentsTable.exceptionId, id))
    .orderBy(exceptionCommentsTable.timestamp);
  return {
    ...mapException(row, indicatorName, sourceName),
    technicalDetails: row.technicalDetails ?? null,
    contentId: row.contentId ?? null,
    runId: row.runId ?? null,
    resolutionNotes: row.resolutionNotes ?? null,
    comments: comments.map((c) => ({
      id: c.id,
      author: c.author,
      body: c.body,
      timestamp: c.timestamp.toISOString(),
    })),
  };
}

router.get(
  "/exceptions",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListExceptionsQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.status) filters.push(eq(exceptionsTable.status, q.status));
    if (q.category) filters.push(eq(exceptionsTable.category, q.category));
    if (q.severity) filters.push(eq(exceptionsTable.severity, q.severity));
    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(exceptionsTable, where);
    const rows = await db
      .select()
      .from(exceptionsTable)
      .where(where)
      .orderBy(desc(exceptionsTable.createdAt))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    const items = await Promise.all(
      rows.map(async (r) => {
        const { indicatorName, sourceName } = await names(r);
        return mapException(r, indicatorName, sourceName);
      }),
    );
    res.json({ items, total, page: q.page, pageSize: q.pageSize });
  }),
);

router.get(
  "/exceptions/:id",
  asyncHandler(async (req, res) => {
    const d = await detail(getParam(req, "id"));
    if (!d) {
      res.status(404).json({ error: "Exception not found" });
      return;
    }
    res.json(d);
  }),
);

router.post(
  "/exceptions/:id/assign",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(AssignExceptionBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [row] = await db
      .update(exceptionsTable)
      .set({ assignedTo: body.assignee })
      .where(eq(exceptionsTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Exception not found" });
      return;
    }
    await recordAudit({ action: "assign", entityType: "exception", entityId: id, user: req.user, newValue: body });
    res.json(await detail(id));
  }),
);

router.post(
  "/exceptions/:id/comment",
  asyncHandler(async (req, res) => {
    const body = parseBody(CommentExceptionBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [row] = await db.select().from(exceptionsTable).where(eq(exceptionsTable.id, id));
    if (!row) {
      res.status(404).json({ error: "Exception not found" });
      return;
    }
    await db.insert(exceptionCommentsTable).values({
      exceptionId: id,
      author: req.user?.username ?? "system",
      body: body.body,
    });
    await recordAudit({ action: "comment", entityType: "exception", entityId: id, user: req.user });
    res.json(await detail(id));
  }),
);

router.post(
  "/exceptions/:id/transition",
  requireRole("administrator", "analyst"),
  asyncHandler(async (req, res) => {
    const body = parseBody(TransitionExceptionBody, req, res);
    if (!body) return;
    const id = getParam(req, "id");
    const [existing] = await db.select().from(exceptionsTable).where(eq(exceptionsTable.id, id));
    if (!existing) {
      res.status(404).json({ error: "Exception not found" });
      return;
    }
    const actionToStatus: Record<string, string> = {
      retry: "retrying",
      resolve: "resolved",
      ignore: "ignored",
      reopen: "open",
      investigate: "investigating",
    };
    const status = actionToStatus[body.action];
    await db
      .update(exceptionsTable)
      .set({
        status,
        retryCount: body.action === "retry" ? existing.retryCount + 1 : existing.retryCount,
        resolutionNotes: body.note ?? existing.resolutionNotes,
      })
      .where(eq(exceptionsTable.id, id));
    if (body.note) {
      await db.insert(exceptionCommentsTable).values({
        exceptionId: id,
        author: req.user?.username ?? "system",
        body: `[${body.action}] ${body.note}`,
      });
    }
    await recordAudit({ action: `exception_${body.action}`, entityType: "exception", entityId: id, user: req.user, newValue: body });
    res.json(await detail(id));
  }),
);

export default router;
