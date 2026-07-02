import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  downloadDocument,
  runBatchSearch,
  useClearHistory,
  useGetConfig,
  useListDownloadHistory,
  useListSearchHistory,
  getListDownloadHistoryQueryKey,
  getListSearchHistoryQueryKey,
  type SearchHistoryEntry,
  type SearchInput,
  type SearchMethod,
  type SearchResponseIndicatorResultsItem,
  type SearchResultDoc,
} from "@workspace/api-client-react";
import {
  BUILT_IN_CONTEXT_PRESETS,
  CONTEXT_GROUPS,
  DEFAULT_CONTEXT_VALUES,
  DEFAULT_GEOGRAPHY,
  DEFAULT_INDICATOR_IDS,
  FILE_TYPES,
  GEOGRAPHIES,
  INDICATORS,
  MAX_RESULTS_OPTIONS,
  SEARCH_METHODS,
  SOURCES,
  buildGoogleNewsRssUrl,
  buildSearchQuery,
  contextKey,
  geographyLabel,
  getIndicator,
  getSource,
  indicatorLabel,
  isDocumentMethod,
  methodLabel,
  methodRequiresApiKey,
  normalizeContextPhrase,
  normalizeDomain,
  searchIndicators,
  uniqueContextValues,
  type ContextPreset,
  type FileType,
  type IndicatorDef,
  type SearchConfig,
} from "@workspace/finder-core";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MethodGuide } from "@/components/finder/method-guide";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Clipboard,
  Download,
  Edit2,
  FileDown,
  Filter,
  History,
  KeyRound,
  Loader2,
  PauseCircle,
  Play,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";

const ANY = "any";
const PRESET_STORAGE_KEY = "economic-document-finder.context-presets";
const CUSTOM_CONTEXT_STORAGE_KEY = "economic-document-finder.custom-context";

type ProgressStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "failed"
  | "cancelled";

type CustomContext = {
  id: string;
  value: string;
};

type IndicatorProgress = {
  indicatorId: string;
  indicatorName: string;
  query: string;
  status: ProgressStatus;
  error: string | null;
  results: SearchResultDoc[];
};

type CombinedResult = {
  canonicalUrl: string;
  result: SearchResultDoc;
  matchedIndicators: string[];
  queries: string[];
  contextUsed: string[];
};

type BatchHistory = {
  batchId: string;
  rows: SearchHistoryEntry[];
  createdAt: string;
  selectedIndicators: string[];
  context: string[];
  customContext: string[];
  generatedQueries: Record<string, string>;
  totalRequests: number;
  completed: number;
  failed: number;
  status: string;
  resultCount: number;
};

function getErrorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const anyErr = err as { data?: { error?: string }; message?: string };
    if (anyErr.data?.error) return anyErr.data.error;
    if (anyErr.message) return anyErr.message;
  }
  return "Something went wrong. Please try again.";
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function makeBatchId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) => {
    const bytes = new Uint8Array(1);
    const value =
      typeof globalThis.crypto?.getRandomValues === "function"
        ? globalThis.crypto.getRandomValues(bytes)[0]
        : Math.floor(Math.random() * 256);
    return (Number(char) ^ (value & (15 >> (Number(char) / 4)))).toString(16);
  });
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

function canonicalUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.searchParams.sort();
    parsed.hostname = parsed.hostname.toLowerCase();
    return parsed.toString().replace(/\/$/, "");
  } catch {
    return url.trim().toLowerCase();
  }
}

function isChecked(value: boolean | "indeterminate"): boolean {
  return value === true;
}

function contextArray(customContext: CustomContext[]): string[] {
  return customContext.map((c) => c.value);
}

function mergeUnique<T>(values: readonly T[]): T[] {
  return Array.from(new Set(values));
}

function formatStatus(status: string): string {
  return status.replace(/_/g, " ");
}

