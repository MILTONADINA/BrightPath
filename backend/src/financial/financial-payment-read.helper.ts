import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { getReceiptScoped } from './financial-child-scope.helper';
import { feeStatsForTenant } from './financial-fee-stats.helper';
import { readLegacyPaymentPage } from './financial-ledger-read.helper';

export function listLegacyPayments(
  prisma: PrismaService,
  tenantId: string,
  query: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  return readLegacyPaymentPage(prisma, tenantId, query, scope);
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
