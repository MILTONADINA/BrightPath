import { Test, TestingModule } from '@nestjs/testing';
import { EntitlementsQuotaService } from './entitlements-quota.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * EntitlementsQuotaService — the check_quota_available RPC exists nowhere in
 * supabase/migrations, so the Prisma fallback is the de-facto implementation.
 * These tests pin the fallback to the tenant's REAL configured cap
 * (tenants.max_students) instead of the old hardcoded 100, the fail-open
 * policy for absent configuration, and the enforceQuotaForCreate 403.
 */
describe('EntitlementsQuotaService', () => {
  let service: EntitlementsQuotaService;

  const rpc = jest.fn();
  const insert = jest.fn();
  const from = jest.fn().mockReturnValue({ insert });
  const mockSupabase = { getClient: jest.fn(() => ({ rpc, from })) };

  const prisma = {
    tenants: { findUnique: jest.fn() },
    students: { count: jest.fn() },
    staff: { count: jest.fn() },
    $executeRaw: jest.fn(),
  };

  const rpcUnavailable = () =>
    rpc.mockResolvedValue({ data: null, error: { message: 'rpc missing' } });

  beforeEach(async () => {
    jest.clearAllMocks();
    insert.mockResolvedValue({ error: null });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EntitlementsQuotaService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: mockSupabase },
      ],
    }).compile();
    service = module.get(EntitlementsQuotaService);
  });

  describe('checkQuotaAvailable — RPC path', () => {
    it('returns the RPC result untouched when the RPC answers', async () => {
      const status = {
        allowed: true,
        unlimited: false,
        limit: 250,
        current: 10,
        available: 240,
        percentUsed: 4,
      };
      rpc.mockResolvedValue({ data: status, error: null });

      await expect(
        service.checkQuotaAvailable('t-1', 'sms_messages', 1),
      ).resolves.toEqual(status);
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('checkQuotaAvailable — fallback resolves the REAL tenant cap', () => {
    it('uses tenants.max_students, not a hardcoded 100 (enterprise tenant above 100 stays allowed)', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 500 });
      prisma.students.count.mockResolvedValue(480);

      const result = await service.checkQuotaAvailable(
        't-1',
        'students_count',
        1,
      );

      expect(result).toEqual({
        allowed: true,
        unlimited: false,
        limit: 500,
        current: 480,
        available: 20,
        percentUsed: 96,
        reason: undefined,
      });
      expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
        where: { id: 't-1' },
        select: { max_students: true, max_staff: true },
      });
      // Tenant isolation: the count is explicitly tenant-scoped and excludes
      // soft-deleted students.
      expect(prisma.students.count).toHaveBeenCalledWith({
        where: { tenant_id: 't-1', deleted_at: null },
      });
    });

    it('fails CLOSED against a configured cap below 100 (50-student plan denied at 50)', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 50 });
      prisma.students.count.mockResolvedValue(50);

      const result = await service.checkQuotaAvailable(
        't-1',
        'students_count',
        1,
      );

      expect(result.allowed).toBe(false);
      expect(result.limit).toBe(50);
      expect(result.available).toBe(0);
      expect(result.reason).toBe('Student limit reached');
    });

    it('fails OPEN (unlimited) when tenants.max_students is NULL — no cap configured', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: null });

      const result = await service.checkQuotaAvailable(
        't-1',
        'students_count',
        1,
      );

      expect(result.allowed).toBe(true);
      expect(result.unlimited).toBe(true);
      expect(prisma.students.count).not.toHaveBeenCalled();
    });

    it('uses max_staff for the canonical portal key and denies at the staff cap', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        max_students: 500,
        max_staff: 20,
      });
      prisma.staff.count.mockResolvedValue(20);

      const result = await service.checkQuotaAvailable('t-1', 'max_staff', 1);

      expect(result).toMatchObject({
        allowed: false,
        unlimited: false,
        limit: 20,
        current: 20,
        available: 0,
        reason: 'Staff limit reached',
      });
      expect(prisma.staff.count).toHaveBeenCalledWith({
        where: { tenant_id: 't-1', deleted_at: null },
      });
      expect(rpc).not.toHaveBeenCalled();
    });

    it('keeps the legacy 100 default when the tenant-limit lookup itself errors (never widens the cap on a blip)', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockRejectedValue(new Error('db down'));
      prisma.students.count.mockResolvedValue(80);

      const result = await service.checkQuotaAvailable(
        't-1',
        'students_count',
        1,
      );

      expect(result.allowed).toBe(true);
      expect(result.limit).toBe(100);
      expect(result.current).toBe(80);
      expect(result.available).toBe(20);
    });

    it('a configured cap of 0 denies without dividing by zero', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 0 });
      prisma.students.count.mockResolvedValue(0);

      const result = await service.checkQuotaAvailable(
        't-1',
        'students_count',
        1,
      );

      expect(result.allowed).toBe(false);
      expect(result.percentUsed).toBe(0);
      expect(Number.isFinite(result.percentUsed)).toBe(true);
    });
  });

  describe('enforceQuotaForCreate', () => {
    it('throws the canonical 403 QUOTA.STUDENTS_LIMIT when the real cap would be exceeded', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 100 });
      prisma.students.count.mockResolvedValue(100);

      let thrown: unknown;
      try {
        await service.enforceQuotaForCreate('t-1', 'students_count', 1, 'u-1');
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).code).toBe(
        ErrorCode.QUOTA_STUDENTS_LIMIT,
      );
      expect((thrown as DomainException).getStatus()).toBe(403);
      // The denial is audited (best-effort insert into entitlement_denials).
      expect(from).toHaveBeenCalledWith('entitlement_denials');
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 't-1',
          user_id: 'u-1',
          feature_key: 'students_count',
          denial_reason: 'Student limit reached',
          requested_action: 'create',
        }),
      );
    });

    it('uses QUOTA.EXCEEDED for non-student counters', async () => {
      rpc.mockResolvedValue({
        data: { allowed: false, unlimited: false, limit: 10, current: 10 },
        error: null,
      });

      await expect(
        service.enforceQuotaForCreate('t-1', 'sms_count', 1),
      ).rejects.toMatchObject({ code: ErrorCode.QUOTA_EXCEEDED });
    });

    it('uses QUOTA.STAFF_LIMIT for a denied staff seat', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        max_students: 100,
        max_staff: 1,
      });
      prisma.staff.count.mockResolvedValue(1);
      await expect(
        service.enforceQuotaForCreate('t-1', 'max_staff', 1),
      ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STAFF_LIMIT });
    });

    it('resolves with the status (and logs nothing) when the quota allows the create', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 200 });
      prisma.students.count.mockResolvedValue(10);

      const status = await service.enforceQuotaForCreate(
        't-1',
        'students_count',
      );

      expect(status.allowed).toBe(true);
      expect(insert).not.toHaveBeenCalled();
    });

    it('never blocks a tenant with no configured cap (fail OPEN end-to-end)', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: null });

      await expect(
        service.enforceQuotaForCreate('t-1', 'students_count', 1),
      ).resolves.toMatchObject({ allowed: true, unlimited: true });
    });

    it('still throws the 403 when the denial-audit insert resolves with { error }', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 1 });
      prisma.students.count.mockResolvedValue(1);
      insert.mockResolvedValue({ error: { message: 'relation missing' } });

      await expect(
        service.enforceQuotaForCreate('t-1', 'students_count', 1),
      ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STUDENTS_LIMIT });
    });

    it('still throws the 403 when the denial-audit path throws outright', async () => {
      rpcUnavailable();
      prisma.tenants.findUnique.mockResolvedValue({ max_students: 1 });
      prisma.students.count.mockResolvedValue(1);
      insert.mockRejectedValue(new Error('network'));

      await expect(
        service.enforceQuotaForCreate('t-1', 'students_count', 1),
      ).rejects.toMatchObject({ code: ErrorCode.QUOTA_STUDENTS_LIMIT });
    });
  });

  describe('logEntitlementDenial', () => {
    it('surfaces a supabase { error } as a warning instead of swallowing it, and resolves', async () => {
      insert.mockResolvedValue({ error: { message: 'relation missing' } });
      const warn = jest
        .spyOn(
          (service as unknown as { logger: { warn: (m: string) => void } })
            .logger,
          'warn',
        )
        .mockImplementation(() => undefined);

      await expect(
        service.logEntitlementDenial('t-1', 'u-1', 'students_count', 'over'),
      ).resolves.toBeUndefined();

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('entitlement_denials insert failed'),
      );
    });

    it('is silent on success', async () => {
      insert.mockResolvedValue({ error: null });
      await expect(
        service.logEntitlementDenial('t-1', null, 'students_count', 'over'),
      ).resolves.toBeUndefined();
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ user_id: null, metadata: {} }),
      );
    });
  });
});
