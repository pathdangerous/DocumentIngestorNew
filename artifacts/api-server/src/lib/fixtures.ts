export interface DemoArticle {
  title: string;
  source: string;
  domain: string;
  url: string;
  snippet: string;
  itemType: "article" | "document";
  fileType?: string;
}

// Deterministic demo discovery results keyed loosely by indicator category.
// Used by Demo mode so the full pipeline works with zero API keys / network.
export const DEMO_ARTICLES: DemoArticle[] = [
  {
    title: "US nonfarm payrolls rise more than expected as labor market stays resilient",
    source: "Reuters",
    domain: "reuters.com",
    url: "https://www.reuters.com/markets/us/nonfarm-payrolls-2026",
    snippet:
      "The US economy added 256,000 jobs last month, beating economist forecasts of 180,000, as hiring remained broad-based across services.",
    itemType: "article",
  },
  {
    title: "Consumer prices cool in May, reinforcing case for a Fed rate cut",
    source: "Bloomberg",
    domain: "bloomberg.com",
    url: "https://www.bloomberg.com/news/articles/cpi-may-2026",
    snippet:
      "The Consumer Price Index rose 0.2% on the month and 3.1% from a year earlier, slightly below consensus expectations.",
    itemType: "article",
  },
  {
    title: "Employment Situation Summary",
    source: "Bureau of Labor Statistics",
    domain: "bls.gov",
    url: "https://www.bls.gov/news.release/empsit.nr0.pdf",
    snippet:
      "Total nonfarm payroll employment increased and the unemployment rate was little changed, the U.S. Bureau of Labor Statistics reported.",
    itemType: "document",
    fileType: "pdf",
  },
  {
    title: "Gross Domestic Product, First Quarter 2026 (Advance Estimate)",
    source: "Bureau of Economic Analysis",
    domain: "bea.gov",
    url: "https://www.bea.gov/sites/default/files/2026-04/gdp1q26-adv.pdf",
    snippet:
      "Real gross domestic product increased at an annual rate of 2.4 percent in the first quarter of 2026.",
    itemType: "document",
    fileType: "pdf",
  },
  {
    title: "Fed holds rates steady, signals patience amid mixed inflation data",
    source: "The Wall Street Journal",
    domain: "wsj.com",
    url: "https://www.wsj.com/economy/fed-decision-2026",
    snippet:
      "Federal Reserve officials left the benchmark federal funds rate unchanged and emphasized a data-dependent approach.",
    itemType: "article",
  },
  {
    title: "Retail sales advance as consumer spending defies higher borrowing costs",
    source: "CNBC",
    domain: "cnbc.com",
    url: "https://www.cnbc.com/2026/05/retail-sales.html",
    snippet:
      "Advance estimates of US retail and food services sales rose 0.6%, pointing to durable household demand.",
    itemType: "article",
  },
  {
    title: "Federal Reserve Monetary Policy Report",
    source: "Federal Reserve",
    domain: "federalreserve.gov",
    url: "https://www.federalreserve.gov/monetarypolicy/files/20260601_mprfullreport.pdf",
    snippet:
      "The Federal Reserve submits its semiannual Monetary Policy Report to the Congress, summarizing economic and financial developments.",
    itemType: "document",
    fileType: "pdf",
  },
  {
    title: "Housing starts slip as elevated mortgage rates weigh on builders",
    source: "Associated Press",
    domain: "apnews.com",
    url: "https://apnews.com/article/housing-starts-2026",
    snippet:
      "New residential construction declined month over month, reflecting continued pressure from financing costs.",
    itemType: "article",
  },
];

export interface DemoUserSpec {
  username: string;
  password: string;
  fullName: string;
  email: string;
  role: "administrator" | "analyst" | "reviewer";
}

export const DEMO_USERS: DemoUserSpec[] = [
  {
    username: "administrator",
    password: "Admin123!",
    fullName: "Avery Stone",
    email: "administrator@macro.console",
    role: "administrator",
  },
  {
    username: "analyst",
    password: "Analyst123!",
    fullName: "Jordan Reyes",
    email: "analyst@macro.console",
    role: "analyst",
  },
  {
    username: "reviewer",
    password: "Reviewer123!",
    fullName: "Morgan Lee",
    email: "reviewer@macro.console",
    role: "reviewer",
  },
];
