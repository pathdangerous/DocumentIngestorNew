import { Router, type IRouter } from "express";
import { db, searchHistoryTable } from "@workspace/db";
import { RunSearchBody, RunSearchResponse } from "@workspace/api-zod";
import {
  type SearchConfig,
  methodRequiresApiKey,
  getGeography,
} from "@workspace/finder-core";
import { executeSearch, SearchError } from "../lib/search";
import { asyncHandler } from "../lib/http";

const router: IRouter = Router();

router.post(
  "/search",
  asyncHandler(async (req, res) => {
    const parsed = RunSearchBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.message });
      return;
    }
    const body = parsed.data;

    if (methodRequiresApiKey(body.method) && !process.env["SERPAPI_KEY"]) {
      res.status(400).json({
        error:
          "This search method requires a SerpAPI key, which is not configured.",
      });
      return;
    }

    if (!getGeography(body.geography)) {
      res.status(400).json({
        error: `Unsupported geography: ${body.geography}.`,
      });
      return;
    }

    const config: SearchConfig = {
      indicatorLabel: body.indicator,
      searchTerms: body.searchTerms,
      sourceDomain: body.source ?? null,
      fileType: body.fileType ?? null,
      dateFrom: body.dateFrom ?? null,
      dateTo: body.dateTo ?? null,
      maxResults: body.maxResults,
      method: body.method,
      geography: body.geography,
    };

    let execution;
    try {
      execution = await executeSearch(config);
    } catch (err) {
      if (err instanceof SearchError) {
        req.log.warn({ err: err.message }, "Search failed");
        res.status(err.status).json({ error: err.message });
        return;
      }
      throw err;
    }

    const [row] = await db
      .insert(searchHistoryTable)
      .values({
        indicator: body.indicator,
        geography: body.geography,
        searchTerms: body.searchTerms,
        method: body.method,
        source: body.source ?? null,
        fileType: body.fileType ?? null,
        dateFrom: body.dateFrom ?? null,
        dateTo: body.dateTo ?? null,
        maxResults: body.maxResults,
        generatedQuery: execution.generatedQuery,
        resultCount: execution.results.length,
      })
      .returning();

    res.json(
      RunSearchResponse.parse({
        searchId: row.id,
        generatedQuery: execution.generatedQuery,
        method: body.method,
        results: execution.results,
      }),
    );
  }),
);

export default router;
