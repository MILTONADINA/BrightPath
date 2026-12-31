import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * The offset page of a tenant's audit log. It has no route. It lives outside
 * AuditService so that a writer of audit facts imports no offset paging
 * (INV-VERIFY-202).
 */
export async function pageAuditLogs(
  prisma: Pick<PrismaService, 'audit_logs'>,
  params: {
    tenantId: string;
    resourceType?: string;
    resourceId?: string;
    userId?: string;
    page?: number;
    limit?: number;
  },
) {
  const where: Prisma.audit_logsWhereInput = {
    tenant_id: params.tenantId,
  };
  if (params.resourceType) where.resource_type = params.resourceType;
  if (params.resourceId) where.resource_id = params.resourceId;
  if (params.userId) where.user_id = params.userId;

  const page = params.page ?? 1;
  const limit = Math.min(params.limit ?? 50, 100);

  const [data, total] = await Promise.all([
    prisma.audit_logs.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.audit_logs.count({ where }),
  ]);

  return { data, meta: { total, page, limit } };
}
