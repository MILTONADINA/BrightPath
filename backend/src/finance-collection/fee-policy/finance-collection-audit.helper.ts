import type { AuditLogWithFactTx } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { appendAuditFact } from '../../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../../audit/integrity/user-mutation-fact.helper';

export type FinanceCollectionAuditResource =
  | 'FinanceFeeItem'
  | 'FeeStructure'
  | 'FinanceFeeAddition'
  | 'FinanceObligationBatch'
  | 'FinanceObligationBatchItem'
  | 'FinanceDuePolicy';

/**
 * Audit fact written on the effect's own transaction (FR-004). It carries
 * opaque identifiers only: no amount, name, reason or personal data. With
 * `chain`, it also appends the chained MUTATION fact for that catalogue
 * operation in the same transaction (feature 15 FR-002/FR-003), so a failed
 * fact rolls the effect back. Writers whose catalogue operation is not yet
 * settled (batch item issue/refuse, batch completion) pass no chain.
 */
export async function writeFinanceCollectionAudit(
  tx: AuditLogWithFactTx,
  fact: {
    tenantId: string;
    actorId: string;
    resourceType: FinanceCollectionAuditResource;
    resourceId: string;
    action: string;
  },
  chain?: { organizationId: string; operation: string; intentId?: string },
) {
  const row = await tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: 'success',
    },
  });
  if (chain) {
    await appendAuditFact(
      tx,
      userMutationFact({
        tenantId: fact.tenantId,
        organizationId: chain.organizationId,
        operation: chain.operation,
        actorId: fact.actorId,
        intentId: chain.intentId,
        targetRef: `${fact.resourceType}:${fact.resourceId}`,
      }),
    );
  }
  return row;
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
