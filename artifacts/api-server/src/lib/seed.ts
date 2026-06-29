import { eq } from "drizzle-orm";
import {
  db,
  usersTable,
  indicatorsTable,
  sourcesTable,
  queriesTable,
  settingsTable,
  contentItemsTable,
  reviewTasksTable,
  reviewHistoryTable,
  publishedRecordsTable,
  recordVersionsTable,
  exceptionsTable,
  exceptionCommentsTable,
  auditLogsTable,
  type InsertIndicator,
  type InsertSource,
  type InsertQuery,
  type InsertContentItem,
} from "@workspace/db";
import { hashPassword } from "./auth";
import { buildQueryString } from "./queryBuilder";
import { DEMO_USERS } from "./fixtures";
import { logger } from "./logger";

interface IndicatorSeed extends Omit<InsertIndicator, "id"> {
  key: string;
}

const INDICATORS: IndicatorSeed[] = [
  {
    key: "nfp",
    name: "Nonfarm Payrolls",
    code: "NFP",
    category: "Labor Market",
    unit: "thousands of jobs",
    frequency: "monthly",
    officialSource: "Bureau of Labor Statistics",
    releaseType: "data_release",
    description: "Monthly change in the number of employed people, excluding farm workers and a few other categories.",
    defaultRecencyDays: 14,
    isDemo: true,
  },
  {
    key: "cpi",
    name: "Consumer Price Index",
    code: "CPI",
    category: "Inflation",
    unit: "index / % change",
    frequency: "monthly",
    officialSource: "Bureau of Labor Statistics",
    releaseType: "data_release",
    description: "Measures the average change over time in prices paid by urban consumers for a market basket of goods and services.",
    defaultRecencyDays: 14,
    isDemo: true,
  },
  {
    key: "gdp",
    name: "Gross Domestic Product",
    code: "GDP",
    category: "Output & Growth",
    unit: "% annualized",
    frequency: "quarterly",
    officialSource: "Bureau of Economic Analysis",
    releaseType: "data_release",
    description: "The total value of goods produced and services provided in the United States.",
    defaultRecencyDays: 30,
    isDemo: true,
  },
  {
    key: "ffr",
    name: "Federal Funds Rate",
    code: "FFR",
    category: "Monetary Policy",
    unit: "% target range",
    frequency: "irregular",
    officialSource: "Federal Reserve",
    releaseType: "policy_statement",
    description: "The target interest rate set by the FOMC at which commercial banks borrow and lend their excess reserves.",
    defaultRecencyDays: 21,
    isDemo: true,
  },
  {
    key: "retail",
    name: "Retail Sales",
    code: "RSXFS",
    category: "Consumer Activity",
    unit: "% change",
    frequency: "monthly",
    officialSource: "U.S. Census Bureau",
    releaseType: "data_release",
    description: "Measures the total receipts of retail stores, a key indicator of consumer spending.",
    defaultRecencyDays: 14,
    isDemo: true,
  },
  {
    key: "housing",
    name: "Housing Starts",
    code: "HOUST",
    category: "Housing",
    unit: "thousands of units",
    frequency: "monthly",
    officialSource: "U.S. Census Bureau",
    releaseType: "data_release",
    description: "The number of new residential construction projects begun during a given period.",
    defaultRecencyDays: 14,
    isDemo: true,
  },
];

interface SourceSeed extends Omit<InsertSource, "id"> {
  key: string;
}

