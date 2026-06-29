import { promises as dns } from "node:dns";
import { isIP } from "node:net";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import ipaddr from "ipaddr.js";
import { getHostname } from "@workspace/finder-core";
import { downloadsDir } from "./paths";

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB
const TIMEOUT_MS = 30000;
const MAX_REDIRECTS = 5;
const USER_AGENT = "EconomicDocumentFinder/1.0 (+https://replit.com)";

export class DownloadError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "DownloadError";
    this.status = status;
  }
}

type KnownType = { type: string; ext: string };

const CONTENT_TYPE_MAP: Record<string, KnownType> = {
  "application/pdf": { type: "pdf", ext: "pdf" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    type: "xlsx",
    ext: "xlsx",
  },
  "application/vnd.ms-excel": { type: "xlsx", ext: "xls" },
  "text/csv": { type: "csv", ext: "csv" },
  "application/csv": { type: "csv", ext: "csv" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    type: "docx",
    ext: "docx",
  },
  "application/msword": { type: "docx", ext: "doc" },
};

const EXT_TO_TYPE: Record<string, string> = {
  pdf: "pdf",
  xlsx: "xlsx",
  xls: "xlsx",
  csv: "csv",
  docx: "docx",
  doc: "docx",
};

const ALLOWED_TYPES = new Set(["pdf", "xlsx", "csv", "docx"]);

/** Content types that must always be rejected even if an extension says otherwise. */
const FORBIDDEN_CONTENT_TYPES = new Set([
  "text/html",
  "application/xhtml+xml",
  "application/xml",
  "text/xml",
]);

/** Heuristic: looks like plain text (for CSV), and is NOT an HTML/XML page. */
function looksLikeText(buf: Buffer): boolean {
  const slice = buf.subarray(0, 4096);
  for (const byte of slice) {
    // Reject NUL and most control chars (allow tab/LF/CR/FF).
    if (byte === 0) return false;
    if (byte < 0x09 || (byte > 0x0d && byte < 0x20)) return false;
  }
  const head = slice.toString("utf8").replace(/^\uFEFF/, "").trimStart().toLowerCase();
  if (head.startsWith("<")) return false; // HTML/XML markup, not CSV
  return true;
}

/**
 * Verify the downloaded bytes actually match the claimed document type by magic
 * signature, so a non-document (e.g. an HTML error page) cannot be saved under a
 * forged extension.
 */
function contentMatchesType(type: string, buf: Buffer): boolean {
  const b = buf;
  switch (type) {
    case "pdf":
      return b.subarray(0, 5).toString("latin1") === "%PDF-";
    case "xlsx":
    case "docx":
      // OOXML = ZIP (PK..) ; legacy .doc/.xls = OLE compound file.
      return (
        (b[0] === 0x50 &&
          b[1] === 0x4b &&
          (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07)) ||
        (b[0] === 0xd0 &&
          b[1] === 0xcf &&
          b[2] === 0x11 &&
          b[3] === 0xe0 &&
          b[4] === 0xa1 &&
          b[5] === 0xb1 &&
          b[6] === 0x1a &&
          b[7] === 0xe1)
      );
    case "csv":
      return looksLikeText(b);
    default:
      return false;
  }
}

export interface DownloadResult {
  filename: string;
  fileType: string;
  fileSize: number;
  contentType: string | null;
  storedPath: string;
  finalUrl: string;
  domain: string;
}

/**
 * Reject any address that is not ordinary public unicast. Uses ipaddr.js so
 * loopback/private/link-local/CGNAT/reserved ranges are caught in every form,
 * including IPv4-mapped IPv6 in hex (e.g. `::ffff:7f00:1` == 127.0.0.1) and
 * dotted-quad (`::ffff:127.0.0.1`) notations.
 */
function isPrivateIp(ip: string): boolean {
  let addr: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    addr = ipaddr.parse(ip);
  } catch {
    return true; // unparseable → block
  }
  if (addr.kind() === "ipv6") {
    const v6 = addr as ipaddr.IPv6;
    if (v6.isIPv4MappedAddress()) {
      addr = v6.toIPv4Address();
    }
  }
  // Allow only normal public unicast; block every special-use range.
  return addr.range() !== "unicast";
}

