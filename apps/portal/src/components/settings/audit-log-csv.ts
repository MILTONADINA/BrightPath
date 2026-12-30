import { serializeCsvRows } from '@/lib/csv/serializeCsv';

/** The audit-log fields the CSV export carries. */
export interface AuditLogCsvEntry {
  created_at: string;
  user_id?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  metadata?: unknown;
}

const HEADER = ['Timestamp', 'User ID', 'Action', 'Entity Type', 'Entity ID', 'Metadata'] as const;

/**
 * RFC 4180 audit-log CSV: every cell goes through the shared serializer, so a comma,
 * quote or newline (the formatted timestamp, JSON metadata) stays inside its cell and a
 * formula-leading value is neutralized (INV-SEC-111).
 */
export function buildAuditLogCsv(
  logs: readonly AuditLogCsvEntry[],
  formatTimestamp: (createdAt: string) => string
): string {
  return serializeCsvRows([
    HEADER,
    ...logs.map((log) => [
      formatTimestamp(log.created_at),
      log.user_id || 'System',
      log.action,
      log.entity_type,
      log.entity_id || '',
      JSON.stringify(log.metadata || {}),
    ]),
  ]);
}
