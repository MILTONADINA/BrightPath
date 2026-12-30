import { wireInput } from '../../test/wire-input';
import { ServiceUnavailableException } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BillingController } from './billing.controller';
import { BillingRateLimitController } from './billing-rate-limit.controller';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: BillingController & BillingRateLimitController;
  // Shared prisma reference so test mutations affect both controllers
  let prismaRef: any;

  beforeEach(async () => {
    prismaRef = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingController, BillingRateLimitController],
      providers: [
        BillingRateLimitService,
        { provide: PrismaService, useValue: prismaRef },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<BillingController>(BillingController);
    const rateLimit = module.get<BillingRateLimitController>(
      BillingRateLimitController,
    );
    controller = Object.assign(Object.create(null), base, rateLimit) as any;
    for (const ctrl of [base, rateLimit]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  // =========================================================================
  // Helper: build mock AuthenticatedRequest
  // =========================================================================
  const mockReq = (
    overrides?: Partial<{ tenant_id: string }>,
    tenantWide = true,
  ) =>
    ({
      user: { sub: 'user-1', tenant_id: 'tenant-1', ...overrides },
      organizationScope: {
        tenantWide,
        organizationIds: tenantWide ? [] : ['school-a'],
      },
    }) as any;

  // =========================================================================
  // getCurrentUsage
  // =========================================================================
  describe('getCurrentUsage', () => {
    it('fails closed when tenantId is missing', async () => {
      await expect(
        controller.getCurrentUsage(mockReq({ tenant_id: '' }), 'some_key'),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('should return 0 when featureKey is missing', async () => {
      const result = await controller.getCurrentUsage(mockReq(), undefined);
      expect(result).toEqual({ current_value: 0 });
    });

    it('should return current_value from raw query', async () => {
      prismaRef.$queryRaw = jest
        .fn()
        .mockResolvedValue([{ current_value: 42n }]);
      const result = await controller.getCurrentUsage(mockReq(), 'students');
      expect(result).toEqual({ current_value: 42 });
    });

    it('should return 0 when raw query returns empty array', async () => {
      prismaRef.$queryRaw = jest.fn().mockResolvedValue([]);
      const result = await controller.getCurrentUsage(mockReq(), 'students');
      expect(result).toEqual({ current_value: 0 });
    });

    it('should return 0 when raw query resolves null (result?.[0] short-circuit)', async () => {
      prismaRef.$queryRaw = jest.fn().mockResolvedValue(null);
      const result = await controller.getCurrentUsage(mockReq(), 'students');
      expect(result).toEqual({ current_value: 0 });
    });

    it('should return 0 when first row lacks current_value (?? fallback)', async () => {
      prismaRef.$queryRaw = jest.fn().mockResolvedValue([{}]);
      const result = await controller.getCurrentUsage(mockReq(), 'students');
      expect(result).toEqual({ current_value: 0 });
    });

    it('should return 0 when only featureKey is missing but tenant present', async () => {
      const result = await controller.getCurrentUsage(mockReq(), '');
      expect(result).toEqual({ current_value: 0 });
    });

    it('keeps a meter outage distinct from genuine zero usage', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue(new Error('db down'));
      await expect(
        controller.getCurrentUsage(mockReq(), 'students'),
      ).rejects.toMatchObject({ status: 503 });
    });
  });

  // =========================================================================
  // incrementUsage
  // =========================================================================
  describe('incrementUsage', () => {
    it('fails closed when no tenant ID is present', async () => {
      await expect(
        controller.incrementUsage(mockReq({ tenant_id: '' }), {
          featureKey: 'students',
          increment: 1,
        } as any),
      ).rejects.toMatchObject({ status: 403 });
    });

    // R6-05 regression: a client-supplied tenantId MUST be ignored. The write
    // must always use the JWT tenant, never the body override. This fails if
    // the controller ever reintroduces `data.tenantId || req.user.tenant_id`.
    it('ignores body tenantId and uses the JWT tenant for the upsert', async () => {
      const sql: any[] = [];
      prismaRef.$executeRaw = jest.fn((strings: any, ...values: any[]) => {
        sql.push(...values);
        return Promise.resolve(1);
      });
      await controller.incrementUsage(mockReq({ tenant_id: 'tenant-1' }), {
        featureKey: 'students',
        increment: 1,
        // attacker-controlled cross-tenant override that must be discarded
        tenantId: 'victim-tenant',
      } as any);
      expect(prismaRef.$executeRaw).toHaveBeenCalled();
      // first interpolated value of the INSERT is tenant_id
      expect(sql[0]).toBe('tenant-1');
      expect(sql).not.toContain('victim-tenant');
    });

    it('falls back to JWT tenant when body has no tenantId', async () => {
      const sql: any[] = [];
      prismaRef.$executeRaw = jest.fn((strings: any, ...values: any[]) => {
        sql.push(...values);
        return Promise.resolve(1);
      });
      await controller.incrementUsage(mockReq({ tenant_id: 'tenant-1' }), {
        featureKey: 'students',
        increment: 1,
      } as any);
      expect(sql[0]).toBe('tenant-1');
    });

    it('should return success true on successful upsert', async () => {
      let sqlText = '';
      let sqlValues: unknown[] = [];
      prismaRef.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-31T22:30:00.000Z'));
      prismaRef.$executeRaw = jest.fn(
        (strings: TemplateStringsArray, ...values: unknown[]) => {
          sqlText = strings.join('?');
          sqlValues = values;
          return Promise.resolve(1);
        },
      );
      try {
        const result = await controller.incrementUsage(mockReq(), {
          featureKey: 'students',
          increment: 5,
        } as any);
        expect(result).toEqual({ success: true });
        expect(sqlText).not.toContain('INTERVAL');
        expect(sqlValues).toContain('2026-08-31T21:00:00.000Z');
        expect(sqlValues).toContain('2026-09-30T21:00:00.000Z');
      } finally {
        jest.useRealTimers();
      }
    });

    it('does not acknowledge a lost usage write as successful', async () => {
      prismaRef.$executeRaw = jest
        .fn()
        .mockRejectedValue(new Error('no table'));
      await expect(
        controller.incrementUsage(mockReq(), {
          featureKey: 'students',
          increment: 1,
        } as any),
      ).rejects.toMatchObject({ status: 503 });
    });
  });

  // =========================================================================
  // getUsageSummary
  // =========================================================================
  describe('getUsageSummary', () => {
    it('fails closed when no tenant is present', async () => {
      await expect(
        controller.getUsageSummary(mockReq({ tenant_id: '' })),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('should return counters from raw query', async () => {
      const counters = [
        { counter_key: 'students', current_value: 10n },
        { counter_key: 'exports', current_value: 3n },
      ];
      prismaRef.$queryRaw = jest.fn().mockResolvedValue(counters);
      const result = await controller.getUsageSummary(mockReq());
      expect(result).toEqual([
        { counter_key: 'students', current_value: 10 },
        { counter_key: 'exports', current_value: 3 },
      ]);
    });

    it('keeps a summary outage distinct from a genuine empty summary', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue(new Error('no table'));
      await expect(controller.getUsageSummary(mockReq())).rejects.toMatchObject(
        {
          status: 503,
        },
      );
    });
  });

  // =========================================================================
  // checkRateLimit
  // =========================================================================
  describe('checkRateLimit', () => {
    it('fails closed when no tenant is present', async () => {
      await expect(
        controller.checkRateLimit(mockReq({ tenant_id: '' }), {
          operation: 'bulk_import',
          count: 1,
        } as any),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('should return allowed: true when under limit', async () => {
      prismaRef.$queryRaw = jest
        .fn()
        .mockResolvedValue([{ current_value: 10n }]);
      const result = await controller.checkRateLimit(mockReq(), {
        operation: 'bulk_import',
        count: 5,
      } as any);
      expect(result.allowed).toBe(true);
      expect(result.limit).toBe(1000);
      expect(result.available).toBe(990);
    });

    it('should return allowed: false when over limit', async () => {
      prismaRef.$queryRaw = jest
        .fn()
        .mockResolvedValue([{ current_value: 98n }]);
      const result = await controller.checkRateLimit(mockReq(), {
        operation: 'invite_send',
        count: 5,
      } as any);
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('Quota exceeded');
    });

    it('should use default limit of 100 for unknown operations', async () => {
      prismaRef.$queryRaw = jest.fn().mockResolvedValue([{ current_value: 0 }]);
      const result = await controller.checkRateLimit(mockReq(), {
        operation: 'unknown_op',
        count: 1,
      } as any);
      expect(result.limit).toBe(100);
    });

    it('fails closed when the quota read throws', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue(new Error('db down'));
      await expect(
        controller.checkRateLimit(mockReq(), {
          operation: 'export',
          count: 1,
        } as any),
      ).rejects.toMatchObject({ status: 503 });
    });

    it('should handle empty query result (no usage yet)', async () => {
      prismaRef.$queryRaw = jest.fn().mockResolvedValue([]);
      const result = await controller.checkRateLimit(mockReq(), {
        operation: 'message_send',
        count: 1,
      } as any);
      expect(result.allowed).toBe(true);
      expect(result.available).toBe(500);
    });
  });

  // =========================================================================
  // recordUsage
  // =========================================================================
  describe('recordUsage', () => {
    it('should record usage and return success', async () => {
      prismaRef.$executeRaw = jest.fn().mockResolvedValue(1);
      const result = await controller.recordUsage(mockReq(), {
        operation: 'bulk_import',
        count: 10,
      } as any);
      expect(result).toEqual({ success: true });
    });
  });

  // =========================================================================
  // getUsageStats
  // =========================================================================
  describe('getUsageStats', () => {
    it('fails closed when no tenant is present', async () => {
      await expect(
        controller.getUsageStats(mockReq({ tenant_id: '' }), 'bulk_import'),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('should return stats for a known operation', async () => {
      prismaRef.$queryRaw = jest
        .fn()
        .mockResolvedValue([{ current_value: 250n }]);
      const result = await controller.getUsageStats(mockReq(), 'message_send');
      expect(result.current).toBe(250);
      expect(result.limit).toBe(500);
      expect(result.percent_used).toBe(50);
      expect(result.unlimited).toBe(false);
    });

    it('should return unlimited for unknown operation', async () => {
      prismaRef.$queryRaw = jest.fn().mockResolvedValue([]);
      const result = await controller.getUsageStats(mockReq(), 'unknown_op');
      expect(result.limit).toBeNull();
      expect(result.unlimited).toBe(true);
      expect(result.percent_used).toBe(0);
    });

    it('should fail rather than report zero when the query fails', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue(new Error('db'));
      await expect(
        controller.getUsageStats(mockReq(), 'export'),
      ).rejects.toMatchObject({ status: 503 });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getCurrentUsage — falsy tenant/sub without an organization scope is refused before any query', async () => {
    const error = await Promise.resolve()
      .then(() =>
        controller.getCurrentUsage(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Tenant-wide billing authority is required for usage counters',
    });
  });

  it('incrementUsage — falsy tenant/sub without an organization scope is refused before any query', async () => {
    const error = await Promise.resolve()
      .then(() =>
        controller.incrementUsage(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Tenant-wide billing authority is required for usage counters',
    });
  });

  it('getUsageSummary — falsy tenant/sub without an organization scope is refused before any query', async () => {
    const error = await Promise.resolve()
      .then(() =>
        controller.getUsageSummary({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Tenant-wide billing authority is required for usage counters',
    });
  });

  it('checkRateLimit — falsy tenant/sub without an organization scope is refused before any query', async () => {
    const error = await Promise.resolve()
      .then(() =>
        controller.checkRateLimit(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Tenant-wide billing authority is required for usage counters',
    });
  });

  it('getUsageStats — falsy tenant/sub without an organization scope is refused before any query', async () => {
    const error = await Promise.resolve()
      .then(() =>
        controller.getUsageStats(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          undefined as any,
        ),
      )
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'Tenant-wide billing authority is required for usage counters',
    });
  });

  // ===== BRANCH: non-Error thrown in catch blocks =====
  describe('billing controller — non-Error catch fallbacks', () => {
    it('getCurrentUsage with prisma that throws string', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue('raw string error');
      await expect(
        controller.getCurrentUsage(mockReq(), 'feature_key'),
      ).rejects.toMatchObject({ status: 503 });
    });

    it('incrementUsage with prisma that throws string', async () => {
      prismaRef.$executeRaw = jest.fn().mockRejectedValue('raw string error');
      const error = await Promise.resolve()
        .then(() =>
          controller.incrementUsage(
            mockReq(),
            wireInput({
              featureKey: 'k',
              amount: 1,
            }),
          ),
        )
        .then(
          () => undefined,
          (e: unknown) => e,
        );
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(error).toMatchObject({
        message: 'Usage tracking is temporarily unavailable',
      });
      expect(prismaRef.tenants.findUnique.mock.calls).toEqual([
        [{ where: { id: 'tenant-1' }, select: { timezone: true } }],
        [{ where: { id: 'tenant-1' }, select: { timezone: true } }],
      ]);
    });

    it('getUsageSummary with prisma that throws string', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue('raw string error');
      await expect(controller.getUsageSummary(mockReq())).rejects.toMatchObject(
        {
          status: 503,
        },
      );
    });

    it('checkRateLimit with prisma that throws string', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue('raw string error');
      const error = await Promise.resolve()
        .then(() =>
          controller.checkRateLimit(mockReq(), wireInput({ featureKey: 'k' })),
        )
        .then(
          () => undefined,
          (e: unknown) => e,
        );
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(error).toMatchObject({ message: 'Usage quota is unavailable' });
      expect(prismaRef.tenants.findUnique.mock.calls).toEqual([
        [{ where: { id: 'tenant-1' }, select: { timezone: true } }],
        [{ where: { id: 'tenant-1' }, select: { timezone: true } }],
      ]);
    });

    it('getUsageStats with prisma that throws string', async () => {
      prismaRef.$queryRaw = jest.fn().mockRejectedValue('raw string error');
      const error = await Promise.resolve()
        .then(() => controller.getUsageStats(mockReq()))
        .then(
          () => undefined,
          (e: unknown) => e,
        );
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(error).toMatchObject({
        message: 'Usage statistics are unavailable',
      });
      expect(prismaRef.tenants.findUnique.mock.calls).toEqual([
        [{ where: { id: 'tenant-1' }, select: { timezone: true } }],
        [{ where: { id: 'tenant-1' }, select: { timezone: true } }],
      ]);
    });
  });

  it('denies a school-scoped role row from every tenant-global counter route', async () => {
    const scoped = mockReq(undefined, false);
    await expect(
      controller.getCurrentUsage(scoped, 'exports'),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      controller.incrementUsage(scoped, {
        featureKey: 'exports',
        increment: 1,
      } as any),
    ).rejects.toMatchObject({ status: 403 });
    await expect(controller.getUsageSummary(scoped)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      controller.checkRateLimit(scoped, { operation: 'export', count: 1 }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      controller.recordUsage(scoped, { operation: 'export', count: 1 }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      controller.getUsageStats(scoped, 'export'),
    ).rejects.toMatchObject({ status: 403 });
    expect(prismaRef.$queryRaw).toBeUndefined();
    expect(prismaRef.$executeRaw).toBeUndefined();
  });
});
