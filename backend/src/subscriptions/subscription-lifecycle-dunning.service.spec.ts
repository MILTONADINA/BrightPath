import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';

/**
 * Locking test: a transient per-tenant DB error during the dunning suspend must
 * be contained to that tenant. Without the per-tenant try/catch, the first
 * tenant's failed update() would abort the whole hourly loop — the second tenant
 * would never be suspended and the cache invalidation would be skipped.
 */
describe('SubscriptionLifecycleService dunning fault containment', () => {
  it('one tenant suspend error does not abort the loop; others still processed', async () => {
    const longPast = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 })
      .mockRejectedValueOnce(new Error('transient DB error for tenant-1'))
      .mockResolvedValue({ count: 1 });
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      tenant_subscription: {
        updateMany,
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            { tenant_id: 'tenant-1', current_period_end: longPast },
            { tenant_id: 'tenant-2', current_period_end: longPast },
          ])
          .mockResolvedValueOnce([]),
      },
    };
    const notificationService = { sendNotification: jest.fn() };
    const statusService = {
      invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
    };
    const dunningSettings = {
      getSettingsForCron: jest.fn().mockResolvedValue({
        enabled: true,
        firstReminderDays: 1,
        secondReminderDays: 2,
        finalNoticeDays: 3,
        autoSuspendDays: 5,
        emailEnabled: false,
        smsEnabled: false,
        inAppEnabled: false,
      }),
      resolveCronChannels: jest.fn().mockReturnValue([]),
    };

    const service = new SubscriptionLifecycleService(
      prisma as unknown as PrismaService,
      notificationService as unknown as NotificationService,
      statusService as unknown as SubscriptionStatusService,
      dunningSettings as unknown as OrganizationDunningService,
    );

    await expect(service.handleExpiration()).resolves.toBeUndefined();

    // Both tenants attempted despite tenant-1 throwing.
    const suspendCalls = updateMany.mock.calls.slice(3);
    expect(suspendCalls).toHaveLength(2);
    expect(suspendCalls[1][0]).toEqual({
      where: {
        tenant_id: 'tenant-2',
        status: 'past_due',
        current_period_end: longPast,
      },
      data: expect.objectContaining({ status: expect.any(String) }),
    });
    // The sweep completed, so caches were still invalidated.
    expect(statusService.invalidateSubscriptionCaches).toHaveBeenCalledTimes(1);
  });
});
