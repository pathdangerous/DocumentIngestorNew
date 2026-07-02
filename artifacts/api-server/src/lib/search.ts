import { XMLParser } from "fast-xml-parser";
import {
  type SearchConfig,
  type SearchResultItem,
  type SearchMethod,
  buildSearchQuery,
  buildGoogleNewsRssUrl,
  contextValues,
  detectFileType,
  getHostname,
  isTrustedHostname,
  resolveGeography,
} from "@workspace/finder-core";

const USER_AGENT = "EconomicDocumentFinder/1.0 (+https://replit.com)";
const TIMEOUT_MS = 20000;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

export class SearchError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "SearchError";
    this.status = status;
  }
}

export interface SearchExecution {
  generatedQuery: string;
  results: SearchResultItem[];
}

export async function executeSearch(
  config: SearchConfig,
): Promise<SearchExecution> {
  const generatedQuery = buildSearchQuery(config);
  let results: SearchResultItem[];

  switch (config.method) {
    case "google_news_rss":
      results = await searchGoogleNewsRss(config, generatedQuery);
      break;
    case "serpapi_files":
      results = await searchSerpApiFiles(config, generatedQuery);
      break;
    case "serpapi_news":
      results = await searchSerpApiNews(config, generatedQuery);
      break;
    default:
      results = [];
  }

  return { generatedQuery, results: results.slice(0, config.maxResults) };
}

