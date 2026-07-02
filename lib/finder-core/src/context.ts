export interface ContextGroup {
  id: string;
  label: string;
  options: readonly string[];
}

export interface ContextPreset {
  id: string;
  name: string;
  values: readonly string[];
  builtIn: boolean;
}

export const CONTEXT_GROUPS: readonly ContextGroup[] = [
  {
    id: "forecast_intent",
    label: "Forecast intent",
    options: [
      "Forecast",
      "Outlook",
      "Projection",
      "Estimate",
      "Consensus forecast",
      "Revised forecast",
      "Nowcast",
      "Scenario analysis",
    ],
  },
  {
    id: "report_type",
    label: "Report type",
    options: [
      "Economic outlook",
      "Research report",
      "Analyst report",
      "Institutional report",
      "Market commentary",
      "Forecast update",
      "Quarterly outlook",
      "Annual outlook",
      "Policy report",
      "Technical report",
    ],
  },
  {
    id: "forecast_horizon",
    label: "Forecast horizon",
    options: [
      "Near term",
      "Next month",
      "Next quarter",
      "Current year",
      "Next year",
      "Medium term",
      "Long term",
    ],
  },
  {
    id: "forecast_scenario",
    label: "Forecast scenario",
    options: [
      "Base case",
      "Upside scenario",
      "Downside scenario",
      "Bull case",
      "Bear case",
      "Risk scenario",
    ],
  },
  {
    id: "data_status",
    label: "Data status",
    options: [
      "Forecast only",
      "Estimate",
      "Revised estimate",
      "Preliminary",
      "Final",
      "Actual versus forecast",
    ],
  },
];

export const DEFAULT_CONTEXT_VALUES: readonly string[] = [
  "Forecast",
  "Outlook",
  "Projection",
  "Estimate",
  "Research report",
  "Institutional report",
  "Forecast update",
];

export const BUILT_IN_CONTEXT_PRESETS: readonly ContextPreset[] = [
  {
    id: "general_forecast",
    name: "General Forecast Search",
    values: [
      "Forecast",
      "Outlook",
      "Projection",
      "Estimate",
      "Research report",
      "Institutional report",
    ],
    builtIn: true,
  },
  {
    id: "analyst_revision",
    name: "Analyst Revision Search",
    values: [
      "Analyst report",
      "Forecast update",
      "Revised forecast",
      "Consensus forecast",
      "Upside scenario",
      "Downside scenario",
    ],
    builtIn: true,
  },
  {
    id: "institutional_outlook",
    name: "Institutional Outlook Search",
    values: [
      "Economic outlook",
      "Institutional report",
      "Quarterly outlook",
      "Annual outlook",
      "Medium term",
      "Long term",
    ],
    builtIn: true,
  },
  {
    id: "near_term_estimate",
    name: "Near-Term Estimate Search",
    values: [
      "Nowcast",
      "Near term",
      "Next month",
      "Next quarter",
      "Preliminary",
      "Revised estimate",
    ],
    builtIn: true,
  },
];

export function normalizeContextPhrase(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function contextKey(value: string): string {
  return normalizeContextPhrase(value).toLowerCase();
}

export function uniqueContextValues(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const normalized = normalizeContextPhrase(value);
    if (!normalized) continue;
    const key = contextKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}
