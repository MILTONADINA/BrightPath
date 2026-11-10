import { Test, TestingModule } from '@nestjs/testing';
import { PlatformTenantsService } from './platform-tenants.service';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { DomainException } from '../common/errors';

// feature-36 activation gate (FR-006, FR-007, FR-009, FR-011, FR-012, O-36-1;
// BP-SAAS-ACTIVATE-001, BP-SAAS-TRIAL-001, BP-SAAS-CATALOG-001).

const TENANT = 't-1';
const PLAN = 'plan-free-1';
const AGREEMENT = 'agr-1';
const NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;

describe('platform tenant subscription activation gate', () => {
  let service: PlatformTenantsService;
  let prisma: {
    tenant_subscription: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    tenant_subscription_terms: { upsert: jest.Mock };
    controlled_release_agreements: { findFirst: jest.Mock };
    plan_catalog: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };
  let subscriptionCache: { invalidateTenantCache: jest.Mock };

  const zeroCostAgreement = (overrides: Record<string, unknown> = {}) => ({
    id: AGREEMENT,
    tenant_id: TENANT,
    plan_id: PLAN,
    zero_cost: true,
    valid_from: new Date(NOW - DAY),
    valid_to: new Date(NOW + 30 * DAY),
    ...overrides,
  });

  const zeroPricePlan = (overrides: Record<string, unknown> = {}) => ({
    id: PLAN,
    monthly_price_cents: 0,
    is_active: true,
    ...overrides,
  });

  const expectRefusal = async (
    promise: Promise<unknown>,
    code: string,
  ): Promise<void> => {
    await expect(promise).rejects.toBeInstanceOf(DomainException);
    await promise.catch((err: DomainException) => {
      expect(err.code).toBe(code);
    });
  };

  const expectNoWrites = () => {
    expect(prisma.tenant_subscription.upsert).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.create).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription_terms.upsert).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(subscriptionCache.invalidateTenantCache).not.toHaveBeenCalled();
  };

  beforeEach(async () => {
    prisma = {
      tenant_subscription: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn((args: unknown) => ({ op: 'upsert', args })),
        update: jest.fn((args: unknown) => ({ op: 'update', args })),
        create: jest.fn((args: unknown) => ({ op: 'create', args })),
      },
      tenant_subscription_terms: {
        upsert: jest.fn((args: unknown) => ({ op: 'terms', args })),
      },
      controlled_release_agreements: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      plan_catalog: {
        findUnique: jest.fn().mockResolvedValue(zeroPricePlan()),
      },
      $transaction: jest.fn(async (ops: unknown[]) =>
        ops.map(() => ({ ok: true })),
      ),
    };
    subscriptionCache = {
      invalidateTenantCache: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SubscriptionCacheService, useValue: subscriptionCache },
      ],
    }).compile();
    service = module.get(PlatformTenantsService);
  });

  describe('FR-006 activation refused without approved terms', () => {
    it('FR-006 refuses a bare activation with no basis and writes nothing', async () => {
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, { plan_id: PLAN }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expectNoWrites();
    });

    it('FR-006 refuses an offer reference without a conclusive collection outcome', async () => {
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          offer_id: 'offer-1',
        }),
        'SUBSCRIPTION.ACTIVATION.EVIDENCE_REQUIRED',
      );
      expectNoWrites();
    });
  });

  describe('FR-006 zero-cost agreement activation (O-36-1)', () => {
    it('FR-006 activates from an approved no-charge agreement in one transaction with its terms row', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement(),
      );
      const result = await service.upsertTenantSubscription(TENANT, {
        plan_id: PLAN,
        zero_cost_agreement_id: AGREEMENT,
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(2);
      expect(prisma.tenant_subscription_terms.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id_agreement_id: {
              tenant_id: TENANT,
              agreement_id: AGREEMENT,
            },
          },
        }),
      );
      expect(result).toEqual({ ok: true });
      expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith(
        TENANT,
      );
    });

    it('O-36-1 takes the period end from the agreement, not a hard-coded 30-day literal', async () => {
      const validTo = new Date(NOW + 100 * DAY);
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement({ valid_to: validTo }),
      );
      await service.upsertTenantSubscription(TENANT, {
        plan_id: PLAN,
        zero_cost_agreement_id: AGREEMENT,
      });
      expect(prisma.tenant_subscription.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            current_period_end: validTo,
            trial_ends_at: null,
          }),
        }),
      );
    });

    it('O-36-1 refuses an agreement that belongs to another tenant as if absent', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(null);
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          zero_cost_agreement_id: AGREEMENT,
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expect(
        prisma.controlled_release_agreements.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: AGREEMENT, tenant_id: TENANT },
        }),
      );
      expectNoWrites();
    });

    it('O-36-1 refuses an agreement naming a different plan', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement({ plan_id: 'other-plan' }),
      );
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          zero_cost_agreement_id: AGREEMENT,
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expectNoWrites();
    });

    it('O-36-1 refuses an expired or not-yet-valid agreement', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement({ valid_to: new Date(NOW - DAY) }),
      );
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          zero_cost_agreement_id: AGREEMENT,
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement({ valid_from: new Date(NOW + DAY) }),
      );
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          zero_cost_agreement_id: AGREEMENT,
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expectNoWrites();
    });

    it('O-36-1 refuses an agreement whose plan is priced: no implicit free plan', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement(),
      );
      prisma.plan_catalog.findUnique.mockResolvedValue(
        zeroPricePlan({ monthly_price_cents: 4900 }),
      );
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          zero_cost_agreement_id: AGREEMENT,
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expectNoWrites();
    });

    it('O-36-1 refuses an inactive zero-cost plan', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement(),
      );
      prisma.plan_catalog.findUnique.mockResolvedValue(
        zeroPricePlan({ is_active: false }),
      );
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          zero_cost_agreement_id: AGREEMENT,
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expectNoWrites();
    });

    it('FR-007 replayed activation reuses the terms row keyed by tenant and agreement', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement(),
      );
      const body = { plan_id: PLAN, zero_cost_agreement_id: AGREEMENT };
      await service.upsertTenantSubscription(TENANT, body);
      await service.upsertTenantSubscription(TENANT, body);
      expect(prisma.tenant_subscription_terms.upsert).toHaveBeenCalledTimes(2);
      const keys = prisma.tenant_subscription_terms.upsert.mock.calls.map(
        ([args]) => args.where,
      );
      expect(keys[1]).toEqual(keys[0]);
      expect(
        prisma.tenant_subscription_terms.upsert.mock.calls[0][0].update,
      ).toEqual({});
    });
  });

  describe('FR-011 / FR-012 trials are refused', () => {
    it('FR-012 refuses a trial with no approved trial terms even with an agreement', async () => {
      prisma.controlled_release_agreements.findFirst.mockResolvedValue(
        zeroCostAgreement(),
      );
      for (const status of ['trial', 'trialing']) {
        await expectRefusal(
          service.upsertTenantSubscription(TENANT, {
            plan_id: PLAN,
            status,
            zero_cost_agreement_id: AGREEMENT,
          }),
          'SUBSCRIPTION.OFFER.UNAVAILABLE',
        );
      }
      expectNoWrites();
    });

    it('FR-011 a duplicate trial start cannot extend or write a trial end', async () => {
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, {
          plan_id: PLAN,
          status: 'trial',
        }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expectNoWrites();
    });
  });

  describe('FR-009 absence of an approved offer reads as unavailable', () => {
    it('FR-009 a zero-cost plan alone never activates a subscription', async () => {
      await expectRefusal(
        service.upsertTenantSubscription(TENANT, { plan_id: PLAN }),
        'SUBSCRIPTION.OFFER.UNAVAILABLE',
      );
      expect(prisma.plan_catalog.findUnique).not.toHaveBeenCalled();
      expectNoWrites();
    });
  });

  describe('lifecycle statuses are not activation', () => {
    it('leaves a non-activation status to its own operation without terms', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        current_period_end: new Date(NOW + DAY),
      });
      await service.upsertTenantSubscription(TENANT, {
        plan_id: PLAN,
        status: 'suspended',
      });
      expect(prisma.tenant_subscription_terms.upsert).not.toHaveBeenCalled();
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(1);
      expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith(
        TENANT,
      );
    });
  });
});
