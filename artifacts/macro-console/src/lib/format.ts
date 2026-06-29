import { format, formatDistanceToNow, parseISO } from "date-fns";

export function toDate(value?: string | null): Date | null {
  if (!value) return null;
  try {
    const d = parseISO(value);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export function formatDate(value?: string | null, fmt = "MMM d, yyyy"): string {
  const d = toDate(value);
  return d ? format(d, fmt) : "—";
}

export function formatDateTime(value?: string | null): string {
  const d = toDate(value);
  return d ? format(d, "MMM d, yyyy HH:mm") : "—";
}

export function formatRelative(value?: string | null): string {
  const d = toDate(value);
  return d ? `${formatDistanceToNow(d)} ago` : "—";
}

export function formatNumber(value?: number | null): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatBytes(bytes?: number | null): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDuration(ms?: number | null): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${ms}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return `${m}m ${rem}s`;
}

export function formatConfidence(value?: number | null): string {
  if (value === null || value === undefined) return "—";
  return `${Math.round(value * 100)}%`;
}

export function titleCase(value?: string | null): string {
  if (!value) return "—";
  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "muted";

const STATUS_TONES: Record<string, Tone> = {
  success: "success",
  succeeded: "success",
  completed: "success",
  complete: "success",
  done: "success",
  active: "success",
  published: "success",
  approved: "success",
  resolved: "success",
  ok: "success",
  configured: "success",
  extracted: "success",
  downloaded: "success",
  relevant: "success",
  trusted: "success",
  running: "info",
  in_progress: "info",
  pending: "info",
  queued: "info",
  investigating: "info",
  assigned: "info",
  open: "info",
  draft: "info",
  warning: "warning",
  warn: "warning",
  partial: "warning",
  awaiting_review: "warning",
  in_review: "warning",
  request_correction: "warning",
  needs_review: "warning",
  low: "warning",
  medium: "warning",
  failed: "danger",
  failure: "danger",
  error: "danger",
  cancelled: "danger",
  canceled: "danger",
  rejected: "danger",
  irrelevant: "danger",
  untrusted: "danger",
  critical: "danger",
  high: "danger",
  blocked: "danger",
  inactive: "muted",
  superseded: "muted",
  ignored: "muted",
  skipped: "muted",
  closed: "muted",
};

export function statusTone(status?: string | null): Tone {
  if (!status) return "neutral";
  return STATUS_TONES[status.toLowerCase()] ?? "neutral";
}

export const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  warning: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  danger: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  info: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  muted: "bg-muted text-muted-foreground border-border",
  neutral: "bg-primary/10 text-primary border-primary/30",
};

export function statusClasses(status?: string | null): string {
  return TONE_CLASSES[statusTone(status)];
}
