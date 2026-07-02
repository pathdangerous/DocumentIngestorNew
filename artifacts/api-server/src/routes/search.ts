import { randomUUID } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import { db, searchHistoryTable } from "@workspace/db";
import { RunBatchSearchResponse } from "@workspace/api-zod";
import {
  type FileType,
  type SearchConfig,
  type SearchMethod,
  type SearchResultItem,
  buildSearchQuery,
  getGeography,
  getIndicator,
  methodRequiresApiKey,
  normalizeDomain,
  uniqueContextValues,
} from "@workspace/finder-core";
import { executeSearch, SearchError } from "../lib/search";
import { asyncHandler } from "../lib/http";
import { logger } from "../lib/logger";

const DEFAULT_BATCH_CONCURRENCY = 3;
const MAX_BATCH_CONCURRENCY = Math.max(
  1,
  Number(process.env["SEARCH_BATCH_CONCURRENCY"] ?? DEFAULT_BATCH_CONCURRENCY),
);

type SearchExecutor = typeof executeSearch;

type SearchRouteDeps = {
  database: typeof db;
  executeSearch: SearchExecutor;
  logRegisteredRoutes: boolean;
};

const methodSchema = z
  .enum(["google_file_serpapi", "serpapi_files", "google_news_rss", "serpapi_news"])
  .transform((value): SearchMethod =>
    value === "google_file_serpapi" ? "serpapi_files" : value,
  );

const fileTypeSchema = z
  .union([z.enum(["any", "pdf", "xlsx", "csv", "docx"]), z.null()])
  .optional()
  .transform((value): FileType | null => {
    return !value || value === "any" ? null : value;
  });

const optionalTextSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const normalized = typeof value === "string" ? value.trim() : "";
    return normalized ? normalized : null;
  });

const geographySchema = z
  .string()
  .min(1)
  .default("us")
  .transform((value) => value.toLowerCase());

const legacySearchSchema = z.object({
  indicator: z.string().min(1),
  geography: geographySchema,
  searchTerms: z.string().min(1),
  method: methodSchema,
  source: optionalTextSchema.transform((value) => {
    if (!value || value.toLowerCase() === "any") return null;
    return normalizeDomain(value);
  }),
  fileType: fileTypeSchema,
  dateFrom: optionalTextSchema,
  dateTo: optionalTextSchema,
  maxResults: z.coerce.number().int().min(1).max(50),
});

const batchSearchSchema = z.object({
  batchId: z.string().uuid().nullish(),
  indicatorIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one indicator"),
  batchTotal: z.coerce.number().int().positive().nullish(),
  geography: geographySchema,
  source: optionalTextSchema.transform((value) => {
    if (!value || value.toLowerCase() === "any") return null;
    return normalizeDomain(value);
  }),
  fileType: fileTypeSchema,
  method: methodSchema,
  dateFrom: optionalTextSchema,
  dateTo: optionalTextSchema,
  context: z.array(z.string()).default([]),
  customContext: z.array(z.string()).default([]),
  maxResultsPerIndicator: z.coerce.number().int().min(1).max(50).default(10),
  selectAllUsed: z.boolean().default(false),
});

type BatchSearchBody = z.infer<typeof batchSearchSchema>;

type IndicatorOutcome = {
  indicatorId: string;
  indicatorName: string;
  query: string;
  status: "completed" | "failed";
  error: string | null;
  results: SearchResultItem[];
};

function devLog(req: Request, message: string, data: Record<string, unknown>): void {
  if (process.env.NODE_ENV !== "production") {
    req.log?.info(data, message);
  }
}

function requestFieldNames(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.keys(value as Record<string, unknown>);
}

function zodDetails(error: z.ZodError): z.ZodIssue[] {
  return error.issues;
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;

  async function worker(): Promise<void> {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index] as T, index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return results;
}

