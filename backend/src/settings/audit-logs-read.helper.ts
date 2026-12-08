import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { authoritativeAuditLogWhere } from '../audit/audit-read-scope.helper';
import { auditSchoolWhere } from '../audit/audit-school-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export interface SettingsAuditLogsQuery {
  action?: string;
  entity_type?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  page?: number;
}

function inclusiveUpperBound(value: string): Date {
  const upperBound = new Date(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    upperBound.setUTCHours(23, 59, 59, 999);
  }
  return upperBound;
}

export async function readTenantAuditLogsPage(
  prisma: PrismaService,
  tenantId: string,
  query: SettingsAuditLogsQuery = {},
  scope?: ActorOrganizationScope,
) {
  const requestedLimit = Math.trunc(query.limit ?? 100);
  const requestedPage = Math.trunc(query.page ?? 1);
  const limit = requestedLimit > 0 ? Math.min(100, requestedLimit) : 100;
  const page = requestedPage > 0 ? Math.min(100000, requestedPage) : 1;
  const where: Prisma.audit_logsWhereInput = {
    tenant_id: tenantId,
    ...(await auditSchoolWhere(prisma, tenantId, scope)),
  };

  if (query.action) where.action = query.action;
  if (query.entity_type) where.resource_type = query.entity_type;
  if (query.user_id) where.user_id = query.user_id;
  if (query.dateFrom || query.dateTo) {
    where.created_at = {};
    if (query.dateFrom) where.created_at.gte = new Date(query.dateFrom);
    if (query.dateTo) {
      where.created_at.lte = inclusiveUpperBound(query.dateTo);
    }
  }

  // FR-013 (feature 78): authoritative facts only; client telemetry is excluded.
  const rows = await prisma.audit_logs.findMany({
    where: authoritativeAuditLogWhere(where),
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * limit,
    take: limit + 1,
  });
  const hasMore = rows.length > limit;

  return {
    data: hasMore ? rows.slice(0, limit) : rows,
    meta: { page, limit, hasMore },
  };
}
