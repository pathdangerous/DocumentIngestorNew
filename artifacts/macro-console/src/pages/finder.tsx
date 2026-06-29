import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetConfig,
  useRunSearch,
  useDownloadDocument,
  useListSearchHistory,
  useListDownloadHistory,
  useClearHistory,
  getListSearchHistoryQueryKey,
  getListDownloadHistoryQueryKey,
  type SearchResultDoc,
} from "@workspace/api-client-react";
import {
  INDICATORS,
  SOURCES,
  SEARCH_METHODS,
  FILE_TYPES,
  MAX_RESULTS_OPTIONS,
  GEOGRAPHIES,
  DEFAULT_GEOGRAPHY,
  getIndicator,
  getSource,
  geographyLabel,
  normalizeDomain,
  buildSearchQuery,
  buildGoogleNewsRssUrl,
  isDocumentMethod,
  methodRequiresApiKey,
  methodLabel,
  type SearchMethod,
  type FileType,
  type SearchConfig,
} from "@workspace/finder-core";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { MethodGuide } from "@/components/finder/method-guide";
import { ResultCard } from "@/components/finder/result-card";
import {
  Search,
  Loader2,
  KeyRound,
  Trash2,
  FileDown,
  History,
  Download,
} from "lucide-react";

const ANY = "any";

function getErrorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const anyErr = err as { data?: { error?: string }; message?: string };
    if (anyErr.data?.error) return anyErr.data.error;
    if (anyErr.message) return anyErr.message;
  }
  return "Something went wrong. Please try again.";
}

function fileUrl(id: string): string {
  return `/api/download/${id}/file`;
}

