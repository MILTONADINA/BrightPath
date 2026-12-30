import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * BP-FINANCE-PAYMENT-PLAN-001 (FR-026, US-18.6). State is DERIVED from the
 * append-only event log; no row is ever updated in place.
 *
 *   proposed --accepted--> agreed --missed_installment--> review
 *   agreed|review --renegotiated--> superseded (new agreement carries new terms)
 *
 * There is no timeout or "deemed accepted" edge: silence never creates
 * agreement. A missed installment opens `review`; no edge terminates the plan
 * or restricts school access, and there is no event that can.
 */
export type PlanEvent =
  'proposed' | 'accepted' | 'missed_installment' | 'renegotiated';
export type PlanState = 'proposed' | 'agreed' | 'review' | 'superseded';

const NEXT: Readonly<Record<PlanState, Partial<Record<PlanEvent, PlanState>>>> =
  Object.freeze({
    proposed: { accepted: 'agreed' },
    agreed: { missed_installment: 'review', renegotiated: 'superseded' },
    review: { missed_installment: 'review', renegotiated: 'superseded' },
    superseded: {},
  });

export function derivePlanState(events: readonly PlanEvent[]): PlanState {
  let state: PlanState | null = null;
  for (const e of events) {
    if (state === null) {
      if (e !== 'proposed') throw invalid();
      state = 'proposed';
      continue;
    }
    state = transition(state, e);
  }
  if (state === null) throw invalid();
  return state;
}

export function transition(state: PlanState, event: PlanEvent): PlanState {
  const next = NEXT[state][event];
  if (!next) throw invalid();
  return next;
}

function invalid(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_STATE_INVALID,
    'Transition not allowed from the current plan state',
  );
}
