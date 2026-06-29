export interface QueryBuilderFields {
  searchTerms?: string[];
  exactPhrases?: string[];
  includedDomains?: string[];
  excludedDomains?: string[];
  includedWords?: string[];
  excludedWords?: string[];
  titleTerms?: string[];
  fileType?: string | null;
  recencyDays?: number | null;
  startDate?: string | null;
  endDate?: string | null;
}

function clean(values?: string[]): string[] {
  return (values ?? []).map((v) => v.trim()).filter((v) => v.length > 0);
}

/**
 * Build a Google-style boolean search string from structured builder fields.
 * Used both for previewing/persisting a saved query and for live RSS fetches.
 */
export function buildQueryString(fields: QueryBuilderFields): string {
  const parts: string[] = [];

  const terms = clean(fields.searchTerms);
  if (terms.length > 0) {
    parts.push(terms.length > 1 ? `(${terms.join(" OR ")})` : terms[0]);
  }

  for (const phrase of clean(fields.exactPhrases)) {
    parts.push(`"${phrase}"`);
  }

  for (const word of clean(fields.includedWords)) {
    parts.push(word);
  }

  for (const word of clean(fields.excludedWords)) {
    parts.push(`-${word}`);
  }

  for (const term of clean(fields.titleTerms)) {
    parts.push(`intitle:${term}`);
  }

  const included = clean(fields.includedDomains);
  if (included.length > 0) {
    const siteClause = included.map((d) => `site:${d}`).join(" OR ");
    parts.push(included.length > 1 ? `(${siteClause})` : siteClause);
  }

  for (const domain of clean(fields.excludedDomains)) {
    parts.push(`-site:${domain}`);
  }

  if (fields.fileType && fields.fileType.trim().length > 0) {
    parts.push(`filetype:${fields.fileType.trim()}`);
  }

  if (fields.startDate) {
    parts.push(`after:${fields.startDate}`);
  }
  if (fields.endDate) {
    parts.push(`before:${fields.endDate}`);
  }

  return parts.join(" ").trim();
}
