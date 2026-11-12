import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { feature93Metrics } from './release/release-operation-metrics.helper';
import {
  MINIMUM_RIGHTS_OPERATIONS,
  isRetainedDuringRestriction,
} from '../common/graph-workflow-account-release-recovery-policy-helper';
import { assertNoUpsertReactivation } from '../platform/platform-subscription-transition.guard-helper';

const DAY = 24 * 60 * 60 * 1000;

const ladder = {
  enabled: true,
  firstReminderDays: 1,
  secondReminderDays: 2,
  finalNoticeDays: 3,
  autoSuspendDays: 5,
  emailEnabled: false,
  smsEnabled: false,
  inAppEnabled: false,
};

function build(opts: {
  overdueActive?: number;
  pastDue: Array<{ tenant_id: string; current_period_end: Date | null }>;
  settings?: jest.Mock;
}) {
  const updateMany = jest.fn().mockResolvedValue({ count: 0 });
  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    tenant_subscription: {
      updateMany,
      count: jest.fn().mockResolvedValue(opts.overdueActive ?? 0),
      findMany: jest
        .fn()
        .mockResolvedValueOnce(opts.pastDue)
        .mockResolvedValueOnce([]),
    },
  };
  const statusService = {
    invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
  };
  const dunningSettings = {
    getSettingsForCron:
      opts.settings ?? jest.fn().mockResolvedValue({ ...ladder }),
    resolveCronChannels: jest.fn().mockReturnValue([]),
  };
  const service = new SubscriptionLifecycleService(
    prisma as unknown as PrismaService,
    { sendNotification: jest.fn() } as unknown as NotificationService,
    statusService as unknown as SubscriptionStatusService,
    dunningSettings as unknown as OrganizationDunningService,
  );
  return { service, prisma, updateMany, statusService, dunningSettings };
}

function writesTo(updateMany: jest.Mock, status: string): unknown[] {
  return updateMany.mock.calls.filter(
    ([arg]: [{ data?: { status?: string } }]) => arg.data?.status === status,
  );
}

/**
 * Locking test: a transient per-tenant fault during dunning must be contained
 * to that tenant. Since feature 93 FR-010 the suspend tier writes nothing, so
 * the fault is injected through the per-tenant settings read instead.
 */
describe('SubscriptionLifecycleService dunning fault containment', () => {
  it('one tenant settings error does not abort the loop; others still processed', async () => {
    const longPast = new Date(Date.now() - 100 * DAY);
    const settings = jest
      .fn()
      .mockRejectedValueOnce(new Error('transient DB error for tenant-1'))
      .mockResolvedValue({ ...ladder });
    const f = build({
      pastDue: [
        { tenant_id: 'tenant-1', current_period_end: longPast },
        { tenant_id: 'tenant-2', current_period_end: longPast },
      ],
      settings,
    });

    await expect(f.service.handleExpiration()).resolves.toBeUndefined();

    expect(settings).toHaveBeenCalledTimes(2);
    expect(settings).toHaveBeenNthCalledWith(2, 'tenant-2');
    expect(writesTo(f.updateMany, 'suspended')).toHaveLength(0);
    expect(f.statusService.invalidateSubscriptionCaches).toHaveBeenCalledTimes(
      1,
    );
  });
});

/** Feature 93 D3 anchor (US-93.5, FR-009, FR-010). */
describe('SubscriptionLifecycleService dunning', () => {
  it('BP-SAAS-PAST-DUE-AC-001 never fabricates settlement or removes minimum rights on ambiguous payment skew dispute or outage', async () => {
    // An active subscription past its period end (clock skew / ambiguous
    // payment near the boundary) and a past-due tenant at the legacy
    // auto-suspend threshold, with no signed policy (OWNER-SAAS-LIFECYCLE-001).
    const before = {
      unavailable: feature93Metrics.past_due_policy_unavailable_total,
      denied: feature93Metrics.auto_suspend_denied_total,
    };
    const f = build({
      overdueActive: 3,
      pastDue: [
        {
          tenant_id: 'tenant-overdue',
          current_period_end: new Date(Date.now() - 30 * DAY),
        },
      ],
    });

    await f.service.handleExpiration();

    // FR-009: no clock-only past-due transition.
    expect(writesTo(f.updateMany, 'past_due')).toHaveLength(0);
    // FR-010: no day-threshold suspension.
    expect(writesTo(f.updateMany, 'suspended')).toHaveLength(0);
    // Neither settlement nor non-settlement is fabricated: the cron never
    // writes 'active' back nor touches any collection intent.
    expect(writesTo(f.updateMany, 'active')).toHaveLength(0);
    expect(
      (f.prisma as Record<string, unknown>).collection_intents,
    ).toBeUndefined();
    expect(feature93Metrics.past_due_policy_unavailable_total).toBe(
      before.unavailable + 3,
    );
    expect(feature93Metrics.auto_suspend_denied_total).toBe(before.denied + 1);
    // FR-013/FR-014: an in-place move from past_due to active through the
    // legacy platform upsert would fabricate settlement; it is refused.
    expect(() => assertNoUpsertReactivation('past_due', 'active')).toThrow();
    // Minimum rights stay available without any policy.
    for (const op of [
      'auth.sign_in',
      'auth.recovery',
      'saas.billing.dispute',
      'tenant.data_return.request',
      'safety.emergency_communications',
    ]) {
      expect(MINIMUM_RIGHTS_OPERATIONS).toContain(op);
      expect(isRetainedDuringRestriction(op, null)).toBe(true);
    }
  });
});
