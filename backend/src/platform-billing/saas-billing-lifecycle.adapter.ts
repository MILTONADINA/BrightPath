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
    const { scope, price, startsAt, endsAt, amountMinor } = period.snapshot;
    const { version, termNo } = await this.db.transaction(async (sql) => {
      const result = await sql.query<{ version: number }>(
        'SELECT version FROM public.tenant_subscription WHERE tenant_id=$1 AND id=$2',
        [scope.tenantId, scope.subscriptionId],
      );
      if (!result.rows[0]) refuse('BILLING_SUBSCRIPTION_NOT_FOUND');
      // The number is taken now, not at the freeze: another term may hold that
      // one by this time. A replay keeps the number of its own term.
      const next = await sql.query<{ renewal_term_no: number }>(
        `SELECT COALESCE(
           (SELECT term_no FROM public.subscription_terms
            WHERE tenant_id=$1 AND subscription_id=$2 AND intent_id=$3),
           (SELECT COALESCE(MAX(term_no),0)+1 FROM public.subscription_terms
            WHERE tenant_id=$1 AND subscription_id=$2)) AS renewal_term_no`,
        [scope.tenantId, scope.subscriptionId, period.id],
      );
      return {
        version: result.rows[0].version,
        termNo: next.rows[0].renewal_term_no,
      };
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
      scope.schoolId,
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
  ): Promise<string | null> {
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
    // Canonical collection converges on an already settled intent without
    // keeping the new charge, so read which charge the intent holds.
    const { scope } = period.snapshot;
    return this.db.transaction(async (sql) => {
      const held = await sql.query<{ provider_ref: string | null }>(
        `SELECT provider_ref FROM public.collection_intents
         WHERE tenant_id=$1 AND subscription_id=$2 AND id=$3 AND status='settled'`,
        [scope.tenantId, scope.subscriptionId, link.intentId],
      );
      const intent = held.rows[0];
      if (!intent) refuse('BILLING_SETTLEMENT_UNCONFIRMED');
      // None or blank: it was settled by hand and names no charge.
      return intent.provider_ref?.trim() ? intent.provider_ref : null;
    });
  }
}
