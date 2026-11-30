/**
 * BP-SAAS-ACTIVATE-001 (feature 36 FR-006, FR-007; list A row 3): accepted
 * activation creates or sets the tenant_subscription row SubscriptionGuard
 * reads, with the offer's entitlement end, atomically with the terms and the
 * audit fact.
 *
 * OWNER_DECISIONS_2026-10-07.md:2541 (J-G1): "No tenant_subscription row exists
 * until BP-SAAS-ACTIVATE-001 creates it with the end date: SubscriptionGuard
 * reads tenant_subscription (absent means 402)". The owner decision governs
 * (CTO, delegated 2026-11-28). No document says where the end date is stored,
 * so the offer must carry an explicit `entitlement_ends_at` term and an offer
 * without one is refused (deny by default).
 */
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import {
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';
import { SubscriptionActivationService } from './subscription-activation.service';
import { ActivationOffersService } from './activation-offers.service';
import { UnconfiguredCollectionEvidence } from './collection-evidence.port';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  makeOfferDb,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

const ENDS = new Date('2027-06-30T00:00:00Z');
const OTHER_PRINCIPAL = '66666666-6666-4666-8666-666666666666';

function activation(db: ReturnType<typeof makeOfferDb>) {
  return new SubscriptionActivationService(
    db.prisma as never,
    new UnconfiguredCollectionEvidence(),
  );
}

/** A shared-cache double: the guard and the invalidator see the same entries. */
function sharedCache() {
  const entries = new Map<string, unknown>();
  return {
    entries,
    isAvailable: () => true,
    get: jest.fn((k: string) => Promise.resolve(entries.get(k) ?? null)),
    set: jest.fn((k: string, v: unknown) => {
      entries.set(k, v);
      return Promise.resolve();
    }),
    del: jest.fn((k: string) => {
      entries.delete(k);
      return Promise.resolve();
    }),
  };
}

/** The real SubscriptionGuard over the fixture's tenant_subscription table. */
function guardFor(db: ReturnType<typeof makeOfferDb>, cache: object) {
  const guard = new SubscriptionGuard(
    { getAllAndOverride: () => false } as never,
    db.prisma as never,
    cache as never,
  );
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ tenantId: TENANT_A }) }),
  };
  return () => guard.canActivate(ctx as never);
}

