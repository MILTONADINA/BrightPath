import { PrismaService } from '../prisma/prisma.service';
import {
  IMPORT_AUDIT_ACTION_PREFIX,
  IMPORT_AUDIT_RESOURCE_TYPE,
} from '../audit/import-audit.constants';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import { ImportHistoryItemDto } from './dto/import-history-item.dto';

type ImportAuditRow = {
  id: string;
  action: string;
  changes: unknown;
  status: string;
  created_at: Date;
};

/**
 * One page of the tenant's import audit rows, newest first. Explicit tenant
 * predicate (Prisma bypasses RLS). audit_logs now has a nullable school_id
 * (20261107120100), but import outcomes are written without one
 * (writeImportOutcome sets no school_id), so the route is tenant-wide only: a
 * school predicate would match no import rows. `id` is the tie-break so rows
 * sharing a timestamp are not repeated or dropped across pages.
 */
export async function loadImportHistoryPage(
  prisma: PrismaService,
  tenantId: string,
  query: Partial<ImportHistoryQueryDto> = {},
): Promise<ImportHistoryItemDto[]> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const rows: ImportAuditRow[] = await prisma.audit_logs.findMany({
    where: {
      tenant_id: tenantId,
      resource_type: IMPORT_AUDIT_RESOURCE_TYPE,
      action: { startsWith: IMPORT_AUDIT_ACTION_PREFIX },
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit,
  });
  return rows.map(toImportHistoryItem);
}

function toImportHistoryItem(row: ImportAuditRow): ImportHistoryItemDto {
  const changes = (row.changes ?? {}) as Record<string, unknown>;
  const str = (value: unknown): string | null =>
    typeof value === 'string' ? value : null;
  const num = (value: unknown): number | null =>
    typeof value === 'number' ? value : null;
  return {
    id: row.id,
    action: row.action,
    import_type: str(changes.import_type),
    file_name: str(changes.file_name),
    records_total: num(changes.records_total),
    records_success: num(changes.records_success),
    records_failed: num(changes.records_failed),
    status: row.status,
    started_at: row.created_at,
  };
}