function validateRuntimeConfig(
  res: Response,
  method: SearchMethod,
  geography: string,
): boolean {
  if (methodRequiresApiKey(method) && !process.env["SERPAPI_KEY"]) {
    res.status(400).json({
      error:
        "This search method requires a SerpAPI key, which is not configured.",
    });
    return false;
  }

  if (!getGeography(geography)) {
    res.status(400).json({ error: `Unsupported geography: ${geography}.` });
    return false;
  }

  return true;
}

export function createSearchRouter(
  deps: Partial<SearchRouteDeps> = {},
): IRouter {
const router: IRouter = Router();
const database = deps.database ?? db;
const searchExecutor = deps.executeSearch ?? executeSearch;

if (
  deps.logRegisteredRoutes ??
  (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test")
) {
  logger.info("[routes] POST /api/search/batch registered");
}

router.post(
  "/search",
  asyncHandler(async (req, res) => {
    devLog(req, "Legacy search request", {
      endpoint: "/api/search",
      fieldNames: requestFieldNames(req.body),
    });

    const parsed = legacySearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        error: "Invalid search request",
        details: zodDetails(parsed.error),
      });
      return;
    }

    const body = parsed.data;
    if (!validateRuntimeConfig(res, body.method, body.geography)) return;

    const config: SearchConfig = {
      indicatorId: "legacy",
      indicatorLabel: body.indicator,
      indicatorTerms: [],
      rawSearchTerms: body.searchTerms,
      context: [],
      customContext: [],
      sourceDomain: body.source,
      fileType: body.fileType,
      dateFrom: body.dateFrom,
      dateTo: body.dateTo,
      maxResults: body.maxResults,
      method: body.method,
      geography: body.geography,
    };

    let execution;
    try {
      execution = await searchExecutor(config);
    } catch (err) {
      if (err instanceof SearchError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      throw err;
    }

    let searchId: string = randomUUID();
    try {
      const [row] = await database
        .insert(searchHistoryTable)
        .values({
          indicatorId: null,
          indicator: body.indicator,
          geography: body.geography,
          searchTerms: body.searchTerms,
          method: body.method,
          source: body.source,
          fileType: body.fileType,
          dateFrom: body.dateFrom,
          dateTo: body.dateTo,
          maxResults: body.maxResults,
          generatedQuery: execution.generatedQuery,
          resultCount: execution.results.length,
        })
        .returning();
      searchId = row.id;
    } catch (err) {
      req.log.error({ err }, "Legacy search history save failed");
    }

    res.json({
      searchId,
      generatedQuery: execution.generatedQuery,
      method: body.method,
      results: execution.results,
    });
  }),
);