function triggerBrowserDownload(id: string, filename: string): void {
  const a = document.createElement("a");
  a.href = fileUrl(id);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default function FinderPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: appConfig } = useGetConfig();
  const serpApiConfigured = appConfig?.serpApiConfigured ?? false;

  const [indicatorValue, setIndicatorValue] = useState("cpi");
  const [customIndicator, setCustomIndicator] = useState("");
  const [searchTerms, setSearchTerms] = useState(
    getIndicator("cpi")?.defaultTerms ?? "",
  );
  const [method, setMethod] = useState<SearchMethod>("serpapi_files");
  const [geography, setGeography] = useState<string>(DEFAULT_GEOGRAPHY);
  const [sourceValue, setSourceValue] = useState(ANY);
  const [customDomain, setCustomDomain] = useState("");
  const [fileType, setFileType] = useState<FileType | typeof ANY>("pdf");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [maxResults, setMaxResults] = useState(10);
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);
  const [searchSummary, setSearchSummary] = useState<{
    geography: string;
    method: SearchMethod;
  } | null>(null);

  // If SerpAPI is unavailable, never leave a key-gated method selected.
  useEffect(() => {
    if (appConfig && !serpApiConfigured && methodRequiresApiKey(method)) {
      setMethod("google_news_rss");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appConfig, serpApiConfigured]);

  const isCustomIndicator = indicatorValue === "custom";
  const isCustomSource = sourceValue === "custom";

  const indicatorLabel = isCustomIndicator
    ? customIndicator.trim()
    : getIndicator(indicatorValue)?.label ?? "";

  const sourceDomain = isCustomSource
    ? normalizeDomain(customDomain) || null
    : getSource(sourceValue)?.domain ?? null;

  const showFileType = isDocumentMethod(method);
  const effectiveFileType: FileType | null = showFileType
    ? fileType === ANY
      ? null
      : fileType
    : null;

  const config: SearchConfig = useMemo(
    () => ({
      indicatorLabel,
      searchTerms,
      sourceDomain,
      fileType: effectiveFileType,
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
      maxResults,
      method,
      geography,
    }),
    [
      indicatorLabel,
      searchTerms,
      sourceDomain,
      effectiveFileType,
      dateFrom,
      dateTo,
      maxResults,
      method,
      geography,
    ],
  );

  const generatedQuery = buildSearchQuery(config);
  const previewUrl =
    method === "google_news_rss" && generatedQuery
      ? buildGoogleNewsRssUrl(generatedQuery, geography)
      : null;

  const runSearch = useRunSearch();
  const downloadDoc = useDownloadDocument();
  const clearHistory = useClearHistory();
  const searchHistory = useListSearchHistory();
  const downloadHistory = useListDownloadHistory();

  const methodNeedsKey = methodRequiresApiKey(method);
  const methodBlocked = methodNeedsKey && !serpApiConfigured;

  const canSubmit =
    Boolean(searchTerms.trim()) &&
    (!isCustomIndicator || Boolean(indicatorLabel)) &&
    (!isCustomSource || Boolean(sourceDomain)) &&
    !methodBlocked &&
    !runSearch.isPending;

  function handleIndicatorChange(value: string) {
    setIndicatorValue(value);
    const def = getIndicator(value);
    if (def && !def.custom) {
      setSearchTerms(def.defaultTerms);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSearchSummary({ geography, method });
    runSearch.mutate(
      {
        data: {
          indicator: indicatorLabel || searchTerms.trim().slice(0, 80),
          geography,
          searchTerms: searchTerms.trim(),
          method,
          source: sourceDomain,
          fileType: effectiveFileType,
          dateFrom: dateFrom || null,
          dateTo: dateTo || null,
          maxResults,
        },
      },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({
            queryKey: getListSearchHistoryQueryKey(),
          });
          toast({
            title: "Search complete",
            description: `${data.results.length} result${
              data.results.length === 1 ? "" : "s"
            } found.`,
          });
        },
        onError: (err) => {
          toast({
            title: "Search failed",
            description: getErrorMessage(err),
            variant: "destructive",
          });
        },
      },
    );
  }

  function handleDownload(result: SearchResultDoc) {
    setDownloadingUrl(result.url);
    downloadDoc.mutate(
      {
        data: {
          url: result.url,
          title: result.title,
          method: result.method,
          fileType: result.fileType,
        },
      },
      {
        onSuccess: (record) => {
          triggerBrowserDownload(record.id, record.filename);
          queryClient.invalidateQueries({
            queryKey: getListDownloadHistoryQueryKey(),
          });
          toast({
            title: "Download ready",
            description: record.filename,
          });
        },
        onError: (err) => {
          toast({
            title: "Download failed",
            description: getErrorMessage(err),
            variant: "destructive",
          });
        },
        onSettled: () => setDownloadingUrl(null),
      },
    );
  }

  function handleClearHistory() {
    clearHistory.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getListSearchHistoryQueryKey(),
        });
        queryClient.invalidateQueries({
          queryKey: getListDownloadHistoryQueryKey(),
        });
        toast({ title: "History cleared" });
      },
      onError: (err) => {
        toast({
          title: "Could not clear history",
          description: getErrorMessage(err),
          variant: "destructive",
        });
      },
    });
  }

  const results = runSearch.data?.results ?? [];
  const executedQuery = runSearch.data?.generatedQuery;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {/* Header */}
        <header className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <FileDown className="h-6 w-6 text-primary" />
              Economic Document Finder
            </h1>
            <Badge variant={serpApiConfigured ? "default" : "outline"}>
              <KeyRound className="mr-1 h-3 w-3" />
              SerpAPI {serpApiConfigured ? "connected" : "not configured"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Discover and securely download US macroeconomic data and documents
            from official sources.
          </p>
        </header>

        {!serpApiConfigured && (
          <Alert>
            <KeyRound className="h-4 w-4" />
            <AlertTitle>SerpAPI key not configured</AlertTitle>
            <AlertDescription>
              The two SerpAPI methods (file search and news search) are disabled.
              Add a <code className="font-mono">SERPAPI_KEY</code> to enable them.
              Google News RSS works without a key.
            </AlertDescription>
          </Alert>
        )}

        {/* Section 1: Search configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Search className="h-4 w-4" /> Search configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Indicator</Label>
                  <Select
                    value={indicatorValue}
                    onValueChange={handleIndicatorChange}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INDICATORS.map((i) => (
                        <SelectItem key={i.value} value={i.value}>
                          {i.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Search method</Label>
                  <Select
                    value={method}
                    onValueChange={(v) => setMethod(v as SearchMethod)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEARCH_METHODS.map((m) => {
                        const disabled = m.requiresApiKey && !serpApiConfigured;
                        return (
                          <SelectItem
                            key={m.value}
                            value={m.value}
                            disabled={disabled}
                          >
                            {m.label}
                            {disabled ? " (needs key)" : ""}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Geography</Label>
                <Select value={geography} onValueChange={setGeography}>
                  <SelectTrigger>
                    <SelectValue>{geographyLabel(geography)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {GEOGRAPHIES.map((g) => (
                      <SelectItem key={g.value} value={g.value}>
                        {g.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  The current prototype supports US economic indicators and
                  sources only.
                </p>
              </div>

              {isCustomIndicator && (
                <div className="space-y-1.5">
                  <Label>Custom indicator name</Label>
                  <Input
                    value={customIndicator}
                    onChange={(e) => setCustomIndicator(e.target.value)}
                    placeholder="e.g. Industrial Production Index"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Search terms</Label>
                <Textarea
                  value={searchTerms}
                  onChange={(e) => setSearchTerms(e.target.value)}
                  rows={2}
                  placeholder={'"Consumer Price Index" OR "CPI"'}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Use quotes for phrases and <code>OR</code> to combine
                  alternatives.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Source</Label>
                  <Select value={sourceValue} onValueChange={setSourceValue}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SOURCES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {showFileType ? (
                  <div className="space-y-1.5">
                    <Label>File type</Label>
                    <Select
                      value={fileType}
                      onValueChange={(v) => setFileType(v as FileType | typeof ANY)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ANY}>Any type</SelectItem>
                        {FILE_TYPES.map((f) => (
                          <SelectItem key={f.value} value={f.value}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label>Max results</Label>
                    <Select
                      value={String(maxResults)}
                      onValueChange={(v) => setMaxResults(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue>{maxResults} results</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {MAX_RESULTS_OPTIONS.map((n) => (
                          <SelectItem key={n} value={String(n)}>
                            {n} results
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {isCustomSource && (
                <div className="space-y-1.5">
                  <Label>Custom domain</Label>
                  <Input
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    placeholder="e.g. richmondfed.org"
                  />
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>From date</Label>
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>To date</Label>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
                {showFileType && (
                  <div className="space-y-1.5">
                    <Label>Max results</Label>
                    <Select
                      value={String(maxResults)}
                      onValueChange={(v) => setMaxResults(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue>{maxResults} results</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {MAX_RESULTS_OPTIONS.map((n) => (
                          <SelectItem key={n} value={String(n)}>
                            {n} results
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Live query preview */}
              <div className="space-y-1.5 rounded-md border bg-muted/40 p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                    Live query preview
                  </Label>
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    runs exactly as shown
                  </span>
                </div>
                <code className="block break-words font-mono text-sm">
                  {generatedQuery || (
                    <span className="text-muted-foreground">
                      Enter search terms…
                    </span>
                  )}
                </code>
                {previewUrl && (
                  <code className="block break-all font-mono text-xs text-muted-foreground">
                    {previewUrl}
                  </code>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <Button type="submit" disabled={!canSubmit}>
                  {runSearch.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Search
                </Button>
                {methodBlocked && (
                  <span className="text-xs text-muted-foreground">
                    Selected method requires a SerpAPI key.
                  </span>
                )}
              </div>

              <Separator />
              <MethodGuide />
            </form>
          </CardContent>
        </Card>

        {/* Section 2: Results */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <FileDown className="h-4 w-4" /> Search results
              </span>
              {executedQuery && (
                <span className="text-xs font-normal text-muted-foreground">
                  {results.length} result{results.length === 1 ? "" : "s"}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {searchSummary && (
              <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 rounded-md border bg-muted/40 p-3 text-sm">
                <span>
                  <span className="text-muted-foreground">Geography:</span>{" "}
                  <span className="font-medium">
                    {geographyLabel(searchSummary.geography)}
                  </span>
                </span>
                <span>
                  <span className="text-muted-foreground">Method:</span>{" "}
                  <span className="font-medium">
                    {methodLabel(searchSummary.method)}
                  </span>
                </span>
              </div>
            )}
            {runSearch.isPending ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching…
              </div>
            ) : runSearch.isError ? (
              <p className="py-8 text-center text-sm text-destructive">
                {getErrorMessage(runSearch.error)}
              </p>
            ) : !runSearch.data ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Configure a search above and press Search to see results.
              </p>
            ) : results.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No results found for this query.
              </p>
            ) : (
              <div className="space-y-3">
                {results.map((r, idx) => (
                  <ResultCard
                    key={`${r.url}-${idx}`}
                    result={r}
                    onDownload={handleDownload}
                    downloading={downloadingUrl === r.url}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 3: History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <History className="h-4 w-4" /> Download &amp; search history
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearHistory}
                disabled={clearHistory.isPending}
              >
                <Trash2 className="h-4 w-4" /> Clear
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="searches">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="searches">Searches</TabsTrigger>
                <TabsTrigger value="downloads">Downloads</TabsTrigger>
              </TabsList>

              <TabsContent value="searches" className="mt-4 space-y-2">
                {!searchHistory.data || searchHistory.data.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No searches yet.
                  </p>
                ) : (
                  searchHistory.data.map((h) => (
                    <div
                      key={h.id}
                      className="space-y-1 rounded-md border p-3 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{h.indicator}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(h.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <code className="block break-words font-mono text-xs text-muted-foreground">
                        {h.generatedQuery}
                      </code>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-muted-foreground">
                        <Badge variant="outline">
                          {methodLabel(h.method)}
                        </Badge>
                        <Badge variant="secondary">
                          {geographyLabel(h.geography)}
                        </Badge>
                        {h.source && <span className="font-mono">{h.source}</span>}
                        {h.fileType && (
                          <Badge variant="outline" className="uppercase">
                            {h.fileType}
                          </Badge>
                        )}
                        <span>{h.resultCount} results</span>
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>

              <TabsContent value="downloads" className="mt-4 space-y-2">
                {!downloadHistory.data || downloadHistory.data.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No downloads yet.
                  </p>
                ) : (
                  downloadHistory.data.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="truncate font-medium">{d.title}</div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="secondary" className="uppercase">
                            {d.fileType}
                          </Badge>
                          <span className="font-mono">{d.source}</span>
                          <span>{new Date(d.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                      <a href={fileUrl(d.id)} download={d.filename}>
                        <Button variant="ghost" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                      </a>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
