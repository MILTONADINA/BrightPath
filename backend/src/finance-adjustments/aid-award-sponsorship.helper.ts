import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isRelationshipLive,
  type RelationshipPartyType,
  type RelationshipState,
} from '../identity/learner-relationship.rules';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import type { FinanceAdjustmentsAidDecisionDto } from './dto/finance-adjustments-aid.dto';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';

/**
 * FR-016: the relationship named for an award must be a live sponsor
 * relationship of the award's own learner, in the award's tenant and school.
 * Another learner's, tenant's or school's relationship, another purpose, a
 * guardian-type party, an ended or unknown relationship: all the one
 * not-found answer.
 */
async function assertSponsorForLearner(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
  relationshipId: string,
  studentId: string,
): Promise<void> {
  const row = await tx.learner_relationships.findFirst({
    where: {
      id: relationshipId,
      ...leafWhere(p),
      learner_id: studentId,
      purpose: 'sponsor',
      party_type: 'principal',
    },
    select: {
      learner_id: true,
      party_type: true,
      party_id: true,
      purpose: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
  });
  // The live rule is the read's own: a relationship that would not be read
  // now is not linked now.
  if (
    !row ||
    !isRelationshipLive(
      {
        learner_id: row.learner_id,
        party_type: row.party_type as RelationshipPartyType,
        party_id: row.party_id,
        purpose: 'sponsor',
        state: row.state as RelationshipState,
        effective_from: row.effective_from,
        effective_to: row.effective_to,
      },
      new Date(),
    )
  ) {
    throw notInScope();
  }
}

export interface SponsorLink {
  awardId: string;
  relationshipId: string;
  studentId: string;
  intentId: string;
  digest: string;
}

/**
 * Validate and write ONE link row and its audit fact in the caller's
 * transaction. Writes no amount, credit, balance or ledger row.
 */
export async function recordSponsorship(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
  link: SponsorLink,
): Promise<{ id: string; request_digest: string; intent_id: string }> {
  await assertSponsorForLearner(tx, p, link.relationshipId, link.studentId);
  const row = await tx.aid_award_sponsorships.create({
    data: {
      ...leafWhere(p),
      award_id: link.awardId,
      sponsor_relationship_id: link.relationshipId,
      created_by: p.actorId,
      intent_id: link.intentId,
      request_digest: link.digest,
    },
  });
  await writeFinanceAdjustmentsAudit(
    tx,
    p,
    'aid.award.sponsorship_linked',
    'aid_award_sponsorship',
    row.id,
    link.intentId,
  );
  return row;
}

/** A link is meaningful only for an award; a decline carries none. */
export function assertAwardOutcome(outcome: string): void {
  if (outcome !== 'award') {
    throw new DomainException(
      ErrorCode.FINANCE_STATE_INVALID,
      'Decision carries no award',
    );
  }
}

/**
 * The sponsor named on an award decision, written in that decision's own
 * transaction: a failing link rolls the decision back with it.
 */
export async function recordDecisionSponsor(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
  d: {
    dto: FinanceAdjustmentsAidDecisionDto;
    awardId: string;
    studentId: string;
    digest: string;
  },
): Promise<void> {
  assertAwardOutcome(d.dto.outcome);
  await recordSponsorship(tx, p, {
    awardId: d.awardId,
    relationshipId: d.dto.sponsor_relationship_id as string,
    studentId: d.studentId,
    intentId: d.dto.intent_id,
    digest: d.digest,
  });
}
