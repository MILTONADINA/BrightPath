import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  StripeFinancialEffectType,
  StripeFinancialPaymentDomain,
  StripeSubscriptionSourceStatus,
  StripeSubscriptionTargetStatus,
} from './dto/stripe-settlement.dto';
import { StripeSettlementService } from './stripe-settlement.service';

describe('StripeSettlementService', () => {
  const tenant = '22222222-2222-4222-8222-222222222222';
  const originalStripeSecret = process.env.STRIPE_SECRET_KEY;

  beforeAll(() => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_backend_settlement_fixture';
  });

  afterAll(() => {
    if (originalStripeSecret === undefined)
      delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = originalStripeSecret;
  });

  it('runs reservation and reconciliation under Serializable isolation', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const prisma = {
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    } as unknown as PrismaService;
    const service = new StripeSettlementService(prisma);

    await expect(
      service.reserveSubscription({
        invoice_id: '11111111-1111-4111-8111-111111111111',
        tenant_id: tenant,
      }),
    ).resolves.toEqual({ outcome: 'not_found' });
    await expect(
      service.reconcileSubscription({
        tenant_id: tenant,
        payment_reference: 'pi_missing',
        from_status: StripeSubscriptionSourceStatus.PENDING,
        status: StripeSubscriptionTargetStatus.COMPLETED,
        provider_amount: '100.00',
        provider_currency: 'USD',
        provider_livemode: false,
        provider_source: 'platform',
      }),
    ).resolves.toEqual({ applied: false });
    for (const call of (prisma.$transaction as jest.Mock).mock.calls) {
      expect(call[1]).toEqual({
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    }
  });

  it('rolls a failed financial effect out of the same Serializable boundary', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const prisma = {
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    } as unknown as PrismaService;
    const service = new StripeSettlementService(prisma);
    await expect(
      service.applyFinancialEffect({
        payment_domain: StripeFinancialPaymentDomain.FEE,
        payment_id: '33333333-3333-4333-8333-333333333333',
        tenant_id: tenant,
        event_id: 'evt_missing',
        effect_type: StripeFinancialEffectType.REFUND,
        effect_id: 'charge_refunds',
        original_amount: '100.00',
        refunded_amount: '25.00',
        dispute_amount: null,
        provider_status: 'succeeded',
      }),
    ).rejects.toThrow('Stripe fee payment was not found');
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('invalidates the subscription guard cache after verified plan activation', async () => {
    const prisma = {
      $transaction: jest.fn().mockResolvedValue({
        applied: true,
        plan_activated: true,
      }),
    } as unknown as PrismaService;
    const cache = { invalidateTenantCache: jest.fn() };
    const service = new StripeSettlementService(prisma, cache as any);

    await service.reconcileSubscription({
      tenant_id: tenant,
      payment_reference: 'pi_paid_checkout',
      from_status: StripeSubscriptionSourceStatus.PENDING,
      status: StripeSubscriptionTargetStatus.COMPLETED,
      provider_amount: '100.00',
      provider_currency: 'USD',
      provider_livemode: false,
      provider_source: 'platform',
    });

    expect(cache.invalidateTenantCache).toHaveBeenCalledWith(tenant);
  });
});