function groupHistory(rows: readonly SearchHistoryEntry[]): BatchHistory[] {
  const map = new Map<string, SearchHistoryEntry[]>();
  for (const row of rows) {
    const key = row.batchId ?? row.id;
    map.set(key, [...(map.get(key) ?? []), row]);
  }

  return Array.from(map.entries())
    .map(([batchId, batchRows]) => {
      const sorted = [...batchRows].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      const first = sorted[0] as SearchHistoryEntry;
      const selectedIndicators =
        first.selectedIndicators ??
        sorted.map((r) => r.indicatorId).filter(Boolean) as string[];
      const generatedQueries =
        first.generatedQueries ??
        Object.fromEntries(
          sorted.map((r) => [r.indicatorId ?? r.indicator, r.generatedQuery]),
        );
      const completed = sorted.filter((r) => r.status !== "failed").length;
      const failed = sorted.filter((r) => r.status === "failed").length;
      const totalRequests = first.totalRequests ?? selectedIndicators.length;
      return {
        batchId,
        rows: sorted,
        createdAt: first.createdAt,
        selectedIndicators,
        context: first.context ?? [],
        customContext: first.customContext ?? [],
        generatedQueries,
        totalRequests,
        completed,
        failed,
        status:
          completed + failed < totalRequests
            ? "partial"
            : failed > 0
              ? "partial"
              : "completed",
        resultCount: sorted.reduce((sum, row) => sum + row.resultCount, 0),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export default function FinderPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: appConfig } = useGetConfig();
  const searchHistory = useListSearchHistory();
  const downloadHistory = useListDownloadHistory();
  const clearHistory = useClearHistory();

  const serpApiConfigured = appConfig?.serpApiConfigured ?? false;

  const [selectedIndicatorIds, setSelectedIndicatorIds] = useState<string[]>(
    [...DEFAULT_INDICATOR_IDS],
  );
  const [indicatorSearch, setIndicatorSearch] = useState("");
  const [highlightedIndicator, setHighlightedIndicator] = useState(0);
  const [selectAllWasUsed, setSelectAllWasUsed] = useState(false);

  const [method, setMethod] = useState<SearchMethod>("serpapi_files");
  const [geography, setGeography] = useState<string>(DEFAULT_GEOGRAPHY);
  const [sourceValue, setSourceValue] = useState(ANY);
  const [customDomain, setCustomDomain] = useState("");
  const [fileType, setFileType] = useState<FileType | typeof ANY>("pdf");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [maxResults, setMaxResults] = useState(10);

  const [selectedContext, setSelectedContext] = useState<string[]>([
    ...DEFAULT_CONTEXT_VALUES,
  ]);
  const [customContext, setCustomContext] = useState<CustomContext[]>([]);
  const [customContextInput, setCustomContextInput] = useState("");
  const [contextError, setContextError] = useState<string | null>(null);
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [editingCustomValue, setEditingCustomValue] = useState("");

  const [userPresets, setUserPresets] = useState<ContextPreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renamingPresetValue, setRenamingPresetValue] = useState("");

  const [expandedQueries, setExpandedQueries] = useState<Set<string>>(
    () => new Set(DEFAULT_INDICATOR_IDS),
  );
  const [showAllConfirm, setShowAllConfirm] = useState(false);
  const [pendingConfirmedSearch, setPendingConfirmedSearch] = useState(false);

  const [progressRows, setProgressRows] = useState<IndicatorProgress[]>([]);
  const [batchStatus, setBatchStatus] = useState<
    "idle" | "running" | "completed" | "partial" | "cancelled"
  >("idle");
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);

  const [resultView, setResultView] = useState<"grouped" | "combined">("grouped");
  const [filterIndicator, setFilterIndicator] = useState(ANY);
  const [filterSource, setFilterSource] = useState(ANY);
  const [filterMethod, setFilterMethod] = useState<SearchMethod | typeof ANY>(ANY);
  const [filterFileType, setFilterFileType] = useState<FileType | typeof ANY>(ANY);
  const [filterTrusted, setFilterTrusted] = useState<"all" | "trusted" | "unverified">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "successful" | "failed">("all");

  const cancelRequestedRef = useRef(false);
  const activeControllersRef = useRef<Map<string, AbortController>>(new Map());
  const progressRowsRef = useRef<IndicatorProgress[]>([]);

  function updateProgressRows(
    updater: (current: IndicatorProgress[]) => IndicatorProgress[],
  ) {
    setProgressRows((current) => {
      const next = updater(current);
      progressRowsRef.current = next;
      return next;
    });
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ContextPreset[];
        setUserPresets(parsed.filter((p) => !p.builtIn));
      }
    } catch {
      setUserPresets([]);
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_CONTEXT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        setCustomContext(
          uniqueContextValues(parsed).map((value) => ({ id: uid("ctx"), value })),
        );
      }
    } catch {
      setCustomContext([]);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(userPresets));
  }, [userPresets]);

  useEffect(() => {
    window.localStorage.setItem(
      CUSTOM_CONTEXT_STORAGE_KEY,
      JSON.stringify(contextArray(customContext)),
    );
  }, [customContext]);

  useEffect(() => {
    if (appConfig && !serpApiConfigured && methodRequiresApiKey(method)) {
      setMethod("google_news_rss");
    }
  }, [appConfig, method, serpApiConfigured]);

  const sourceDomain =
    sourceValue === "custom"
      ? normalizeDomain(customDomain) || null
      : getSource(sourceValue)?.domain ?? null;

  const showFileType = isDocumentMethod(method);
  const effectiveFileType: FileType | null = showFileType
    ? fileType === ANY
      ? null
      : fileType
    : null;

  const filteredIndicators = useMemo(
    () => searchIndicators(indicatorSearch),
    [indicatorSearch],
  );

  const selectedIndicators = useMemo(
    () =>
      selectedIndicatorIds
        .map((id) => getIndicator(id))
        .filter((i): i is IndicatorDef => Boolean(i)),
    [selectedIndicatorIds],
  );

  const selectedContextValues = useMemo(
    () => uniqueContextValues(selectedContext),
    [selectedContext],
  );

  const customContextValues = useMemo(
    () => uniqueContextValues(contextArray(customContext)),
    [customContext],
  );

  const totalSelectedContext = useMemo(
    () => uniqueContextValues([...selectedContextValues, ...customContextValues]),
    [customContextValues, selectedContextValues],
  );

  const queryConfigs = useMemo(() => {
    return selectedIndicators.map((indicator): SearchConfig => ({
      indicatorId: indicator.value,
      indicatorLabel: indicator.name,
      indicatorTerms: indicator.searchTerms,
      context: selectedContextValues,
      customContext: customContextValues,
      sourceDomain,
      fileType: effectiveFileType,
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
      maxResults,
      method,
      geography,
    }));
  }, [
    customContextValues,
    dateFrom,
    dateTo,
    effectiveFileType,
    geography,
    maxResults,
    method,
    selectedContextValues,
    selectedIndicators,
    sourceDomain,
  ]);

  const queryPreviews = useMemo(
    () =>
      Object.fromEntries(
        queryConfigs.map((config) => [config.indicatorId, buildSearchQuery(config)]),
      ),
    [queryConfigs],
  );

  const methodNeedsKey = methodRequiresApiKey(method);
  const methodBlocked = methodNeedsKey && !serpApiConfigured;
  const estimatedRequests = selectedIndicatorIds.length;
  const estimatedCredits = methodNeedsKey ? estimatedRequests : 0;
  const allIndicatorsSelected = selectedIndicatorIds.length === INDICATORS.length;

  const canSubmit =
    selectedIndicatorIds.length > 0 &&
    totalSelectedContext.length > 0 &&
    (!sourceValue || sourceValue !== "custom" || Boolean(sourceDomain)) &&
    !methodBlocked &&
    batchStatus !== "running";

  const presets = useMemo(
    () => [...BUILT_IN_CONTEXT_PRESETS, ...userPresets],
    [userPresets],
  );

  const historyBatches = useMemo(
    () => groupHistory(searchHistory.data ?? []),
    [searchHistory.data],
  );

  function toggleIndicator(id: string) {
    setSelectedIndicatorIds((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      if (next.length !== INDICATORS.length) setSelectAllWasUsed(false);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedIndicatorIds((current) =>
      mergeUnique([...current, ...filteredIndicators.map((i) => i.value)]),
    );
    if (filteredIndicators.length !== INDICATORS.length) {
      setSelectAllWasUsed(false);
    }
  }

  function selectAllIndicators() {
    setSelectedIndicatorIds(INDICATORS.map((i) => i.value));
    setSelectAllWasUsed(true);
  }

  function clearIndicators() {
    setSelectedIndicatorIds([]);
    setSelectAllWasUsed(false);
  }

  function handleIndicatorKeyboard(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndicator((index) =>
        Math.min(index + 1, filteredIndicators.length - 1),
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndicator((index) => Math.max(index - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const indicator = filteredIndicators[highlightedIndicator];
      if (indicator) toggleIndicator(indicator.value);
    }
  }

  function toggleContext(value: string) {
    setContextError(null);
    setSelectedContext((current) =>
      current.some((v) => contextKey(v) === contextKey(value))
        ? current.filter((v) => contextKey(v) !== contextKey(value))
        : [...current, value],
    );
  }

  function addCustomContext() {
    const normalized = normalizeContextPhrase(customContextInput);
    const duplicate = [...selectedContextValues, ...customContextValues].some(
      (v) => contextKey(v) === contextKey(normalized),
    );
    if (!normalized) {
      setContextError("Enter a context phrase first.");
      return;
    }
    if (duplicate) {
      setContextError("That context phrase already exists.");
      return;
    }
    setCustomContext((current) => [...current, { id: uid("ctx"), value: normalized }]);
    setCustomContextInput("");
    setContextError(null);
  }

  function saveCustomContextEdit(id: string) {
    const normalized = normalizeContextPhrase(editingCustomValue);
    const duplicate = [...selectedContextValues, ...customContextValues].some(
      (v) =>
        contextKey(v) === contextKey(normalized) &&
        contextKey(v) !==
          contextKey(customContext.find((item) => item.id === id)?.value ?? ""),
    );
    if (!normalized) {
      setContextError("Context phrases cannot be empty.");
      return;
    }
    if (duplicate) {
      setContextError("That context phrase already exists.");
      return;
    }
    setCustomContext((current) =>
      current.map((item) =>
        item.id === id ? { ...item, value: normalized } : item,
      ),
    );
    setEditingCustomId(null);
    setEditingCustomValue("");
    setContextError(null);
  }

  function applyPreset(preset: ContextPreset) {
    setSelectedContext(uniqueContextValues(preset.values));
    setCustomContext([]);
    setContextError(null);
  }

  function savePreset() {
    const name = normalizeContextPhrase(presetName);
    if (!name) {
      setContextError("Preset name is required.");
      return;
    }
    setUserPresets((current) => [
      ...current,
      {
        id: uid("preset"),
        name,
        values: totalSelectedContext,
        builtIn: false,
      },
    ]);
    setPresetName("");
  }

  function updatePreset(id: string) {
    setUserPresets((current) =>
      current.map((preset) =>
        preset.id === id ? { ...preset, values: totalSelectedContext } : preset,
      ),
    );
  }

  function copyText(text: string, label: string) {
    navigator.clipboard
      ?.writeText(text)
      .then(() => toast({ title: `${label} copied` }))
      .catch(() =>
        toast({
          title: "Copy failed",
          description: "Clipboard access was not available.",
          variant: "destructive",
        }),
      );
  }

  function progressSummary(rows = progressRows) {
    return {
      completed: rows.filter((r) => r.status === "completed").length,
      failed: rows.filter((r) => r.status === "failed").length,
      inProgress: rows.filter((r) => r.status === "in_progress").length,
      pending: rows.filter((r) => r.status === "pending").length,
      cancelled: rows.filter((r) => r.status === "cancelled").length,
    };
  }

  function buildBatchSearchInput(
    batchId: string,
    indicatorIds: readonly string[],
  ): SearchInput {
    return {
      batchId,
      indicatorIds: [...indicatorIds],
      selectAllUsed: selectAllWasUsed && indicatorIds.length === INDICATORS.length,
      geography,
      method: method === "serpapi_files" ? "google_file_serpapi" : method,
      source: sourceDomain,
      fileType: effectiveFileType,
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
      context: selectedContextValues,
      customContext: customContextValues,
      maxResultsPerIndicator: maxResults,
      batchTotal: indicatorIds.length,
    };
  }

  function toProgressStatus(
    status: SearchResponseIndicatorResultsItem["status"],
  ): ProgressStatus {
    if (status === "failed") return "failed";
    if (status === "cancelled") return "cancelled";
    if (status === "pending") return "pending";
    return "completed";
  }

  function mergeBatchResults(
    indicatorIds: readonly string[],
    currentRows: readonly IndicatorProgress[],
    results: readonly SearchResponseIndicatorResultsItem[],
  ): IndicatorProgress[] {
    const currentById = new Map(currentRows.map((row) => [row.indicatorId, row]));
    const resultById = new Map(results.map((result) => [result.indicatorId, result]));

    return indicatorIds.map((id) => {
      const current = currentById.get(id) ?? {
        indicatorId: id,
        indicatorName: indicatorLabel(id),
        query: queryPreviews[id] ?? "",
        status: "pending" as const,
        error: null,
        results: [],
      };
      const result = resultById.get(id);

      if (!result) {
        return {
          ...current,
          status: "failed" as const,
          error: "Search returned no indicator result.",
          results: [],
        };
      }

      return {
        ...current,
        indicatorName: result.indicatorName || current.indicatorName,
        query: result.query || current.query,
        status: toProgressStatus(result.status),
        error: result.error ?? null,
        results: result.results,
      };
    });
  }

  async function executeBatch(
    batchId: string,
    indicatorIds: readonly string[],
  ): Promise<SearchResponseIndicatorResultsItem[]> {
    const controller = new AbortController();
    activeControllersRef.current.set(batchId, controller);
    try {
      const response = await runBatchSearch(
        buildBatchSearchInput(batchId, indicatorIds),
        { signal: controller.signal },
      );
      setActiveBatchId(response.batchId);
      return response.indicatorResults;
    } finally {
      activeControllersRef.current.delete(batchId);
    }
  }

  async function startBatch(force = false) {
    if (!canSubmit) return;
    if (selectAllWasUsed && allIndicatorsSelected && !force) {
      setShowAllConfirm(true);
      return;
    }

    const ids = [...selectedIndicatorIds];
    const batchId = makeBatchId();
    setActiveBatchId(batchId);
    setBatchStatus("running");
    cancelRequestedRef.current = false;
    activeControllersRef.current.clear();
    const initialRows = ids.map((id): IndicatorProgress => ({
      indicatorId: id,
      indicatorName: indicatorLabel(id),
      query: queryPreviews[id] ?? "",
      status: "in_progress",
      error: null,
      results: [],
    }));
    progressRowsRef.current = initialRows;
    setProgressRows(initialRows);

    try {
      const results = await executeBatch(batchId, ids);
      if (cancelRequestedRef.current) return;

      const finalRows = mergeBatchResults(ids, progressRowsRef.current, results);
      progressRowsRef.current = finalRows;
      setProgressRows(finalRows);

      const finalSummary = progressSummary(finalRows);
      setBatchStatus(finalSummary.failed > 0 ? "partial" : "completed");
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      const finalRows = progressRowsRef.current.map((row) =>
        row.status === "pending" || row.status === "in_progress"
          ? {
              ...row,
              status: aborted || cancelRequestedRef.current ? "cancelled" as const : "failed" as const,
              error: aborted || cancelRequestedRef.current ? "Cancelled" : getErrorMessage(err),
            }
          : row,
      );
      progressRowsRef.current = finalRows;
      setProgressRows(finalRows);
      setBatchStatus(aborted || cancelRequestedRef.current ? "cancelled" : "partial");
    } finally {
      queryClient.invalidateQueries({ queryKey: getListSearchHistoryQueryKey() });
    }
  }

  function cancelBatch() {
    cancelRequestedRef.current = true;
    activeControllersRef.current.forEach((controller) => controller.abort());
    updateProgressRows((current) =>
      current.map((row) =>
        row.status === "pending" || row.status === "in_progress"
          ? { ...row, status: "cancelled" }
          : row,
      ),
    );
    setBatchStatus("cancelled");
  }

  async function retryIndicator(indicatorId: string) {
    const batchId = makeBatchId();
    setActiveBatchId(batchId);
    updateProgressRows((current) =>
      current.map((row) =>
        row.indicatorId === indicatorId
          ? { ...row, status: "in_progress", error: null, results: [] }
          : row,
      ),
    );
    try {
      const results = await executeBatch(batchId, [indicatorId]);
      const [retryRow] = mergeBatchResults(
        [indicatorId],
        progressRowsRef.current,
        results,
      );
      if (!retryRow) throw new Error("Search returned no indicator result.");

      const finalRows = progressRowsRef.current.map((row) =>
        row.indicatorId === indicatorId ? retryRow : row,
      );
      progressRowsRef.current = finalRows;
      setProgressRows(finalRows);
      const finalSummary = progressSummary(finalRows);
      setBatchStatus(finalSummary.failed > 0 ? "partial" : "completed");
      queryClient.invalidateQueries({ queryKey: getListSearchHistoryQueryKey() });
    } catch (err) {
      updateProgressRows((current) =>
        current.map((row) =>
          row.indicatorId === indicatorId
            ? { ...row, status: "failed", error: getErrorMessage(err) }
            : row,
        ),
      );
    }
  }

  async function handleDownload(result: SearchResultDoc) {
    setDownloadingUrl(result.url);
    try {
      const record = await downloadDocument({
        url: result.url,
        title: result.title,
        method: result.method,
        fileType: result.fileType,
      });
      triggerBrowserDownload(record.id, record.filename);
      queryClient.invalidateQueries({ queryKey: getListDownloadHistoryQueryKey() });
      toast({ title: "Download ready", description: record.filename });
    } catch (err) {
      toast({
        title: "Download failed",
        description: getErrorMessage(err),
        variant: "destructive",
      });
    } finally {
      setDownloadingUrl(null);
    }
  }

  function handleClearHistory() {
    clearHistory.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSearchHistoryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListDownloadHistoryQueryKey() });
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

  function restoreHistoryBatch(batch: BatchHistory) {
    setSelectedIndicatorIds(batch.selectedIndicators);
    setSelectedContext(batch.context.length ? batch.context : [...DEFAULT_CONTEXT_VALUES]);
    setCustomContext(batch.customContext.map((value) => ({ id: uid("ctx"), value })));
    const first = batch.rows[0];
    if (first) {
      setGeography(first.geography);
      setMethod(first.method);
      setSourceValue(first.source ? "custom" : ANY);
      setCustomDomain(first.source ?? "");
      setFileType((first.fileType as FileType | null) ?? "pdf");
      setDateFrom(first.dateFrom ?? "");
      setDateTo(first.dateTo ?? "");
      setMaxResults(first.maxResults);
    }
    toast({ title: "Batch restored" });
  }

  const filteredProgressRows = useMemo(() => {
    return progressRows.filter((row) => {
      if (filterIndicator !== ANY && row.indicatorId !== filterIndicator) return false;
      if (filterStatus === "successful" && row.status !== "completed") return false;
      if (filterStatus === "failed" && row.status !== "failed") return false;
      return true;
    });
  }, [filterIndicator, filterStatus, progressRows]);

  const allResults = useMemo(
    () =>
      filteredProgressRows.flatMap((row) =>
        row.results.map((result) => ({ result, status: row.status })),
      ),
    [filteredProgressRows],
  );

  const filteredResults = useMemo(() => {
    return allResults.filter(({ result }) => {
      if (filterMethod !== ANY && result.method !== filterMethod) return false;
      if (filterSource !== ANY && result.domain !== filterSource) return false;
      if (filterFileType !== ANY && result.fileType !== filterFileType) return false;
      if (filterTrusted === "trusted" && !result.trusted) return false;
      if (filterTrusted === "unverified" && result.trusted) return false;
      return true;
    });
  }, [allResults, filterFileType, filterMethod, filterSource, filterTrusted]);

  const combinedResults = useMemo(() => {
    const map = new Map<string, CombinedResult>();
    for (const { result } of filteredResults) {
      const key = canonicalUrl(result.url);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          canonicalUrl: key,
          result,
          matchedIndicators: [result.indicatorName],
          queries: [result.query],
          contextUsed: result.contextUsed,
        });
      } else {
        existing.matchedIndicators = mergeUnique([
          ...existing.matchedIndicators,
          result.indicatorName,
        ]);
        existing.queries = mergeUnique([...existing.queries, result.query]);
        existing.contextUsed = uniqueContextValues([
          ...existing.contextUsed,
          ...result.contextUsed,
        ]);
      }
    }
    return Array.from(map.values());
  }, [filteredResults]);

  const resultSources = useMemo(
    () =>
      mergeUnique(
        progressRows.flatMap((row) => row.results.map((result) => result.domain)),
      ).filter(Boolean),
    [progressRows],
  );

  const summary = progressSummary();
  const currentIndicator = progressRows.find((row) => row.status === "in_progress");
  const rssPreviewUrl =
    method === "google_news_rss" && queryConfigs.length === 1
      ? buildGoogleNewsRssUrl(buildSearchQuery(queryConfigs[0] as SearchConfig), geography)
      : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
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
            Discover and securely download US macroeconomic data and documents from official sources.
          </p>
        </header>

        {!serpApiConfigured && (
          <Alert>
            <KeyRound className="h-4 w-4" />
            <AlertTitle>SerpAPI key not configured</AlertTitle>
            <AlertDescription>
              Google News RSS works without a key. SerpAPI file and news searches are disabled until
              <code className="mx-1 font-mono">SERPAPI_KEY</code>
              is available to the API server.
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Search className="h-4 w-4" /> Search configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label>Economic Indicators</Label>
                <span className="text-xs text-muted-foreground">
                  {selectedIndicatorIds.length} indicator{selectedIndicatorIds.length === 1 ? "" : "s"} selected
                </span>
              </div>
              <Input
                value={indicatorSearch}
                onChange={(e) => {
                  setIndicatorSearch(e.target.value);
                  setHighlightedIndicator(0);
                }}
                onKeyDown={handleIndicatorKeyboard}
                placeholder="Search indicators by name, code, category, or synonym"
              />
              <div className="flex flex-wrap gap-2">
                {selectedIndicators.map((indicator) => (
                  <Badge key={indicator.value} variant="secondary" className="gap-1">
                    {indicator.abbreviation || indicator.name}
                    <button
                      type="button"
                      onClick={() => toggleIndicator(indicator.value)}
                      aria-label={`Remove ${indicator.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={selectAllVisible}>
                  Select All Visible
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={selectAllIndicators}>
                  Select All Indicators
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={clearIndicators}>
                  Clear All
                </Button>
              </div>
              <div className="max-h-64 overflow-y-auto rounded-md border">
                {filteredIndicators.map((indicator, index) => {
                  const selected = selectedIndicatorIds.includes(indicator.value);
                  return (
                    <button
                      type="button"
                      key={indicator.value}
                      onClick={() => toggleIndicator(indicator.value)}
                      className={`flex w-full items-center gap-3 border-b px-3 py-2 text-left text-sm last:border-b-0 ${
                        index === highlightedIndicator ? "bg-muted" : "hover:bg-muted/60"
                      }`}
                    >
                      <Checkbox checked={selected} aria-label={indicator.name} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{indicator.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {indicator.code} - {indicator.abbreviation} - {indicator.category}
                        </span>
                      </span>
                    </button>
                  );
                })}
                {filteredIndicators.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    No indicators match that search.
                  </p>
                )}
              </div>
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Search method</Label>
                <Select value={method} onValueChange={(v) => setMethod(v as SearchMethod)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEARCH_METHODS.map((m) => {
                      const disabled = m.requiresApiKey && !serpApiConfigured;
                      return (
                        <SelectItem key={m.value} value={m.value} disabled={disabled}>
                          {m.label}
                          {disabled ? " (needs key)" : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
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
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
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
              <div className="space-y-1.5">
                <Label>{showFileType ? "File type" : "Max results"}</Label>
                {showFileType ? (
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
                ) : (
                  <Select value={String(maxResults)} onValueChange={(v) => setMaxResults(Number(v))}>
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
                )}
              </div>
            </div>

            {sourceValue === "custom" && (
              <div className="space-y-1.5">
                <Label>Custom domain</Label>
                <Input
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="e.g. richmondfed.org"
                />
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label>From date</Label>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>To date</Label>
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
              {showFileType && (
                <div className="space-y-1.5">
                  <Label>Max results per indicator</Label>
                  <Select value={String(maxResults)} onValueChange={(v) => setMaxResults(Number(v))}>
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

            <Separator />

            <section className="space-y-4">
              <div>
                <h2 className="text-sm font-medium">Additional Search Context</h2>
                <p className="text-xs text-muted-foreground">
                  Context terms are grouped with OR and added to every generated indicator query.
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {CONTEXT_GROUPS.map((group) => (
                  <div key={group.id} className="space-y-2 rounded-md border p-3">
                    <div className="text-sm font-medium">{group.label}</div>
                    <div className="flex flex-wrap gap-2">
                      {group.options.map((option) => {
                        const selected = selectedContextValues.some(
                          (v) => contextKey(v) === contextKey(option),
                        );
                        return (
                          <Button
                            type="button"
                            key={option}
                            variant={selected ? "default" : "outline"}
                            size="sm"
                            onClick={() => toggleContext(option)}
                          >
                            {selected && <Check className="h-3.5 w-3.5" />}
                            {option}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 rounded-md border p-3">
                <Label>Add custom context</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={customContextInput}
                    onChange={(e) => setCustomContextInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomContext();
                      }
                    }}
                    placeholder="Example: economist forecast revision"
                  />
                  <Button type="button" onClick={addCustomContext}>Add</Button>
                </div>
                {contextError && <p className="text-sm text-destructive">{contextError}</p>}
                <div className="flex flex-wrap gap-2">
                  {customContext.map((item) =>
                    editingCustomId === item.id ? (
                      <span key={item.id} className="inline-flex items-center gap-1 rounded-md border px-2 py-1">
                        <Input
                          value={editingCustomValue}
                          onChange={(e) => setEditingCustomValue(e.target.value)}
                          className="h-7 w-56"
                        />
                        <Button type="button" size="sm" variant="ghost" onClick={() => saveCustomContextEdit(item.id)}>
                          <Check className="h-4 w-4" />
                        </Button>
                      </span>
                    ) : (
                      <Badge key={item.id} variant="secondary" className="gap-1">
                        {item.value}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCustomId(item.id);
                            setEditingCustomValue(item.value);
                          }}
                          aria-label={`Edit ${item.value}`}
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomContext((current) => current.filter((c) => c.id !== item.id))}
                          aria-label={`Delete ${item.value}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ),
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedContext([...DEFAULT_CONTEXT_VALUES])}>
                    Restore default context
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => {
                    setSelectedContext([]);
                    setCustomContext([]);
                  }}>
                    Clear all context
                  </Button>
                </div>
              </div>

              <div className="space-y-3 rounded-md border p-3">
                <div className="flex items-center justify-between gap-3">
                  <Label>Context presets</Label>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setUserPresets([])}>
                    Restore built-ins
                  </Button>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {presets.map((preset) => (
                    <div key={preset.id} className="space-y-2 rounded-md bg-muted/30 p-2">
                      <div className="flex items-center justify-between gap-2">
                        {renamingPresetId === preset.id ? (
                          <Input
                            value={renamingPresetValue}
                            onChange={(e) => setRenamingPresetValue(e.target.value)}
                            className="h-8"
                          />
                        ) : (
                          <span className="text-sm font-medium">{preset.name}</span>
                        )}
                        <div className="flex gap-1">
                          <Button type="button" variant="ghost" size="sm" onClick={() => applyPreset(preset)}>
                            Apply
                          </Button>
                          {!preset.builtIn && (
                            <>
                              <Button type="button" variant="ghost" size="sm" onClick={() => updatePreset(preset.id)}>
                                <Save className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (renamingPresetId === preset.id) {
                                    const name = normalizeContextPhrase(renamingPresetValue);
                                    if (name) {
                                      setUserPresets((current) =>
                                        current.map((p) => p.id === preset.id ? { ...p, name } : p),
                                      );
                                    }
                                    setRenamingPresetId(null);
                                  } else {
                                    setRenamingPresetId(preset.id);
                                    setRenamingPresetValue(preset.name);
                                  }
                                }}
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setUserPresets((current) => current.filter((p) => p.id !== preset.id))}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{preset.values.join(", ")}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="New preset name" />
                  <Button type="button" onClick={savePreset}>Save New Preset</Button>
                </div>
              </div>
            </section>

            <Separator />

            <section className="space-y-3 rounded-md border bg-muted/30 p-3">
              <div className="grid gap-2 text-sm md:grid-cols-4">
                <span>{estimatedRequests} indicator{estimatedRequests === 1 ? "" : "s"} selected</span>
                <span>Method: {methodLabel(method)}</span>
                <span>Estimated searches: {estimatedRequests}</span>
                <span>
                  {methodNeedsKey ? "Estimated SerpAPI searches" : "Estimated RSS requests"}: {estimatedRequests}
                </span>
              </div>
              <div className="text-sm text-muted-foreground">SerpAPI credits: {estimatedCredits}</div>
              {estimatedRequests > 20 && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>This search will run {estimatedRequests} separate searches.</AlertTitle>
                  <AlertDescription>
                    Each successful SerpAPI request may consume one search credit.
                  </AlertDescription>
                </Alert>
              )}
            </section>

            <section className="space-y-3 rounded-md border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Query Preview</Label>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setExpandedQueries(new Set(selectedIndicatorIds))}>
                    Expand all
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setExpandedQueries(new Set())}>
                    Collapse all
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => copyText(Object.values(queryPreviews).join("\n\n"), "All queries")}
                  >
                    <Clipboard className="h-4 w-4" />
                    Copy all
                  </Button>
                </div>
              </div>
              {selectedIndicatorIds.length === 0 ? (
                <p className="text-sm text-muted-foreground">Select at least one indicator to preview queries.</p>
              ) : selectedIndicatorIds.length === 1 ? (
                <div className="space-y-2">
                  <code className="block whitespace-pre-wrap break-words rounded bg-background p-3 font-mono text-sm">
                    {queryPreviews[selectedIndicatorIds[0] as string]}
                  </code>
                  {rssPreviewUrl && (
                    <code className="block break-all rounded bg-background p-3 font-mono text-xs text-muted-foreground">
                      {rssPreviewUrl}
                    </code>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {selectedIndicatorIds.length} separate searches will be executed.
                  </p>
                  {selectedIndicators.map((indicator) => {
                    const expanded = expandedQueries.has(indicator.value);
                    const query = queryPreviews[indicator.value] ?? "";
                    return (
                      <div key={indicator.value} className="rounded-md border">
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                          onClick={() =>
                            setExpandedQueries((current) => {
                              const next = new Set(current);
                              if (next.has(indicator.value)) next.delete(indicator.value);
                              else next.add(indicator.value);
                              return next;
                            })
                          }
                        >
                          <span className="flex items-center gap-2 text-sm font-medium">
                            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            {indicator.name}
                          </span>
                          <Button type="button" variant="ghost" size="sm" onClick={(e) => {
                            e.stopPropagation();
                            copyText(query, `${indicator.name} query`);
                          }}>
                            <Clipboard className="h-4 w-4" />
                          </Button>
                        </button>
                        {expanded && (
                          <code className="block whitespace-pre-wrap break-words border-t bg-background p-3 font-mono text-sm">
                            {query}
                          </code>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" onClick={() => void startBatch()} disabled={!canSubmit}>
                {batchStatus === "running" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Search
              </Button>
              {batchStatus === "running" && (
                <Button type="button" variant="secondary" onClick={cancelBatch}>
                  <PauseCircle className="h-4 w-4" />
                  Cancel remaining
                </Button>
              )}
              {methodBlocked && (
                <span className="text-xs text-muted-foreground">
                  Selected method requires a SerpAPI key.
                </span>
              )}
            </div>

            <MethodGuide />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                <Loader2 className={`h-4 w-4 ${batchStatus === "running" ? "animate-spin" : ""}`} />
                Search progress
              </span>
              {progressRows.length > 0 && (
                <span className="text-xs font-normal text-muted-foreground">
                  Searching {summary.completed + summary.failed + summary.cancelled + summary.inProgress} of {progressRows.length} indicators
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {progressRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Progress appears here after a batch starts.
              </p>
            ) : (
              <>
                <div className="grid gap-2 text-sm sm:grid-cols-5">
                  <Badge variant="secondary">Completed: {summary.completed}</Badge>
                  <Badge variant="secondary">In progress: {summary.inProgress}</Badge>
                  <Badge variant="outline">Pending: {summary.pending}</Badge>
                  <Badge variant="outline">Failed: {summary.failed}</Badge>
                  <Badge variant="outline">Cancelled: {summary.cancelled}</Badge>
                </div>
                {currentIndicator && (
                  <div className="rounded-md border bg-muted/30 p-3 text-sm">
                    Current indicator: <span className="font-medium">{currentIndicator.indicatorName}</span>
                  </div>
                )}
                <div className="space-y-2">
                  {progressRows.map((row) => (
                    <div key={row.indicatorId} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium">{row.indicatorName}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatStatus(row.status)} - {row.results.length} result{row.results.length === 1 ? "" : "s"}
                          {row.error ? ` - ${row.error}` : ""}
                        </div>
                      </div>
                      {row.status === "failed" && (
                        <Button type="button" variant="secondary" size="sm" onClick={() => void retryIndicator(row.indicatorId)}>
                          <RotateCcw className="h-4 w-4" />
                          Retry
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Filter className="h-4 w-4" /> Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
              <Select value={filterIndicator} onValueChange={setFilterIndicator}>
                <SelectTrigger><SelectValue placeholder="Indicator" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All indicators</SelectItem>
                  {selectedIndicators.map((indicator) => (
                    <SelectItem key={indicator.value} value={indicator.value}>{indicator.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterMethod} onValueChange={(v) => setFilterMethod(v as SearchMethod | typeof ANY)}>
                <SelectTrigger><SelectValue placeholder="Method" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All methods</SelectItem>
                  {SEARCH_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterSource} onValueChange={setFilterSource}>
                <SelectTrigger><SelectValue placeholder="Source" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All sources</SelectItem>
                  {resultSources.map((source) => <SelectItem key={source} value={source}>{source}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterFileType} onValueChange={(v) => setFilterFileType(v as FileType | typeof ANY)}>
                <SelectTrigger><SelectValue placeholder="File type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All file types</SelectItem>
                  {FILE_TYPES.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterTrusted} onValueChange={(v) => setFilterTrusted(v as typeof filterTrusted)}>
                <SelectTrigger><SelectValue placeholder="Trusted" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All trust states</SelectItem>
                  <SelectItem value="trusted">Trusted only</SelectItem>
                  <SelectItem value="unverified">Unverified only</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v as typeof filterStatus)}>
                <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="successful">Successful</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Tabs value={resultView} onValueChange={(v) => setResultView(v as typeof resultView)}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="grouped">Grouped by indicator</TabsTrigger>
                <TabsTrigger value="combined">Combined results</TabsTrigger>
              </TabsList>
              <TabsContent value="grouped" className="mt-4 space-y-4">
                {filteredProgressRows.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">No results yet.</p>
                ) : (
                  filteredProgressRows.map((row) => (
                    <section key={row.indicatorId} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-medium">
                          {row.indicatorName} - {row.results.length} result{row.results.length === 1 ? "" : "s"}
                        </h3>
                        {row.status === "failed" && <Badge variant="outline">Failed</Badge>}
                      </div>
                      {row.status === "failed" ? (
                        <Alert>
                          <AlertTriangle className="h-4 w-4" />
                          <AlertTitle>{row.indicatorName} failed</AlertTitle>
                          <AlertDescription>{row.error}</AlertDescription>
                        </Alert>
                      ) : (
                        filteredResults
                          .filter(({ result }) => result.indicatorId === row.indicatorId)
                          .map(({ result }, index) => (
                            <ResultCardLite
                              key={`${result.url}-${index}`}
                              result={result}
                              matchedIndicators={[result.indicatorName]}
                              onDownload={handleDownload}
                              downloading={downloadingUrl === result.url}
                              onCopy={copyText}
                            />
                          ))
                      )}
                    </section>
                  ))
                )}
              </TabsContent>
              <TabsContent value="combined" className="mt-4 space-y-3">
                {combinedResults.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">No combined results yet.</p>
                ) : (
                  combinedResults.map((item) => (
                    <ResultCardLite
                      key={item.canonicalUrl}
                      result={item.result}
                      matchedIndicators={item.matchedIndicators}
                      queries={item.queries}
                      contextUsed={item.contextUsed}
                      onDownload={handleDownload}
                      downloading={downloadingUrl === item.result.url}
                      onCopy={copyText}
                    />
                  ))
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span className="flex items-center gap-2">
                <History className="h-4 w-4" /> Download &amp; search history
              </span>
              <Button variant="ghost" size="sm" onClick={handleClearHistory} disabled={clearHistory.isPending}>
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
              <TabsContent value="searches" className="mt-4 space-y-3">
                {historyBatches.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No searches yet.</p>
                ) : (
                  historyBatches.map((batch) => (
                    <div key={batch.batchId} className="space-y-2 rounded-md border p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-medium">
                            {batch.selectedIndicators.length} indicator batch - {batch.resultCount} results
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(batch.createdAt).toLocaleString()} - {formatStatus(batch.status)}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button type="button" variant="secondary" size="sm" onClick={() => restoreHistoryBatch(batch)}>
                            Restore
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => {
                            restoreHistoryBatch(batch);
                            setPendingConfirmedSearch(true);
                          }}>
                            <Play className="h-4 w-4" />
                            Repeat
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {batch.selectedIndicators.map((id) => (
                          <Badge key={id} variant="secondary">{indicatorLabel(id)}</Badge>
                        ))}
                      </div>
                      <details className="rounded-md bg-muted/30 p-2">
                        <summary className="cursor-pointer text-xs font-medium">Generated queries</summary>
                        <div className="mt-2 space-y-2">
                          {Object.entries(batch.generatedQueries).map(([id, query]) => (
                            <code key={id} className="block whitespace-pre-wrap break-words rounded bg-background p-2 font-mono text-xs">
                              {indicatorLabel(id)}: {query}
                            </code>
                          ))}
                        </div>
                      </details>
                    </div>
                  ))
                )}
              </TabsContent>
              <TabsContent value="downloads" className="mt-4 space-y-2">
                {!downloadHistory.data || downloadHistory.data.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No downloads yet.</p>
                ) : (
                  downloadHistory.data.map((d) => (
                    <div key={d.id} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
                      <div className="min-w-0 space-y-0.5">
                        <div className="truncate font-medium">{d.title}</div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="secondary" className="uppercase">{d.fileType}</Badge>
                          <span className="font-mono">{d.source}</span>
                          <span>{new Date(d.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                      <a href={fileUrl(d.id)} download={d.filename}>
                        <Button variant="ghost" size="sm"><Download className="h-4 w-4" /></Button>
                      </a>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showAllConfirm} onOpenChange={setShowAllConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Run all-indicator search?</DialogTitle>
            <DialogDescription>
              This will run {INDICATORS.length} separate searches using {methodLabel(method)}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <div>Total indicators: {INDICATORS.length}</div>
            <div>Total requests: {INDICATORS.length}</div>
            <div>Selected method: {methodLabel(method)}</div>
            <div>Estimated SerpAPI credits: {methodRequiresApiKey(method) ? INDICATORS.length : 0}</div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setShowAllConfirm(false)}>Cancel</Button>
            <Button type="button" onClick={() => {
              setShowAllConfirm(false);
              void startBatch(true);
            }}>
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {pendingConfirmedSearch && (
        <AutoStart
          onRun={() => {
            setPendingConfirmedSearch(false);
            void startBatch(true);
          }}
        />
      )}
    </div>
  );
}

function AutoStart({ onRun }: { onRun: () => void }) {
  useEffect(() => {
    onRun();
  }, [onRun]);
  return null;
}

function ResultCardLite({
  result,
  matchedIndicators,
  queries = [result.query],
  contextUsed = result.contextUsed,
  onDownload,
  downloading,
  onCopy,
}: {
  result: SearchResultDoc;
  matchedIndicators: string[];
  queries?: string[];
  contextUsed?: string[];
  onDownload: (result: SearchResultDoc) => void;
  downloading: boolean;
  onCopy: (text: string, label: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-md border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <a
            href={result.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium leading-snug hover:underline"
          >
            {result.title}
          </a>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{result.source}</span>
            {result.domain && <span className="font-mono">{result.domain}</span>}
            {result.publicationDate && <span>{result.publicationDate}</span>}
            <span>{methodLabel(result.method)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <Badge variant={result.trusted ? "default" : "outline"}>
            {result.trusted ? "Trusted" : "Unverified"}
          </Badge>
          {result.fileType && <Badge variant="secondary" className="uppercase">{result.fileType}</Badge>}
        </div>
      </div>
      {result.snippet && <p className="text-sm leading-relaxed text-muted-foreground">{result.snippet}</p>}
      <div className="space-y-1 text-xs text-muted-foreground">
        <div>Matched indicators: {matchedIndicators.join(", ")}</div>
        <div>Context used: {contextUsed.join(", ") || "None"}</div>
        <details>
          <summary className="cursor-pointer">Query used</summary>
          <Textarea readOnly value={queries.join("\n\n")} className="mt-2 min-h-20 font-mono text-xs" />
        </details>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <a href={result.url} target="_blank" rel="noopener noreferrer">
          <Button type="button" variant="secondary" size="sm">Open Source</Button>
        </a>
        <Button type="button" variant="secondary" size="sm" onClick={() => onCopy(result.url, "URL")}>
          <Clipboard className="h-4 w-4" />
          Copy URL
        </Button>
        {result.isDocument && (
          <Button type="button" size="sm" disabled={downloading} onClick={() => onDownload(result)}>
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download File
          </Button>
        )}
      </div>
    </div>
  );
}
