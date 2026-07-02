import type { FileType, SearchConfig } from "./types";
import { isDocumentMethod } from "./types";
import { resolveGeography } from "./geography";
import { uniqueContextValues } from "./context";

const FILE_EXTENSIONS: Record<FileType, readonly string[]> = {
  pdf: ["pdf"],
  xlsx: ["xlsx", "xls"],
  csv: ["csv"],
  docx: ["docx", "doc"],
};

/** Detect a downloadable document file type from a URL's path extension. */
export function detectFileType(url: string): FileType | null {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const ext = pathname.includes(".") ? pathname.split(".").pop() ?? "" : "";
    for (const type of Object.keys(FILE_EXTENSIONS) as FileType[]) {
      if (FILE_EXTENSIONS[type].includes(ext)) return type;
    }
  } catch {
    /* ignore malformed URLs */
  }
  return null;
}

function escapeQueryPhrase(value: string): string {
  return value.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Quote every indicator/context phrase so generated boolean syntax is stable. */
export function quotePhrase(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return `"${escapeQueryPhrase(trimmed)}"`;
}

export function buildOrClause(values: readonly string[]): string {
  const quoted = uniqueContextValues(values).map(quotePhrase).filter(Boolean);
  if (quoted.length === 0) return "";
  if (quoted.length === 1) return quoted[0] ?? "";
  return `(${quoted.join(" OR ")})`;
}

/** Wrap legacy boolean strings in parentheses; leave single phrases as-is. */
export function wrapTerms(terms: string): string {
  const trimmed = terms.trim();
  if (!trimmed) return "";
  const alreadyWrapped = trimmed.startsWith("(") && trimmed.endsWith(")");
  if (/\bOR\b/i.test(trimmed) && !alreadyWrapped) {
    return `(${trimmed})`;
  }
  return trimmed;
}

export function contextValues(config: SearchConfig): string[] {
  return uniqueContextValues([...config.context, ...config.customContext]);
}

/**
 * The free-text terms plus, when no country-specific source domain is selected,
 * the geography phrase (e.g. `"United States"`). When a source domain IS chosen
 * the domain already establishes geography, so the phrase is omitted.
 */
function buildTermSegment(config: SearchConfig): string {
  const terms = config.rawSearchTerms
    ? wrapTerms(config.rawSearchTerms)
    : buildOrClause(config.indicatorTerms);
  if (config.sourceDomain) return terms;
  const geoTerm = quotePhrase(resolveGeography(config.geography).queryTerm);
  return [terms, geoTerm].filter(Boolean).join(" ");
}

function buildContextSegment(config: SearchConfig): string {
  return buildOrClause(contextValues(config));
}

/** `site:domain filetype:pdf ("CPI" OR "Consumer Price Index") "United States" after:... before:...` */
export function buildFileSearchQuery(config: SearchConfig): string {
  const parts: string[] = [];
  if (config.sourceDomain) parts.push(`site:${config.sourceDomain}`);
  if (config.fileType) parts.push(`filetype:${config.fileType}`);
  const terms = buildTermSegment(config);
  if (terms) parts.push(terms);
  const context = buildContextSegment(config);
  if (context) parts.push(context);
  if (config.dateFrom) parts.push(`after:${config.dateFrom}`);
  if (config.dateTo) parts.push(`before:${config.dateTo}`);
  return parts.join(" ").trim();
}

/** News/article query: terms (+ geography), optional site scope, optional date filters. */
export function buildNewsQuery(config: SearchConfig): string {
  const parts: string[] = [];
  const terms = buildTermSegment(config);
  if (terms) parts.push(terms);
  const context = buildContextSegment(config);
  if (context) parts.push(context);
  if (config.sourceDomain) parts.push(`site:${config.sourceDomain}`);
  if (config.dateFrom) parts.push(`after:${config.dateFrom}`);
  if (config.dateTo) parts.push(`before:${config.dateTo}`);
  return parts.join(" ").trim();
}

/** The exact generated query string for the selected method. */
export function buildSearchQuery(config: SearchConfig): string {
  return isDocumentMethod(config.method)
    ? buildFileSearchQuery(config)
    : buildNewsQuery(config);
}

export function buildGoogleNewsRssUrl(query: string, geography: string): string {
  const geo = resolveGeography(geography);
  const params = new URLSearchParams({
    q: query,
    hl: geo.googleNews.hl,
    gl: geo.googleNews.gl,
    ceid: geo.googleNews.ceid,
  });
  return `https://news.google.com/rss/search?${params.toString()}`;
}
