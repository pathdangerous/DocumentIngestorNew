/**
 * Reusable geography configuration. Each entry fully describes how to localize a
 * search for a country so that additional countries can be added later by simply
 * appending a new `GeographyDef` — no query/search logic needs to change.
 */
export interface GeographyDef {
  /** Stable id used as the select value and the stored history value. */
  value: string;
  /** Human-readable name, e.g. "United States". */
  displayName: string;
  /** ISO country code, e.g. "US". */
  countryCode: string;
  /** Google `gl` geolocation value (uppercase form), e.g. "US". */
  gl: string;
  /** Default language code, e.g. "en". */
  defaultLanguage: string;
  /** Google News RSS localization params. */
  googleNews: {
    /** `hl` value, e.g. "en-US". */
    hl: string;
    /** `gl` value, e.g. "US". */
    gl: string;
    /** `ceid` value, e.g. "US:en". */
    ceid: string;
  };
  /** SerpAPI (Google / Google News engines) localization params. */
  serpApi: {
    /** `hl` value, e.g. "en". */
    hl: string;
    /** `gl` value, e.g. "us". */
    gl: string;
  };
  /**
   * Phrase injected into free-text queries to disambiguate geography when no
   * country-specific source domain is selected, e.g. "United States".
   */
  queryTerm: string;
  /** Trusted official source domains associated with this geography. */
  trustedSources: readonly string[];
}

export const GEOGRAPHIES: readonly GeographyDef[] = [
  {
    value: "us",
    displayName: "United States",
    countryCode: "US",
    gl: "US",
    defaultLanguage: "en",
    googleNews: { hl: "en-US", gl: "US", ceid: "US:en" },
    serpApi: { hl: "en", gl: "us" },
    queryTerm: "United States",
    trustedSources: [
      "federalreserve.gov",
      "fred.stlouisfed.org",
      "bls.gov",
      "bea.gov",
      "treasury.gov",
      "census.gov",
      "cbo.gov",
      "newyorkfed.org",
      "atlantafed.org",
      "frbsf.org",
    ],
  },
];

/** The geography selected by default. */
export const DEFAULT_GEOGRAPHY = "us";

export function getGeography(value: string): GeographyDef | undefined {
  return GEOGRAPHIES.find((g) => g.value === value);
}

/** Resolve a geography, falling back to the default if the value is unknown. */
export function resolveGeography(value: string | null | undefined): GeographyDef {
  return (
    (value ? getGeography(value) : undefined) ??
    getGeography(DEFAULT_GEOGRAPHY) ??
    GEOGRAPHIES[0]
  );
}

/** Human-readable display name for a stored geography value. */
export function geographyLabel(value: string): string {
  return getGeography(value)?.displayName ?? value;
}
