import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import type { PrismaService } from '../prisma/prisma.service';
import { getReceiptScoped } from './financial-child-scope.helper';
import { feeStatsForTenant } from './financial-fee-stats.helper';

export function listLegacyPayments(
  prisma: PrismaService,
  tenantId: string,
  query: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  const where: Record<string, unknown> = {
    tenant_id: tenantId,
    deleted_at: null,
    ...paymentOrganizationWhere(scope),
  };
  if (query.studentId) where.student_id = query.studentId;
  return prisma.payments.findMany({
    where: where as { tenant_id: string; student_id?: string },
    take: 100,
    orderBy: { payment_date: 'desc' },
    include: {
      students: { select: STUDENT_IDENTITY_SELECT },
      invoices: true,
    },
  });
}

export function getLegacyReceipt(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  parentScopeUserId?: string,
  scope?: ActorOrganizationScope,
) {
  return getReceiptScoped(prisma, tenantId, id, parentScopeUserId, scope);
}

export function getLegacyFeeStats(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  return feeStatsForTenant(prisma, tenantId, scope);
}
