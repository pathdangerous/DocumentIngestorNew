import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import request from "supertest";
import type { SearchConfig, SearchResultItem } from "@workspace/finder-core";

process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:1/test";
process.env.NODE_ENV = "test";

const { createSearchRouter } = await import("../src/routes/search");

function createFakeDatabase() {
  return {
    insert() {
      return {
        values() {
          return Promise.resolve([]);
        },
      };
    },
  };
}

test("POST /api/search/batch is registered and builds per-indicator executor config", async () => {
  let receivedConfig: SearchConfig | null = null;

  const app = express();
  app.use(express.json());
  app.use(
    "/api",
    createSearchRouter({
      database: createFakeDatabase() as never,
      logRegisteredRoutes: false,
      executeSearch: async (config) => {
        receivedConfig = config;
        return {
          generatedQuery: config.rawSearchTerms ?? config.indicatorTerms.join(" OR "),
          results: [] satisfies SearchResultItem[],
        };
      },
    }),
  );

  const response = await request(app)
    .post("/api/search/batch")
    .send({
      batchId: "85b44ba7-d275-4c3d-ba2d-120a304a545e",
      indicatorIds: ["US_GDP"],
      selectAllUsed: false,
      batchTotal: 1,
      context: ["Nowcast", "Near term"],
      customContext: [],
      dateFrom: "2026-06-30",
      dateTo: "2026-07-02",
      fileType: null,
      geography: "us",
      maxResultsPerIndicator: 10,
      method: "google_news_rss",
      source: null,
    });

  assert.notEqual(response.status, 404);
  assert.equal(response.status, 200);
  assert.equal(receivedConfig?.indicatorLabel, "Gross Domestic Product");
  assert.match(receivedConfig?.indicatorTerms.join(" ") ?? "", /GDP/);
  assert.equal(receivedConfig?.maxResults, 10);
  assert.equal(response.body.summary.totalIndicators, 1);
  assert.equal(response.body.indicatorResults[0].status, "completed");
});
