import type { SaasRenewalService } from '../subscriptions/lifecycle/saas-renewal.service';
import type { SaasCollectionService } from '../subscriptions/lifecycle/saas-collection.service';
import type { BillingDatabase } from './billing-database';
import type { BillingLifecyclePort } from './billing-period.ports';
import type {
  BillingPeriod,
  RenewalLink,
  VerifiedPayment,
} from './billing-period.types';
import { refuse } from './billing-period.types';
import { assertPayment, decimalAmount } from './billing-period-policy.helper';

/** Adds pricing/invoice snapshots to feature-93; does not implement a second renewal stack. */
export class SaasBillingLifecycleAdapter implements BillingLifecyclePort {
  constructor(
    private readonly db: BillingDatabase,
    private readonly renewals: Pick<SaasRenewalService, 'renew'>,
    private readonly collections: Pick<SaasCollectionService, 'reconcile'>,
  ) {}
  async renew(period: BillingPeriod): Promise<RenewalLink> {
    const { scope, price, startsAt, endsAt, termNo, amountMinor } =
      period.snapshot;
    const version = await this.db.transaction(async (sql) => {
      const result = await sql.query<{ version: number }>(
        'SELECT version FROM public.tenant_subscription WHERE tenant_id=$1 AND id=$2',
        [scope.tenantId, scope.subscriptionId],
      );
      if (!result.rows[0]) refuse('BILLING_SUBSCRIPTION_NOT_FOUND');
      return result.rows[0].version;
    });
    const result = await this.renewals.renew(
      scope.subscriptionId,
      {
        intent_id: period.id,
        base_version: version,
        term_no: termNo,
        starts_at: startsAt,
        ends_at: endsAt,
        plan_version_id: scope.planVersion,
        price_version_id: price.version,
        currency: price.currency,
        amount: decimalAmount(amountMinor, price.currency),
        method: 'provider',
      },
      { userId: null, kind: 'job' },
    );
    return {
      termId: result.term.id,
      intentId: result.collection_intent.id,
      effectId: result.collection_intent.effect_id,
    };
  }
  async reconcile(
    period: BillingPeriod,
    link: RenewalLink,
    payment: VerifiedPayment,
  ): Promise<void> {
    assertPayment(period, link, payment);
    await this.collections.reconcile(
      period.snapshot.scope.subscriptionId,
      link.intentId,
      {
        effect_id: link.effectId,
        outcome: 'settled',
        evidence_ref: payment.evidenceRef,
        settled_amount: decimalAmount(payment.amountMinor, payment.currency),
        currency: payment.currency,
        provider_ref: payment.providerRef,
      },
      { userId: null, kind: 'job' },
    );
  }
}
