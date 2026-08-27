import {
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
} from './dto/stripe-settlement.dto';
import { StripeSettlementController } from './stripe-settlement.controller';

describe('StripeSettlementController', () => {
  const service = {
    reserveSubscription: jest.fn(),
    reconcileSubscription: jest.fn(),
    applyFinancialEffect: jest.fn(),
  };
  const controller = new StripeSettlementController(service as any);

  beforeEach(() => jest.clearAllMocks());

  it('routes each validated internal contract to exactly one transaction', async () => {
    const reserve = {
      invoice_id: '11111111-1111-4111-8111-111111111111',
      tenant_id: '22222222-2222-4222-8222-222222222222',
    };
    const reconcile = {
      tenant_id: reserve.tenant_id,
      payment_reference: 'pi_exact_1',
      from_status: 'pending' as const,
      status: 'completed' as const,
      provider_amount: '100.00',
      provider_currency: 'USD',
      provider_livemode: false,
      provider_source: 'platform' as const,
    };
    const effect = {
      payment_domain: StripeFinancialPaymentDomain.FEE,
      payment_id: '33333333-3333-4333-8333-333333333333',
      tenant_id: reserve.tenant_id,
      event_id: 'evt_exact_1',
      effect_type: StripeFinancialEffectType.REFUND,
      effect_id: 'charge_refunds',
      original_amount: '100.00',
      refunded_amount: '25.00',
      dispute_amount: null,
      provider_status: 'succeeded',
    };
    service.reserveSubscription.mockResolvedValue({ outcome: 'reserved' });
    service.reconcileSubscription.mockResolvedValue({ applied: true });
    service.applyFinancialEffect.mockResolvedValue({ outcome: 'applied' });

    await expect(controller.reserve(reserve)).resolves.toEqual({
      outcome: 'reserved',
    });
    await expect(controller.reconcile(reconcile as any)).resolves.toEqual({
      applied: true,
    });
    await expect(controller.applyFinancialEffect(effect)).resolves.toEqual({
      outcome: 'applied',
    });
    expect(service.reserveSubscription).toHaveBeenCalledWith(reserve);
    expect(service.reconcileSubscription).toHaveBeenCalledWith(reconcile);
    expect(service.applyFinancialEffect).toHaveBeenCalledWith(effect);
  });
});
