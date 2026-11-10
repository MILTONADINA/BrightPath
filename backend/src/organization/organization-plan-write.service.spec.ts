import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { OrganizationPlanWriteService } from './organization-plan-write.service';
import { DomainException, ErrorCode } from '../common/errors';

interface SubRow {
  id?: string;
  tenant_id: string;
  status: string;
  cancel_at_period_end?: boolean;
  cancelled_at?: Date | null;
  updated_at?: Date | null;
}

describe('OrganizationPlanWriteService', () => {
  let service: OrganizationPlanWriteService;
  const prisma = {
    plan_catalog: { findUnique: jest.fn() },
    tenant_subscription: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    security_audit_log: { create: jest.fn() },
  };
  const subscriptionCache = {
    invalidateTenantCache: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrganizationPlanWriteService(
      prisma as any,
      subscriptionCache as any,
    );
  });

  /**
   * FAITHFUL tenant_subscription stand-in for the cancel path: `updateMany`
   * honours its own WHERE (including `status: { in: [...] }`), so dropping the
   * status predicate really does mutate the fixture row — without this the
   * regression tests below would pass vacuously against the pre-fix code.
   * Returns the mutable store so a test can assert the row was left alone.
   */
  function stubCancel(rows: SubRow[]): SubRow[] {
    const store: SubRow[] = rows.map((r) => ({ ...r }));
    prisma.tenant_subscription.updateMany.mockImplementation((args: any) => {
      const allowed: string[] | undefined = args.where.status?.in;
      const matched = store.filter(
        (r) =>
          r.tenant_id === args.where.tenant_id &&
          (allowed === undefined || allowed.includes(r.status)),
      );
      matched.forEach((r) => Object.assign(r, args.data));
      return Promise.resolve({ count: matched.length });
    });
    prisma.tenant_subscription.findUnique.mockImplementation((args: any) =>
      Promise.resolve(
        store.find((r) => r.tenant_id === args.where.tenant_id) ?? null,
      ),
    );
    return store;
  }

  it('rejects when tenant context missing', async () => {
    await expect(service.changePlan('', 'p1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.cancelPlan('', 'u')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('404s when the plan is unknown', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue(null);
    await expect(service.changePlan('t1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  async function refusalOf(p: Promise<unknown>): Promise<DomainException> {
    try {
      await p;
    } catch (e) {
      if (e instanceof DomainException) return e;
      throw e;
    }
    throw new Error('expected the plan change to be refused');
  }

  function planChangeUntouched() {
    expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenant_subscription.upsert).not.toHaveBeenCalled();
    expect(subscriptionCache.invalidateTenantCache).not.toHaveBeenCalled();
  }

  it('FR-006: refuses a plan change before the subscription is read or written', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue({
      id: 'p1',
      is_active: true,
      monthly_price_cents: 0,
    });
    prisma.tenant_subscription.findUnique.mockResolvedValue(null);
    const err = await refusalOf(service.changePlan('t1', 'p1', 'yearly'));
    expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
    expect(err.getStatus()).toBe(409);
    planChangeUntouched();
  });

  // ---------------------------------------------------------------------
  // FR-006/FR-009 (BP-SAAS-ACTIVATE-001, BP-SAAS-CATALOG-001). POST
  // /organization/plan/upgrade and /downgrade are gated on tenant roles only.
  // With no approved, versioned offer, no tenant-initiated change may activate
  // or move a plan, free or paid, and none may rewrite billing state.
  // ---------------------------------------------------------------------
  describe('FR-006/FR-009: tenant-initiated plan changes need approved terms', () => {
    const paidPlan = {
      id: 'ent',
      is_active: true,
      monthly_price_cents: 90000,
    };

    it('FR-006: refuses a zero-cost plan on first subscription (no direct free activation)', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'p1',
        is_active: true,
        monthly_price_cents: 0,
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      const err = await refusalOf(service.changePlan('t1', 'p1'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: refuses to self-activate a paid plan when there is no subscription', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue(paidPlan);
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      const err = await refusalOf(service.changePlan('t1', 'ent'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: refuses an upgrade to a higher-priced plan', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue(paidPlan);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        plan_catalog: { monthly_price_cents: 1000 },
      });
      const err = await refusalOf(service.changePlan('t1', 'ent', 'yearly'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: refuses a genuine downgrade too (no plan move without approved terms)', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'basic',
        is_active: true,
        monthly_price_cents: 1000,
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'trial',
        plan_catalog: { monthly_price_cents: 90000 },
      });
      const err = await refusalOf(service.changePlan('t1', 'basic'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: refuses any change while the subscription is delinquent (no self-clearing dunning)', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'free',
        is_active: true,
        monthly_price_cents: 0,
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'past_due',
        plan_catalog: { monthly_price_cents: 90000 },
      });
      const err = await refusalOf(service.changePlan('t1', 'free'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: refuses a plan that is no longer offered', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'legacy',
        is_active: false,
        monthly_price_cents: 0,
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      const err = await refusalOf(service.changePlan('t1', 'legacy'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: refuses a change on a platform-imposed suspended subscription', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue(paidPlan);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'suspended',
        plan_catalog: { monthly_price_cents: 0 },
      });
      const err = await refusalOf(service.changePlan('t1', 'ent', 'yearly'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-009: a null-priced plan is unavailable, never free', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'p1',
        is_active: true,
        monthly_price_cents: null,
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      const err = await refusalOf(service.changePlan('t1', 'p1'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-006: a yearly billing cycle cannot activate a plan either', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue(paidPlan);
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);
      const err = await refusalOf(service.changePlan('t1', 'ent', 'yearly'));
      expect(err.code).toBe(ErrorCode.SUBSCRIPTION_OFFER_UNAVAILABLE);
      planChangeUntouched();
    });

    it('FR-009: an unknown plan is still 404 before any refusal', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue(null);
      await expect(service.changePlan('t1', 'missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      planChangeUntouched();
    });
  });

  it('invalidates the guard status cache after a cancellation', async () => {
    stubCancel([{ id: 'sub1', tenant_id: 't1', status: 'active' }]);
    prisma.security_audit_log.create.mockResolvedValue({});
    await service.cancelPlan('t1', 'u1');
    expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith('t1');
  });

  it('404s cancel when no subscription exists', async () => {
    stubCancel([]);
    await expect(service.cancelPlan('t1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('schedules cancellation and writes a best-effort audit row', async () => {
    stubCancel([{ id: 'sub1', tenant_id: 't1', status: 'active' }]);
    prisma.security_audit_log.create.mockResolvedValue({});
    await service.cancelPlan('t1', 'u1', 'reason');
    const arg = prisma.tenant_subscription.updateMany.mock.calls[0][0];
    expect(arg.data.cancel_at_period_end).toBe(true);
    expect(prisma.security_audit_log.create).toHaveBeenCalled();
  });

  it('does not throw when the audit write fails', async () => {
    stubCancel([{ id: 'sub1', tenant_id: 't1', status: 'active' }]);
    prisma.security_audit_log.create.mockRejectedValue(new Error('db down'));
    await expect(service.cancelPlan('t1', 'u1')).resolves.toBeDefined();
  });

  // ── THE TWIN of the /entitlements/subscription/cancel laundering hole ─────
  // cancelPlan used to UPDATE on tenant_id alone, so a tenant self-cancel
  // rewrote a platform-imposed `suspended` — whose current_period_end is
  // deliberately left in the future — into the access-GRANTING `cancelled`.
  describe('a platform-imposed status is not tenant-cancellable', () => {
    it.each([['suspended'], ['expired']])(
      'REGRESSION: refuses a %s subscription and leaves the row untouched',
      async (platformStatus) => {
        const store = stubCancel([
          { id: 'sub1', tenant_id: 't1', status: platformStatus },
        ]);

        await expect(service.cancelPlan('t1', 'u1')).rejects.toBeInstanceOf(
          ConflictException,
        );

        expect(store[0].status).toBe(platformStatus);
        expect(store[0].cancel_at_period_end).toBeUndefined();
      },
    );

    it('REGRESSION: a refused cancel writes no success audit row and does not clear the guard cache', async () => {
      stubCancel([{ id: 'sub1', tenant_id: 't1', status: 'suspended' }]);

      await expect(
        service.cancelPlan('t1', 'u1', 'let me back in'),
      ).rejects.toThrow(/suspended/);

      // A `subscription.cancel_requested` row would claim a cancellation that
      // never happened, and clearing the 60s status cache would force a re-read
      // the tenant has no business triggering from a refused write.
      expect(prisma.security_audit_log.create).not.toHaveBeenCalled();
      expect(subscriptionCache.invalidateTenantCache).not.toHaveBeenCalled();
    });

    it('the UPDATE carries the status predicate, so check and write are one statement', async () => {
      stubCancel([{ id: 'sub1', tenant_id: 't1', status: 'active' }]);
      await service.cancelPlan('t1', 'u1');
      const where =
        prisma.tenant_subscription.updateMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe('t1');
      expect(where.status.in).toEqual(
        expect.arrayContaining(['active', 'trial', 'trialing', 'past_due']),
      );
      expect(where.status.in).not.toContain('suspended');
    });

    // PRESERVATION: the legitimate flow still works end to end.
    it.each([['active'], ['trial'], ['trialing'], ['past_due']])(
      'PRESERVATION: a tenant may still cancel from %s, with audit + cache flush',
      async (status) => {
        const store = stubCancel([{ id: 'sub1', tenant_id: 't1', status }]);
        prisma.security_audit_log.create.mockResolvedValue({});

        await expect(
          service.cancelPlan('t1', 'u1', 'too pricey'),
        ).resolves.toEqual(
          expect.objectContaining({ id: 'sub1', status: 'cancelled' }),
        );

        expect(store[0].cancel_at_period_end).toBe(true);
        expect(prisma.security_audit_log.create).toHaveBeenCalled();
        expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith(
          't1',
        );
      },
    );
  });
});
