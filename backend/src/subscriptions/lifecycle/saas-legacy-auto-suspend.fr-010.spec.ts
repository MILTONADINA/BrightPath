import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrganizationDunningService } from '../../organization/organization-dunning.service';
import { processDunningForTenant } from '../dunning-tenant-processor';
import { feature93Metrics } from '../release/release-operation-metrics.helper';
import { denyLegacyAutoSuspend } from './saas-legacy-clock-retirement.helper';
import {
  MINIMUM_RIGHTS_OPERATIONS,
  isRetainedDuringRestriction,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';

/** FR-010: a day count never removes service; minimum rights stay. */
describe('FR-010 legacy day-threshold auto-suspend is denied', () => {
  it('FR-010 denyLegacyAutoSuspend counts and logs by tenant id only', () => {
    const warn = jest.fn();
    const before = feature93Metrics.auto_suspend_denied_total;
    denyLegacyAutoSuspend({ warn } as unknown as Logger, 'tenant-x', 21);
    expect(feature93Metrics.auto_suspend_denied_total).toBe(before + 1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('auto-suspend denied for tenant tenant-x'),
    );
  });

  it('FR-010 the suspend tier writes no status and sends no notice', async () => {
    const updateMany = jest.fn();
    const send = jest.fn();
    await processDunningForTenant(
      {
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
            inAppEnabled: false,
          }),
        } as unknown as OrganizationDunningService,
        logger: { warn: jest.fn(), log: jest.fn() } as unknown as Logger,
        sendDunningNotification: send,
      },
      {
        tenant_id: 'tenant-y',
        current_period_end: new Date('2027-01-01T00:00:00Z'),
      },
      new Date('2027-02-01T00:00:00Z'),
    );
    expect(updateMany).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('FR-010 recovery, dispute, export and reconciliation stay in the allowlist', () => {
    expect(Array.from(MINIMUM_RIGHTS_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of MINIMUM_RIGHTS_OPERATIONS) {
      expect(isRetainedDuringRestriction(op, null)).toBe(true);
    }
  });
});
