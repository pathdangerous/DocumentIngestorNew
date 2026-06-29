import { Router, type IRouter } from "express";
import { desc } from "drizzle-orm";
import fs from "node:fs/promises";
import { db, searchHistoryTable, downloadHistoryTable } from "@workspace/db";
import { ListSearchHistoryResponse, ListDownloadHistoryResponse } from "@workspace/api-zod";
import { asyncHandler } from "../lib/http";

const router: IRouter = Router();

router.get(
  "/history/searches",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(searchHistoryTable)
      .orderBy(desc(searchHistoryTable.createdAt))
      .limit(100);
    res.json(ListSearchHistoryResponse.parse(rows));
  }),
);

router.get(
  "/history/downloads",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(downloadHistoryTable)
      .orderBy(desc(downloadHistoryTable.createdAt))
      .limit(100);
    res.json(ListDownloadHistoryResponse.parse(rows));
  }),
);

router.delete(
  "/history",
  asyncHandler(async (req, res) => {
    const downloads = await db.select().from(downloadHistoryTable);
    await Promise.all(
      downloads.map(async (d: { storedPath: string }) => {
        try {
          await fs.unlink(d.storedPath);
        } catch {
          /* file already gone — ignore */
        }
      }),
    );
    await db.delete(downloadHistoryTable);
    await db.delete(searchHistoryTable);
    req.log.info("Cleared search and download history");
    res.sendStatus(204);
  }),
);

export default router;
