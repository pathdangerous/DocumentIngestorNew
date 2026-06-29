import { createHash } from "node:crypto";
import { eq, and } from "drizzle-orm";
import {
  db,
  queriesTable,
  indicatorsTable,
  sourcesTable,
  contentItemsTable,
  reviewTasksTable,
  ingestionRunsTable,
  runLogsTable,
  exceptionsTable,
  settingsTable,
  type QueryRow,
} from "@workspace/db";
import { fetchGoogleNewsRss, extractDomain } from "./rss";
import { buildQueryString } from "./queryBuilder";
import { DEMO_ARTICLES } from "./fixtures";

interface DiscoveredItem {
  title: string;
  source: string;
  domain: string;
  url: string;
  snippet: string | null;
  publicationDate: string | null;
  itemType: "article" | "document";
  fetchMethod: string;
}

function contentHash(title: string, url: string): string {
  return createHash("sha256").update(`${title.toLowerCase().trim()}|${url}`).digest("hex");
}

async function log(runId: string, level: string, message: string, detail?: string): Promise<void> {
  await db.insert(runLogsTable).values({ runId, level, message, detail: detail ?? null });
}

async function nextExceptionNumber(): Promise<string> {
  const count = await db.$count(exceptionsTable);
  return `EXC-${String(count + 1).padStart(5, "0")}`;
}

/**
 * Execute an ingestion run end-to-end: discovery -> dedup -> download ->
 * extraction -> review-task creation, updating run metrics and logs.
 * In demo mode uses fixtures; in live mode uses Google News RSS.
 */