const SOURCES: SourceSeed[] = [
  {
    key: "bls",
    name: "Bureau of Labor Statistics",
    canonicalDomain: "bls.gov",
    sourceType: "official",
    trustLevel: "official",
    supportedContentTypes: ["document", "data"],
    aliases: ["BLS"],
    indicatorCoverage: ["NFP", "CPI"],
    apiAvailable: true,
    apiBaseIdentifier: "api.bls.gov",
    notes: "Primary US labor and inflation statistics agency.",
    isDemo: true,
  },
  {
    key: "bea",
    name: "Bureau of Economic Analysis",
    canonicalDomain: "bea.gov",
    sourceType: "official",
    trustLevel: "official",
    supportedContentTypes: ["document", "data"],
    aliases: ["BEA"],
    indicatorCoverage: ["GDP"],
    apiAvailable: true,
    apiBaseIdentifier: "apps.bea.gov",
    notes: "National accounts and GDP statistics.",
    isDemo: true,
  },
  {
    key: "fed",
    name: "Federal Reserve",
    canonicalDomain: "federalreserve.gov",
    sourceType: "official",
    trustLevel: "official",
    supportedContentTypes: ["document"],
    aliases: ["Fed", "FOMC"],
    indicatorCoverage: ["FFR"],
    apiAvailable: false,
    notes: "US central bank monetary policy statements and reports.",
    isDemo: true,
  },
  {
    key: "census",
    name: "U.S. Census Bureau",
    canonicalDomain: "census.gov",
    sourceType: "official",
    trustLevel: "official",
    supportedContentTypes: ["document", "data"],
    aliases: ["Census"],
    indicatorCoverage: ["RSXFS", "HOUST"],
    apiAvailable: true,
    notes: "Retail sales and residential construction data.",
    isDemo: true,
  },
  {
    key: "reuters",
    name: "Reuters",
    canonicalDomain: "reuters.com",
    sourceType: "news",
    trustLevel: "trusted",
    supportedContentTypes: ["article"],
    aliases: [],
    indicatorCoverage: ["NFP", "CPI", "GDP", "FFR"],
    apiAvailable: false,
    notes: "Trusted global newswire.",
    isDemo: true,
  },
  {
    key: "bloomberg",
    name: "Bloomberg",
    canonicalDomain: "bloomberg.com",
    sourceType: "news",
    trustLevel: "trusted",
    supportedContentTypes: ["article"],
    aliases: [],
    indicatorCoverage: ["CPI", "FFR"],
    apiAvailable: false,
    notes: "Financial news and markets coverage.",
    isDemo: true,
  },
  {
    key: "wsj",
    name: "The Wall Street Journal",
    canonicalDomain: "wsj.com",
    sourceType: "news",
    trustLevel: "trusted",
    supportedContentTypes: ["article"],
    aliases: ["WSJ"],
    indicatorCoverage: ["FFR", "GDP"],
    apiAvailable: false,
    notes: "Business and economic journalism.",
    isDemo: true,
  },
  {
    key: "cnbc",
    name: "CNBC",
    canonicalDomain: "cnbc.com",
    sourceType: "news",
    trustLevel: "secondary",
    supportedContentTypes: ["article"],
    aliases: [],
    indicatorCoverage: ["RSXFS"],
    apiAvailable: false,
    notes: "Business news network.",
    isDemo: true,
  },
];