router.post(
  "/search/batch",
  asyncHandler(async (req, res) => {
    devLog(req, "Batch endpoint entry", {
      endpoint: "/api/search/batch",
      fieldNames: requestFieldNames(req.body),
    });

    devLog(req, "Before batch validation", {
      endpoint: "/api/search/batch",
      method: typeof req.body === "object" && req.body ? (req.body as { method?: unknown }).method : undefined,
    });

    const parsed = batchSearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        error: "Invalid batch search request",
        details: zodDetails(parsed.error),
      });
      return;
    }

    const body: BatchSearchBody = parsed.data;
    if (!validateRuntimeConfig(res, body.method, body.geography)) return;

    const batchId = body.batchId ?? randomUUID();
    const context = uniqueContextValues(body.context);
    const customContext = uniqueContextValues(body.customContext);
    const totalRequests = body.batchTotal ?? body.indicatorIds.length;

    const buildConfig = (indicatorId: string): SearchConfig | null => {
      devLog(req, "Before indicator lookup", {
        endpoint: "/api/search/batch",
        indicatorId,
      });

      const indicator = getIndicator(indicatorId);
      if (!indicator) return null;

      return {
        indicatorId: indicator.value,
        indicatorLabel: indicator.name,
        indicatorTerms: indicator.searchTerms,
        context,
        customContext,
        sourceDomain: body.source,
        fileType: body.fileType,
        dateFrom: body.dateFrom,
        dateTo: body.dateTo,
        maxResults: body.maxResultsPerIndicator,
        method: body.method,
        geography: body.geography,
      };
    };

    const outcomes = await mapWithConcurrency(
      body.indicatorIds,
      MAX_BATCH_CONCURRENCY,
      async (indicatorId): Promise<IndicatorOutcome> => {
        const config = buildConfig(indicatorId);
        if (!config) {
          return {
            indicatorId,
            indicatorName: indicatorId,
            query: "",
            status: "failed",
            error: "Indicator configuration not found",
            results: [],
          };
        }

        const query = buildSearchQuery(config);
        devLog(req, "Before provider executor", {
          endpoint: "/api/search/batch",
          indicatorId,
          method: body.method,
        });

        try {
          const execution = await searchExecutor(config);
          devLog(req, "Indicator search completed", {
            endpoint: "/api/search/batch",
            indicatorId,
            resultCount: execution.results.length,
          });
          return {
            indicatorId: config.indicatorId,
            indicatorName: config.indicatorLabel,
            query: execution.generatedQuery,
            status: "completed",
            error: null,
            results: execution.results,
          };
        } catch (err) {
          if (err instanceof SearchError) {
            req.log.warn(
              { err: err.message, indicatorId },
              "Indicator search failed",
            );
            return {
              indicatorId: config.indicatorId,
              indicatorName: config.indicatorLabel,
              query,
              status: "failed",
              error: err.message,
              results: [],
            };
          }
          throw err;
        }
      },
    );

    const completed = outcomes.filter((r) => r.status === "completed").length;
    const failed = outcomes.filter((r) => r.status === "failed").length;
    const totalResults = outcomes.reduce((sum, r) => sum + r.results.length, 0);
    const batchStatus =
      failed === 0
        ? "completed"
        : completed === 0
          ? "failed"
          : "partially_completed";
    const generatedQueries = Object.fromEntries(
      outcomes.map((outcome) => [outcome.indicatorId, outcome.query]),
    );

    devLog(req, "Search-history save", {
      endpoint: "/api/search/batch",
      batchId,
      totalRequests,
      completed,
      failed,
      totalResults,
      status: batchStatus,
    });

    try {
      await database.insert(searchHistoryTable).values({
        batchId,
        indicatorId: null,
        indicator:
          outcomes.length === 1
            ? outcomes[0]?.indicatorName ?? "Batch search"
            : `${outcomes.length} indicator batch`,
        geography: body.geography,
        searchTerms: outcomes.map((outcome) => outcome.indicatorName).join(", "),
        method: body.method,
        source: body.source,
        fileType: body.fileType,
        dateFrom: body.dateFrom,
        dateTo: body.dateTo,
        maxResults: body.maxResultsPerIndicator,
        generatedQuery: outcomes[0]?.query ?? "Batch search",
        selectedIndicators: body.indicatorIds,
        selectAllUsed: body.selectAllUsed,
        context,
        customContext,
        generatedQueries,
        totalRequests,
        completedRequests: completed,
        failedRequests: failed,
        status: batchStatus,
        error: failed === outcomes.length ? "All indicator searches failed" : null,
        resultCount: totalResults,
      });
    } catch (err) {
      req.log.error({ err, batchId }, "Batch search history save failed");
    }

    res.json(
      RunBatchSearchResponse.parse({
        batchId,
        status: batchStatus,
        summary: {
          totalIndicators: outcomes.length,
          completed,
          failed,
          totalResults,
          estimatedCredits: methodRequiresApiKey(body.method)
            ? outcomes.length
            : 0,
        },
        indicatorResults: outcomes,
      }),
    );
  }),
);

return router;
}

const router = createSearchRouter();

export default router;