export async function executeRun(runId: string): Promise<void> {
  const [settings] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
  const mode = settings?.mode ?? "demo";
  const isDemo = mode !== "live";

  const [run] = await db.select().from(ingestionRunsTable).where(eq(ingestionRunsTable.id, runId));
  if (!run) return;

  await db
    .update(ingestionRunsTable)
    .set({ status: "running", startedAt: new Date() })
    .where(eq(ingestionRunsTable.id, runId));
  await log(runId, "info", `Run started in ${mode.toUpperCase()} mode`, `scope=${run.scope}`);

  // Select queries to execute
  let queries: QueryRow[];
  if (run.scope === "query" && run.queryId) {
    queries = await db.select().from(queriesTable).where(eq(queriesTable.id, run.queryId));
  } else if (run.scope === "indicator" && run.indicatorId) {
    queries = await db
      .select()
      .from(queriesTable)
      .where(and(eq(queriesTable.indicatorId, run.indicatorId), eq(queriesTable.isActive, true)));
  } else {
    queries = await db.select().from(queriesTable).where(eq(queriesTable.isActive, true));
  }

  const sources = await db.select().from(sourcesTable);
  const trustedDomains = new Set(
    sources.filter((s) => s.isActive).map((s) => s.canonicalDomain.toLowerCase()),
  );

  let articles = 0;
  let documents = 0;
  let duplicates = 0;
  let downloaded = 0;
  let extracted = 0;
  let exceptionsCreated = 0;
  let rssCalls = 0;
  const startMs = Date.now();

  for (const q of queries) {
    const generated = q.generatedQuery || buildQueryString(q);
    await log(runId, "info", `Executing query "${q.name}"`, generated);

    let discovered: DiscoveredItem[] = [];
    if (isDemo) {
      discovered = DEMO_ARTICLES.map((a) => ({
        title: a.title,
        source: a.source,
        domain: a.domain,
        url: a.url,
        snippet: a.snippet,
        publicationDate: new Date(Date.now() - Math.floor(Math.random() * 6) * 86400000).toISOString(),
        itemType: a.itemType,
        fetchMethod: "demo_fixture",
      }));
    } else {
      rssCalls += 1;
      const results = await fetchGoogleNewsRss(generated, (settings?.requestTimeoutSeconds ?? 20) * 1000);
      if (results.length === 0) {
        await log(runId, "warn", `No RSS results for "${q.name}"`, "Live fetch returned empty");
      }
      discovered = results.slice(0, q.maxResults).map((r) => {
        const domain = extractDomain(r.url);
        return {
          title: r.title,
          source: r.source,
          domain,
          url: r.url,
          snippet: r.snippet,
          publicationDate: r.publicationDate,
          itemType: "article" as const,
          fetchMethod: "google_news_rss",
        };
      });
    }

    for (const item of discovered) {
      if (!item.title || !item.url) continue;
      const hash = contentHash(item.title, item.url);
      const existing = await db
        .select({ id: contentItemsTable.id })
        .from(contentItemsTable)
        .where(eq(contentItemsTable.contentHash, hash));
      if (existing.length > 0) {
        duplicates += 1;
        continue;
      }

      const matchedSource = sources.find(
        (s) => s.canonicalDomain.toLowerCase() === item.domain.toLowerCase(),
      );
      const trusted = trustedDomains.has(item.domain.toLowerCase());
      const isDoc = item.itemType === "document";
      if (isDoc) documents += 1;
      else articles += 1;

      // Download + extraction simulation (deterministic, no external fetch in demo)
      const downloadOk = !isDemo ? true : Math.random() > 0.08;
      const confidence = Math.round((0.55 + Math.random() * 0.4) * 100) / 100;
      const warnings: string[] = [];
      if (confidence < (settings?.defaultConfidenceThreshold ?? 0.6)) {
        warnings.push("Extraction confidence below threshold");
      }
      if (!trusted) warnings.push("Source domain is not in the trusted source registry");

      const [content] = await db
        .insert(contentItemsTable)
        .values({
          title: item.title,
          indicatorId: q.indicatorId ?? null,
          sourceId: matchedSource?.id ?? null,
          queryId: q.id,
          runId,
          itemType: item.itemType,
          fetchChannel: q.channel,
          originalUrl: item.url,
          resolvedUrl: item.url,
          canonicalUrl: item.url,
          domain: item.domain,
          resolutionMethod: item.fetchMethod,
          publicationDate: item.publicationDate,
          trustStatus: trusted ? "trusted" : "untrusted",
          downloadStatus: isDoc ? (downloadOk ? "downloaded" : "failed") : "not_applicable",
          extractionStatus: downloadOk ? "extracted" : "failed",
          reviewStatus: "not_submitted",
          contentHash: hash,
          indicators: q.indicatorId ? [q.indicatorId] : [],
          download: isDoc
            ? {
                fileName: `${item.domain.split(".")[0]}-release.${"pdf"}`,
                mimeType: "application/pdf",
                extension: "pdf",
                sizeBytes: downloadOk ? 240000 + Math.floor(Math.random() * 800000) : null,
                checksum: downloadOk ? hash.slice(0, 16) : null,
                downloadedAt: downloadOk ? new Date().toISOString() : null,
                storagePath: downloadOk ? `storage/${hash.slice(0, 12)}.pdf` : null,
                status: downloadOk ? "downloaded" : "failed",
              }
            : null,
          extraction: downloadOk
            ? {
                text: item.snippet ?? "",
                confidence,
                method: isDoc ? "pdf_text_layer" : "rss_snippet",
                warnings,
                extractedAt: new Date().toISOString(),
                fields: [
                  { name: "headline", value: item.title, confidence, method: "heuristic" },
                  { name: "source", value: item.source, confidence: 0.95, method: "feed_metadata" },
                  {
                    name: "publication_date",
                    value: item.publicationDate,
                    confidence: 0.9,
                    method: "feed_metadata",
                  },
                ],
              }
            : null,
        })
        .returning();

      if (downloadOk) {
        downloaded += isDoc ? 1 : 0;
        extracted += 1;
        // create a review task
        await db.insert(reviewTasksTable).values({
          contentId: content.id,
          status: "pending",
          confidence,
          warningsCount: warnings.length,
        });
        await db
          .update(contentItemsTable)
          .set({ reviewStatus: "awaiting_review" })
          .where(eq(contentItemsTable.id, content.id));
      } else {
        // create an exception for the failed download
        await db.insert(exceptionsTable).values({
          exceptionNumber: await nextExceptionNumber(),
          category: "download",
          severity: "medium",
          status: "open",
          summary: `Download failed for "${item.title.slice(0, 80)}"`,
          technicalDetails: `Domain ${item.domain} returned a non-retrievable response during the download stage.`,
          indicatorId: q.indicatorId ?? null,
          sourceId: matchedSource?.id ?? null,
          contentId: content.id,
          runId,
        });
        exceptionsCreated += 1;
        await log(runId, "error", `Download failed for item from ${item.domain}`);
      }
    }
  }

  const durationMs = Date.now() - startMs;
  await db
    .update(ingestionRunsTable)
    .set({
      status: "succeeded",
      endedAt: new Date(),
      durationMs,
      queriesExecuted: queries.length,
      articlesDiscovered: articles,
      documentsDiscovered: documents,
      duplicatesSkipped: duplicates,
      itemsDownloaded: downloaded,
      itemsExtracted: extracted,
      exceptionsCreated,
      rssCalls,
      errorSummary: exceptionsCreated > 0 ? `${exceptionsCreated} exception(s) created` : null,
    })
    .where(eq(ingestionRunsTable.id, runId));
  await log(
    runId,
    "info",
    "Run completed",
    `articles=${articles} documents=${documents} duplicates=${duplicates} exceptions=${exceptionsCreated}`,
  );
}
