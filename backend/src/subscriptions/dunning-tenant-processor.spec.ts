import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { processDunningForTenant } from './dunning-tenant-processor';

describe('processDunningForTenant', () => {
  const periodEnd = new Date('2026-07-01T00:00:00.000Z');
  const now = new Date('2026-08-01T00:00:00.000Z');
  const updateMany = jest.fn();
  const warn = jest.fn();
  const deps = {
    prisma: {
      tenant_subscription: { updateMany },
    } as unknown as PrismaService,
    dunningSettings: {
      getSettingsForCron: jest.fn().mockResolvedValue({
        enabled: true,
        firstReminderDays: 3,
        secondReminderDays: 5,
        finalNoticeDays: 7,
        autoSuspendDays: 14,
        emailEnabled: true,
        smsEnabled: false,
        inAppEnabled: true,
      }),
    } as unknown as OrganizationDunningService,
    logger: { warn, log: jest.fn() } as unknown as Logger,
    sendDunningNotification: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('does not overwrite a subscription reactivated after the sweep snapshot', async () => {
    updateMany.mockResolvedValue({ count: 0 });

    await processDunningForTenant(
      deps,
      { tenant_id: 'tenant-reactivated-tag', current_period_end: periodEnd },
      now,
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-reactivated-tag',
        status: 'past_due',
        current_period_end: periodEnd,
      },
      data: { status: 'suspended', updated_at: now },
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('suspends and reports the unchanged past-due snapshot', async () => {
    updateMany.mockResolvedValue({ count: 1 });

    await processDunningForTenant(
      deps,
      { tenant_id: 'tenant-still-overdue-tag', current_period_end: periodEnd },
      now,
    );

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('tenant-still-overdue-tag'),
    );
  });
});
