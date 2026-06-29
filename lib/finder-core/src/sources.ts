export interface SourceDef {
  value: string;
  label: string;
  /** Canonical domain, or null for "any source" / free-text custom domain. */
  domain: string | null;
  custom?: boolean;
}

export const SOURCES: readonly SourceDef[] = [
  { value: "any", label: "Any trusted source", domain: null },
  { value: "federal_reserve", label: "Federal Reserve", domain: "federalreserve.gov" },
  { value: "fred", label: "FRED", domain: "fred.stlouisfed.org" },
  { value: "bls", label: "Bureau of Labor Statistics", domain: "bls.gov" },
  { value: "bea", label: "Bureau of Economic Analysis", domain: "bea.gov" },
  { value: "treasury", label: "US Treasury", domain: "treasury.gov" },
  { value: "census", label: "US Census Bureau", domain: "census.gov" },
  { value: "cbo", label: "Congressional Budget Office", domain: "cbo.gov" },
  { value: "imf", label: "IMF", domain: "imf.org" },
  { value: "world_bank", label: "World Bank", domain: "worldbank.org" },
  { value: "oecd", label: "OECD", domain: "oecd.org" },
  { value: "custom", label: "Custom domain", domain: null, custom: true },
];

export function getSource(value: string): SourceDef | undefined {
  return SOURCES.find((s) => s.value === value);
}

/** Normalize a user-entered custom domain into a bare hostname (no scheme/path/www). */
export function normalizeDomain(input: string): string {
  let value = input.trim().toLowerCase();
  if (!value) return "";
  value = value.replace(/^https?:\/\//, "");
  value = value.replace(/^www\./, "");
  value = value.split("/")[0];
  return value;
}
