import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CONVERSION_STATE,
  offerStateOf,
  type ConversionRow,
  type OfferRow,
} from './recruitment-offer-model.helper';
import {
  planConversion,
  RECRUITMENT_REFUSAL,
  type ConversionPlan,
} from './recruitment-policy.helper';

/**
 * FR-001/FR-002: the conversion plan for an offer, or the typed refusal. The
 * approver's authority is re-validated by the caller at every attempt, so a
 * retry after the approver lost authority is refused until a new approver
 * completes it. A completed conversion is never repeated under a new intent.
 */
export function conversionPlanOrRefusal(
  offer: Pick<OfferRow, 'state'>,
  existing: Pick<ConversionRow, 'state'> | null,
  approverAuthorized: boolean,
): Extract<ConversionPlan, { kind: 'create' | 'resume' }> {
  const plan = planConversion({
    offerState: offerStateOf(offer.state),
    existingConversion: existing
      ? {
          state:
            existing.state === CONVERSION_STATE.COMPLETED
              ? 'completed'
              : 'abandoned',
        }
      : null,
    approverAuthorized,
  });
  if (plan.kind === 'reuse_completed') {
    throw new DomainException(
      ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED,
      'This offer is already converted',
    );
  }
  if (plan.kind === 'refuse') {
    throw new DomainException(
      plan.reason === RECRUITMENT_REFUSAL.CONVERSION_APPROVER_NOT_AUTHORIZED
        ? ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED
        : ErrorCode.RECRUITMENT_CONVERSION_OFFER_NOT_ACCEPTED,
      'Only an accepted offer can be converted, by an authorized approver',
    );
  }
  return plan;
}
