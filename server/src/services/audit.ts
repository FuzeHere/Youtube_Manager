import { desc } from "drizzle-orm";
import type { AppDatabase } from "../db/index.js";
import { auditLogs } from "../db/schema.js";

export interface AuditEntry {
  actor: string;
  action: string;
  entity: string;
  entityId?: string | number | null;
  detail?: Record<string, unknown> | null;
}

export async function logAudit(db: AppDatabase, entry: AuditEntry): Promise<void> {
  await db.insert(auditLogs).values({
    actor: entry.actor,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId !== undefined && entry.entityId !== null ? String(entry.entityId) : null,
    detailJson: entry.detail ? JSON.stringify(entry.detail) : null,
  });
}

export async function listAuditLogs(db: AppDatabase, limit = 50) {
  const safeLimit = Math.min(Math.max(1, limit), 200);
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.id))
    .limit(safeLimit);

  return rows.map((row) => ({
    id: row.id,
    actor: row.actor,
    action: row.action,
    entity: row.entity,
    entityId: row.entityId,
    detail: row.detailJson ? safeParseJson(row.detailJson) : null,
    createdAt: row.createdAt,
  }));
}

function safeParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
