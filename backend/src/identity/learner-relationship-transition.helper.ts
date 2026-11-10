import {
  narrowsInterval,
  transitionTarget,
  type RelationshipState,
} from './learner-relationship.rules';
import {
  appendRelationshipFacts,
  relationshipInvalid,
  relationshipNotFound,
  relationshipVersionConflict,
  type RelationshipActorContext,
  type RelationshipTx,
} from './learner-relationship-write.helper';
import { readRelationship } from './learner-relationship-read.helper';
import type { IdentityLearnerRelationshipTransitionDto } from './dto/identity-learner-relationship.dto';

/**
 * FR-011: one versioned transition inside the caller's transaction. The
 * scoped read, the edge check, the compare-and-set on the read version and the
 * version/audit/outbox facts all run on the same transaction client.
 */
export async function applyRelationshipTransition(
  tx: RelationshipTx,
  ctx: RelationshipActorContext,
  relationshipId: string,
  body: IdentityLearnerRelationshipTransitionDto,
  digest: string,
): Promise<void> {
  const current = await readRelationship(tx, ctx, relationshipId);
  if (!current) throw relationshipNotFound();
  if (current.version !== body.expected_version)
    throw relationshipVersionConflict();
  const target = transitionTarget(
    current.state as RelationshipState,
    body.transition,
  );
  if (!target) {
    throw relationshipInvalid(
      'This change is not allowed from the current state.',
    );
  }
  const newEnd = transitionEnd(current, body);
  const next = current.version + 1;
  const updated = await tx.learner_relationships.updateMany({
    where: {
      id: current.id,
      tenant_id: ctx.tenantId,
      organization_id: current.organization_id,
      version: current.version,
    },
    data: {
      state: target,
      version: next,
      effective_to: newEnd,
      updated_at: new Date(),
    },
  });
  if (updated.count !== 1) throw relationshipVersionConflict();
  await appendRelationshipFacts(tx, {
    tenantId: ctx.tenantId,
    organizationId: current.organization_id,
    relationshipId: current.id,
    version: next,
    transition: body.transition,
    state: target,
    effectiveFrom: current.effective_from,
    effectiveTo: newEnd,
    evidenceRef: body.evidence_ref ?? null,
    actorUserId: ctx.actorUserId,
    intentId: body.intent_id,
    digest,
  });
}

/** Narrow requires a shorter end; dispute keeps it; revoke and supersede close at now. */
export function transitionEnd(
  current: { effective_from: Date; effective_to: Date | null },
  body: IdentityLearnerRelationshipTransitionDto,
): Date | null {
  if (body.transition === 'narrow') {
    if (!body.effective_to) {
      throw relationshipInvalid(
        'Narrowing needs a new end of the effective interval.',
      );
    }
    const end = new Date(body.effective_to);
    if (!narrowsInterval(current, end)) {
      throw relationshipInvalid(
        'Narrowing may only shorten the effective interval.',
      );
    }
    return end;
  }
  if (body.effective_to !== undefined) {
    throw relationshipInvalid('Only a narrowing change carries a new end.');
  }
  if (body.transition === 'dispute') return current.effective_to;
  const now = new Date();
  if (current.effective_to && current.effective_to.getTime() <= now.getTime()) {
    return current.effective_to;
  }
  return now;
}
