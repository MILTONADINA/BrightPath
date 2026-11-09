import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BillingRateLimitService', () => {
  let service: BillingRateLimitService;
  let prisma: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    tenants: { findUnique: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingRateLimitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingRateLimitService);
  });

  describe('checkRateLimit', () => {
    it('fails closed when no tenantId is present', async () => {
      await expect(
        service.checkRateLimit(undefined, {
          operation: 'export',
          count: 5,
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('allows when usage + count is within the limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 10n }]);
      const r = await service.checkRateLimit('t1', {
        operation: 'bulk_import',
        count: 5,
      } as any);
      expect(r).toEqual({ allowed: true, available: 990, limit: 1000 });
    });

    it('rejects when usage + count exceeds the limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 49n }]);
      const r: any = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 2,
      } as any);
      expect(r).toMatchObject({ allowed: false, limit: 50 });
      expect(r.reason).toContain('Quota exceeded');
    });

    it('treats unknown operation as 100/month limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 0 }]);
      const r = await service.checkRateLimit('t1', {
        operation: 'unknown_op',
        count: 1,
      } as any);
      expect(r).toEqual({ allowed: true, available: 100, limit: 100 });
    });

    it('treats no-current-value as 0', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const r = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r).toEqual({ allowed: true, available: 50, limit: 50 });
    });

    it('fails closed on DB errors', async () => {
      const logSpy = jest
        .spyOn((service as any).logger, 'error')
        .mockImplementation(() => undefined);
      prisma.$queryRaw.mockRejectedValue(new Error('db down'));
      await expect(
        service.checkRateLimit('t1', {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('tenant=t1'),
        expect.anything(),
      );
    });

    it('never marks a genuine under-quota allow as degraded', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 10n }]);
      const r: any = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r.degraded).toBeUndefined();
    });

    it('fails closed on a non-Error rejection too', async () => {
      prisma.$queryRaw.mockRejectedValue('raw string error');
      await expect(
        service.checkRateLimit('t1', {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('compares a BIGINT counter without number coercion', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { current_value: 9_007_199_254_740_993n },
      ]);
      const result = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(result).toMatchObject({ allowed: false, available: 0, limit: 50 });
    });
  });

  describe('recordUsage', () => {
    it('throws ForbiddenException when no tenantId', async () => {
      await expect(
        service.recordUsage(undefined, {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('inserts usage_counters row on success', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      const r = await service.recordUsage('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r.success).toBe(true);
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('fails instead of acknowledging usage that was not recorded', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('table missing'));
      await expect(
        service.recordUsage('t1', {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('rejects an atomic reservation that would exceed the configured quota', async () => {
      prisma.$executeRaw.mockResolvedValue(0);
      await expect(
        service.recordUsage('t1', {
          operation: 'message_send',
          count: 1,
        } as any),
      ).rejects.toMatchObject({
        response: expect.stringContaining('Quota exceeded'),
        status: 429,
      } as HttpException);
    });

    it('refuses an over-quota reservation for an unknown operation before writing (INV-CONC-043)', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await expect(
        service.recordUsage('t1', {
          operation: 'x-unknown-op',
          count: 150,
        } as any),
      ).rejects.toMatchObject({ status: 429 });
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('handles a non-Error rejection', async () => {
      prisma.$executeRaw.mockRejectedValue('raw string error');
      await expect(
        service.recordUsage('t1', {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('keys the billing month to the tenant-local calendar', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-31T22:00:00.000Z'));
      prisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.$executeRaw.mockResolvedValue(1);
      try {
        await service.recordUsage('t1', {
          operation: 'export',
          count: 1,
        } as any);
        const dates = prisma.$executeRaw.mock.calls[0]
          .filter((value: unknown): value is Date => value instanceof Date)
          .map((value: Date) => value.toISOString());
        expect(dates).toEqual([
          '2026-08-31T21:00:00.000Z',
          '2026-09-30T21:00:00.000Z',
        ]);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('getUsageStats', () => {
    it('fails closed when no tenantId is present', async () => {
      await expect(service.getUsageStats(undefined, 'export')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns current/limit/percent when usage exists', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 25n }]);
      const r = await service.getUsageStats('t1', 'export');
      expect(r).toEqual({
        current: 25,
        limit: 50,
        percent_used: 50,
        unlimited: false,
      });
    });

    it('returns unlimited when operation has no defined limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 5 }]);
      const r = await service.getUsageStats('t1', 'novel_op');
      expect(r.limit).toBeNull();
      expect(r.unlimited).toBe(true);
    });

    it('returns unlimited when operation arg is omitted', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const r = await service.getUsageStats('t1');
      expect(r.limit).toBeNull();
      expect(r.unlimited).toBe(true);
    });

    it('returns zeros when current_value is missing', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const r = await service.getUsageStats('t1', 'export');
      expect(r.current).toBe(0);
      expect(r.percent_used).toBe(0);
    });

    it('does not report a genuine zero when the counter read failed', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('db down'));
      await expect(
        service.getUsageStats('t1', 'export'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('handles a non-Error rejection', async () => {
      prisma.$queryRaw.mockRejectedValue('raw string error');
      await expect(
        service.getUsageStats('t1', 'export'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('rejects a BIGINT that cannot be represented safely in the response', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { current_value: 9_007_199_254_740_993n },
      ]);
      await expect(
        service.getUsageStats('t1', 'export'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});
