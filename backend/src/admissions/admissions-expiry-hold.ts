/** Injection token for the accommodation-state port the expiry evaluation reads. */
export const ADMISSIONS_ACCOMMODATION_STATE = Symbol(
  'ADMISSIONS_ACCOMMODATION_STATE',
);

/**
 * Accommodation state of one application as the expiry evaluation sees it. Only
 * CLEAR permits expiry; HELD and UNEVALUATED both keep the offer ISSUED (FR-010).
 */
export type AccommodationState = 'CLEAR' | 'HELD' | 'UNEVALUATED';

export interface AccommodationStatePort {
  evaluate(
    tenantId: string,
    organizationId: string,
    applicationId: string,
  ): Promise<AccommodationState>;
}

/**
 * The default port. No accommodation source table exists in the repository (a spec
 * gap recorded in docs/history/PR-NOTES.md), so no accommodation state can be evaluated. It
 * fails closed: nothing expires until a reviewed source is bound to the token.
 */
export class UnevaluatedAccommodationState implements AccommodationStatePort {
  evaluate(): Promise<AccommodationState> {
    return Promise.resolve('UNEVALUATED');
  }
}

/** Why an otherwise due offer was held. Returned, never silently dropped. */
export type ExpiryHold = 'PENDING_APPEAL' | 'ACCOMMODATION_NOT_CLEAR';
