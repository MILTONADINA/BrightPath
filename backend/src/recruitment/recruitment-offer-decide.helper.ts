import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertAcceptanceEvidence } from './recruitment-acceptance-evidence.helper';
import { OFFER_STATE } from './recruitment-offer-model.helper';
import {
  assertApplicationNotWithdrawn,
  auditOfferRow,
  reloadOffer,
  transitionOffer,
} from './recruitment-offer-state.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

export interface OfferDecision {
  id: string;
  nextState: string;
  evidenceRef: string | null;
  expectedDigest?: string;
  authorize: (organizationId: string) => Promise<void>;
}

/** One state move of an offer from `issued`, after the live grant and under the school lock. */
export async function writeOfferDecision(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  actor: RequisitionActor,
  { id, nextState, evidenceRef, expectedDigest, authorize }: OfferDecision,
) {
  await authorize((await reloadOffer(tx, actor, id)).organization_id);
  // Read again: another write may have committed during the lock wait.
  const offer = await reloadOffer(tx, actor, id);
  if (offer.state !== OFFER_STATE.ISSUED) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
      'The offer was already decided',
    );
  }
  if (expectedDigest !== undefined && offer.terms_digest !== expectedDigest) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_OFFER_TERMS_MISMATCH,
      'The accepted terms are not the current offer version',
    );
  }
  if (nextState === OFFER_STATE.ACCEPTED) {
    await assertApplicationNotWithdrawn(tx, actor, offer.application_id);
    await assertAcceptanceEvidence(tx, offer, evidenceRef);
  }
  const moved = await transitionOffer(tx, actor, offer, nextState, evidenceRef);
  await auditOfferRow(audit, tx, actor, 'recruitment_offer', 'UPDATE', id);
  return {
    offerId: id,
    organizationId: offer.organization_id,
    result: moved,
  };
}
