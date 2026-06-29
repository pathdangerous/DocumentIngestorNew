import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, settingsTable } from "@workspace/db";
import { HealthCheckResponse } from "@workspace/api-zod";
import { asyncHandler } from "../lib/http";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get(
  "/health",
  asyncHandler(async (_req, res) => {
    let database = "ok";
    try {
      await db.execute(sql`select 1`);
    } catch {
      database = "error";
    }
    const [settings] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
    res.json({
      status: database === "ok" ? "ok" : "degraded",
      database,
      mode: settings?.mode ?? "demo",
      version: "1.0.0",
      integrations: [
        { name: "Google News RSS", configured: true, status: "available" },
        {
          name: "SerpAPI",
          configured: Boolean(process.env["SERPAPI_KEY"]),
          status: process.env["SERPAPI_KEY"] ? "available" : "not_configured",
        },
      ],
    });
  }),
);

export default router;
