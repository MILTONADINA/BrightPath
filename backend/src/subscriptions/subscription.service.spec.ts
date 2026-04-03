import { Test, TestingModule } from '@nestjs/testing';
import { SubscriptionService, SubscriptionStatus } from './subscription.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { NotificationService } from '../notifications/notification.service';

describe('SubscriptionService', () => {
  let service: SubscriptionService;
  let prisma: {
    tenant_subscription: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      updateMany: jest.Mock;
      update: jest.Mock;
    };
  };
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
      },
    };

    redis = {
      isAvailable: jest.fn().mockReturnValue(false),
      del: jest.fn().mockResolvedValue(undefined),
      delPattern: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
        { provide: NotificationService, useValue: { sendNotification: jest.fn() } },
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

    it('should mark active subscriptions past period end as past_due', async () => {
      prisma.tenant_subscription.updateMany
        .mockResolvedValueOnce({ count: 2 }) // active -> past_due
        .mockResolvedValueOnce({ count: 0 }) // trials
        .mockResolvedValueOnce({ count: 0 }); // cancelled

      await service.handleExpiration();

      expect(prisma.tenant_subscription.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: SubscriptionStatus.ACTIVE,
          }),
          data: expect.objectContaining({
            status: SubscriptionStatus.PAST_DUE,
          }),
        }),
      );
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
            status: { in: [SubscriptionStatus.TRIAL, SubscriptionStatus.TRIALING] },
          }),
          data: expect.objectContaining({
            status: SubscriptionStatus.EXPIRED,
          }),
        }),
      );
    });

    it('should suspend tenants past due for 14+ days', async () => {
      const pastDate = new Date(Date.now() - 86400000 * 15); // 15 days ago
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 'tenant-overdue', current_period_end: pastDate },
      ]);

      await service.handleExpiration();

      expect(prisma.tenant_subscription.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-overdue' },
          data: expect.objectContaining({
            status: SubscriptionStatus.SUSPENDED,
          }),
        }),
      );
    });

    it('should not suspend tenants past due for less than 14 days', async () => {
      const pastDate = new Date(Date.now() - 86400000 * 5); // 5 days ago
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { tenant_id: 'tenant-reminder', current_period_end: pastDate },
      ]);

      await service.handleExpiration();

      expect(prisma.tenant_subscription.update).not.toHaveBeenCalled();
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
});
