/**
 * Feature 36 US-36.2 / FR-006 (BP-SAAS-ACTIVATE-001, BP-BLUEPRINT-0106-R01-AC-001,
 * BP-BLUEPRINT-0468-R03-AC-001): a client plan request alone cannot activate a
 * subscription, change terms or grant an entitlement. POST
 * /organization/plan/{upgrade,downgrade} reach changePlan, which refuses every
 * move with OFFER_UNAVAILABLE (reason client_request) before any read or write.
 *
 * Failing mutation: restore the pre-feature-36 body of
 * OrganizationPlanWriteService.changePlan (the `tenant_subscription.update`
 * of plan_id for a same-or-cheaper target); the "cheaper plan" case fails.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { OrganizationPlanWriteService } from './organization-plan-write.service';

describe('US-36.2 tenant plan change is refused without an approved offer', () => {
  const prisma = {
    plan_catalog: { findUnique: jest.fn() },
    tenant_subscription: {
      findUnique: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      updateMany: jest.fn(),
    },
    security_audit_log: { create: jest.fn() },
  };
  const cache = { invalidateTenantCache: jest.fn() };
  const service = new OrganizationPlanWriteService(
    prisma as never,
    cache as never,
  );

  beforeEach(() => jest.clearAllMocks());

  const cases: Array<[string, number | null, string]> = [
    ['a cheaper plan', 0, 'active'],
    ['an equal-priced plan', 1000, 'active'],
    ['a free plan on a trial', 0, 'trial'],
    ['an unpriced plan', null, 'active'],
    ['a higher-priced plan', 90000, 'active'],
  ];

  it.each(cases)(
    'refuses %s before any read or write',
    async (_label, price, status) => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'p',
        is_active: true,
        monthly_price_cents: price,
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status,
        plan_catalog: { monthly_price_cents: 1000 },
      });

      await expect(
        service.changePlan('t1', 'p', 'monthly'),
      ).rejects.toMatchObject({
        code: ErrorCode.OFFER_UNAVAILABLE,
      });
      let details: unknown;
      await service
        .changePlan('t1', 'p')
        .catch((e: { getResponse?: () => unknown }) => {
          details = e.getResponse?.();
        });
      expect(JSON.stringify(details)).toContain('client_request');

      expect(prisma.plan_catalog.findUnique).not.toHaveBeenCalled();
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
      expect(prisma.tenant_subscription.upsert).not.toHaveBeenCalled();
      expect(cache.invalidateTenantCache).not.toHaveBeenCalled();
    },
  );

  it('still requires tenant context', async () => {
    await expect(service.changePlan('', 'p')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('cancel remains available (unchanged path)', async () => {
    prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 1 });
    prisma.tenant_subscription.findUnique.mockResolvedValue({
      id: 's',
      tenant_id: 't1',
      status: 'cancelled',
    });
    await expect(service.cancelPlan('t1', 'u1')).resolves.toBeDefined();
  });
});
