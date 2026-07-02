export interface IndicatorDef {
  /** Stable id used by API payloads and history. */
  value: string;
  /** Human-readable display name. */
  name: string;
  /** External-style code for export/history clarity. */
  code: string;
  abbreviation: string;
  category: string;
  /** Terms grouped with OR when building the indicator clause. */
  searchTerms: readonly string[];
  synonyms?: readonly string[];
}

export type IndicatorSearchField =
  | "name"
  | "code"
  | "abbreviation"
  | "category"
  | "synonyms";

const INDICATOR_DEFS: readonly IndicatorDef[] = [
  {
    value: "US_CPI",
    name: "Consumer Price Index",
    code: "US_CPI",
    abbreviation: "CPI",
    category: "Inflation",
    searchTerms: ["Consumer Price Index", "CPI"],
    synonyms: ["consumer inflation", "headline inflation", "inflation"],
  },
  {
    value: "US_CORE_CPI",
    name: "Core Consumer Price Index",
    code: "US_CORE_CPI",
    abbreviation: "Core CPI",
    category: "Inflation",
    searchTerms: ["Core Consumer Price Index", "Core CPI"],
    synonyms: ["core inflation", "inflation excluding food and energy"],
  },
  {
    value: "US_PPI",
    name: "Producer Price Index",
    code: "US_PPI",
    abbreviation: "PPI",
    category: "Inflation",
    searchTerms: ["Producer Price Index", "PPI"],
    synonyms: ["producer inflation", "wholesale inflation"],
  },
  {
    value: "US_PCE",
    name: "Personal Consumption Expenditures",
    code: "US_PCE",
    abbreviation: "PCE",
    category: "Inflation",
    searchTerms: ["Personal Consumption Expenditures", "PCE"],
    synonyms: ["consumer spending", "personal consumption"],
  },
  {
    value: "US_CORE_PCE",
    name: "Core PCE Price Index",
    code: "US_CORE_PCE",
    abbreviation: "Core PCE",
    category: "Inflation",
    searchTerms: ["Core PCE Price Index", "Core PCE"],
    synonyms: ["core pce inflation", "underlying inflation"],
  },
  {
    value: "US_GDP",
    name: "Gross Domestic Product",
    code: "US_GDP",
    abbreviation: "GDP",
    category: "Growth",
    searchTerms: ["Gross Domestic Product", "GDP"],
    synonyms: ["economic growth", "real GDP", "output growth"],
  },
  {
    value: "US_REAL_GDP",
    name: "Real Gross Domestic Product",
    code: "US_REAL_GDP",
    abbreviation: "Real GDP",
    category: "Growth",
    searchTerms: ["Real Gross Domestic Product", "Real GDP"],
    synonyms: ["inflation-adjusted GDP", "real output"],
  },
  {
    value: "US_UNEMPLOYMENT",
    name: "Unemployment Rate",
    code: "US_UNEMPLOYMENT",
    abbreviation: "Unemployment",
    category: "Labor Market",
    searchTerms: ["Unemployment Rate", "unemployment"],
    synonyms: ["jobless rate", "labor market slack", "employment"],
  },
  {
    value: "US_NONFARM_PAYROLLS",
    name: "Nonfarm Payrolls",
    code: "US_NONFARM_PAYROLLS",
    abbreviation: "NFP",
    category: "Labor Market",
    searchTerms: ["Nonfarm Payrolls", "Employment Situation"],
    synonyms: ["payroll employment", "jobs report", "employment"],
  },
  {
    value: "US_LABOR_FORCE_PARTICIPATION",
    name: "Labor Force Participation Rate",
    code: "US_LABOR_FORCE_PARTICIPATION",
    abbreviation: "LFPR",
    category: "Labor Market",
    searchTerms: ["Labor Force Participation Rate", "LFPR"],
    synonyms: ["labor participation", "employment participation"],
  },
  {
    value: "US_AVERAGE_HOURLY_EARNINGS",
    name: "Average Hourly Earnings",
    code: "US_AVERAGE_HOURLY_EARNINGS",
    abbreviation: "AHE",
    category: "Labor Market",
    searchTerms: ["Average Hourly Earnings", "wage growth"],
    synonyms: ["wages", "earnings growth", "employment costs"],
  },
  {
    value: "US_FED_FUNDS",
    name: "Federal Funds Rate",
    code: "US_FED_FUNDS",
    abbreviation: "Fed Funds",
    category: "Monetary Policy",
    searchTerms: ["Federal Funds Rate", "fed funds rate"],
    synonyms: ["policy rate", "interest rate target"],
  },
  {
    value: "US_FOMC",
    name: "FOMC Statements",
    code: "US_FOMC",
    abbreviation: "FOMC",
    category: "Monetary Policy",
    searchTerms: ["FOMC statement", "Federal Open Market Committee"],
    synonyms: ["monetary policy statement", "Federal Reserve policy"],
  },
  {
    value: "US_TREASURY_YIELDS",
    name: "Treasury Yields",
    code: "US_TREASURY_YIELDS",
    abbreviation: "Treasury",
    category: "Rates",
    searchTerms: ["Treasury yields", "Treasury yield"],
    synonyms: ["government bond yields", "yield curve"],
  },
  {
    value: "US_RETAIL_SALES",
    name: "Retail Sales",
    code: "US_RETAIL_SALES",
    abbreviation: "Retail Sales",
    category: "Consumption",
    searchTerms: ["Retail Sales", "Advance Monthly Retail Trade"],
    synonyms: ["consumer demand", "retail spending"],
  },
  {
    value: "US_HOUSING_STARTS",
    name: "Housing Starts",
    code: "US_HOUSING_STARTS",
    abbreviation: "Housing Starts",
    category: "Housing",
    searchTerms: ["Housing Starts", "New Residential Construction"],
    synonyms: ["homebuilding", "residential construction"],
  },
  {
    value: "US_BUILDING_PERMITS",
    name: "Building Permits",
    code: "US_BUILDING_PERMITS",
    abbreviation: "Permits",
    category: "Housing",
    searchTerms: ["Building Permits", "housing permits"],
    synonyms: ["residential permits", "construction permits"],
  },
  {
    value: "US_INDUSTRIAL_PRODUCTION",
    name: "Industrial Production",
    code: "US_INDUSTRIAL_PRODUCTION",
    abbreviation: "IP",
    category: "Production",
    searchTerms: ["Industrial Production", "industrial output"],
    synonyms: ["factory output", "manufacturing production"],
  },
  {
    value: "US_ISM_MANUFACTURING",
    name: "ISM Manufacturing PMI",
    code: "US_ISM_MANUFACTURING",
    abbreviation: "ISM Manufacturing",
    category: "Business Surveys",
    searchTerms: ["ISM Manufacturing PMI", "manufacturing PMI"],
    synonyms: ["manufacturing survey", "factory activity"],
  },
  {
    value: "US_ISM_SERVICES",
    name: "ISM Services PMI",
    code: "US_ISM_SERVICES",
    abbreviation: "ISM Services",
    category: "Business Surveys",
    searchTerms: ["ISM Services PMI", "services PMI"],
    synonyms: ["services survey", "non-manufacturing activity"],
  },
  {
    value: "US_TRADE_BALANCE",
    name: "Trade Balance",
    code: "US_TRADE_BALANCE",
    abbreviation: "Trade Balance",
    category: "External Sector",
    searchTerms: ["Trade Balance", "International Trade in Goods and Services"],
    synonyms: ["trade deficit", "net exports"],
  },
  {
    value: "US_CURRENT_ACCOUNT",
    name: "Current Account Balance",
    code: "US_CURRENT_ACCOUNT",
    abbreviation: "Current Account",
    category: "External Sector",
    searchTerms: ["Current Account Balance", "current account"],
    synonyms: ["external balance", "balance of payments"],
  },
  {
    value: "US_PERSONAL_INCOME",
    name: "Personal Income",
    code: "US_PERSONAL_INCOME",
    abbreviation: "Personal Income",
    category: "Income",
    searchTerms: ["Personal Income", "personal income"],
    synonyms: ["household income", "income growth"],
  },
  {
    value: "US_CONSUMER_CONFIDENCE",
    name: "Consumer Confidence",
    code: "US_CONSUMER_CONFIDENCE",
    abbreviation: "Consumer Confidence",
    category: "Sentiment",
    searchTerms: ["Consumer Confidence", "consumer sentiment"],
    synonyms: ["household sentiment", "confidence index"],
  },
  {
    value: "US_IMF_OUTLOOK",
    name: "IMF US Outlook",
    code: "US_IMF_OUTLOOK",
    abbreviation: "IMF US",
    category: "Institutional Outlook",
    searchTerms: ["World Economic Outlook", "United States Article IV"],
    synonyms: ["IMF forecast", "IMF United States outlook"],
  },
  {
    value: "US_WORLD_BANK_OUTLOOK",
    name: "World Bank US Outlook",
    code: "US_WORLD_BANK_OUTLOOK",
    abbreviation: "World Bank US",
    category: "Institutional Outlook",
    searchTerms: ["Global Economic Prospects", "United States"],
    synonyms: ["World Bank forecast", "World Bank outlook"],
  },
];

export const INDICATORS: readonly IndicatorDef[] = [...INDICATOR_DEFS].sort(
  (a, b) =>
    a.name.localeCompare(b.name, "en", {
      sensitivity: "base",
      numeric: true,
    }),
);

export const DEFAULT_INDICATOR_IDS: readonly string[] = ["US_CPI"];

export function getIndicator(value: string): IndicatorDef | undefined {
  return INDICATORS.find((i) => i.value === value || i.code === value);
}

export function indicatorLabel(value: string): string {
  return getIndicator(value)?.name ?? value;
}

export function indicatorSearchText(indicator: IndicatorDef): string {
  return [
    indicator.name,
    indicator.code,
    indicator.abbreviation,
    indicator.category,
    ...(indicator.synonyms ?? []),
  ]
    .join(" ")
    .toLowerCase();
}

export function searchIndicators(term: string): readonly IndicatorDef[] {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return INDICATORS;
  return INDICATORS.filter((indicator) =>
    indicatorSearchText(indicator).includes(normalized),
  );
}
