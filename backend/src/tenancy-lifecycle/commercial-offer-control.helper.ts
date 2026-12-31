import type { Prisma } from '@prisma/client';
import { writeControlAudit } from '../cohort-profiles/control-plane-audit.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export function auditOffer(
  tx: Prisma.TransactionClient,
  actorId: string,
  offerId: string,
  outcome: 'DRAFTED' | 'APPROVED',
) {
  return writeControlAudit(tx, {
    action:
      outcome === 'DRAFTED'
        ? 'saas.catalog.offer_draft'
        : 'saas.catalog.offer_approve',
    actor_id: actorId,
    resource_type: 'commercial_offer',
    resource_id: offerId,
    outcome_code: outcome,
  });
}

export async function approveDraft(
  tx: Prisma.TransactionClient,
  actorUserId: string,
  offerId: string,
  state: string,
  now: Date,
) {
  const won = await tx.commercial_offers.updateMany({
    where: { id: offerId, state: 'draft', authored_by: { not: actorUserId } },
    data: { state: 'approved', approved_by: actorUserId, approved_at: now },
  });
  if (won.count !== 1) {
    throw new DomainException(
      ErrorCode.OFFER_APPROVAL_CONFLICT,
      'Only a draft offer can be approved',
      { state },
    );
  }
  await auditOffer(tx, actorUserId, offerId, 'APPROVED');
  return tx.commercial_offers.findUniqueOrThrow({ where: { id: offerId } });
}
