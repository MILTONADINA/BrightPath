import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { OrganizationBillingController } from './organization-billing.controller';
import { OrganizationBillingReadController } from './organization-billing-read.controller';
import { OrganizationBillingWriteController } from './organization-billing-write.controller';

describe('organization billing recovery through the global SubscriptionGuard', () => {
  const recoveryHandlers = [
    [OrganizationBillingReadController, 'listInvoices'],
    [OrganizationBillingReadController, 'listPaymentMethods'],
    [OrganizationBillingWriteController, 'downloadInvoice'],
    [OrganizationBillingController, 'upgradePlan'],
  ] as const;
  const deniedStates = [
    ['missing', null],
    ['expired', { status: 'expired', current_period_end: null }],
    ['suspended', { status: 'suspended', current_period_end: null }],
    [
      'terminally cancelled',
      { status: 'cancelled', current_period_end: new Date('2020-01-01') },
    ],
    [
      'past due beyond grace',
      { status: 'past_due', current_period_end: new Date('2020-01-01') },
    ],
  ] as const;

  it.each(deniedStates)(
    'preserves every authenticated recovery handler for a %s subscription',
    async (_label, subscription) => {
      const prisma = {
        tenant_subscription: {
          findUnique: jest.fn().mockResolvedValue(subscription),
        },
        profiles: { findUnique: jest.fn() },
      };
      const cache = {
        isAvailable: jest.fn().mockReturnValue(false),
        get: jest.fn(),
        set: jest.fn(),
      };
      const guard = new SubscriptionGuard(
        new Reflector(),
        prisma as any,
        cache as any,
      );

      for (const [controller, method] of recoveryHandlers) {
        const context = {
          getHandler: () => controller.prototype[method],
          getClass: () => controller,
          switchToHttp: () => ({
            getRequest: () => ({
              tenantId: 'tenant-1',
              user: { sub: 'owner-1', tenant_id: 'tenant-1' },
            }),
          }),
        } as unknown as ExecutionContext;
        await expect(guard.canActivate(context)).resolves.toBe(true);
      }
      // SkipSubscription is evaluated before subscription state; authentication,
      // role checks, tenant-root scope and payment verification still run later.
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    },
  );
});