function buildResult(args: {
  indicatorId: string;
  indicatorName: string;
  query: string;
  contextUsed: string[];
  title: string;
  source: string;
  url: string;
  publicationDate: string | null;
  snippet: string | null;
  method: SearchMethod;
}): SearchResultItem {
  const host = getHostname(args.url) ?? "";
  const fileType = detectFileType(args.url);
  return {
    indicatorId: args.indicatorId,
    indicatorName: args.indicatorName,
    query: args.query,
    contextUsed: args.contextUsed,
    title: args.title.trim() || "(untitled)",
    source: args.source.trim() || host || "Unknown",
    domain: host,
    url: args.url,
    publicationDate: args.publicationDate,
    snippet: args.snippet,
    fileType,
    trusted: host ? isTrustedHostname(host) : false,
    isDocument: fileType !== null,
    method: args.method,
  };
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function searchGoogleNewsRss(
  config: SearchConfig,
  query: string,
): Promise<SearchResultItem[]> {
  const url = buildGoogleNewsRssUrl(query, config.geography);
  let resp: Response;
  try {
    resp = await fetchWithTimeout(url);
  } catch {
    throw new SearchError("Could not reach Google News. Please try again.");
  }
  if (!resp.ok) {
    throw new SearchError(`Google News returned status ${resp.status}.`);
  }
  const xml = await resp.text();
  const parsed: any = parser.parse(xml);
  const items = parsed?.rss?.channel?.item;
  const list: any[] = Array.isArray(items) ? items : items ? [items] : [];

  return list.map((item: any) => {
    const rawTitle = String(item?.title ?? "");
    const parts = rawTitle.split(" - ");
    const sourceFromObj =
      item?.source && typeof item.source === "object"
        ? String(item.source["#text"] ?? "")
        : "";
    const source = sourceFromObj || (parts.length > 1 ? parts[parts.length - 1] : "");
    const title =
      parts.length > 1 && !sourceFromObj
        ? parts.slice(0, -1).join(" - ")
        : rawTitle;
    const description = String(item?.description ?? "");
    const snippet = description.replace(/<[^>]*>/g, "").trim().slice(0, 320);
    const pubDate = item?.pubDate ? new Date(String(item.pubDate)) : null;
    return buildResult({
      indicatorId: config.indicatorId,
      indicatorName: config.indicatorLabel,
      query,
      contextUsed: contextValues(config),
      title,
      source,
      url: String(item?.link ?? ""),
      publicationDate:
        pubDate && !Number.isNaN(pubDate.getTime()) ? pubDate.toISOString() : null,
      snippet: snippet || null,
      method: "google_news_rss",
    });
  });
}

const SERPAPI_RETRY_ATTEMPTS = 2;
const SERPAPI_RETRY_DELAY_MS = 1000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function serpApiRequest(params: URLSearchParams): Promise<any> {
  const key = process.env["SERPAPI_KEY"];
  if (!key) {
    throw new SearchError(
      "SerpAPI key is not configured for this search method.",
      400,
    );
  }
  params.set("api_key", key);

  let lastError: unknown;
  const requestUrl = `https://serpapi.com/search.json?${params.toString()}`;

  for (let attempt = 0; attempt <= SERPAPI_RETRY_ATTEMPTS; attempt += 1) {
    try {
      const resp = await fetchWithTimeout(requestUrl);
      const data: any = await resp.json().catch(() => null);
      if (!resp.ok || (data && data.error)) {
        const message =
          (data && typeof data.error === "string" && data.error) ||
          `SerpAPI returned status ${resp.status}.`;
        throw new SearchError(message, resp.ok ? 502 : resp.status);
      }
      return data ?? {};
    } catch (err) {
      lastError = err;
      if (attempt < SERPAPI_RETRY_ATTEMPTS) {
        await delay(SERPAPI_RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
      if (err instanceof SearchError) {
        throw err;
      }
      throw new SearchError(
        "Could not reach SerpAPI after multiple attempts. Please check your network and try again.",
      );
    }
  }

  throw new SearchError(
    "Could not reach SerpAPI after multiple attempts. Please check your network and try again.",
  );
}

async function searchSerpApiFiles(
  config: SearchConfig,
  query: string,
): Promise<SearchResultItem[]> {
  const geo = resolveGeography(config.geography);
  const params = new URLSearchParams({
    engine: "google",
    q: query,
    num: String(Math.min(Math.max(config.maxResults, 1), 50)),
    hl: geo.serpApi.hl,
    gl: geo.serpApi.gl,
  });
  const data = await serpApiRequest(params);
  const organic: any[] = Array.isArray(data.organic_results)
    ? data.organic_results
    : [];

  let results = organic
    .filter((r: any) => typeof r?.link === "string" && r.link)
    .map((r: any) =>
      buildResult({
        indicatorId: config.indicatorId,
        indicatorName: config.indicatorLabel,
        query,
        contextUsed: contextValues(config),
        title: String(r.title ?? ""),
        source: String(r.source ?? r.displayed_link ?? ""),
        url: String(r.link),
        publicationDate: r.date ? String(r.date) : null,
        snippet: r.snippet ? String(r.snippet) : null,
        method: "serpapi_files",
      }),
    );

  // When a file type is selected, only keep likely document results.
  if (config.fileType) {
    results = results.filter((r) => r.fileType === config.fileType);
  }

  return results;
}

async function searchSerpApiNews(
  config: SearchConfig,
  query: string,
): Promise<SearchResultItem[]> {
  const geo = resolveGeography(config.geography);
  const params = new URLSearchParams({
    engine: "google_news",
    q: query,
    hl: geo.serpApi.hl,
    gl: geo.serpApi.gl,
  });
  const data = await serpApiRequest(params);
  const news: any[] = Array.isArray(data.news_results) ? data.news_results : [];

  return news
    .filter((r: any) => typeof r?.link === "string" && r.link)
    .map((r: any) => {
      const source =
        r?.source && typeof r.source === "object"
          ? String(r.source.name ?? r.source.title ?? "")
          : String(r?.source ?? "");
      return buildResult({
        indicatorId: config.indicatorId,
        indicatorName: config.indicatorLabel,
        query,
        contextUsed: contextValues(config),
        title: String(r.title ?? ""),
        source,
        url: String(r.link),
        publicationDate: r.date ? String(r.date) : null,
        snippet: r.snippet ? String(r.snippet) : null,
        method: "serpapi_news",
      });
    });
}
