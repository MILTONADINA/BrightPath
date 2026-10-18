import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BillingRateLimitController } from './billing-rate-limit.controller';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingRateLimitController', () => {
  let controller: BillingRateLimitController;
  let prisma: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    tenants: { findUnique: jest.Mock };
  };

  const req = (tenant_id?: string, tenantWide = true) =>
    ({
      user: { sub: 'u1', tenant_id },
      organizationScope: {
        tenantWide,
        organizationIds: tenantWide ? [] : ['school-a'],
      },
    }) as any;

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingRateLimitController],
      providers: [
        BillingRateLimitService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingRateLimitController);
  });

  describe('checkRateLimit', () => {
    it('fails closed when no tenant_id is present', async () => {
      await expect(
        controller.checkRateLimit(req(), {
          operation: 'export',
          count: 5,
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('allows when usage + count is within the limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 10n }]);
      const r = await controller.checkRateLimit(req('t1'), {
        operation: 'bulk_import',
        count: 5,
      } as any);
      expect(r).toEqual({ allowed: true, available: 990, limit: 1000 });
    });

    it('rejects when usage + count exceeds the limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 49n }]);
      const r = await controller.checkRateLimit(req('t1'), {
        operation: 'export',
        count: 2,
      } as any);
      expect(r).toMatchObject({ allowed: false, limit: 50 });
      expect(r.reason).toContain('Quota exceeded');
    });

    it('treats unknown operation as 100/month limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 0 }]);
      const r = await controller.checkRateLimit(req('t1'), {
        operation: 'unknown_op',
        count: 1,
      } as any);
      expect(r).toEqual({ allowed: true, available: 100, limit: 100 });
    });

    it('treats no-current-value as 0', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const r = await controller.checkRateLimit(req('t1'), {
        operation: 'export',
        count: 1,
      } as any);
      expect(r).toEqual({ allowed: true, available: 50, limit: 50 });
    });

    it('fails closed on DB errors', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('db down'));
      await expect(
        controller.checkRateLimit(req('t1'), {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('recordUsage', () => {
    it('throws ForbiddenException when no tenant_id', async () => {
      await expect(
        controller.recordUsage(req(), {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('inserts usage_counters row on success', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      const r = await controller.recordUsage(req('t1'), {
        operation: 'export',
        count: 1,
      } as any);
      expect(r.success).toBe(true);
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('fails when usage could not be recorded', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('table missing'));
      await expect(
        controller.recordUsage(req('t1'), {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('getUsageStats', () => {
    it('fails closed when no tenant_id is present', async () => {
      await expect(controller.getUsageStats(req(), 'export')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns current/limit/percent when usage exists', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 25n }]);
      const r = await controller.getUsageStats(req('t1'), 'export');
      expect(r).toEqual({
        current: 25,
        limit: 50,
        percent_used: 50,
        unlimited: false,
      });
    });

    it('returns unlimited when operation has no defined limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 5 }]);
      const r = await controller.getUsageStats(req('t1'), 'novel_op');
      expect(r.limit).toBeNull();
      expect(r.unlimited).toBe(true);
    });

    it('returns unlimited when operation arg is omitted', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const r = await controller.getUsageStats(req('t1'));
      expect(r.limit).toBeNull();
      expect(r.unlimited).toBe(true);
    });

    it('returns zeros when current_value is missing', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const r = await controller.getUsageStats(req('t1'), 'export');
      expect(r.current).toBe(0);
      expect(r.percent_used).toBe(0);
    });

    it('fails rather than inventing zero usage on DB errors', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('db down'));
      await expect(
        controller.getUsageStats(req('t1'), 'export'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  it('denies a school-scoped route-authorizing role', async () => {
    await expect(
      controller.checkRateLimit(req('t1', false), {
        operation: 'export',
        count: 1,
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
