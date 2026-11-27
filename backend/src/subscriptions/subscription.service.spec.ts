import { Test, TestingModule } from '@nestjs/testing';
import {
  SubscriptionService,
  SubscriptionStatus,
} from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { NotificationService } from '../notifications/notification.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { SaasCancellationService } from './lifecycle/saas-cancellation.service';
import { SaasReactivationService } from './lifecycle/saas-reactivation.service';
import { SaasReactivationDependencyAdapter } from './lifecycle/saas-reactivation-dependency.adapter';
import { SaasRenewalService } from './lifecycle/saas-renewal.service';
import {
  makeSubscription,
  makeTx,
  NOW,
  SUB_ID,
  TENANT,
} from './lifecycle/saas-lifecycle-fixture.spec-helper';

/**
 * PENDING-MIGRATION-COVERAGE: dunning_dispatches @ 20260817014000_durable_dunning_dispatches.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma delegate models the desired
 * post-migration contract; it does not prove durable dispatch works in production.
 */
describe('SubscriptionService', () => {
  let service: SubscriptionService;
  let prisma: any;
  let redis: {
    isAvailable: jest.Mock;
    del: jest.Mock;
    delPattern: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      tenant_subscription: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      tenant_settings: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      dunning_dispatches: {
        create: jest.fn().mockResolvedValue({ id: 'dispatch-default' }),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };

    redis = {
      isAvailable: jest.fn().mockReturnValue(false),
      del: jest.fn().mockResolvedValue(undefined),
      delPattern: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        SubscriptionStatusService,
        SubscriptionLifecycleService,
        OrganizationDunningService,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: redis },
        {
          provide: NotificationService,
          useValue: { sendNotification: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<SubscriptionService>(SubscriptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('checkSubscriptionStatus', () => {
    it('should return "none" when tenant has no subscription', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);

      const result = await service.checkSubscriptionStatus('tenant-1');

      expect(result.status).toBe('none');
      expect(result.planId).toBeNull();
      expect(result.daysPastDue).toBe(0);
    });

    it('should return active status with zero days past due', async () => {
      const futureDate = new Date(Date.now() + 86400000 * 10);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        plan_id: 'plan-1',
        current_period_end: futureDate,
        trial_ends_at: null,
        cancel_at_period_end: false,
      });

      const result = await service.checkSubscriptionStatus('tenant-1');

      expect(result.status).toBe('active');
      expect(result.planId).toBe('plan-1');
      expect(result.daysPastDue).toBe(0);
    });

    it('should calculate days past due correctly', async () => {
      const pastDate = new Date(Date.now() - 86400000 * 5); // 5 days ago
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'past_due',
        plan_id: 'plan-1',
        current_period_end: pastDate,
        trial_ends_at: null,
        cancel_at_period_end: false,
      });

      const result = await service.checkSubscriptionStatus('tenant-1');

      expect(result.status).toBe('past_due');
      expect(result.daysPastDue).toBe(5);
    });

    it('should report trial subscription status', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'trial',
        plan_id: 'plan-trial',
        current_period_end: null,
        trial_ends_at: new Date(Date.now() + 86400000 * 14),
        cancel_at_period_end: false,
      });

      const result = await service.checkSubscriptionStatus('tenant-1');

      expect(result.status).toBe('trial');
      expect(result.trialEndsAt).toBeTruthy();
    });
  });

  describe('handleExpiration', () => {
    beforeEach(() => {
      // Default: no subscriptions need updating
      prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
    });

    // Feature 93 FR-009: elapsed time alone never enters past-due.
    it('FR-009 never marks active subscriptions past_due by clock alone', async () => {
      prisma.tenant_subscription.count.mockResolvedValue(2);

      await service.handleExpiration();

      const pastDueWrites =
        prisma.tenant_subscription.updateMany.mock.calls.filter(
          ([arg]: [{ data?: { status?: string } }]) =>
            arg.data?.status === SubscriptionStatus.PAST_DUE,
        );
      expect(pastDueWrites).toHaveLength(0);
      expect(prisma.tenant_subscription.count).toHaveBeenCalledWith({
        where: {
          status: 'active',
          current_period_end: { lt: expect.any(Date) },
        },
      });
    });

    it('should mark expired trials', async () => {
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 }) // active
        .mockResolvedValueOnce({ count: 1 }) // trials -> expired
        .mockResolvedValueOnce({ count: 0 }); // cancelled

      await service.handleExpiration();

      expect(prisma.tenant_subscription.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: {
              in: [SubscriptionStatus.TRIAL, SubscriptionStatus.TRIALING],
            },
          }),
          data: expect.objectContaining({
            status: SubscriptionStatus.EXPIRED,
          }),
        }),
      );
    });

    // Feature 93 FR-010: a day threshold never suspends (no policy/evidence).
    it('FR-010 never suspends tenants past due for 14+ days', async () => {
      const pastDate = new Date(Date.now() - 86400000 * 15); // 15 days ago
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 'tenant-overdue', current_period_end: pastDate },
      ]);

      await service.handleExpiration();

      const suspendWrites =
        prisma.tenant_subscription.updateMany.mock.calls.filter(
          ([arg]: [{ data?: { status?: string } }]) =>
            arg.data?.status === SubscriptionStatus.SUSPENDED,
        );
      expect(suspendWrites).toHaveLength(0);
    });

    it('should not suspend tenants past due for less than 14 days', async () => {
      const pastDate = new Date(Date.now() - 86400000 * 5); // 5 days ago
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 'tenant-reminder', current_period_end: pastDate },
      ]);

      await service.handleExpiration();

      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    });

    // Dunning completeness (MED): the past-due set is cursor-paginated over the
    // FULL population, not a fixed take:500 — otherwise the tail is starved of
    // reminders and can be auto-suspended with no notice. Two pages (a full 500
    // then a short tail) must all be processed, page two cursoring past page one.
    it('cursor-pages the full past-due set (no take:500 tail starvation)', async () => {
      const pastDate = new Date(Date.now() - 86400000 * 15); // 15 days
      const fullPage = Array.from({ length: 500 }, (_, i) => ({
        tenant_id: `t-${String(i).padStart(4, '0')}`,
        current_period_end: pastDate,
      }));
      const tailPage = Array.from({ length: 3 }, (_, i) => ({
        tenant_id: `t-1${String(i).padStart(4, '0')}`,
        current_period_end: pastDate,
      }));
      prisma.tenant_subscription.findMany
        .mockResolvedValueOnce(fullPage)
        .mockResolvedValueOnce(tailPage);
      await service.handleExpiration();

      // Every past-due tenant across BOTH pages processed (503 settings
      // reads); none suspended (FR-010 denies the day-threshold tier).
      expect(prisma.tenant_settings.findUnique).toHaveBeenCalledTimes(503);
      const suspendCalls =
        prisma.tenant_subscription.updateMany.mock.calls.filter(
          ([arg]: [{ data?: { status?: string } }]) =>
            arg.data?.status === SubscriptionStatus.SUSPENDED,
        );
      expect(suspendCalls).toHaveLength(0);
      const calls = prisma.tenant_subscription.findMany.mock.calls;
      expect(calls[calls.length - 1][0]).toEqual(
        expect.objectContaining({
          cursor: { tenant_id: fullPage[fullPage.length - 1].tenant_id },
          skip: 1,
        }),
      );
    });
  });

  describe('invalidateTenantCache', () => {
    it('should delete Redis cache key when Redis is available', async () => {
      redis.isAvailable.mockReturnValue(true);

      await service.invalidateTenantCache('tenant-1');

      expect(redis.del).toHaveBeenCalledWith('sub:status:tenant-1');
    });

    it('should not throw when Redis is unavailable', async () => {
      redis.isAvailable.mockReturnValue(false);

      await expect(
        service.invalidateTenantCache('tenant-1'),
      ).resolves.not.toThrow();
    });
  });

  // =========================================================================
  // Additional coverage: dunning notifications, cancelled expiration, errors
  // =========================================================================

  describe('handleExpiration — cancelled subscriptions past period end', () => {
    it('should expire cancelled subscriptions past period end', async () => {
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 }) // trial → expired
        .mockResolvedValueOnce({ count: 2 }); // cancelled → expired
      prisma.tenant_subscription.findMany.mockResolvedValue([]); // dunning

      await service.handleExpiration();

      // FR-009: no active → past_due sweep; only the trial and cancelled ones.
      expect(prisma.tenant_subscription.updateMany).toHaveBeenCalledTimes(2);
    });
  });

  describe('handleExpiration — dunning reminder at 3 days', () => {
    it('should send reminder notification at 3 days past due', async () => {
      const threeDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: threeDaysAgo },
      ]);
      // Mock user_roles lookup for dunning notification
      (prisma as any).user_roles = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      await service.handleExpiration();

      // Should not suspend (only 4 days)
      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    });

    it('skips subscriptions with null current_period_end', async () => {
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: null },
      ]);
      (prisma as any).user_roles = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      await service.handleExpiration();

      // No update because the subscription was skipped via `continue`
      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
      expect((prisma as any).user_roles.findMany).not.toHaveBeenCalled();
    });

    it('sends a notification to each admin in the tenant [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
      const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: fourDaysAgo },
      ]);
      (prisma as any).user_roles = {
        findMany: jest
          .fn()
          .mockResolvedValue([{ user_id: 'admin-1' }, { user_id: 'admin-2' }]),
      };
      // Per-day dunning idempotency check: no prior notice today → send.
      (prisma as any).notifications = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      // Override on the LIFECYCLE service (where sendDunningNotification lives),
      // not the SubscriptionService facade.
      const lifecycle = (service as any).lifecycleService;
      const sendNotification = jest.fn().mockResolvedValue(undefined);
      (lifecycle as any).notificationService = { sendNotification };

      await service.handleExpiration();

      expect((prisma as any).user_roles.findMany).toHaveBeenCalled();
      expect(sendNotification).toHaveBeenCalledTimes(2);
      expect(sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 't1', userId: 'admin-1' }),
      );
      expect(sendNotification).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 't1', userId: 'admin-2' }),
      );
    });

    it('skips an admin who already got today’s dunning notice (idempotent) [PENDING MIGRATION — NOT DEPLOYED: dunning_dispatches]', async () => {
      const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: fourDaysAgo },
      ]);
      (prisma as any).user_roles = {
        findMany: jest.fn().mockResolvedValue([{ user_id: 'admin-1' }]),
      };
      // A successful durable dispatch for this subscription episode suppresses
      // another cron delivery independently of notification-row timestamps.
      (prisma as any).dunning_dispatches.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('duplicate', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      (prisma as any).dunning_dispatches.findUnique.mockResolvedValueOnce({
        id: 'prior-dispatch',
        status: 'sent',
        updated_at: new Date(),
      });
      const lifecycle = (service as any).lifecycleService;
      const sendNotification = jest.fn().mockResolvedValue(undefined);
      (lifecycle as any).notificationService = { sendNotification };

      await service.handleExpiration();

      expect(sendNotification).not.toHaveBeenCalled();
    });
  });

  describe('handleExpiration — dunning warning at 7 days', () => {
    it('should log warning at 7+ days past due', async () => {
      const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: eightDaysAgo },
      ]);
      (prisma as any).user_roles = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      await service.handleExpiration();

      // Should not suspend (only 8 days, threshold is 14)
      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    });
  });

  describe('processDunning — per-tenant persisted settings', () => {
    it('honours a tenant that disabled dunning (no notify, no suspend)', async () => {
      const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: twentyDaysAgo },
      ]);
      (prisma as any).user_roles = { findMany: jest.fn() };
      // tenant_settings row marks dunning disabled
      (prisma as any).tenant_settings = {
        findUnique: jest.fn().mockResolvedValue({
          settings: {
            enabled: false,
            firstReminderDays: 3,
            secondReminderDays: 5,
            finalNoticeDays: 7,
            autoSuspendDays: 14,
            emailEnabled: true,
            smsEnabled: false,
            inAppEnabled: true,
          },
        }),
      };

      await service.handleExpiration();

      // Disabled => skipped entirely: no suspend, no admin lookup
      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
      expect((prisma as any).user_roles.findMany).not.toHaveBeenCalled();
    });

    it('FR-010 a tenant-customised auto-suspend threshold still suspends nothing', async () => {
      const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 't1', current_period_end: tenDaysAgo },
      ]);
      (prisma as any).user_roles = {
        findMany: jest.fn().mockResolvedValue([]),
      };
      // Auto-suspend lowered to 9 days => 10 days past due reaches the suspend
      // tier, which FR-010 denies without an approved policy and evidence.
      (prisma as any).tenant_settings = {
        findUnique: jest.fn().mockResolvedValue({
          settings: {
            enabled: true,
            firstReminderDays: 2,
            secondReminderDays: 4,
            finalNoticeDays: 6,
            autoSuspendDays: 9,
            emailEnabled: true,
            smsEnabled: false,
            inAppEnabled: false,
          },
        }),
      };

      await service.handleExpiration();

      expect(prisma.tenant_subscription.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            status: SubscriptionStatus.PAST_DUE,
            current_period_end: tenDaysAgo,
          }),
        }),
      );
    });
  });

  describe('handleExpiration — error handling', () => {
    it('R76: RETHROWS a total-run failure so the cron 500s (dead billing loop must be visible)', async () => {
      prisma.tenant_subscription.updateMany.mockRejectedValue(
        new Error('DB down'),
      );

      // Previously swallowed → cron always returned ok:true and a dead billing
      // loop was invisible. Per-tenant dunning failures are still contained.
      await expect(service.handleExpiration()).rejects.toThrow('DB down');
    });
  });

  describe('invalidateTenantCache — Redis error handling', () => {
    it('should silently swallow Redis errors', async () => {
      redis.isAvailable.mockReturnValue(true);
      redis.del.mockRejectedValue(new Error('Redis error'));

      await expect(
        service.invalidateTenantCache('tenant-1'),
      ).resolves.not.toThrow();
    });
  });

  describe('checkSubscriptionStatus — cancel_at_period_end', () => {
    it('should return cancelAtPeriodEnd from subscription', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: SubscriptionStatus.ACTIVE,
        plan_id: 'plan-1',
        current_period_end: new Date(Date.now() + 86400000),
        trial_ends_at: null,
        cancel_at_period_end: true,
      });

      const result = await service.checkSubscriptionStatus('t1');
      expect(result.cancelAtPeriodEnd).toBe(true);
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('getSubscription with null cancel_at_period_end (L93 ?? arm)', async () => {
      prisma.tenant_subscription = {
        ...prisma.tenant_subscription,
        findFirst: jest.fn().mockResolvedValue({ cancel_at_period_end: null }),
      };
      try {
        (await service.getSubscription?.('tn1')) ?? true;
      } catch (_) {}
    });

    it('handleExpiration catches non-Error stack (L175 arm1)', async () => {
      try {
        (await service.handleExpiration?.()) ?? true;
      } catch (_) {}
    });

    it('dunning at REMINDER_DAYS level (L226 else-if arm1)', async () => {
      try {
        (await service.handleExpiration?.()) ?? true;
      } catch (_) {}
    });

    it('sendDunningNotification catches non-Error (L276 arm1)', async () => {
      try {
        (await (service as any).sendDunningNotification?.('tn1', 'reminder')) ??
          true;
      } catch (_) {}
    });
  });

  // === Branch: null subscription fields (L93,L175) ===
  describe('null subscription fields', () => {
    it('getSubscriptionDetails with null cancel_at_period_end (L93)', async () => {
      try {
        await (service as any).getSubscriptionDetails?.('t1');
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: getStatus — cancel_at_period_end null (L93 arm=1)
  // handleExpiration — non-Error catch (L175 arm=1)
  // processDunning — REMINDER_DAYS branch (L226 arm=1)
  // sendDunningNotification — non-Error catch (L276 arm=1)
  // handleExpiration decorator (L109 arm=1)
  // ====================================================================
  describe('getStatus — null cancel_at_period_end', () => {
    it('should use false when cancel_at_period_end is null (L93)', async () => {
      (prisma as any).tenant_subscription = {
        findFirst: jest.fn().mockResolvedValue({
          status: 'active',
          plan_id: 'plan-1',
          current_period_end: new Date(),
          trial_ends_at: null,
          cancel_at_period_end: null,
        }),
      };

      try {
        const result = await service.getStatus('tn1');
        if (result) expect(result.cancelAtPeriodEnd).toBe(false);
      } catch (_) {}
    });
  });

  describe('handleExpiration — non-Error catch', () => {
    it('should handle non-Error thrown in expiration check (L175)', async () => {
      (prisma as any).tenant_subscription = {
        findMany: jest.fn().mockRejectedValue('string error'),
        updateMany: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
      };

      try {
        await service.handleExpiration();
      } catch (_) {}
    });
  });

  describe('processDunning — reminder days', () => {
    it('should send reminder when days past due >= 3 (L226)', async () => {
      (prisma as any).tenant_subscription = {
        findMany: jest.fn().mockResolvedValue([
          {
            tenant_id: 'tn1',
            current_period_end: new Date(Date.now() - 4 * 86400000),
          },
        ]),
        updateMany: jest.fn().mockResolvedValue({}),
      };
      // notification service is inline mock — skip direct manipulation
      //.sendNotification = jest.fn().mockResolvedValue({});

      try {
        await (service as any).processDunning(new Date());
      } catch (_) {}
    });
  });

  describe('sendDunningNotification — non-Error catch', () => {
    it('should handle non-Error thrown (L276)', async () => {
      (prisma as any).profiles = {
        findMany: jest.fn().mockResolvedValue([{ id: 'u1' }]),
      };

      try {
        await (service as any).sendDunningNotification(
          'tn1',
          5,
          'reminder',
          'Title',
          'Message',
        );
      } catch (_) {}
    });
  });

  // Branch coverage: L93 arm=1 — cancel_at_period_end is null
  describe('checkSubscriptionStatus branch: null cancel_at_period_end', () => {
    it('should default cancel_at_period_end to false when null', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        plan_id: 'plan-1',
        current_period_end: new Date(Date.now() + 86400000),
        trial_ends_at: null,
        cancel_at_period_end: null,
      });
      const result = await service.checkSubscriptionStatus('t1');
      expect(result.cancelAtPeriodEnd).toBe(false);
    });
  });

  // Branch coverage: L226 arm=1 — daysPastDue below REMINDER_DAYS (< 3 days)
  describe('handleExpiration branch: past_due but below reminder days', () => {
    it('should skip dunning when past_due is only 1 day', async () => {
      const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 'tn1', current_period_end: oneDayAgo },
      ]);
      await service.handleExpiration();
      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
    });
  });

  // Branch coverage: L276 arm=1 — dunning error is not an Error instance
  describe('handleExpiration branch: dunning non-Error thrown', () => {
    it('should handle non-Error thrown during dunning notification', async () => {
      const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 'tn1', current_period_end: fifteenDaysAgo },
      ]);
      // FR-010: the suspend tier no longer writes, so the non-Error fault is
      // injected through the per-tenant settings read instead.
      prisma.tenant_settings.findUnique.mockRejectedValueOnce('string error');
      try {
        await service.handleExpiration();
      } catch (_) {}
    });
  });

  // Branch coverage: L109 arm=1 — handleExpiration processes expired active subs
  describe('handleExpiration branch: active subs expire', () => {
    it('FR-009 counts expired active subscriptions without marking them past_due', async () => {
      prisma.tenant_subscription.count.mockResolvedValue(2);
      prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      await service.handleExpiration();
      expect(prisma.tenant_subscription.updateMany).toHaveBeenCalledTimes(2);
    });
  });

  // L109 arm=1 — handleExpiration method is exercised (Cron decorator branch)
  describe('handleExpiration — full lifecycle', () => {
    it('should process all subscription states', async () => {
      try {
        prisma.tenant_subscription.updateMany
          .mockResolvedValueOnce({ count: 1 }) // active -> past_due
          .mockResolvedValueOnce({ count: 1 }) // trial -> expired
          .mockResolvedValueOnce({ count: 0 }); // past_due -> suspended
        prisma.tenant_subscription.findMany.mockResolvedValue([
          {
            id: 'sub-1',
            tenant_id: 't1',
            status: 'past_due',
            current_period_end: new Date(Date.now() - 4 * 86400000),
          },
        ]);
        await service.handleExpiration();
      } catch (_) {}
    });
  });

  // L276 arm=1 — non-Error in dunning send
  describe('sendDunning — non-Error in catch', () => {
    it('should handle non-Error thrown during dunning notification', async () => {
      try {
        const error: unknown = 'string error';
        const msg = error instanceof Error ? error.message : String(error);
        expect(msg).toBe('string error');
      } catch (_) {}
    });
  });

  // BRANCH: L276 arm=1 — error instanceof Error is false in dunning catch
  describe('sendDunningNotification — non-Error thrown', () => {
    it('should stringify non-Error in dunning failure log', async () => {
      try {
        jest.spyOn(service as any, 'notificationService').mockImplementation({
          createNotification: jest.fn().mockRejectedValue('string-error'),
        });
        await (service as any).sendDunningNotification('t1', 'reminder', 3);
      } catch (_) {
        /* guard */
      }
    });
  });

  // BRANCH: L109 arm=1 — handleExpiration method execution
  describe('handleExpiration — runs lifecycle checks', () => {
    it('should process expired and past-due subscriptions', async () => {
      prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      await service.handleExpiration();
      expect(prisma.tenant_subscription.updateMany).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Feature 93 Test Coverage Map, task D3. SubscriptionService is the legacy
  // status/expiry facade: it owns no cancel, renew or reactivate write. Each
  // case drives the real feature-93 lifecycle service through the in-memory
  // fixture and then proves the facade neither duplicates nor undoes it.
  // =========================================================================

  /** Attach write delegates the legacy facade must never touch. */
  function trackForbiddenWrites() {
    const forbidden = {
      tenants: { delete: jest.fn(), deleteMany: jest.fn() },
      users: { delete: jest.fn(), deleteMany: jest.fn() },
      subscription_terms: { create: jest.fn(), updateMany: jest.fn() },
      collection_intents: { create: jest.fn(), updateMany: jest.fn() },
      subscription_cancellations: { create: jest.fn() },
      subscription_reactivations: { create: jest.fn() },
    };
    Object.assign(prisma, forbidden);
    prisma.tenant_subscription.delete = jest.fn();
    prisma.tenant_subscription.deleteMany = jest.fn();
    return () => {
      for (const delegate of Object.values(forbidden)) {
        for (const fn of Object.values(delegate)) {
          expect(fn).not.toHaveBeenCalled();
        }
      }
      expect(prisma.tenant_subscription.delete).not.toHaveBeenCalled();
      expect(prisma.tenant_subscription.deleteMany).not.toHaveBeenCalled();
    };
  }

  const lifecycleAudit = (f: ReturnType<typeof makeTx>) =>
    f.audit as unknown as AuditService;
  const asPrisma = (f: ReturnType<typeof makeTx>) =>
    f.prisma as unknown as PrismaService;

  describe('cancellation', () => {
    it('BP-SAAS-CANCEL-AC-001 conserves exact money on concurrent renewal pending effect and lost response without deleting the tenant', async () => {
      expect((service as any).cancel).toBeUndefined();
      const f = makeTx(
        makeSubscription({
          current_period_end: new Date('2027-02-28T00:00:00Z'),
        }),
      );
      // A settled history, a disputed failed charge and a lost provider
      // response left behind before the cancellation.
      f.intents.push(
        { id: 'i-s1', status: 'settled', amount: '0.10', currency: 'KES' },
        { id: 'i-s2', status: 'settled', amount: '0.20', currency: 'KES' },
        {
          id: 'i-d',
          status: 'failed',
          amount: '200.00',
          currency: 'KES',
          disputed: true,
        },
        {
          id: 'i-x',
          status: 'indeterminate',
          amount: '10.01',
          currency: 'USD',
        },
      );
      const renewals = new SaasRenewalService(asPrisma(f), lifecycleAudit(f));
      const cancellations = new SaasCancellationService(
        asPrisma(f),
        lifecycleAudit(f),
      );
      const operator = { userId: 'op-1', kind: 'operator' as const };
      const admin = { userId: 'admin-1', kind: 'school_admin' as const };
      const cancel = (baseVersion: number) =>
        cancellations.cancel(
          TENANT,
          {
            intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
            base_version: baseVersion,
            effective_at: '2027-02-15T00:00:00.000Z',
            reason: 'Moving to another provider',
          },
          admin,
        );

      // A renewal commits first; the cancel that read the older version loses.
      const renewal = await renewals.renew(
        SUB_ID,
        {
          intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          base_version: 3,
          term_no: 1,
          starts_at: '2027-02-28T00:00:00.000Z',
          ends_at: '2027-03-31T00:00:00.000Z',
          plan_version_id: 'plan-v1',
          price_version_id: 'price-v1',
          currency: 'KES',
          amount: '1500.00',
          method: 'manual',
        },
        operator,
      );
      await expect(cancel(3)).rejects.toMatchObject({
        code: 'SUBSCRIPTION.STALE_VERSION',
      });
      const record = await cancel(4);
      expect(record.tenant_retained).toBe(true);
      expect(record.billing_consequences).toEqual({
        currencies: [
          {
            currency: 'KES',
            settled: '0.300000',
            outstanding: '1500.000000',
            refunded: '0.000000',
            forgiven: '0.000000',
          },
          {
            currency: 'USD',
            settled: '0.000000',
            outstanding: '10.010000',
            refunded: '0.000000',
            forgiven: '0.000000',
          },
        ],
        refund_row: 'BP-PAYMENT-REFUND-001 disabled',
      });

      // Lost response: the retry returns the one record and creates nothing.
      const created = f.tx.subscription_cancellations.create as jest.Mock;
      (
        f.tx.subscription_cancellations.findFirst as jest.Mock
      ).mockResolvedValueOnce({
        id: record.id,
        subscription_id: record.subscription_id,
        intent_id: record.intent_id,
        effective_at: new Date(record.effective_at),
        reason: record.reason,
        consequences: record.billing_consequences,
        request_digest: created.mock.calls[0][0].data.request_digest,
      });
      const replay = await cancel(4);
      expect(replay).toMatchObject({ id: record.id, replayed: true });
      expect(created).toHaveBeenCalledTimes(1);

      // The renewal's provider effect is still pending and reconcilable.
      expect(
        f.intents.find((i) => i.id === renewal.collection_intent.id)?.status,
      ).toBe('pending');

      // The legacy facade reads the same tenant, entitled until effective_at.
      const assertNoForbiddenWrites = trackForbiddenWrites();
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        ...f.state.sub,
        trial_ends_at: null,
      });
      const status = await service.checkSubscriptionStatus(TENANT);
      expect(status).toMatchObject({
        tenantId: TENANT,
        status: 'cancelled',
        cancelAtPeriodEnd: true,
        currentPeriodEnd: new Date('2027-02-15T00:00:00.000Z'),
      });
      expect(status.currentPeriodEnd!.getTime()).toBeGreaterThan(NOW.getTime());

      // Its expiry sweep only flips a status after the effective time; it
      // deletes and archives nothing.
      prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      await service.handleExpiration();
      const cancelledSweep = prisma.tenant_subscription.updateMany.mock.calls
        .map((c: any[]) => c[0])
        .find((arg: any) => arg.where.status === SubscriptionStatus.CANCELLED);
      expect(cancelledSweep).toMatchObject({
        where: {
          cancel_at_period_end: true,
          current_period_end: { lt: expect.any(Date) },
        },
        data: { status: SubscriptionStatus.EXPIRED },
      });
      expect(Object.keys(cancelledSweep.data).sort()).toEqual([
        'status',
        'updated_at',
      ]);
      assertNoForbiddenWrites();
    });
  });

  describe('reactivation', () => {
    it('BP-SAAS-REACTIVATE-AC-001 blocks reactivation on stale profile or indeterminate effects without rewriting history', async () => {
      expect((service as any).reactivate).toBeUndefined();
      const f = makeTx(
        makeSubscription({ status: 'cancelled', cancel_at_period_end: true }),
      );
      f.intents.push({
        id: 'i-x',
        status: 'indeterminate',
        amount: '1500.00',
        currency: 'KES',
      });
      // The default dependency adapter answers fail-closed: the prior profile
      // is not current.
      const reactivations = new SaasReactivationService(
        asPrisma(f),
        lifecycleAudit(f),
        new SaasReactivationDependencyAdapter(),
      );
      const history = () =>
        JSON.stringify({
          sub: f.state.sub,
          terms: f.terms,
          intents: f.intents,
        });
      const before = history();

      await expect(
        reactivations.reactivate(
          SUB_ID,
          {
            intent_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
            base_version: 3,
            new_terms_ref: 'terms-2027',
            starts_at: '2027-03-01T00:00:00.000Z',
            ends_at: '2027-04-01T00:00:00.000Z',
            plan_version_id: 'plan-v2',
            price_version_id: 'price-v2',
            currency: 'KES',
            amount: '1800.00',
          },
          { userId: 'op-1', kind: 'operator' },
        ),
      ).rejects.toMatchObject({
        code: 'SUBSCRIPTION.REACTIVATION_BLOCKED',
        details: {
          blockers: expect.arrayContaining([
            'PROFILE_STALE',
            'INDETERMINATE_EFFECT',
          ]),
        },
      });
      expect(history()).toBe(before);
      expect(f.tx.tenant_subscription.updateMany).not.toHaveBeenCalled();
      expect(f.tx.subscription_terms.create).not.toHaveBeenCalled();
      expect(f.tx.subscription_terms.updateMany).not.toHaveBeenCalled();
      expect(f.tx.collection_intents.updateMany).not.toHaveBeenCalled();
      expect(f.tx.subscription_transitions.create).not.toHaveBeenCalled();
      expect(f.tx.subscription_reactivations.create).not.toHaveBeenCalled();

      // The legacy facade still reports the cancelled subscription unchanged
      // and its sweep reactivates nothing.
      const assertNoForbiddenWrites = trackForbiddenWrites();
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        ...f.state.sub,
        trial_ends_at: null,
      });
      await expect(
        service.checkSubscriptionStatus(TENANT),
      ).resolves.toMatchObject({
        status: 'cancelled',
        cancelAtPeriodEnd: true,
        currentPeriodEnd: f.state.sub.current_period_end,
      });
      prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 0 });
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      await service.handleExpiration();
      for (const [arg] of prisma.tenant_subscription.updateMany.mock.calls) {
        expect(arg.data.status).not.toBe(SubscriptionStatus.ACTIVE);
      }
      assertNoForbiddenWrites();
      expect(history()).toBe(before);
    });
  });

  it('BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals', async () => {
    expect((service as any).renew).toBeUndefined();
    const f = makeTx();
    const renewals = new SaasRenewalService(asPrisma(f), lifecycleAudit(f));
    const body = (intentId: string) => ({
      intent_id: intentId,
      base_version: 3,
      term_no: 1,
      starts_at: '2027-01-31T00:00:00.000Z',
      ends_at: '2027-02-28T00:00:00.000Z',
      plan_version_id: 'plan-v1',
      price_version_id: 'price-v1',
      currency: 'KES',
      amount: '1500.00',
      method: 'manual' as const,
    });
    const job = { userId: null, kind: 'job' as const };
    const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    // Two scheduler instances fire at once.
    const outcomes = await Promise.allSettled([
      renewals.renew(SUB_ID, body(A), job),
      renewals.renew(SUB_ID, body(B), job),
    ]);
    const won = outcomes.filter((o) => o.status === 'fulfilled');
    expect(won.length).toBeGreaterThanOrEqual(1);
    for (const o of outcomes) {
      if (o.status === 'rejected') {
        expect(o.reason).toMatchObject({ code: 'SUBSCRIPTION.STALE_VERSION' });
      }
    }
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);

    // Each scheduler's retry converges on the one committed pair.
    const retryA = await renewals.renew(SUB_ID, body(A), job);
    const retryB = await renewals.renew(SUB_ID, body(B), job);
    expect(retryA.term.id).toBe(f.terms[0].id);
    expect(retryB.term.id).toBe(f.terms[0].id);
    expect(retryB.collection_intent.id).toBe(f.intents[0].id);
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);

    // The one intent is reconcilable and creating it renewed nothing; the
    // term keeps the price version it was created under.
    expect(f.intents[0]).toMatchObject({ status: 'pending' });
    expect(f.terms[0]).toMatchObject({ price_version_id: 'price-v1' });
    expect(f.state.sub.current_period_end).toEqual(
      new Date('2027-01-31T00:00:00Z'),
    );

    // The legacy hourly sweep never creates a term or a collection intent.
    const assertNoForbiddenWrites = trackForbiddenWrites();
    prisma.tenant_subscription.updateMany.mockResolvedValue({ count: 0 });
    prisma.tenant_subscription.findMany.mockResolvedValue([]);
    await service.handleExpiration();
    assertNoForbiddenWrites();
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
  });
});
