import { db, auditLogsTable } from "@workspace/db";
import type { AuthPayload } from "./auth";

export async function recordAudit(opts: {
  action: string;
  entityType: string;
  entityId?: string | null;
  user?: AuthPayload;
  previousValue?: unknown;
  newValue?: unknown;
  sessionMeta?: string | null;
}): Promise<void> {
  await db.insert(auditLogsTable).values({
    action: opts.action,
    entityType: opts.entityType,
    entityId: opts.entityId ?? null,
    userId: opts.user?.sub ?? null,
    userName: opts.user?.username ?? "system",
    role: opts.user?.role ?? "system",
    previousValue:
      opts.previousValue === undefined ? null : truncate(JSON.stringify(opts.previousValue)),
    newValue: opts.newValue === undefined ? null : truncate(JSON.stringify(opts.newValue)),
    sessionMeta: opts.sessionMeta ?? null,
  });
}

function truncate(value: string, max = 4000): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
