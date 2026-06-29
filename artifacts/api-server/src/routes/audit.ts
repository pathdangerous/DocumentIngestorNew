import { Router, type IRouter } from "express";
import { desc, eq, and, or, ilike, type SQL } from "drizzle-orm";
import { db, auditLogsTable } from "@workspace/db";
import { ListAuditLogsQueryParams } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { asyncHandler, parseQuery } from "../lib/http";
import { mapAudit } from "../lib/mappers";

const router: IRouter = Router();
router.use(requireAuth);

router.get(
  "/audit",
  asyncHandler(async (req, res) => {
    const q = parseQuery(ListAuditLogsQueryParams, req, res);
    if (!q) return;
    const filters: SQL[] = [];
    if (q.search) {
      const cond = or(
        ilike(auditLogsTable.action, `%${q.search}%`),
        ilike(auditLogsTable.entityType, `%${q.search}%`),
        ilike(auditLogsTable.userName, `%${q.search}%`),
      );
      if (cond) filters.push(cond);
    }
    if (q.action) filters.push(eq(auditLogsTable.action, q.action));
    if (q.entityType) filters.push(eq(auditLogsTable.entityType, q.entityType));
    if (q.userId) filters.push(eq(auditLogsTable.userId, q.userId));
    const where = filters.length ? and(...filters) : undefined;
    const total = await db.$count(auditLogsTable, where);
    const rows = await db
      .select()
      .from(auditLogsTable)
      .where(where)
      .orderBy(desc(auditLogsTable.timestamp))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    res.json({ items: rows.map(mapAudit), total, page: q.page, pageSize: q.pageSize });
  }),
);

export default router;
