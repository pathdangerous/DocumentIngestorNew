import type { FileType, SearchConfig } from "./types";
import { isDocumentMethod } from "./types";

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

/** Wrap multi-term boolean strings in parentheses; leave single phrases as-is. */
export function wrapTerms(terms: string): string {
  const trimmed = terms.trim();
  if (!trimmed) return "";
  const alreadyWrapped = trimmed.startsWith("(") && trimmed.endsWith(")");
  if (/\bOR\b/i.test(trimmed) && !alreadyWrapped) {
    return `(${trimmed})`;
  }
  return trimmed;
}

/** `site:domain filetype:pdf ("CPI" OR "Consumer Price Index") after:... before:...` */
export function buildFileSearchQuery(config: SearchConfig): string {
  const parts: string[] = [];
  if (config.sourceDomain) parts.push(`site:${config.sourceDomain}`);
  if (config.fileType) parts.push(`filetype:${config.fileType}`);
  const terms = wrapTerms(config.searchTerms);
  if (terms) parts.push(terms);
  if (config.dateFrom) parts.push(`after:${config.dateFrom}`);
  if (config.dateTo) parts.push(`before:${config.dateTo}`);
  return parts.join(" ").trim();
}

/** News/article query: terms, optional site scope, optional date filters. */
export function buildNewsQuery(config: SearchConfig): string {
  const parts: string[] = [];
  const terms = wrapTerms(config.searchTerms);
  if (terms) parts.push(terms);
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

export function buildGoogleNewsRssUrl(query: string): string {
  const params = new URLSearchParams({
    q: query,
    hl: "en-US",
    gl: "US",
    ceid: "US:en",
  });
  return `https://news.google.com/rss/search?${params.toString()}`;
}
