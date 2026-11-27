import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';

export type FinanceCollectionAuditResource =
  | 'FinanceFeeItem'
  | 'FinanceObligationBatch'
  | 'FinanceObligationBatchItem'
  | 'FinanceDuePolicy';

/**
 * Audit fact written on the effect's own transaction (FR-004). It carries
 * opaque identifiers only: no amount, name, reason or personal data.
 */
export function writeFinanceCollectionAudit(
  tx: Prisma.TransactionClient,
  fact: {
    tenantId: string;
    actorId: string;
    resourceType: FinanceCollectionAuditResource;
    resourceId: string;
    action: string;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: 'success',
    },
  });
}

/**
 * The capability guard sets the scope to exactly the schools where the
 * capability is held. A school outside it answers the uniform not-found, so a
 * sibling leaf or foreign tenant learns nothing (FR-001).
 */
export function assertSchoolInScope(
  scope: ActorOrganizationScope,
  organizationId: string,
): void {
  if (!scope.organizationIds.includes(organizationId)) {
    throw new NotFoundException('Not found');
  }
}

/** Bounded page size (1..100, default 50). */
export function pageLimit(limit: number | undefined): number {
  return Math.min(Math.max(limit ?? 50, 1), 100);
}
