import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ImportHistoryQueryDto } from './dto/import-history-query.dto';

/**
 * INV-CONTRACT-035: the discriminant DataImportLogController persists and this
 * reader filters on. One shared literal pair, imported by both.
 */
export const IMPORT_AUDIT_RESOURCE_TYPE = 'import';
export const IMPORT_AUDIT_ACTION_PREFIX = 'import_';

/**
 * LIVE_KEYSET page of the tenant's import audit rows, newest first. The order
 * is (created_at desc, id desc): `id` is the unique tie-break, so rows sharing
 * a timestamp are neither repeated nor dropped across pages. `audit_logs` has
 * no organization column, so the route is tenant-wide only (see the controller).
 */
export async function loadImportHistoryPage(
  prisma: PrismaService,
  tenantId: string | undefined,
  query: ImportHistoryQueryDto,
) {
  if (!tenantId) throw new ForbiddenException('No tenant context');
  const limit = query.limit ?? 25;
  const where = {
    tenant_id: tenantId,
    resource_type: IMPORT_AUDIT_RESOURCE_TYPE,
    action: { startsWith: IMPORT_AUDIT_ACTION_PREFIX },
  };
  const [rows, total] = await Promise.all([
    prisma.audit_logs.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.audit_logs.count({ where }),
  ]);
  return { success: true, ...toCursorPage(rows, limit, total) };
}
