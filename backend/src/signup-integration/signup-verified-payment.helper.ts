import type {
  ServerVerifiedSchoolPaymentPort,
  TrialScope,
  VerifiedSchoolPayment,
} from '../tenancy-lifecycle/trial-lifecycle.port';
import {
  refusingSignupAcceptedQuotes,
  refusingSignupPaymentEvidence,
  type SignupAcceptedQuotePort,
  type SignupPaymentEvidencePort,
} from './signup-payment.port';

/** Bridge only conclusive, freshly reconciled provider evidence and an immutable
 * accepted billing window. Initiation, callback payloads and redirects are not
 * inputs. Until the payments and price list owners bind their ports, every
 * reference is unverified.
 */
export class SignupVerifiedPayment implements ServerVerifiedSchoolPaymentPort {
  constructor(
    private readonly payments: SignupPaymentEvidencePort = refusingSignupPaymentEvidence,
    private readonly quotes: SignupAcceptedQuotePort = refusingSignupAcceptedQuotes,
  ) {}
  async verify(
    scope: TrialScope,
    paymentRef: string,
  ): Promise<VerifiedSchoolPayment | null> {
    const paymentScope = {
      tenantId: scope.tenantId,
      schoolId: scope.schoolId,
      paymentId: paymentRef,
    };
    const reserved = await this.payments.reserved(paymentScope);
    if (!reserved) return null;
    const paid = await this.payments.reconcile(paymentScope, reserved.provider);
    if (
      paid.status !== 'paid' ||
      !paid.binding ||
      paid.expected.tenantId !== scope.tenantId ||
      paid.expected.schoolId !== scope.schoolId ||
      paid.expected.paymentId !== paymentRef ||
      paid.provider !== reserved.provider ||
      paid.merchant !== reserved.merchant
    )
      return null;
    const rows = await this.quotes.read(scope, {
      quoteId: paid.expected.quoteId,
      amountMinor: paid.expected.amountMinor,
      currency: paid.expected.currency,
    });
    const billing = rows[0];
    if (
      rows.length !== 1 ||
      !billing ||
      !Number.isSafeInteger(billing.periodDurationMs) ||
      billing.periodDurationMs <= 0
    )
      return null;
    return {
      tenantId: scope.tenantId,
      schoolId: scope.schoolId,
      ...billing,
      effectId: paymentRef,
      paymentRef,
      provider: paid.provider,
      merchantRef: paid.merchant,
    };
  }
}
