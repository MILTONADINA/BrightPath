import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from '../auth/live-operator.spec-helper';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PlatformHodAuditService } from './platform-hod-audit.service';
import { PrismaService } from '../prisma/prisma.service';

function pageById<Row extends { id: string }>(
  rows: Row[],
  args: {
    cursor?: { id: string };
    skip?: number;
    where: { id?: { gt?: string; gte?: string } };
    take: number;
  },
): Row[] {
  if (args.cursor) {
    const start = rows.findIndex((row) => row.id === args.cursor!.id);
    return rows.slice(
      start + (args.skip ?? 0),
      start + (args.skip ?? 0) + args.take,
    );
  }
  const inclusive = args.where.id?.gte;
  const exclusive = args.where.id?.gt;
  const boundary = inclusive ?? exclusive;
  const boundaryIndex = boundary
    ? rows.findIndex((row) => row.id === boundary)
    : 0;
  const start = boundary ? boundaryIndex + (exclusive === boundary ? 1 : 0) : 0;
  return rows.slice(start, start + args.take);
}

describe('PlatformHodAuditService', () => {
  const tenantWide = { tenantWide: true, organizationIds: [] };
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  let service: PlatformHodAuditService;
  let prisma: {
    profiles: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    user_roles: { findMany: jest.Mock; findFirst: jest.Mock };
    departments: { findMany: jest.Mock; findFirst: jest.Mock };
    hod_assignments: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
    };
    staff: { findFirst: jest.Mock };
    tenants: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };

  const withTenant = (tid: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(
      tid ? { tenant_id: tid } : null,
    );

  beforeEach(() => {
    prisma = {
      profiles: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      departments: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'a1' }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (work: (tx: unknown) => Promise<unknown>) =>
        work(prisma),
      ),
    };
    service = new PlatformHodAuditService(prisma as unknown as PrismaService);
  });

  describe('isPlatformAdmin', () => {
    // INV-AUTHZ-350: u1 is a tenant-less principal with a live operator grant,
    // so the role row alone decides each case below.
    beforeEach(() => {
      Object.assign(prisma, liveOperatorGrantReads('u1'));
      Object.assign(prisma.profiles, tenantlessProfileReads());
    });

    it('true when the user carries a platform_admin role', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'grant-1' });
      expect(await service.isPlatformAdmin('u1')).toEqual({
        isPlatformAdmin: true,
      });
      expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'u1',
          tenant_id: null,
          organization_id: null,
          role: {
            in: ['platform_admin', 'super_admin'],
            mode: 'insensitive',
          },
        },
        select: { id: true },
      });
    });

    it('true via a super_admin alias (normalized)', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'grant-alias' });
      expect(await service.isPlatformAdmin('u1')).toEqual({
        isPlatformAdmin: true,
      });
    });

    it('false when the user has no platform-admin role', async () => {
      prisma.user_roles.findFirst.mockResolvedValue(null);
      expect(await service.isPlatformAdmin('u1')).toEqual({
        isPlatformAdmin: false,
      });
    });

    it('INV-TRUTH-004: asks for the grant instead of scanning 100 role rows', async () => {
      prisma.user_roles.findMany.mockResolvedValue(
        Array.from({ length: 100 }, () => ({ role: 'teacher' })),
      );
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'late-platform' });

      await expect(service.isPlatformAdmin('u1')).resolves.toEqual({
        isPlatformAdmin: true,
      });
    });
  });

  describe('departments', () => {
    it('returns empty when the caller has no tenant', async () => {
      withTenant(null);
      expect(await service.departments('u1', tenantWide)).toEqual([]);
      expect(prisma.departments.findMany).not.toHaveBeenCalled();
    });

    it('returns empty when the tenant has no departments', async () => {
      withTenant('t1');
      prisma.departments.findMany.mockResolvedValue([]);
      expect(await service.departments('u1', tenantWide)).toEqual([]);
    });

    it('filters department options to every caller-authorized school', async () => {
      withTenant('t1');
      prisma.departments.findMany.mockResolvedValue([]);

      await service.departments('u1', schoolScope);

      expect(prisma.departments.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        OR: [
          { organization_id: { in: ['school-a'] } },
          {
            organization_id: null,
            school_id: { in: ['school-a'] },
          },
        ],
      });
    });

    it('flags has_hod from head_of_department_id and open assignments', async () => {
      withTenant('t1');
      prisma.departments.findMany.mockResolvedValue([
        { id: 'd1', name: 'Science', head_of_department_id: 'hod-x' },
        { id: 'd2', name: 'Arts', head_of_department_id: null },
        { id: 'd3', name: 'Sports', head_of_department_id: null },
      ]);
      prisma.hod_assignments.findMany.mockResolvedValue([
        { department_id: 'd2' },
      ]);
      const out = await service.departments('u1', tenantWide);
      expect(out).toEqual([
        { id: 'd2', name: 'Arts', has_hod: true },
        { id: 'd1', name: 'Science', has_hod: true },
        { id: 'd3', name: 'Sports', has_hod: false },
      ]);
      expect(prisma.departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
    });

    it('INV-TRUTH-004: exhausts departments beyond the former 1000-row cap', async () => {
      withTenant('t1');
      const rows = Array.from({ length: 1001 }, (_, index) => ({
        id: `d-${String(index).padStart(4, '0')}`,
        name: `Department ${String(index).padStart(4, '0')}`,
        head_of_department_id: null,
      }));
      prisma.departments.findMany.mockImplementation((args) =>
        Promise.resolve(pageById(rows, args)),
      );
      prisma.hod_assignments.findMany.mockResolvedValue([]);

      const result = await service.departments('u1', tenantWide);

      expect(result).toHaveLength(1001);
      expect(result.at(-1)?.id).toBe('d-1000');
      expect(prisma.departments.findMany).toHaveBeenCalledTimes(5);
    });
  });

  describe('orphanedHods', () => {
    it('returns empty when the caller has no tenant', async () => {
      withTenant(null);
      expect(await service.orphanedHods('u1', tenantWide)).toEqual([]);
    });

    it('returns empty when no HOD-role users exist', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([]);
      expect(await service.orphanedHods('u1', tenantWide)).toEqual([]);
    });

    it('filters HOD role enumeration by the caller-authorized schools', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([]);

      await service.orphanedHods('u1', schoolScope);

      expect(prisma.user_roles.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        role: { in: ['hod', 'hod_tvet'] },
        OR: [
          { organization_id: { in: ['school-a'] } },
          { organization_id: null },
        ],
      });
    });

    it('returns empty when every HOD is already assigned', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([{ user_id: 'h1' }]);
      prisma.hod_assignments.findMany.mockResolvedValue([{ user_id: 'h1' }]);
      expect(await service.orphanedHods('u1', tenantWide)).toEqual([]);
    });

    it('maps orphaned HODs, using profile name/email when present', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([
        { user_id: 'h1' },
        { user_id: 'h2' },
      ]);
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'h1', full_name: 'Dr Smith', email: 's@x.io' },
      ]);
      const out = await service.orphanedHods('u1', tenantWide);
      expect(out).toEqual([
        {
          id: 'h1',
          user_id: 'h1',
          full_name: 'Dr Smith',
          email: 's@x.io',
        },
        { id: 'h2', user_id: 'h2', full_name: '', email: undefined },
      ]);
    });

    it('does not leak null-scoped HOD identities whose profile is outside the caller school', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([
        { user_id: 'hod-school-a' },
        { user_id: 'hod-school-b' },
      ]);
      prisma.hod_assignments.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([
        {
          id: 'hod-school-a',
          full_name: 'School A HOD',
          email: 'a@example.test',
        },
      ]);

      await expect(service.orphanedHods('u1', schoolScope)).resolves.toEqual([
        {
          id: 'hod-school-a',
          user_id: 'hod-school-a',
          full_name: 'School A HOD',
          email: 'a@example.test',
        },
      ]);
      expect(prisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: { in: ['school-a'] },
          }),
        }),
      );
    });

    it('INV-TRUTH-004: finds an orphan beyond the former 500 role-row cap', async () => {
      withTenant('t1');
      const roles = Array.from({ length: 501 }, (_, index) => ({
        id: `r-${String(index).padStart(3, '0')}`,
        user_id: `h-${String(index).padStart(3, '0')}`,
      }));
      prisma.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(pageById(roles, args)),
      );
      prisma.hod_assignments.findMany.mockResolvedValue(
        roles.slice(0, 500).map(({ user_id }) => ({ user_id })),
      );
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'h-500', full_name: 'Late HOD', email: 'late@example.test' },
      ]);

      await expect(service.orphanedHods('u1', tenantWide)).resolves.toEqual([
        {
          id: 'h-500',
          user_id: 'h-500',
          full_name: 'Late HOD',
          email: 'late@example.test',
        },
      ]);
      expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(3);
    });
  });

  describe('assignHod', () => {
    const dto = { hodId: 'h1', departmentId: 'd1' };

    it('throws when the caller has no tenant', async () => {
      withTenant(null);
      await expect(
        service.assignHod('u1', dto, tenantWide),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws when the department is not in the tenant', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue(null);
      await expect(
        service.assignHod('u1', dto, tenantWide),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('is idempotent — returns success without creating a duplicate', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'school-a',
        school_id: null,
      });
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      prisma.hod_assignments.findFirst.mockResolvedValue({ id: 'existing' });
      expect(await service.assignHod('u1', dto, tenantWide)).toEqual({
        success: true,
      });
      expect(prisma.hod_assignments.create).not.toHaveBeenCalled();
    });

    it('creates a tenant-scoped assignment when none exists', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'school-a',
        school_id: null,
      });
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      prisma.hod_assignments.findFirst.mockResolvedValue(null);
      expect(await service.assignHod('u1', dto, tenantWide)).toEqual({
        success: true,
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.hod_assignments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          department_id: 'd1',
          user_id: 'h1',
        }),
      });
    });

    it('rejects a HOD user with no tenant footprint', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'school-a',
        school_id: null,
      });
      prisma.user_roles.findFirst.mockResolvedValue(null);
      prisma.staff.findFirst.mockResolvedValue(null);
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.assignHod('u1', dto, tenantWide),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects assignment to a department outside the caller role-row schools', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'school-b',
        school_id: null,
      });

      await expect(service.assignHod('u1', dto, schoolScope)).rejects.toThrow(
        'not scoped to that department school',
      );
      expect(prisma.hod_assignments.create).not.toHaveBeenCalled();
    });
  });
});
