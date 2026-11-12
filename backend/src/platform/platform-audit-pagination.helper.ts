import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SearchAuditLogsDto } from './dto/search-audit-logs.dto';
import { authoritativeAuditLogWhere } from '../audit/audit-read-scope.helper';

export function buildAuditLogWhere(filters: SearchAuditLogsDto) {
  const where: Prisma.audit_logsWhereInput = {};
  if (filters.action) where.action = filters.action;
  if (filters.entity_type) where.resource_type = filters.entity_type;
  if (filters.tenant_id) where.tenant_id = filters.tenant_id;
  if (filters.user_id) where.user_id = filters.user_id;
  if (filters.dateFrom || filters.dateTo) {
    where.created_at = {};
    if (filters.dateFrom) where.created_at.gte = new Date(filters.dateFrom);
    if (filters.dateTo) {
      const to = new Date(filters.dateTo);
      if (/^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo))
        to.setUTCHours(23, 59, 59, 999);
      where.created_at.lte = to;
    }
  }
  if (filters.search) {
    where.OR = [
      { action: { contains: filters.search, mode: 'insensitive' } },
      { resource_type: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  // FR-013 (feature 78): authoritative facts only on every statement (page,
  // cursor and count); applied last so no filter can widen it.
  return authoritativeAuditLogWhere(where);
}

export async function searchAuditLogPage(
  prisma: PrismaService,
  filters: SearchAuditLogsDto,
) {
  const where = buildAuditLogWhere(filters);
  const limit = Math.min(Math.max(1, filters.limit ?? 100), 100);
  const orderBy: Prisma.audit_logsOrderByWithRelationInput[] = [
    { created_at: 'desc' },
    { id: 'desc' },
  ];
  if (filters.page !== undefined) {
    const page = filters.page;
    const [data, total] = await Promise.all([
      prisma.audit_logs.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.audit_logs.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }
  const cursor = decodeCreatedAtCursor(filters.after);
  const [rows, total] = await Promise.all([
    prisma.audit_logs.findMany({
      where,
      orderBy,
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
    prisma.audit_logs.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
