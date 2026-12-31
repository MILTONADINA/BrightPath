import type { TrialScope } from '../tenancy-lifecycle/trial-lifecycle.port';

/** One school payment, named by the school's own reference. */
export interface SignupPaymentScope extends TrialScope {
  paymentId: string;
}

/** A payment as the payments owner holds it after asking the provider. */
export interface SignupPaymentRecord {
  status: string;
  provider: string;
  merchant: string;
  /** Null until the provider's own reference is bound to the reservation. */
  binding: { providerRef?: string } | null;
  expected: SignupPaymentScope & {
    quoteId: string;
    amountMinor: string;
    currency: string;
  };
}

/** The payments branch owns reservation and provider reconciliation. */
export interface SignupPaymentEvidencePort {
  /** Null when no payment was reserved for the reference. */
  reserved(
    scope: SignupPaymentScope,
  ): Promise<{ provider: string; merchant: string } | null>;
  reconcile(
    scope: SignupPaymentScope,
    provider: string,
  ): Promise<SignupPaymentRecord>;
}

/** The accepted billing window of one quote, matched to the trial's offer. */
export interface SignupAcceptedWindow {
  quoteId: string;
  offerId: string;
  offerVersion: number;
  amount: string;
  currency: string;
  periodDurationMs: number;
}

/** The price list owns accepted quotes; a row must match school, quote,
 * amount and currency.
 */
export interface SignupAcceptedQuotePort {
  read(
    scope: TrialScope,
    paid: { quoteId: string; amountMinor: string; currency: string },
  ): Promise<SignupAcceptedWindow[]>;
}

/** Default bindings: nothing was reserved and nothing was accepted. */
export const refusingSignupPaymentEvidence: SignupPaymentEvidencePort = {
  reserved: () => Promise.resolve(null),
  reconcile: () => Promise.reject(new Error('SIGNUP_PAYMENT_UNBOUND')),
};
export const refusingSignupAcceptedQuotes: SignupAcceptedQuotePort = {
  read: () => Promise.resolve([]),
};
