import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from '../audit/audit-search.constants';
import { SearchAuditLogsDto } from './dto/search-audit-logs.dto';
import { authoritativeAuditLogWhere } from '../audit/audit-read-scope.helper';

/**
 * Metadata-only projection (FR-002, BP-AUDIT-SEARCH-001). `changes` (payload),
 * ip_address, user_agent and error_message are never selected on this operator
 * path: a search reveals that a control-plane fact happened, never its content.
 */
export const PLATFORM_AUDIT_SELECT = {
  id: true,
  tenant_id: true,
  user_id: true,
  action: true,
  resource_type: true,
  resource_id: true,
  created_at: true,
} satisfies Prisma.audit_logsSelect;

/**
 * Feature 37 FR-002 (LB-06-F09, O-37-1): the platform operator's audit search
 * covers control-plane facts only. The closed allowlist is applied inside the
 * query, so school-content events are neither listed nor counted; an
 * entity_type outside it matches nothing (empty IN list).
 */
export function buildAuditLogWhere(filters: SearchAuditLogsDto) {
  const allowed: string[] = [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES];
  const where: Prisma.audit_logsWhereInput = {
    resource_type: {
      in: filters.entity_type
        ? allowed.filter((type) => type === filters.entity_type)
        : allowed,
    },
  };
  if (filters.action) where.action = filters.action;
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
        select: PLATFORM_AUDIT_SELECT,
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
      select: PLATFORM_AUDIT_SELECT,
      orderBy,
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
    prisma.audit_logs.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
