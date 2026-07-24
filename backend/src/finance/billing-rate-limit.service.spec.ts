import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BillingRateLimitService', () => {
  let service: BillingRateLimitService;
  let prisma: { $queryRaw: jest.Mock; $executeRaw: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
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
    it('allows when no tenantId (early return)', async () => {
      const r = await service.checkRateLimit(undefined, {
        operation: 'export',
        count: 5,
      } as any);
      expect(r).toEqual({ allowed: true });
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('allows when usage + count is within the limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 10 }]);
      const r = await service.checkRateLimit('t1', {
        operation: 'bulk_import',
        count: 5,
      } as any);
      expect(r).toEqual({ allowed: true, available: 990, limit: 1000 });
    });

    it('rejects when usage + count exceeds the limit', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 49 }]);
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

    it('marks the result degraded on DB errors (allows open, but visibly)', async () => {
      const logSpy = jest
        .spyOn((service as any).logger, 'error')
        .mockImplementation(() => undefined);
      prisma.$queryRaw.mockRejectedValue(new Error('db down'));
      const r: any = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r).toMatchObject({ allowed: true, limit: 50, degraded: true });
      expect(r.reason).toContain('could not be verified');
      // a genuine under-quota allow must stay distinguishable
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('tenant=t1'),
        expect.anything(),
      );
    });

    it('never marks a genuine under-quota allow as degraded', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 10 }]);
      const r: any = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r.degraded).toBeUndefined();
    });

    it('handles a non-Error rejection (logs the raw value)', async () => {
      prisma.$queryRaw.mockRejectedValue('raw string error');
      const r: any = await service.checkRateLimit('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r).toMatchObject({ allowed: true, limit: 50, degraded: true });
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

    it('reports a benign success on DB error (best-effort)', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('table missing'));
      const r: any = await service.recordUsage('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r.success).toBe(true);
      expect(r.note).toContain('not configured');
    });

    it('handles a non-Error rejection', async () => {
      prisma.$executeRaw.mockRejectedValue('raw string error');
      const r: any = await service.recordUsage('t1', {
        operation: 'export',
        count: 1,
      } as any);
      expect(r.success).toBe(true);
    });
  });

  describe('getUsageStats', () => {
    it('returns "unlimited" stats when no tenantId', async () => {
      const r = await service.getUsageStats(undefined, 'export');
      expect(r.unlimited).toBe(true);
    });

    it('returns current/limit/percent when usage exists', async () => {
      prisma.$queryRaw.mockResolvedValue([{ current_value: 25 }]);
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

    it('returns safe defaults on DB errors', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('db down'));
      const r = await service.getUsageStats('t1', 'export');
      expect(r).toEqual({
        current: 0,
        limit: 50,
        percent_used: 0,
        unlimited: false,
      });
    });

    it('handles a non-Error rejection', async () => {
      prisma.$queryRaw.mockRejectedValue('raw string error');
      const r = await service.getUsageStats('t1', 'export');
      expect(r.current).toBe(0);
    });
  });
});
