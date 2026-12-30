import { Prisma } from '@prisma/client';
import { tenantStateFromRow } from '../auth-ceremonies/authorization-snapshot.service';
import { SubscriptionActivationService } from './subscription-activation.service';
import { UnconfiguredCollectionEvidence } from './collection-evidence.port';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  TENANT_B,
  makeOfferDb,
  offerRow,
  presented,
} from './testing/offer-db.fixture';

describe('FIRST-SCHOOL-ENTITLEMENT G3 tenant admission state', () => {
  it('the transaction fixture refuses missing tenants instead of inventing admission state', async () => {
    const db = makeOfferDb();
    const where = { id: '55555555-5555-4555-8555-555555555555' };
    await expect(db.tx.tenants.findUniqueOrThrow({ where })).rejects.toThrow(
      'tenant not found',
    );
    await expect(
      db.tx.tenants.update({
        where,
        data: { subscription_status: 'active' },
      }),
    ).rejects.toThrow('tenant not found');
    expect(db.tenants).toHaveLength(2);
    expect(
      db.tenants.every((tenant) => tenant.subscription_status === 'pending'),
    ).toBe(true);
    expect(db.tenants.every((tenant) => tenant.status === 'pending')).toBe(
      true,
    );
  });

  it('concurrent duplicate activation commits one terms row, subscription and audit fact', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const service = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const results = await Promise.all([
      service.activate(TENANT_A, AUTHOR, presented(offer), NOW),
      service.activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ]);
    expect(results[0].id).toBe(results[1].id);
    expect(db.terms).toHaveLength(1);
    expect(db.subscriptions).toHaveLength(1);
    expect(db.audits).toHaveLength(1);
    expect(db.tx.tenants.update).toHaveBeenCalledTimes(1);
    expect(db.tenants[0].status).toBe('active');
    expect(results[0]).toEqual(results[1]);
  });

  it.each(['activate', 'reconcile'] as const)(
    'an audit failure rolls back the %s status transition',
    async (path) => {
      const offer = offerRow({
        price_amount: new Prisma.Decimal(path === 'activate' ? '0' : '10'),
      });
      const db = makeOfferDb([offer]);
      const service = new SubscriptionActivationService(db.prisma, {
        verify: async () => 'indeterminate',
        expectedMerchantRef: () => 'merchant-1',
      });
      const pending =
        path === 'reconcile'
          ? await service.activate(
              TENANT_A,
              AUTHOR,
              { ...presented(offer), evidence_ref: 'evidence-1' },
              NOW,
            )
          : null;
      db.tx.audit_logs.create.mockImplementationOnce(() => {
        throw new Error('audit unavailable');
      });
      const action = pending
        ? service.reconcileCallback(
            {
              tenant_id: TENANT_A,
              merchant_ref: 'merchant-1',
              effect_id: pending.effect_id,
              outcome: 'conclusive_paid',
            },
            NOW,
          )
        : service.activate(TENANT_A, AUTHOR, presented(offer), NOW);
      await expect(action).rejects.toThrow('audit unavailable');
      expect(db.tx.tenants.update).toHaveBeenCalledTimes(1);
      expect(db.tenants[0].subscription_status).toBe('pending');
      expect(db.tenants[0].status).toBe('pending');
      expect(db.subscriptions).toHaveLength(0);
      expect(db.terms).toHaveLength(pending ? 1 : 0);
      expect(db.audits).toHaveLength(pending ? 1 : 0);
      if (pending) expect(db.terms[0].state).toBe('pending_evidence');
    },
  );

  it('active activation opens the tenant snapshot and atomically audits the prior status', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const service = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    expect(db.tenants[0]).toMatchObject({
      status: 'pending',
      subscription_status: 'pending',
    });
    expect(
      tenantStateFromRow({
        status: String(db.tenants[0].status),
        subscription_status: String(db.tenants[0].subscription_status),
      }),
    ).toEqual({ active: false, subscriptionActive: false });
    const first = await service.activate(
      TENANT_A,
      AUTHOR,
      presented(offer),
      NOW,
    );
    expect(first.state).toBe('active');
    expect(db.tenants[0].status).toBe('active');
    expect(db.tenants[0].subscription_status).toBe('active');
    expect(db.tenants[1]).toMatchObject({
      id: TENANT_B,
      status: 'pending',
      subscription_status: 'pending',
    });
    expect(
      tenantStateFromRow({
        status: String(db.tenants[0].status),
        subscription_status: String(db.tenants[0].subscription_status),
      }),
    ).toEqual({ active: true, subscriptionActive: true });
    expect(db.audits[0]).toMatchObject({
      changes: {
        subscription: {
          tenant_status: {
            from_status: 'pending',
            to_status: 'active',
          },
          tenant_subscription_status: {
            from_status: 'pending',
            to_status: 'active',
          },
        },
      },
    });
    expect(db.tx.tenants.update).toHaveBeenCalledWith({
      where: { id: TENANT_A },
      data: { status: 'active', subscription_status: 'active' },
    });
    const committed = structuredClone({
      tenants: db.tenants,
      terms: db.terms,
      subscriptions: db.subscriptions,
      audits: db.audits,
    });
    await expect(
      service.activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).resolves.toEqual(first);
    expect({
      tenants: db.tenants,
      terms: db.terms,
      subscriptions: db.subscriptions,
      audits: db.audits,
    }).toEqual(committed);
    expect(db.terms).toHaveLength(1);
    expect(db.tx.tenants.update).toHaveBeenCalledTimes(1);
  });

  it.each([
    'active',
    'trial',
    'restricted',
    'suspended',
    'cancelled',
    'archived',
    'deleted',
  ])(
    'activation never replaces a non-pending lifecycle status: %s',
    async (status) => {
      const offer = offerRow();
      const db = makeOfferDb([offer]);
      Object.assign(db.tenants[0], { status, is_active: false });
      const service = new SubscriptionActivationService(
        db.prisma,
        new UnconfiguredCollectionEvidence(),
      );
      await service.activate(TENANT_A, AUTHOR, presented(offer), NOW);
      expect(db.tenants[0]).toMatchObject({
        status,
        is_active: false,
        subscription_status: 'active',
      });
      expect(db.tx.tenants.update).toHaveBeenCalledWith({
        where: { id: TENANT_A },
        data: { subscription_status: 'active' },
      });
      expect(db.audits[0]).toMatchObject({
        changes: {
          subscription: {
            tenant_status: { from_status: status, to_status: status },
          },
        },
      });
      expect(
        tenantStateFromRow({ status, subscription_status: 'active' }).active,
      ).toBe(status === 'active' || status === 'trial');
    },
  );

  it('a replay after restriction never reopens the tenant or writes another audit', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const service = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const first = await service.activate(
      TENANT_A,
      AUTHOR,
      presented(offer),
      NOW,
    );
    db.tenants[0].status = 'restricted';
    await expect(
      service.activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).resolves.toEqual(first);
    expect(db.tenants[0].status).toBe('restricted');
    expect(db.tx.tenants.update).toHaveBeenCalledTimes(1);
    expect(db.subscriptionWrites).toHaveBeenCalledTimes(1);
    expect(db.terms).toHaveLength(1);
    expect(db.audits).toHaveLength(1);
  });

  it('conclusive charged activation advances the pending tenant with the same audit fact', async () => {
    const offer = offerRow({ price_amount: new Prisma.Decimal('10') });
    const db = makeOfferDb([offer]);
    const service = new SubscriptionActivationService(db.prisma, {
      verify: async () => 'conclusive_paid',
      expectedMerchantRef: () => 'merchant-1',
    });
    const result = await service.activate(
      TENANT_A,
      AUTHOR,
      { ...presented(offer), evidence_ref: 'evidence-1' },
      NOW,
    );
    expect(result.state).toBe('active');
    expect(db.tenants[0].status).toBe('active');
    expect(db.audits).toHaveLength(1);
    expect(db.audits[0]).toMatchObject({
      changes: {
        subscription: {
          tenant_status: { from_status: 'pending', to_status: 'active' },
        },
      },
    });
  });

  it.each(['conclusive_paid', 'refused'] as const)(
    'pending evidence preserves tenant state until a %s callback',
    async (outcome) => {
      const offer = offerRow({ price_amount: new Prisma.Decimal('10') });
      const db = makeOfferDb([offer]);
      const service = new SubscriptionActivationService(db.prisma, {
        verify: async () => 'indeterminate',
        expectedMerchantRef: () => 'merchant-1',
      });
      const pending = await service.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), evidence_ref: 'evidence-1' },
        NOW,
      );
      expect(pending.state).toBe('pending_evidence');
      expect(db.tenants[0].status).toBe('pending');
      expect(db.tenants[0].subscription_status).toBe('pending');
      expect(db.tx.tenants.update).not.toHaveBeenCalled();
      expect(
        tenantStateFromRow({
          status: String(db.tenants[0].status),
          subscription_status: String(db.tenants[0].subscription_status),
        }),
      ).toEqual({ active: false, subscriptionActive: false });
      await expect(
        service.activate(
          TENANT_A,
          AUTHOR,
          { ...presented(offer), evidence_ref: 'evidence-1' },
          NOW,
        ),
      ).resolves.toEqual(pending);
      expect(db.audits).toHaveLength(1);
      await service.reconcileCallback(
        {
          tenant_id: TENANT_A,
          merchant_ref: 'merchant-1',
          effect_id: pending.effect_id,
          outcome,
        },
        NOW,
      );
      expect(db.tenants[0].subscription_status).toBe(
        outcome === 'conclusive_paid' ? 'active' : 'pending',
      );
      expect(db.tenants[0].status).toBe(
        outcome === 'conclusive_paid' ? 'active' : 'pending',
      );
      expect(db.terms[0].state).toBe(
        outcome === 'conclusive_paid' ? 'active' : 'refused',
      );
      expect(db.subscriptions).toHaveLength(
        outcome === 'conclusive_paid' ? 1 : 0,
      );
      if (outcome === 'conclusive_paid') {
        expect(db.audits[1]).toMatchObject({
          changes: {
            subscription: {
              tenant_status: { from_status: 'pending', to_status: 'active' },
              tenant_subscription_status: {
                from_status: 'pending',
                to_status: 'active',
              },
            },
          },
        });
      } else {
        expect(db.tx.tenants.update).not.toHaveBeenCalled();
      }
    },
  );

  it.each(['restricted', 'suspended', 'cancelled'])(
    'a conclusive callback preserves an intervening %s state and its replay is inert',
    async (status) => {
      const offer = offerRow({ price_amount: new Prisma.Decimal('10') });
      const db = makeOfferDb([offer]);
      const service = new SubscriptionActivationService(db.prisma, {
        verify: async () => 'indeterminate',
        expectedMerchantRef: () => 'merchant-1',
      });
      const pending = await service.activate(
        TENANT_A,
        AUTHOR,
        { ...presented(offer), evidence_ref: 'evidence-1' },
        NOW,
      );
      db.tenants[0].status = status;
      const callback = {
        tenant_id: TENANT_A,
        merchant_ref: 'merchant-1',
        effect_id: pending.effect_id,
        outcome: 'conclusive_paid' as const,
      };
      await expect(service.reconcileCallback(callback, NOW)).resolves.toBe(
        'activated',
      );
      expect(db.tenants[0].status).toBe(status);
      expect(db.tx.$queryRaw).toHaveBeenCalledTimes(2);
      expect(db.audits[1]).toMatchObject({
        changes: {
          subscription: {
            tenant_status: { from_status: status, to_status: status },
          },
        },
      });
      await expect(service.reconcileCallback(callback, NOW)).resolves.toBe(
        'ignored',
      );
      expect(db.tx.tenants.update).toHaveBeenCalledTimes(1);
      expect(db.subscriptions).toHaveLength(1);
      expect(db.audits).toHaveLength(2);
      expect(db.tenants[0].status).toBe(status);
    },
  );

  it('a failure after the tenant status write rolls back terms, subscription, status and audit together', async () => {
    const offer = offerRow();
    const db = makeOfferDb([offer]);
    const real = db.tx.tenants.update.getMockImplementation()!;
    db.tx.tenants.update.mockImplementationOnce(async (args) => {
      await real(args);
      throw new Error('injected failure after tenant status write');
    });
    const service = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    await expect(
      service.activate(TENANT_A, AUTHOR, presented(offer), NOW),
    ).rejects.toThrow('injected failure after tenant status write');
    expect(db.terms).toHaveLength(0);
    expect(db.subscriptions).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
    expect(db.tenants[0].subscription_status).toBe('pending');
    expect(db.tenants[0].status).toBe('pending');
  });
});
