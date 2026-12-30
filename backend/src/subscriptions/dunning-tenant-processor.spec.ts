import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { processDunningForTenant } from './dunning-tenant-processor';
import { feature93Metrics } from './release/release-operation-metrics.helper';
import { isRetainedDuringRestriction } from '../common/graph-workflow-account-release-recovery-policy-helper';

describe('processDunningForTenant', () => {
  const periodEnd = new Date('2026-07-01T00:00:00.000Z');
  const now = new Date('2026-08-01T00:00:00.000Z');
  const updateMany = jest.fn();
  const warn = jest.fn();
  const log = jest.fn();
  const sendDunningNotification = jest.fn();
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
    logger: { warn, log } as unknown as Logger,
    sendDunningNotification,
  };

  beforeEach(() => jest.clearAllMocks());

  it('FR-010 makes no status write at the auto-suspend threshold', async () => {
    await processDunningForTenant(
      deps,
      { tenant_id: 'tenant-reactivated-tag', current_period_end: periodEnd },
      now,
    );

    expect(updateMany).not.toHaveBeenCalled();
    expect(sendDunningNotification).not.toHaveBeenCalled();
  });

  it('FR-010 logs the denied suspension instead of suspending', async () => {
    await processDunningForTenant(
      deps,
      { tenant_id: 'tenant-still-overdue-tag', current_period_end: periodEnd },
      now,
    );

    expect(updateMany).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'auto-suspend denied for tenant tenant-still-overdue-tag',
      ),
    );
  });

  it('FR-010 reminder notices below the suspend tier still go out', async () => {
    await processDunningForTenant(
      deps,
      {
        tenant_id: 'tenant-reminder-tag',
        current_period_end: new Date('2026-07-27T00:00:00.000Z'),
      },
      now,
    );

    expect(sendDunningNotification).toHaveBeenCalledTimes(1);
    expect(updateMany).not.toHaveBeenCalled();
  });
});

/** Feature 93 D4 anchor (US-93.5, FR-010). */
describe('dunning tenant processor', () => {
  it('BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const warn = jest.fn();
    const sendDunningNotification = jest.fn();
    const before = feature93Metrics.auto_suspend_denied_total;
    const deps = {
      prisma: {
        tenant_subscription: { updateMany },
      } as unknown as PrismaService,
      dunningSettings: {
        getSettingsForCron: jest.fn().mockResolvedValue({
          enabled: true,
          firstReminderDays: 1,
          secondReminderDays: 2,
          finalNoticeDays: 3,
          autoSuspendDays: 4,
          emailEnabled: true,
          smsEnabled: true,
          inAppEnabled: true,
        }),
      } as unknown as OrganizationDunningService,
      logger: { warn, log: jest.fn() } as unknown as Logger,
      sendDunningNotification,
    };

    // Far past the threshold: a skewed clock or a disputed / ambiguous payment
    // during a provider outage would all look like "days past due" here.
    await processDunningForTenant(
      deps,
      {
        tenant_id: 'tenant-ambiguous',
        current_period_end: new Date('2026-01-01T00:00:00.000Z'),
      },
      new Date('2026-08-01T00:00:00.000Z'),
    );

    expect(updateMany).not.toHaveBeenCalled();
    expect(sendDunningNotification).not.toHaveBeenCalled();
    expect(feature93Metrics.auto_suspend_denied_total).toBe(before + 1);
    for (const op of [
      'auth.sign_in',
      'auth.recovery',
      'saas.billing.dispute',
      'tenant.records.read_own',
      'tenant.data_return.request',
      'safety.emergency_communications',
      'saas.collection_intent.reconcile',
    ]) {
      expect(isRetainedDuringRestriction(op, null)).toBe(true);
    }
  });
});
