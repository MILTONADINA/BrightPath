import type { Prisma } from '@prisma/client';
import type { PlatformPaymentService } from '../platform-payments/platform-payment.service';
import type { PlatformPaymentLedger } from '../platform-payments/platform-payment-contract';
import type {
  ServerVerifiedSchoolPaymentPort,
  TrialScope,
  VerifiedSchoolPayment,
} from '../tenancy-lifecycle/trial-lifecycle.port';

/** Bridge only conclusive, freshly reconciled provider evidence and an immutable
 * accepted billing window. Initiation, callback payloads and redirects are not inputs.
 * PlatformPaymentService still refuses when sandbox custody/keys are absent.
 */
export class SignupVerifiedPayment implements ServerVerifiedSchoolPaymentPort {
  constructor(
    private readonly payments: Pick<PlatformPaymentService, 'reconcile'>,
    private readonly ledger: Pick<PlatformPaymentLedger, 'get'>,
    private readonly db: Pick<Prisma.TransactionClient, '$queryRaw'>,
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
    const reserved = await this.ledger.get(paymentScope);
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
    const rows = await this.db.$queryRaw<
      Array<{
        quoteId: string;
        offerId: string;
        offerVersion: number;
        amount: string;
        currency: string;
        periodDurationMs: number;
      }>
    >`
      SELECT q.id AS "quoteId",o.id AS "offerId",o.version AS "offerVersion",
        o.price_amount::text AS amount,o.currency,
        (extract(epoch FROM (q.period_ends_at-q.period_starts_at))*1000)::float8 AS "periodDurationMs"
      FROM public.platform_accepted_quotes q
      JOIN public.school_trial_lifecycle a ON a.tenant_id=q.tenant_id AND a.school_id=q.school_id
      JOIN public.commercial_offers o ON o.id=(a.policy->>'offerId')::uuid AND o.tenant_id=a.tenant_id
        AND o.version=(a.policy->>'offerVersion')::integer AND o.state='approved'
      WHERE q.tenant_id=${scope.tenantId}::uuid AND q.school_id=${scope.schoolId}::uuid
        AND q.id::text=${paid.expected.quoteId} AND q.quote->>'amount_minor'=${paid.expected.amountMinor}
        AND q.quote->>'currency'=${paid.expected.currency} AND o.currency=${paid.expected.currency}
        AND o.price_amount*100=${paid.expected.amountMinor}::numeric`;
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