async function assertPublicHost(urlStr: string): Promise<void> {
  let u: URL;
  try {
    u = new URL(urlStr);
  } catch {
    throw new DownloadError("Invalid URL.");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new DownloadError("Only http and https URLs are allowed.");
  }
  const host = u.hostname.toLowerCase();
  if (!host) throw new DownloadError("Invalid URL host.");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new DownloadError("This host is not allowed.");
  }

  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      const records = await dns.lookup(host, { all: true });
      addresses = records.map((r) => r.address);
    } catch {
      throw new DownloadError("Could not resolve the host.");
    }
  }
  if (addresses.length === 0) throw new DownloadError("Could not resolve the host.");
  for (const addr of addresses) {
    if (isPrivateIp(addr)) {
      throw new DownloadError("This host resolves to a blocked address.");
    }
  }
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[/\\?%*:|"<>\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function parseDispositionFilename(disposition: string | null): string | null {
  if (!disposition) return null;
  const star = disposition.match(/filename\*=(?:UTF-8'')?([^;]+)/i);
  if (star && star[1]) {
    try {
      return decodeURIComponent(star[1].replace(/"/g, "").trim());
    } catch {
      /* fall through */
    }
  }
  const plain = disposition.match(/filename="?([^";]+)"?/i);
  return plain && plain[1] ? plain[1].trim() : null;
}

function extOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

function resolveType(
  finalUrl: string,
  contentType: string | null,
  dispositionName: string | null,
  preferredType: string | null,
): KnownType {
  if (contentType && CONTENT_TYPE_MAP[contentType]) {
    return CONTENT_TYPE_MAP[contentType];
  }
  const urlExt = extOf(new URL(finalUrl).pathname);
  if (urlExt && EXT_TO_TYPE[urlExt]) {
    return { type: EXT_TO_TYPE[urlExt], ext: urlExt };
  }
  const dispExt = dispositionName ? extOf(dispositionName) : "";
  if (dispExt && EXT_TO_TYPE[dispExt]) {
    return { type: EXT_TO_TYPE[dispExt], ext: dispExt };
  }
  if (preferredType && EXT_TO_TYPE[preferredType]) {
    return { type: EXT_TO_TYPE[preferredType], ext: preferredType };
  }
  return { type: preferredType || urlExt || "bin", ext: urlExt || dispExt || "bin" };
}

async function readCapped(resp: Response, max: number): Promise<Buffer> {
  if (!resp.body) {
    const ab = await resp.arrayBuffer();
    if (ab.byteLength > max) {
      throw new DownloadError("File exceeds the 25 MB limit.", 413);
    }
    return Buffer.from(ab);
  }
  const reader = resp.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.length;
      if (total > max) {
        await reader.cancel().catch(() => undefined);
        throw new DownloadError("File exceeds the 25 MB limit.", 413);
      }
      chunks.push(Buffer.from(value));
    }
  }
  return Buffer.concat(chunks);
}

export async function downloadFile(
  rawUrl: string,
  opts: { preferredType?: string | null; fallbackName?: string },
): Promise<DownloadResult> {
  let currentUrl = rawUrl;
  let response: Response | null = null;

  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertPublicHost(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let resp: Response;
    try {
      resp = await fetch(currentUrl, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
      });
    } catch {
      clearTimeout(timer);
      throw new DownloadError("Could not download the file from the source.", 502);
    }
    clearTimeout(timer);

    const location = resp.headers.get("location");
    if (resp.status >= 300 && resp.status < 400 && location) {
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }
    response = resp;
    break;
  }

  if (!response) {
    throw new DownloadError("Too many redirects.", 502);
  }
  if (!response.ok) {
    throw new DownloadError(`The source returned status ${response.status}.`, 502);
  }

  const declaredLength = response.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_BYTES) {
    throw new DownloadError("File exceeds the 25 MB limit.", 413);
  }

  const buffer = await readCapped(response, MAX_BYTES);
  const contentType =
    response.headers.get("content-type")?.split(";")[0]?.trim() || null;
  const disposition = response.headers.get("content-disposition");
  const dispositionName = parseDispositionFilename(disposition);

  if (contentType && FORBIDDEN_CONTENT_TYPES.has(contentType)) {
    throw new DownloadError(
      "The source returned a web page, not a downloadable document.",
      415,
    );
  }

  const { type, ext } = resolveType(
    currentUrl,
    contentType,
    dispositionName,
    opts.preferredType ?? null,
  );

  if (!ALLOWED_TYPES.has(type)) {
    throw new DownloadError(
      "Unsupported file type. Only PDF, XLSX, CSV, and DOCX documents are allowed.",
      415,
    );
  }
  if (!contentMatchesType(type, buffer)) {
    throw new DownloadError(
      "The downloaded content is not a valid document of the expected type.",
      415,
    );
  }

  let baseName =
    dispositionName ||
    path.basename(new URL(currentUrl).pathname) ||
    opts.fallbackName ||
    "document";
  baseName = sanitizeFilename(baseName) || "document";
  if (extOf(baseName) !== ext) {
    baseName = `${baseName}.${ext}`;
  }

  const dir = downloadsDir();
  await fs.mkdir(dir, { recursive: true });
  const storedPath = path.join(dir, `${randomUUID()}.${ext}`);
  await fs.writeFile(storedPath, buffer);

  return {
    filename: baseName,
    fileType: type,
    fileSize: buffer.length,
    contentType,
    storedPath,
    finalUrl: currentUrl,
    domain: getHostname(currentUrl) ?? "",
  };
}