describe('BP-SAAS-ACTIVATE-001 FR-006 activation creates the subscription SubscriptionGuard reads (OWNER_DECISIONS_2026-10-07.md:2541)', () => {
  it('BP-SAAS-ACTIVATE-001 FR-006: activation creates the tenant_subscription row active until the offer entitlement end, with one audit fact naming it', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const db = makeOfferDb([offer]);
    const terms = await activation(db).activate(
      TENANT_A,
      AUTHOR,
      presented(offer),
      NOW,
    );
    expect(db.subscriptions).toHaveLength(1);
    expect(db.subscriptions[0]).toMatchObject({
      tenant_id: TENANT_A,
      status: 'active',
      current_period_start: NOW,
      current_period_end: ENDS,
      cancel_at_period_end: false,
    });
    expect(terms).toMatchObject({
      state: 'active',
      subscription: { status: 'active', current_period_end: ENDS },
    });
    expect(db.audits).toHaveLength(1);
    expect(db.audits[0]).toMatchObject({
      action: 'SAAS_ACTIVATE',
      tenant_id: TENANT_A,
      changes: {
        subscription: {
          subscription_id: db.subscriptions[0].id,
          from_status: null,
          to_status: 'active',
          current_period_end: ENDS.toISOString(),
        },
      },
    });
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: an existing tenant_subscription row (a lapsed or seeded one) is set, never duplicated, and the audit fact keeps its prior status', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const db = makeOfferDb(
      [offer],
      [
        {
          id: 'sub-prior',
          tenant_id: TENANT_A,
          status: 'expired',
          current_period_end: new Date('2026-10-01T00:00:00Z'),
          cancelled_at: new Date('2026-10-01T00:00:00Z'),
          version: 3,
        },
      ],
    );
    await activation(db).activate(TENANT_A, AUTHOR, presented(offer), NOW);
    expect(db.subscriptions).toHaveLength(1);
    expect(db.subscriptions[0]).toMatchObject({
      id: 'sub-prior',
      status: 'active',
      current_period_end: ENDS,
      cancelled_at: null,
      version: 4,
    });
    expect(db.audits[0]).toMatchObject({
      changes: { subscription: { from_status: 'expired' } },
    });
  });

  it.each([
    ['tenant_subscription_terms.create', 'terms'],
    ['tenant_subscription.create', 'subscription'],
    ['audit_logs.create', 'audit fact'],
  ])(
    'BP-SAAS-ACTIVATE-001 FR-006: a failure right after the %s write (the %s) leaves no terms, no subscription and no audit fact',
    async (target) => {
      const offer = offerRow({ entitlement_ends_at: ENDS });
      const db = makeOfferDb([offer]);
      const [table, method] = target.split('.') as [
        'tenant_subscription_terms' | 'tenant_subscription' | 'audit_logs',
        'create',
      ];
      const write = db.tx[table][method] as jest.Mock;
      const real = write.getMockImplementation()!;
      write.mockImplementationOnce(async (args: unknown) => {
        await real(args);
        throw new Error(`injected failure after ${target}`);
      });
      await expect(
        activation(db).activate(TENANT_A, AUTHOR, presented(offer), NOW),
      ).rejects.toThrow(`injected failure after ${target}`);
      expect(db.terms).toHaveLength(0);
      expect(db.subscriptions).toHaveLength(0);
      expect(db.audits).toHaveLength(0);
    },
  );

  it('BP-SAAS-ACTIVATE-001 FR-006: a failure after setting an existing subscription leaves that row exactly as it was', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const prior = {
      id: 'sub-prior',
      tenant_id: TENANT_A,
      status: 'expired',
      current_period_end: new Date('2026-10-01T00:00:00Z'),
      version: 3,
    };
    const db = makeOfferDb([offer], [prior]);
    (db.tx.audit_logs.create as jest.Mock).mockRejectedValueOnce(
      new Error('injected failure after tenant_subscription.update'),
    );
    await expect(
      activation(db).activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toThrow('injected failure after tenant_subscription.update');
    expect(db.subscriptionWrites).toHaveBeenCalledWith(
      'update',
      expect.objectContaining({ status: 'active' }),
    );
    expect(db.subscriptions).toEqual([prior]);
    expect(db.terms).toHaveLength(0);
  });

  it('BP-SAAS-ACTIVATE-001 FR-007: a replay returns the first result and writes nothing; the same intent with a different body is refused and writes nothing', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const db = makeOfferDb([offer]);
    const svc = activation(db);
    const first = await svc.activate(TENANT_A, AUTHOR, presented(offer), NOW);
    const writes = db.subscriptionWrites.mock.calls.length;
    const later = new Date(NOW.getTime() + 86_400_000);
    const replay = await svc.activate(
      TENANT_A,
      AUTHOR,
      presented(offer),
      later,
    );
    expect(replay).toEqual(first);
    expect(db.subscriptionWrites.mock.calls.length).toBe(writes);
    expect(db.subscriptions[0]).toMatchObject({ current_period_start: NOW });
    expect(db.terms).toHaveLength(1);
    expect(db.audits).toHaveLength(1);

    await expect(
      svc.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), evidence_ref: 'changed' },
        later,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
    expect(db.subscriptionWrites.mock.calls.length).toBe(writes);
    expect(db.terms).toHaveLength(1);
    expect(db.audits).toHaveLength(1);
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: an approved offer without an entitlement term is refused (deny by default), writes nothing and is not offered as a choice', async () => {
    const offer = offerRow({ entitlement_ends_at: null });
    const db = makeOfferDb([offer]);
    await expect(
      activation(db).activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
      details: { reason: 'no_entitlement_term' },
    });
    expect(db.terms).toHaveLength(0);
    expect(db.subscriptions).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
    const read = await new ActivationOffersService(
      db.prisma as never,
    ).listForActivation(TENANT_A, undefined, NOW);
    expect(read.items).toHaveLength(0);
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: an entitlement term already ended is refused and writes nothing', async () => {
    const offer = offerRow({
      entitlement_ends_at: new Date(NOW.getTime() - 1),
      valid_from: new Date('2026-11-01T00:00:00Z'),
    });
    const db = makeOfferDb([offer]);
    await expect(
      activation(db).activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.OFFER_UNAVAILABLE,
      details: { reason: 'entitlement_ended' },
    });
    expect(db.subscriptions).toHaveLength(0);
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: a principal without a live saas.activate grant is refused before any read or write', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const db = makeOfferDb([offer]);
    const resolver = { holdsOnPlatform: jest.fn(() => Promise.resolve(false)) };
    const cache = { invalidateTenantCache: jest.fn() };
    const ctl = new TenantSubscriptionTermsController(
      new TenancyLifecycleAuthority(
        new RoleGrantTenancyLifecycleGrants(resolver as never),
        new UnverifiedTenancyLifecycleStepUp(),
      ),
      activation(db),
      {} as never,
      {} as never,
      cache as never,
    );
    // A platform_admin role label is present and admits nothing by itself.
    const req = {
      user: { sub: OTHER_PRINCIPAL, role: 'platform_admin' },
    } as never;
    await expect(
      ctl.activate(TENANT_A, presented(offer), req),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    });
    expect(resolver.holdsOnPlatform).toHaveBeenCalledWith(
      OTHER_PRINCIPAL,
      'BP-SAAS-ACTIVATE-001',
    );
    expect(db.tx.commercial_offers.findUnique).not.toHaveBeenCalled();
    expect(db.terms).toHaveLength(0);
    expect(db.subscriptions).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
    expect(cache.invalidateTenantCache).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: a tenant whose terms are already active is refused and its subscription is not touched again', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const db = makeOfferDb([offer]);
    const svc = activation(db);
    await svc.activate(TENANT_A, AUTHOR, presented(offer, 'a-1'), NOW);
    const before = { ...db.subscriptions[0] };
    const writes = db.subscriptionWrites.mock.calls.length;
    await expect(
      svc.activate(TENANT_A, AUTHOR, presented(offer, 'a-2'), NOW),
    ).rejects.toMatchObject({ code: ErrorCode.SAAS_TERMS_ALREADY_ACTIVE });
    expect(db.subscriptionWrites.mock.calls.length).toBe(writes);
    expect(db.subscriptions).toEqual([before]);
    expect(db.terms).toHaveLength(1);
    expect(db.audits).toHaveLength(1);
  });

  it('BP-SAAS-ACTIVATE-001 FR-007: pending evidence creates no subscription; the conclusive callback creates it from the same offer term', async () => {
    const offer = offerRow({
      entitlement_ends_at: ENDS,
      price_amount: new Prisma.Decimal('900'),
      billing_period: 'month',
    });
    const db = makeOfferDb([offer]);
    const svc = new SubscriptionActivationService(db.prisma as never, {
      verify: jest.fn().mockResolvedValue('indeterminate'),
      expectedMerchantRef: () => 'merchant-1',
    });
    const pending = await svc.activate(
      TENANT_A,
      AUTHOR,
      { ...presented(offer), evidence_ref: 'pay-9' },
      NOW,
    );
    expect(pending).toMatchObject({
      state: 'pending_evidence',
      subscription: null,
    });
    expect(db.subscriptions).toHaveLength(0);
    await expect(
      svc.reconcileCallback(
        {
          tenant_id: TENANT_A,
          merchant_ref: 'merchant-1',
          effect_id: pending.effect_id,
          outcome: 'conclusive_paid',
        },
        NOW,
      ),
    ).resolves.toBe('activated');
    expect(db.subscriptions).toEqual([
      expect.objectContaining({
        tenant_id: TENANT_A,
        status: 'active',
        current_period_end: ENDS,
      }),
    ]);
    expect(db.audits[1]).toMatchObject({
      action: 'SAAS_ACTIVATE_RECONCILED',
      changes: { subscription: { to_status: 'active' } },
    });
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: SubscriptionGuard answers 402 before activation and admits the tenant right after it, through the activation route', async () => {
    const offer = offerRow({ entitlement_ends_at: ENDS });
    const db = makeOfferDb([offer]);
    const cache = sharedCache();
    const guarded = guardFor(db, cache);
    await expect(guarded()).rejects.toBeInstanceOf(HttpException);
    await expect(guarded()).rejects.toMatchObject({ status: 402 });

    const ctl = new TenantSubscriptionTermsController(
      { assert: jest.fn(() => Promise.resolve()) } as never,
      activation(db),
      {} as never,
      {} as never,
      new SubscriptionCacheService(cache as never),
    );
    const answer = await ctl.activate(TENANT_A, presented(offer), {
      user: { sub: AUTHOR },
    } as never);
    expect(answer.subscription).toMatchObject({ status: 'active' });
    await expect(guarded()).resolves.toBe(true);
  });
});
