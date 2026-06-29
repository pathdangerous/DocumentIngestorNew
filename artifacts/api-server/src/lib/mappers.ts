import type {
  Indicator,
  Source,
  QueryRow,
  IngestionRunRow,
  ContentItemRow,
  PublishedRecordRow,
  ExceptionRow,
  AuditLogRow,
  SettingsRow,
} from "@workspace/db";

export function mapIndicator(row: Indicator) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    category: row.category,
    geography: row.geography,
    description: row.description ?? null,
    unit: row.unit,
    frequency: row.frequency,
    officialSource: row.officialSource,
    releaseType: row.releaseType,
    defaultRecencyDays: row.defaultRecencyDays,
    isActive: row.isActive,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSource(row: Source) {
  return {
    id: row.id,
    name: row.name,
    canonicalDomain: row.canonicalDomain,
    sourceType: row.sourceType,
    trustLevel: row.trustLevel,
    country: row.country,
    isActive: row.isActive,
    supportedContentTypes: row.supportedContentTypes,
    aliases: row.aliases,
    indicatorCoverage: row.indicatorCoverage,
    apiAvailable: row.apiAvailable,
    apiBaseIdentifier: row.apiBaseIdentifier ?? null,
    notes: row.notes ?? null,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapQuery(row: QueryRow, indicatorName?: string | null) {
  return {
    id: row.id,
    name: row.name,
    indicatorId: row.indicatorId ?? null,
    indicatorName: indicatorName ?? null,
    queryType: row.queryType,
    channel: row.channel,
    searchTerms: row.searchTerms,
    exactPhrases: row.exactPhrases,
    includedDomains: row.includedDomains,
    excludedDomains: row.excludedDomains,
    includedWords: row.includedWords,
    excludedWords: row.excludedWords,
    titleTerms: row.titleTerms,
    fileType: row.fileType ?? null,
    recencyDays: row.recencyDays ?? null,
    startDate: row.startDate ?? null,
    endDate: row.endDate ?? null,
    maxResults: row.maxResults,
    trustedSourcesOnly: row.trustedSourcesOnly,
    isActive: row.isActive,
    isTemplate: row.isTemplate,
    isDemo: row.isDemo,
    generatedQuery: row.generatedQuery,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapRun(row: IngestionRunRow) {
  return {
    id: row.id,
    status: row.status,
    scope: row.scope,
    startedBy: row.startedBy,
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    durationMs: row.durationMs ?? null,
    queriesExecuted: row.queriesExecuted,
    articlesDiscovered: row.articlesDiscovered,
    documentsDiscovered: row.documentsDiscovered,
    officialObservations: row.officialObservations,
    duplicatesSkipped: row.duplicatesSkipped,
    itemsDownloaded: row.itemsDownloaded,
    itemsExtracted: row.itemsExtracted,
    exceptionsCreated: row.exceptionsCreated,
    rssCalls: row.rssCalls,
    serpApiCalls: row.serpApiCalls,
    apiCalls: row.apiCalls,
    errorSummary: row.errorSummary ?? null,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapContentListItem(
  row: ContentItemRow,
  opts: { indicatorName?: string | null; sourceName?: string | null; sourceType?: string | null },
) {
  return {
    id: row.id,
    title: row.title,
    indicatorName: opts.indicatorName ?? null,
    sourceName: opts.sourceName ?? null,
    sourceType: opts.sourceType ?? null,
    domain: row.domain ?? null,
    itemType: row.itemType,
    publicationDate: row.publicationDate ?? null,
    discoveryDate: row.discoveryDate.toISOString(),
    trustStatus: row.trustStatus,
    downloadStatus: row.downloadStatus,
    extractionStatus: row.extractionStatus,
    reviewStatus: row.reviewStatus,
    fetchChannel: row.fetchChannel,
    isDemo: row.isDemo,
  };
}

export function mapPublished(row: PublishedRecordRow) {
  return {
    id: row.id,
    version: row.version,
    indicatorName: row.indicatorName,
    institution: row.institution ?? null,
    publicationDate: row.publicationDate ?? null,
    targetPeriod: row.targetPeriod ?? null,
    value: row.value ?? null,
    unit: row.unit ?? null,
    kind: row.kind,
    sourceName: row.sourceName ?? null,
    publishedBy: row.publishedBy,
    publishedAt: row.publishedAt.toISOString(),
    superseded: row.superseded,
    isDemo: row.isDemo,
  };
}

export function mapException(row: ExceptionRow, indicatorName?: string | null, sourceName?: string | null) {
  return {
    id: row.id,
    exceptionNumber: row.exceptionNumber,
    category: row.category,
    severity: row.severity,
    status: row.status,
    summary: row.summary,
    indicatorName: indicatorName ?? null,
    sourceName: sourceName ?? null,
    assignedTo: row.assignedTo ?? null,
    retryCount: row.retryCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapAudit(row: AuditLogRow) {
  return {
    id: row.id,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId ?? null,
    userName: row.userName,
    role: row.role,
    previousValue: row.previousValue ?? null,
    newValue: row.newValue ?? null,
    sessionMeta: row.sessionMeta ?? null,
    timestamp: row.timestamp.toISOString(),
  };
}

export function mapSettings(row: SettingsRow) {
  return {
    appName: row.appName,
    defaultGeography: row.defaultGeography,
    defaultTimezone: row.defaultTimezone,
    defaultDateFormat: row.defaultDateFormat,
    mode: row.mode,
    rssRequestDelayMs: row.rssRequestDelayMs,
    rssFallbackThreshold: row.rssFallbackThreshold,
    dateWindowDays: row.dateWindowDays,
    requestTimeoutSeconds: row.requestTimeoutSeconds,
    maxResults: row.maxResults,
    retryCount: row.retryCount,
    backoffIntervalMs: row.backoffIntervalMs,
    allowedFileTypes: row.allowedFileTypes,
    maxDownloadMb: row.maxDownloadMb,
    downloadTimeoutSeconds: row.downloadTimeoutSeconds,
    maxExtractedTextLength: row.maxExtractedTextLength,
    defaultConfidenceThreshold: row.defaultConfidenceThreshold,
    autoSendLowConfidence: row.autoSendLowConfidence,
  };
}
