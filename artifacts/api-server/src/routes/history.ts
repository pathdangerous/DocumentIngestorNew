import { Router, type IRouter, type RequestHandler } from "express";
import { desc } from "drizzle-orm";
import fs from "node:fs/promises";
import { db, searchHistoryTable, downloadHistoryTable } from "@workspace/db";
import { ListSearchHistoryResponse, ListDownloadHistoryResponse } from "@workspace/api-zod";
import { asyncHandler } from "../lib/http";

const router: IRouter = Router();

const legacySearchHistorySelection = {
  id: searchHistoryTable.id,
  indicator: searchHistoryTable.indicator,
  geography: searchHistoryTable.geography,
  searchTerms: searchHistoryTable.searchTerms,
  method: searchHistoryTable.method,
  source: searchHistoryTable.source,
  fileType: searchHistoryTable.fileType,
  dateFrom: searchHistoryTable.dateFrom,
  dateTo: searchHistoryTable.dateTo,
  maxResults: searchHistoryTable.maxResults,
  generatedQuery: searchHistoryTable.generatedQuery,
  resultCount: searchHistoryTable.resultCount,
  createdAt: searchHistoryTable.createdAt,
};

function withBatchHistoryDefaults(
  rows: Array<Record<string, unknown>>,
) {
  return rows.map((row) => ({
    batchId: null,
    indicatorId: null,
    selectedIndicators: null,
    selectAllUsed: false,
    context: null,
    customContext: null,
    generatedQueries: null,
    totalRequests: 1,
    completedRequests: 1,
    failedRequests: 0,
    status: "completed",
    error: null,
    ...row,
  }));
}

const listSearchesHandler: RequestHandler = asyncHandler(async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(searchHistoryTable)
      .orderBy(desc(searchHistoryTable.createdAt))
      .limit(100);
    res.json(ListSearchHistoryResponse.parse(withBatchHistoryDefaults(rows)));
    return;
  } catch (err) {
    req.log.warn(
      { err },
      "Full search history read failed; trying legacy-compatible columns",
    );
  }

  try {
    const rows = await db
      .select(legacySearchHistorySelection)
      .from(searchHistoryTable)
      .orderBy(desc(searchHistoryTable.createdAt))
      .limit(100);
    res.json(ListSearchHistoryResponse.parse(withBatchHistoryDefaults(rows)));
  } catch (err) {
    req.log.error({ err }, "Search history read failed");
    res.json([]);
  }
});

router.get("/history/searches", listSearchesHandler);
router.get("/searches", listSearchesHandler);

router.post("/searches", (req, res) => {
  req.log?.warn(
    "Ignoring deprecated POST /api/searches; search endpoints persist history server-side",
  );
  res.status(202).json({ status: "ignored" });
});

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
