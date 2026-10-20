import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { isUUID } from 'class-validator';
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
  const cursor = decodeCreatedAtCursor(query.after);
  if (cursor) await assertCursorInTenantHistory(prisma, where, cursor.id);
  const [rows, total] = await Promise.all([
    prisma.audit_logs.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
    }),
    prisma.audit_logs.count({ where }),
  ]);
  return { success: true, ...toCursorPage(rows, limit, total) };
}

/**
 * A cursor is only a position, but Prisma resolves it by bare id: a malformed
 * id would reach Postgres as an invalid uuid (500) and a foreign row's id would
 * shift the page. It must be a UUID of a row inside this tenant's import
 * history, otherwise 400 (the same answer as any other malformed cursor).
 */
async function assertCursorInTenantHistory(
  prisma: PrismaService,
  where: { tenant_id: string; resource_type: string; action: object },
  id: string,
) {
  const invalid = new BadRequestException('Invalid pagination cursor');
  if (!isUUID(id)) throw invalid;
  const row = await prisma.audit_logs.findFirst({
    where: { ...where, id },
    select: { id: true },
  });
  if (!row) throw invalid;
}
