import { validate } from 'class-validator';
import {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
  StripeProviderSource,
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from './stripe-settlement.dto';

describe('Stripe settlement DTOs', () => {
  const tenant = '22222222-2222-4222-8222-222222222222';

  it('accepts only bounded service identities and exact money strings', async () => {
    const reserve = Object.assign(new ReserveStripeSubscriptionDto(), {
      invoice_id: '11111111-1111-4111-8111-111111111111',
      tenant_id: tenant,
    });
    const reconcile = Object.assign(new ReconcileStripeSubscriptionDto(), {
      tenant_id: tenant,
      payment_reference: 'pi_exact_1',
      from_status: StripeSubscriptionSourceStatus.PENDING,
      status: StripeSubscriptionTargetStatus.COMPLETED,
      provider_amount: '100.00',
      provider_currency: 'USD',
      provider_livemode: false,
      provider_source: 'platform',
    });
    const effect = Object.assign(new ApplyStripeFinancialEffectDto(), {
      payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
      payment_id: '33333333-3333-4333-8333-333333333333',
      tenant_id: tenant,
      event_id: 'evt_exact_1',
      effect_type: StripeFinancialEffectType.DISPUTE,
      effect_id: 'dp_exact_1',
      original_amount: '100.00',
      refunded_amount: null,
      dispute_amount: '25.00',
      provider_status: 'needs_response',
      provider_currency: 'USD',
      provider_livemode: false,
      provider_source: StripeProviderSource.PLATFORM,
    });
    expect(await validate(reserve)).toHaveLength(0);
    expect(await validate(reconcile)).toHaveLength(0);
    expect(await validate(effect)).toHaveLength(0);
  });

  it('rejects unscoped ids, unsupported transitions, floats, and missing targets', async () => {
    const reconcile = Object.assign(new ReconcileStripeSubscriptionDto(), {
      tenant_id: 'not-a-tenant',
      payment_reference: 'pi:ambiguous',
      from_status: 'completed',
      status: 'refunded',
      provider_amount: 100,
      provider_currency: 'usd',
      provider_livemode: 'false',
      provider_source: 'tenant',
    });
    const effect = Object.assign(new ApplyStripeFinancialEffectDto(), {
      payment_domain: StripeFinancialPaymentDomain.FEE,
      payment_id: 'not-a-payment',
      tenant_id: tenant,
      event_id: 'evt_exact_2',
      effect_type: StripeFinancialEffectType.REFUND,
      effect_id: 'charge_refunds',
      original_amount: '100',
      refunded_amount: null,
      dispute_amount: null,
    });
    expect((await validate(reconcile)).length).toBeGreaterThanOrEqual(8);
    expect((await validate(effect)).length).toBeGreaterThanOrEqual(3);

    Object.assign(effect, {
      payment_domain: StripeFinancialPaymentDomain.SUBSCRIPTION,
      payment_id: '33333333-3333-4333-8333-333333333333',
      original_amount: '100000000.00',
      refunded_amount: '1.00',
    });
    expect(await validate(effect)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ property: 'original_amount' }),
      ]),
    );
  });
});