export async function seedIfEmpty(): Promise<void> {
  const existingUsers = await db.$count(usersTable);
  if (existingUsers > 0) {
    return;
  }

  logger.info("Seeding demo data (empty database detected)");

  // Settings singleton
  await db
    .insert(settingsTable)
    .values({ id: 1, mode: "demo" })
    .onConflictDoNothing();

  // Users
  for (const u of DEMO_USERS) {
    await db
      .insert(usersTable)
      .values({
        username: u.username,
        passwordHash: hashPassword(u.password),
        fullName: u.fullName,
        email: u.email,
        role: u.role,
      })
      .onConflictDoNothing();
  }

  // Indicators
  const indicatorIdByKey = new Map<string, string>();
  const indicatorIdByCode = new Map<string, string>();
  for (const { key, ...values } of INDICATORS) {
    const [row] = await db.insert(indicatorsTable).values(values).returning();
    indicatorIdByKey.set(key, row.id);
    indicatorIdByCode.set(row.code, row.id);
  }

  // Sources
  const sourceIdByKey = new Map<string, string>();
  const sourceIdByDomain = new Map<string, string>();
  for (const { key, ...values } of SOURCES) {
    const [row] = await db.insert(sourcesTable).values(values).returning();
    sourceIdByKey.set(key, row.id);
    sourceIdByDomain.set(row.canonicalDomain, row.id);
  }

  // Saved queries
  const querySeeds: Array<Omit<InsertQuery, "id" | "generatedQuery">> = [
    {
      name: "Nonfarm Payrolls — monthly release",
      indicatorId: indicatorIdByKey.get("nfp") ?? null,
      channel: "channel_b",
      searchTerms: ["nonfarm payrolls", "jobs report"],
      exactPhrases: ["employment situation"],
      includedDomains: ["bls.gov", "reuters.com", "bloomberg.com"],
      titleTerms: ["payrolls"],
      recencyDays: 14,
      maxResults: 25,
      trustedSourcesOnly: true,
      isDemo: true,
    },
    {
      name: "CPI inflation coverage",
      indicatorId: indicatorIdByKey.get("cpi") ?? null,
      channel: "channel_b",
      searchTerms: ["consumer price index", "inflation", "CPI"],
      excludedWords: ["crypto"],
      includedDomains: ["bls.gov", "bloomberg.com"],
      recencyDays: 14,
      maxResults: 25,
      trustedSourcesOnly: false,
      isDemo: true,
    },
    {
      name: "GDP advance estimate",
      indicatorId: indicatorIdByKey.get("gdp") ?? null,
      channel: "channel_a",
      queryType: "document",
      searchTerms: ["gross domestic product", "GDP"],
      includedDomains: ["bea.gov"],
      fileType: "pdf",
      recencyDays: 30,
      maxResults: 15,
      trustedSourcesOnly: true,
      isDemo: true,
    },
    {
      name: "FOMC policy statements",
      indicatorId: indicatorIdByKey.get("ffr") ?? null,
      channel: "channel_b",
      searchTerms: ["federal funds rate", "FOMC", "rate decision"],
      includedDomains: ["federalreserve.gov", "wsj.com"],
      recencyDays: 21,
      maxResults: 20,
      trustedSourcesOnly: true,
      isTemplate: true,
      isDemo: true,
    },
  ];
  for (const q of querySeeds) {
    const generatedQuery = buildQueryString({
      searchTerms: q.searchTerms,
      exactPhrases: q.exactPhrases,
      includedDomains: q.includedDomains,
      excludedDomains: q.excludedDomains,
      includedWords: q.includedWords,
      excludedWords: q.excludedWords,
      titleTerms: q.titleTerms,
      fileType: q.fileType,
      recencyDays: q.recencyDays,
    });
    await db.insert(queriesTable).values({ ...q, generatedQuery });
  }

  // Demo content items spanning the pipeline so every page has data.
  const nowIso = new Date().toISOString();
  type ContentSeed = {
    insert: Omit<InsertContentItem, "id">;
    review?: { status: string; confidence: number; warningsCount: number; assignedTo?: string };
    publish?: { value: string; unit: string; targetPeriod: string; by: string };
  };

  const contentSeeds: ContentSeed[] = [
    {
      insert: {
        title: "US nonfarm payrolls rise more than expected as labor market stays resilient",
        indicatorId: indicatorIdByKey.get("nfp"),
        sourceId: sourceIdByDomain.get("reuters.com"),
        itemType: "article",
        fetchChannel: "channel_b",
        originalUrl: "https://news.google.com/rss/articles/nfp-2026",
        resolvedUrl: "https://www.reuters.com/markets/us/nonfarm-payrolls-2026",
        canonicalUrl: "https://www.reuters.com/markets/us/nonfarm-payrolls-2026",
        domain: "reuters.com",
        resolutionMethod: "redirect_follow",
        publicationDate: "2026-06-06",
        trustStatus: "trusted",
        downloadStatus: "complete",
        extractionStatus: "complete",
        reviewStatus: "approved",
        contentHash: "hash-nfp-001",
        indicators: ["NFP"],
        institution: "Reuters",
        value: "256",
        unit: "thousands of jobs",
        targetPeriod: "May 2026",
        isDemo: true,
        download: {
          fileName: "nonfarm-payrolls-2026.html",
          mimeType: "text/html",
          extension: "html",
          sizeBytes: 48213,
          checksum: "sha256:ab12",
          downloadedAt: nowIso,
          status: "complete",
        },
        extraction: {
          text: "The US economy added 256,000 jobs last month, beating forecasts of 180,000.",
          confidence: 0.92,
          method: "rule_based",
          warnings: [],
          extractedAt: nowIso,
          fields: [
            { name: "value", value: "256", confidence: 0.92, method: "regex" },
            { name: "period", value: "May 2026", confidence: 0.88, method: "regex" },
            { name: "unit", value: "thousands of jobs", confidence: 0.95, method: "lookup" },
          ],
        },
      },
      review: { status: "approved", confidence: 0.92, warningsCount: 0, assignedTo: "reviewer" },
      publish: { value: "256", unit: "thousands of jobs", targetPeriod: "May 2026", by: "reviewer" },
    },
    {
      insert: {
        title: "Consumer prices cool in May, reinforcing case for a Fed rate cut",
        indicatorId: indicatorIdByKey.get("cpi"),
        sourceId: sourceIdByDomain.get("bloomberg.com"),
        itemType: "article",
        fetchChannel: "channel_b",
        originalUrl: "https://news.google.com/rss/articles/cpi-may-2026",
        resolvedUrl: "https://www.bloomberg.com/news/articles/cpi-may-2026",
        canonicalUrl: "https://www.bloomberg.com/news/articles/cpi-may-2026",
        domain: "bloomberg.com",
        resolutionMethod: "redirect_follow",
        publicationDate: "2026-06-11",
        trustStatus: "trusted",
        downloadStatus: "complete",
        extractionStatus: "complete",
        reviewStatus: "pending",
        contentHash: "hash-cpi-001",
        indicators: ["CPI"],
        institution: "Bloomberg",
        value: "3.1",
        unit: "% YoY",
        targetPeriod: "May 2026",
        isDemo: true,
        download: {
          fileName: "cpi-may-2026.html",
          mimeType: "text/html",
          extension: "html",
          sizeBytes: 39112,
          downloadedAt: nowIso,
          status: "complete",
        },
        extraction: {
          text: "The Consumer Price Index rose 0.2% on the month and 3.1% from a year earlier.",
          confidence: 0.71,
          method: "rule_based",
          warnings: ["Monthly vs annual figure ambiguity detected"],
          extractedAt: nowIso,
          fields: [
            { name: "value", value: "3.1", confidence: 0.71, method: "regex" },
            { name: "period", value: "May 2026", confidence: 0.8, method: "regex" },
            { name: "unit", value: "% YoY", confidence: 0.6, method: "inferred" },
          ],
        },
      },
      review: { status: "pending", confidence: 0.71, warningsCount: 1, assignedTo: "reviewer" },
    },
    {
      insert: {
        title: "Gross Domestic Product, First Quarter 2026 (Advance Estimate)",
        indicatorId: indicatorIdByKey.get("gdp"),
        sourceId: sourceIdByDomain.get("bea.gov"),
        itemType: "document",
        fetchChannel: "channel_a",
        originalUrl: "https://www.bea.gov/sites/default/files/2026-04/gdp1q26-adv.pdf",
        resolvedUrl: "https://www.bea.gov/sites/default/files/2026-04/gdp1q26-adv.pdf",
        canonicalUrl: "https://www.bea.gov/sites/default/files/2026-04/gdp1q26-adv.pdf",
        domain: "bea.gov",
        resolutionMethod: "direct",
        publicationDate: "2026-04-30",
        trustStatus: "trusted",
        downloadStatus: "complete",
        extractionStatus: "complete",
        reviewStatus: "pending",
        contentHash: "hash-gdp-001",
        indicators: ["GDP"],
        institution: "Bureau of Economic Analysis",
        value: "2.4",
        unit: "% annualized",
        targetPeriod: "Q1 2026",
        isDemo: true,
        download: {
          fileName: "gdp1q26-adv.pdf",
          mimeType: "application/pdf",
          extension: "pdf",
          sizeBytes: 184320,
          downloadedAt: nowIso,
          status: "complete",
        },
        extraction: {
          text: "Real gross domestic product increased at an annual rate of 2.4 percent in the first quarter of 2026.",
          confidence: 0.95,
          method: "pdf_parse",
          warnings: [],
          extractedAt: nowIso,
          fields: [
            { name: "value", value: "2.4", confidence: 0.95, method: "regex" },
            { name: "period", value: "Q1 2026", confidence: 0.93, method: "regex" },
          ],
        },
      },
      review: { status: "pending", confidence: 0.95, warningsCount: 0 },
    },
    {
      insert: {
        title: "Fed holds rates steady, signals patience amid mixed inflation data",
        indicatorId: indicatorIdByKey.get("ffr"),
        sourceId: sourceIdByDomain.get("wsj.com"),
        itemType: "article",
        fetchChannel: "channel_b",
        originalUrl: "https://news.google.com/rss/articles/fed-decision-2026",
        resolvedUrl: "https://www.wsj.com/economy/fed-decision-2026",
        canonicalUrl: "https://www.wsj.com/economy/fed-decision-2026",
        domain: "wsj.com",
        resolutionMethod: "redirect_follow",
        publicationDate: "2026-06-18",
        trustStatus: "trusted",
        downloadStatus: "complete",
        extractionStatus: "complete",
        reviewStatus: "not_submitted",
        contentHash: "hash-ffr-001",
        indicators: ["FFR"],
        institution: "The Wall Street Journal",
        value: "5.25-5.50",
        unit: "% target range",
        targetPeriod: "June 2026",
        isDemo: true,
        download: {
          fileName: "fed-decision-2026.html",
          mimeType: "text/html",
          extension: "html",
          sizeBytes: 41200,
          downloadedAt: nowIso,
          status: "complete",
        },
        extraction: {
          text: "Federal Reserve officials left the benchmark federal funds rate unchanged.",
          confidence: 0.84,
          method: "rule_based",
          warnings: [],
          extractedAt: nowIso,
          fields: [
            { name: "value", value: "5.25-5.50", confidence: 0.84, method: "regex" },
          ],
        },
      },
    },
    {
      insert: {
        title: "Retail sales advance as consumer spending defies higher borrowing costs",
        indicatorId: indicatorIdByKey.get("retail"),
        sourceId: sourceIdByDomain.get("cnbc.com"),
        itemType: "article",
        fetchChannel: "channel_b",
        originalUrl: "https://news.google.com/rss/articles/retail-sales-2026",
        resolvedUrl: "https://www.cnbc.com/2026/05/retail-sales.html",
        canonicalUrl: "https://www.cnbc.com/2026/05/retail-sales.html",
        domain: "cnbc.com",
        resolutionMethod: "redirect_follow",
        publicationDate: "2026-06-13",
        trustStatus: "secondary",
        downloadStatus: "complete",
        extractionStatus: "complete",
        reviewStatus: "pending",
        contentHash: "hash-retail-001",
        indicators: ["RSXFS"],
        institution: "CNBC",
        value: "0.6",
        unit: "% MoM",
        targetPeriod: "May 2026",
        isDemo: true,
        download: {
          fileName: "retail-sales.html",
          mimeType: "text/html",
          extension: "html",
          sizeBytes: 35012,
          downloadedAt: nowIso,
          status: "complete",
        },
        extraction: {
          text: "Advance estimates of US retail and food services sales rose 0.6%.",
          confidence: 0.58,
          method: "rule_based",
          warnings: ["Low confidence — value near detection threshold"],
          extractedAt: nowIso,
          fields: [{ name: "value", value: "0.6", confidence: 0.58, method: "regex" }],
        },
      },
      review: { status: "pending", confidence: 0.58, warningsCount: 1 },
    },
    {
      insert: {
        title: "Housing starts slip as elevated mortgage rates weigh on builders",
        indicatorId: indicatorIdByKey.get("housing"),
        sourceId: sourceIdByDomain.get("reuters.com"),
        itemType: "article",
        fetchChannel: "channel_b",
        originalUrl: "https://news.google.com/rss/articles/housing-starts-2026",
        resolvedUrl: "https://apnews.com/article/housing-starts-2026",
        domain: "apnews.com",
        resolutionMethod: "redirect_follow",
        publicationDate: "2026-06-19",
        trustStatus: "untrusted",
        downloadStatus: "failed",
        extractionStatus: "pending",
        reviewStatus: "not_submitted",
        contentHash: "hash-housing-001",
        indicators: ["HOUST"],
        institution: "Associated Press",
        isDemo: true,
      },
    },
  ];

  for (const seed of contentSeeds) {
    const [content] = await db.insert(contentItemsTable).values(seed.insert).returning();

    if (seed.review) {
      const [task] = await db
        .insert(reviewTasksTable)
        .values({
          contentId: content.id,
          status: seed.review.status,
          confidence: seed.review.confidence,
          warningsCount: seed.review.warningsCount,
          assignedTo: seed.review.assignedTo ?? null,
        })
        .returning();

      await db.insert(reviewHistoryTable).values({
        contentId: content.id,
        reviewTaskId: task.id,
        reviewer: "system",
        action: "sent_to_review",
        comments: "Auto-routed to review after extraction.",
      });

      if (seed.publish) {
        await db.insert(reviewHistoryTable).values({
          contentId: content.id,
          reviewTaskId: task.id,
          reviewer: seed.publish.by,
          action: "approved",
          comments: "Values verified against source.",
        });
        await db.update(reviewTasksTable).set({ status: "published" }).where(eq(reviewTasksTable.id, task.id));
        const [record] = await db
          .insert(publishedRecordsTable)
          .values({
            contentId: content.id,
            indicatorId: seed.insert.indicatorId ?? null,
            indicatorName: INDICATORS.find((i) => indicatorIdByKey.get(i.key) === seed.insert.indicatorId)?.name ?? "Indicator",
            institution: seed.insert.institution ?? null,
            publicationDate: seed.insert.publicationDate ?? null,
            targetPeriod: seed.publish.targetPeriod,
            value: seed.publish.value,
            unit: seed.publish.unit,
            kind: seed.insert.itemType === "document" ? "document" : "observation",
            sourceName: seed.insert.institution ?? null,
            version: 1,
            publishedBy: seed.publish.by,
            isDemo: true,
          })
          .returning();
        await db.insert(recordVersionsTable).values({
          recordId: record.id,
          version: 1,
          value: seed.publish.value,
          unit: seed.publish.unit,
          publishedBy: seed.publish.by,
          note: "Initial publication.",
        });
      }
    }
  }

  // Exceptions
  const exceptionSeeds = [
    {
      exceptionNumber: "EXC-00001",
      category: "download",
      severity: "high",
      status: "open",
      summary: "Download failed for Housing Starts article (HTTP 403)",
      technicalDetails: "Request to apnews.com returned 403 Forbidden after 3 retries. Likely bot protection.",
      sourceKey: "reuters",
      indicatorKey: "housing",
    },
    {
      exceptionNumber: "EXC-00002",
      category: "extraction",
      severity: "medium",
      status: "investigating",
      summary: "Low extraction confidence on Retail Sales figure",
      technicalDetails: "Confidence 0.58 below threshold 0.60. Single numeric candidate detected.",
      sourceKey: "cnbc",
      indicatorKey: "retail",
    },
    {
      exceptionNumber: "EXC-00003",
      category: "ingestion",
      severity: "low",
      status: "resolved",
      summary: "RSS fallback triggered for CPI query",
      technicalDetails: "Primary feed returned 0 items; SerpAPI fallback used successfully.",
      sourceKey: "bloomberg",
      indicatorKey: "cpi",
      resolutionNotes: "Transient feed issue; resolved automatically on retry.",
    },
  ];
  for (const e of exceptionSeeds) {
    const { sourceKey, indicatorKey, ...rest } = e;
    const [row] = await db
      .insert(exceptionsTable)
      .values({
        ...rest,
        sourceId: sourceIdByKey.get(sourceKey) ?? null,
        indicatorId: indicatorIdByKey.get(indicatorKey) ?? null,
      })
      .returning();
    await db.insert(exceptionCommentsTable).values({
      exceptionId: row.id,
      author: "analyst",
      body: "Investigating the root cause.",
    });
  }

  // Audit log entries
  await db.insert(auditLogsTable).values([
    { action: "seed", entityType: "system", entityId: "bootstrap", userName: "system", userId: null },
    { action: "publish", entityType: "published_record", entityId: "demo", userName: "reviewer", userId: null },
  ]);

  logger.info("Demo data seeded");
}
