import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * One page of a tenant's legacy audit log, by page number. It is kept out of
 * AuditService so that a list read which only writes audit rows does not carry
 * offset paging in its import closure (INV-VERIFY-202).
 */
export async function auditLogPage(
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
