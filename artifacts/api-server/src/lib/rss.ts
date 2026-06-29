import { XMLParser } from "fast-xml-parser";

export interface RssResult {
  title: string;
  source: string;
  url: string;
  publicationDate: string | null;
  snippet: string | null;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

/**
 * Fetch the public Google News RSS feed for a search query. No API key needed.
 * Returns [] on any network/parse failure so callers can fall back gracefully.
 */
export async function fetchGoogleNewsRss(
  query: string,
  timeoutMs = 15000,
): Promise<RssResult[]> {
  if (!query.trim()) return [];
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "MacroConsole/1.0 (+https://replit.com)" },
    });
    if (!resp.ok) return [];
    const xml = await resp.text();
    const parsed = parser.parse(xml);
    const items = parsed?.rss?.channel?.item;
    const list = Array.isArray(items) ? items : items ? [items] : [];
    return list.map((item: Record<string, unknown>): RssResult => {
      const rawTitle = String(item["title"] ?? "");
      const titleParts = rawTitle.split(" - ");
      const source =
        typeof item["source"] === "object" && item["source"] !== null
          ? String((item["source"] as Record<string, unknown>)["#text"] ?? "")
          : titleParts.length > 1
            ? titleParts[titleParts.length - 1]
            : "";
      const description = String(item["description"] ?? "");
      const snippet = description.replace(/<[^>]*>/g, "").trim().slice(0, 280);
      return {
        title: titleParts.length > 1 ? titleParts.slice(0, -1).join(" - ") : rawTitle,
        source: source || "Unknown",
        url: String(item["link"] ?? ""),
        publicationDate: item["pubDate"] ? new Date(String(item["pubDate"])).toISOString() : null,
        snippet: snippet || null,
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
