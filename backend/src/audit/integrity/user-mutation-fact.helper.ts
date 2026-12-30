import type { AuditFactInput } from './audit-fact.types';

/**
 * The chained MUTATION fact a signed-in user's allowed change writes beside
 * its legacy audit_logs row (feature 15 rollout step 2, FR-002/FR-003).
 * Ids only: the operation, intent, principal and `kind:id` target. Never a
 * payload body, score, mark, reason text or learner name (INV-SEC-004/005).
 */
export function userMutationFact(input: {
  tenantId: string;
  organizationId: string;
  operation: string;
  actorId: string;
  intentId?: string | null;
  outcomeVersion?: number;
  targetRef: string;
}): AuditFactInput {
  return {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    factClass: 'MUTATION',
    catalogueOperationId: input.operation,
    intentId: input.intentId ?? null,
    outcomeVersion: input.outcomeVersion ?? 1,
    principalType: 'USER',
    principalId: input.actorId,
    decision: 'ALLOWED',
    reasonCategory: 'granted',
    targetRef: input.targetRef,
  };
}
