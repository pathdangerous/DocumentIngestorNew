import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, settingsTable } from "@workspace/db";
import { UpdateSettingsBody } from "@workspace/api-zod";
import { requireAuth, requireRole } from "../lib/auth";
import { asyncHandler, parseBody } from "../lib/http";
import { mapSettings } from "../lib/mappers";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();
router.use(requireAuth);

async function ensureSettings() {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
  if (row) return row;
  const [created] = await db.insert(settingsTable).values({ id: 1 }).returning();
  return created;
}

router.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const row = await ensureSettings();
    res.json(mapSettings(row));
  }),
);

router.patch(
  "/settings",
  requireRole("administrator"),
  asyncHandler(async (req, res) => {
    const body = parseBody(UpdateSettingsBody, req, res);
    if (!body) return;
    const existing = await ensureSettings();
    const [row] = await db.update(settingsTable).set(body).where(eq(settingsTable.id, 1)).returning();
    await recordAudit({
      action: "update",
      entityType: "settings",
      entityId: "1",
      user: req.user,
      previousValue: mapSettings(existing),
      newValue: body,
    });
    res.json(mapSettings(row));
  }),
);

router.post(
  "/settings/mode",
  requireRole("administrator"),
  asyncHandler(async (req, res) => {
    const mode = (req.body as { mode?: string })?.mode;
    if (mode !== "demo" && mode !== "live") {
      res.status(422).json({ error: "mode must be 'demo' or 'live'" });
      return;
    }
    await ensureSettings();
    const [row] = await db.update(settingsTable).set({ mode }).where(eq(settingsTable.id, 1)).returning();
    await recordAudit({ action: "set_mode", entityType: "settings", entityId: "1", user: req.user, newValue: { mode } });
    res.json(mapSettings(row));
  }),
);

router.get(
  "/settings/integrations",
  asyncHandler(async (_req, res) => {
    const row = await ensureSettings();
    res.json({
      items: [
        {
          name: "Google News RSS",
          configured: true,
          status: "available",
          detail: "Public RSS feed — no API key required. Used for Channel B live discovery.",
        },
        {
          name: "SerpAPI",
          configured: Boolean(process.env["SERPAPI_KEY"]),
          status: process.env["SERPAPI_KEY"] ? "available" : "not_configured",
          detail: process.env["SERPAPI_KEY"]
            ? "Optional fallback search provider configured."
            : "Optional. Add SERPAPI_KEY to enable richer Channel B fallback search.",
        },
        {
          name: "Operating mode",
          configured: true,
          status: row.mode === "live" ? "live" : "demo",
          detail: row.mode === "live"
            ? "Live mode — real Google News RSS discovery is active."
            : "Demo mode — deterministic fixtures power the pipeline with zero external calls.",
        },
      ],
    });
  }),
);

export default router;
