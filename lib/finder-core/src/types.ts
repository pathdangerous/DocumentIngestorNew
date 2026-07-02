export type SearchMethod = "google_news_rss" | "serpapi_files" | "serpapi_news";

export type FileType = "pdf" | "xlsx" | "csv" | "docx";

export interface SearchConfig {
  indicatorId: string;
  indicatorLabel: string;
  indicatorTerms: readonly string[];
  /** Legacy boolean search string, used only by the single-search endpoint. */
  rawSearchTerms?: string;
  context: readonly string[];
  customContext: readonly string[];
  /** Canonical domain to scope the search to, or null for any source. */
  sourceDomain: string | null;
  /** Document file type filter (only meaningful for document search). */
  fileType: FileType | null;
  /** Inclusive start date as YYYY-MM-DD, or null. */
  dateFrom: string | null;
  /** Inclusive end date as YYYY-MM-DD, or null. */
  dateTo: string | null;
  maxResults: number;
  method: SearchMethod;
  /** Geography id (see GEOGRAPHIES), e.g. "us". Localizes the query and results. */
  geography: string;
}

export interface SearchResultItem {
  indicatorId: string;
  indicatorName: string;
  query: string;
  contextUsed: string[];
  title: string;
  source: string;
  domain: string;
  url: string;
  publicationDate: string | null;
  snippet: string | null;
  fileType: FileType | null;
  trusted: boolean;
  isDocument: boolean;
  method: SearchMethod;
}

export const SEARCH_METHODS: ReadonlyArray<{
  value: SearchMethod;
  label: string;
  requiresApiKey: boolean;
}> = [
  { value: "serpapi_files", label: "Google File Search via SerpAPI", requiresApiKey: true },
  { value: "google_news_rss", label: "Google News RSS", requiresApiKey: false },
  { value: "serpapi_news", label: "SerpAPI News Search", requiresApiKey: true },
];

export const FILE_TYPES: ReadonlyArray<{ value: FileType; label: string }> = [
  { value: "pdf", label: "PDF" },
  { value: "xlsx", label: "XLSX" },
  { value: "csv", label: "CSV" },
  { value: "docx", label: "DOCX" },
];

export const MAX_RESULTS_OPTIONS: readonly number[] = [5, 10, 20, 50];

export function methodLabel(method: SearchMethod): string {
  return SEARCH_METHODS.find((m) => m.value === method)?.label ?? method;
}

/** Only the SerpAPI file-search method is intended to locate downloadable files. */
export function isDocumentMethod(method: SearchMethod): boolean {
  return method === "serpapi_files";
}

export function methodRequiresApiKey(method: SearchMethod): boolean {
  return SEARCH_METHODS.find((m) => m.value === method)?.requiresApiKey ?? false;
}
