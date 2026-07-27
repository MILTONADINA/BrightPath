export interface AuditLog {
  id: string;
  tenant_id: string;
  user_id?: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  old_values?: Record<string, unknown>;
  new_values?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface AuditLogFilters {
  action?: string;
  entity_type?: string;
  user_id?: string;
  /** Compatibility alias for older API callers. */
  userId?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}

type WireJson =
  | null
  | boolean
  | number
  | string
  | WireJson[]
  | { [key: string]: WireJson };

/** Wire projection returned by SettingsService.findAuditLogs. */
export interface BackendAuditLogRow {
  id: string;
  tenant_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  changes: WireJson;
  ip_address: string | null;
  user_agent: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
  updated_at: string | null;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function mapAuditLog(row: BackendAuditLogRow): AuditLog {
  const changes = asRecord(row.changes);
  return {
    id: row.id,
    tenant_id: row.tenant_id ?? '',
    user_id: row.user_id ?? undefined,
    action: row.action,
    entity_type: row.resource_type,
    entity_id: row.resource_id ?? undefined,
    old_values: asRecord(changes?.old),
    new_values: asRecord(changes?.new),
    metadata: changes,
    ip_address: row.ip_address ?? undefined,
    user_agent: row.user_agent ?? undefined,
    created_at: row.created_at,
  };
}

function endBoundary(value: string): number {
  const date = new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    // A date-only upper bound is a calendar day; include that entire UTC day
    // instead of dropping every event after midnight.
    date.setUTCHours(23, 59, 59, 999);
  }
  return date.getTime();
}

export function filterAndMapAuditLogs(
  rows: BackendAuditLogRow[],
  filters?: AuditLogFilters,
): AuditLog[] {
  const userId = filters?.user_id ?? filters?.userId;
  const from = filters?.dateFrom ? new Date(filters.dateFrom).getTime() : undefined;
  const to = filters?.dateTo ? endBoundary(filters.dateTo) : undefined;
  const limit = Math.min(100, Math.max(1, Math.trunc(filters?.limit ?? 100)));

  return rows
    .map(mapAuditLog)
    .filter((row) => {
      const createdAt = new Date(row.created_at).getTime();
      return (
        (!filters?.action || row.action === filters.action) &&
        (!filters?.entity_type || row.entity_type === filters.entity_type) &&
        (!userId || row.user_id === userId) &&
        (from === undefined || createdAt >= from) &&
        (to === undefined || createdAt <= to)
      );
    })
    .slice(0, limit);
}
