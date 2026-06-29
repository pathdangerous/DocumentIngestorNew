/** Registry of trusted official economic-data domains. */
export const TRUSTED_DOMAINS: readonly string[] = [
  "federalreserve.gov",
  "fred.stlouisfed.org",
  "bls.gov",
  "bea.gov",
  "treasury.gov",
  "census.gov",
  "cbo.gov",
  "imf.org",
  "worldbank.org",
  "oecd.org",
  "bis.org",
  "newyorkfed.org",
  "atlantafed.org",
  "frbsf.org",
];

/** Parse the hostname from a URL, lowercased and without a leading `www.`. Null if invalid. */
export function getHostname(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * A hostname is trusted only if it exactly equals a trusted domain or is a
 * subdomain of one. This validates the parsed hostname — never a substring —
 * so `bls.gov.fake-domain.com` is NOT trusted.
 */
export function isTrustedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return TRUSTED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function isTrustedUrl(url: string): boolean {
  const host = getHostname(url);
  return host ? isTrustedHostname(host) : false;
}
