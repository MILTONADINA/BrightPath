import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { OrganizationPlanWriteService } from './organization-plan-write.service';

describe('OrganizationPlanWriteService', () => {
  let service: OrganizationPlanWriteService;
  const prisma = {
    plan_catalog: { findUnique: jest.fn() },
    tenant_subscription: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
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

  it('upserts the subscription onto the new plan', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.tenant_subscription.upsert.mockResolvedValue({ id: 'sub1' });
    const res = await service.changePlan('t1', 'p1', 'yearly');
    const arg = prisma.tenant_subscription.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: 't1' });
    expect(arg.create.plan_id).toBe('p1');
    expect(arg.update.plan_id).toBe('p1');
    expect(res).toEqual({ id: 'sub1' });
  });

  // Locking test for FINDING [13]: the SubscriptionGuard caches
  // `sub:status:${tenantId}` for 60s, so an interactive plan change MUST
  // invalidate that cache or the guard serves the stale status for up to a minute.
  it('invalidates the guard status cache after a plan change', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.tenant_subscription.upsert.mockResolvedValue({ id: 'sub1' });
    await service.changePlan('t1', 'p1');
    expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith('t1');
  });

  it('invalidates the guard status cache after a cancellation', async () => {
    prisma.tenant_subscription.findUnique.mockResolvedValue({ id: 'sub1' });
    prisma.tenant_subscription.update.mockResolvedValue({ id: 'sub1' });
    prisma.security_audit_log.create.mockResolvedValue({});
    await service.cancelPlan('t1', 'u1');
    expect(subscriptionCache.invalidateTenantCache).toHaveBeenCalledWith('t1');
  });

  it('advances the period by one month when no yearly cycle is given (ternary :1 arm)', async () => {
    prisma.plan_catalog.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.tenant_subscription.upsert.mockResolvedValue({ id: 'sub1' });
    await service.changePlan('t1', 'p1');
    const arg = prisma.tenant_subscription.upsert.mock.calls[0][0];
    const start: Date = arg.create.current_period_start;
    const end: Date = arg.create.current_period_end;
    // monthly: end is exactly one month after start
    const expected = new Date(start);
    expected.setMonth(expected.getMonth() + 1);
    expect(end.getTime()).toBe(expected.getTime());
  });

  it('404s cancel when no subscription exists', async () => {
    prisma.tenant_subscription.findUnique.mockResolvedValue(null);
    await expect(service.cancelPlan('t1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('schedules cancellation and writes a best-effort audit row', async () => {
    prisma.tenant_subscription.findUnique.mockResolvedValue({ id: 'sub1' });
    prisma.tenant_subscription.update.mockResolvedValue({ id: 'sub1' });
    prisma.security_audit_log.create.mockResolvedValue({});
    await service.cancelPlan('t1', 'u1', 'reason');
    const arg = prisma.tenant_subscription.update.mock.calls[0][0];
    expect(arg.data.cancel_at_period_end).toBe(true);
    expect(prisma.security_audit_log.create).toHaveBeenCalled();
  });

  it('does not throw when the audit write fails', async () => {
    prisma.tenant_subscription.findUnique.mockResolvedValue({ id: 'sub1' });
    prisma.tenant_subscription.update.mockResolvedValue({ id: 'sub1' });
    prisma.security_audit_log.create.mockRejectedValue(new Error('db down'));
    await expect(service.cancelPlan('t1', 'u1')).resolves.toBeDefined();
  });
});
