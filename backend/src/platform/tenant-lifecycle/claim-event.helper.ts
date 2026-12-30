import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  replayOrRefuse,
  writeLifecycleAudit,
} from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';

/**
 * Feature 36 FR-021 / FR-024: every slug or domain transition is a separate
 * catalogued step with its own `intent_id`, an append-only fact row and an
 * in-transaction audit fact. The fact row is the idempotency record: a stored
 * intent with the same digest is a replay, a different digest is refused.
 */
export type ClaimKind = 'slug' | 'domain';

export interface ClaimTransitionFact {
  tenantId: string;
  actorUserId: string;
  kind: ClaimKind;
  claimId: string;
  transition: string;
  intentId: string;
  digest: string;
}

/** Stored transition for this tenant's intent, or null (refuses a reused key). */
export async function readClaimReplay(
  tx: Prisma.TransactionClient,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<{ claim_id: string; claim_kind: string } | null> {
  const stored = await tx.tenant_claim_events.findUnique({
    where: {
      tenant_id_intent_id: { tenant_id: tenantId, intent_id: intentId },
    },
  });
  return replayOrRefuse(stored, digest);
}

/** Append the transition fact and its audit fact in the caller's transaction. */
export async function recordClaimTransition(
  tx: Prisma.TransactionClient,
  fact: ClaimTransitionFact,
): Promise<void> {
  await tx.tenant_claim_events.create({
    data: {
      tenant_id: fact.tenantId,
      claim_kind: fact.kind,
      claim_id: fact.claimId,
      transition: fact.transition,
      intent_id: fact.intentId,
      request_digest: fact.digest,
      actor_user_id: fact.actorUserId,
    },
  });
  // No slug, domain or proof value in the audit payload: identifiers only.
  await writeLifecycleAudit(tx, {
    tenantId: fact.tenantId,
    actorUserId: fact.actorUserId,
    action: `TENANT_${fact.kind.toUpperCase()}_CLAIM_${fact.transition.toUpperCase()}`,
    resourceType: `tenant_${fact.kind}_claim`,
    resourceId: fact.claimId,
    changes: { transition: fact.transition, intent_id: fact.intentId },
  });
}

/**
 * The path tenant id is a namespace, never authority: the caller's own
 * server-derived tenant must equal it. A mismatch answers "not found" so the
 * response reveals nothing about the other tenant.
 */
export function assertOwnTenant(
  pathTenantId: string,
  callerTenantId: string,
): void {
  if (pathTenantId !== callerTenantId) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }
}

/** Uniform not-found for a claim that is absent or belongs to another tenant. */
export function claimNotFound(): DomainException {
  return new DomainException(
    ErrorCode.TENANT_CLAIM_NOT_FOUND,
    'Claim not found',
  );
}
