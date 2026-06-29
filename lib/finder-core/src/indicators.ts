export interface IndicatorDef {
  value: string;
  label: string;
  /** Prepopulated boolean search terms for this indicator. */
  defaultTerms: string;
  /** True for the free-text custom indicator entry. */
  custom?: boolean;
}

export const INDICATORS: readonly IndicatorDef[] = [
  { value: "cpi", label: "Consumer Price Index", defaultTerms: '"Consumer Price Index" OR "CPI"' },
  { value: "ppi", label: "Producer Price Index", defaultTerms: '"Producer Price Index" OR "PPI"' },
  { value: "gdp", label: "Gross Domestic Product", defaultTerms: '"Gross Domestic Product" OR "GDP"' },
  {
    value: "pce",
    label: "Personal Consumption Expenditures",
    defaultTerms: '"Personal Consumption Expenditures" OR "PCE"',
  },
  { value: "nonfarm", label: "Nonfarm Payrolls", defaultTerms: '"Employment Situation" OR "nonfarm payrolls"' },
  { value: "unemployment", label: "Unemployment Rate", defaultTerms: '"Unemployment Rate"' },
  { value: "fed_funds", label: "Federal Funds Rate", defaultTerms: '"Federal Funds Rate"' },
  {
    value: "fomc",
    label: "FOMC Statements",
    defaultTerms: '"FOMC statement" OR "Federal Open Market Committee"',
  },
  { value: "treasury_yields", label: "Treasury Yields", defaultTerms: '"Treasury yields" OR "Treasury yield"' },
  {
    value: "housing_starts",
    label: "Housing Starts",
    defaultTerms: '"Housing Starts" OR "New Residential Construction"',
  },
  { value: "retail_sales", label: "Retail Sales", defaultTerms: '"Retail Sales" OR "Advance Monthly Retail Trade"' },
  { value: "trade_balance", label: "Trade Balance", defaultTerms: '"Trade Balance" OR "International Trade in Goods and Services"' },
  {
    value: "imf_us",
    label: "IMF US Outlook",
    defaultTerms: '"World Economic Outlook" OR "United States Article IV"',
  },
  {
    value: "world_bank_us",
    label: "World Bank US Outlook",
    defaultTerms: '"Global Economic Prospects" OR "United States"',
  },
  { value: "custom", label: "Custom indicator", defaultTerms: "", custom: true },
];

export function getIndicator(value: string): IndicatorDef | undefined {
  return INDICATORS.find((i) => i.value === value);
}
