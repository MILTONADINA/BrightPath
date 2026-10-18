import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StaffHodService } from './staff-hod.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StaffHodService', () => {
  let service: StaffHodService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  const mockPrisma = {
    profiles: { findUnique: jest.fn(), findMany: jest.fn() },
    hod_assignments: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    staff: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffHodService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<StaffHodService>(StaffHodService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolveTenantId', () => {
    it('returns the JWT tenant id when present', async () => {
      expect(await service.resolveTenantId('t-1', 'u-1')).toBe('t-1');
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('refuses with a 401 when no tenant and no user', async () => {
      await expect(
        service.resolveTenantId(undefined, undefined),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('looks up profile tenant when only userId given', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-2' });
      expect(await service.resolveTenantId(undefined, 'u-1')).toBe('t-2');
    });

    it('refuses with a 403 when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.resolveTenantId(undefined, 'u-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('listAssignments', () => {
    it('returns [] when tenant is empty', async () => {
      expect(await service.listAssignments('', {})).toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(mockPrisma.hod_assignments.findMany).not.toHaveBeenCalled();
    });

    it('maps rows with department, profile name and active flag', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        {
          id: 'a1',
          tenant_id: 't-1',
          department_id: 'd1',
          user_id: 'u1',
          start_date: new Date('2026-01-01'),
          end_date: null,
          created_at: new Date('2026-01-02'),
          departments: { name: 'Sciences' },
        },
      ]);
      mockPrisma.hod_assignments.count.mockResolvedValue(1);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', full_name: 'Jane Doe' },
      ]);

      const result = await service.listAssignments(
        't-1',
        { departmentId: 'd1' },
        tenantWideScope,
      );
      expect(mockPrisma.hod_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't-1', department_id: 'd1' },
        }),
      );
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['u1'] }, tenant_id: 't-1' },
        }),
      );
      expect(result.data[0]).toMatchObject({
        id: 'a1',
        department_name: 'Sciences',
        staff_id: 'u1',
        staff_name: 'Jane Doe',
        academic_year_id: '',
        is_active: true,
      });
    });

    it('handles end_date present, missing profile and missing created_at', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        {
          id: 'a2',
          tenant_id: 't-1',
          department_id: 'd2',
          user_id: 'u2',
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-06-01'),
          created_at: null,
          departments: null,
        },
      ]);
      mockPrisma.hod_assignments.count.mockResolvedValue(1);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'u2', full_name: null },
      ]);

      const result = await service.listAssignments('t-1', {}, tenantWideScope);
      expect(mockPrisma.hod_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't-1' } }),
      );
      expect(result.data[0]).toMatchObject({
        department_name: undefined,
        staff_name: undefined,
        is_active: false,
        end_date: new Date('2026-06-01').toISOString(),
        created_at: new Date('2026-01-01').toISOString(),
      });
    });

    it('skips profile lookup when there are no rows', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([]);
      const result = await service.listAssignments('t-1', {}, tenantWideScope);
      expect(result.data).toEqual([]);
      expect(mockPrisma.profiles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('orphanedCount', () => {
    it('returns 0 when tenant is empty', async () => {
      expect(await service.orphanedCount('')).toEqual({ count: 0 });
    });

    it('returns 0 when there are no assignments', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([]);
      expect(await service.orphanedCount('t-1', tenantWideScope)).toEqual({
        count: 0,
      });
      expect(mockPrisma.profiles.findMany).not.toHaveBeenCalled();
    });

    it('counts assignments whose profile no longer exists', async () => {
      mockPrisma.hod_assignments.findMany.mockResolvedValue([
        { user_id: 'u1' },
        { user_id: 'u2' },
        { user_id: 'u1' },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([{ id: 'u1' }]);
      expect(await service.orphanedCount('t-1', tenantWideScope)).toEqual({
        count: 1,
      });
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['u1', 'u2'] }, tenant_id: 't-1' },
        }),
      );
    });
  });

  describe('eligibleHod', () => {
    it('returns [] when tenant is empty', async () => {
      expect(await service.eligibleHod('')).toEqual([]);
    });

    it('maps staff with profile and roles, scoped by schoolId', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 's1',
          user_id: 'u1',
          profiles: { id: 'u1', full_name: 'Jane', email: 'j@x.io' },
        },
        { id: 's2', user_id: 'u2', profiles: null },
      ]);
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { user_id: 'u1', role: 'teacher' },
        { user_id: 'u1', role: 'hod' },
      ]);

      const result = await service.eligibleHod('t-1', 'sch-1', tenantWideScope);
      expect(mockPrisma.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organization_id: 'sch-1' }),
        }),
      );
      expect(result[0]).toEqual({
        id: 's1',
        profile: { id: 'u1', full_name: 'Jane', email: 'j@x.io' },
        user_roles: [{ role: 'teacher' }, { role: 'hod' }],
      });
      expect(result[1]).toEqual({ id: 's2', profile: null, user_roles: [] });
    });

    it('walks past the first 100 candidates instead of presenting a truncated set', async () => {
      const row = (index: number) => ({
        id: `s${String(index).padStart(3, '0')}`,
        user_id: `u${String(index).padStart(3, '0')}`,
        profiles: null,
      });
      const firstPage = Array.from({ length: 100 }, (_, index) => row(index));
      const secondPage = [row(100)];
      mockPrisma.staff.findMany
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(secondPage);
      mockPrisma.user_roles.findMany.mockResolvedValue([]);

      const result = await service.eligibleHod('t-1', 'sch-1', tenantWideScope);

      expect(result).toHaveLength(101);
      expect(mockPrisma.staff.findMany).toHaveBeenCalledTimes(2);
      expect(mockPrisma.staff.findMany.mock.calls[0][0]).toEqual(
        expect.objectContaining({ orderBy: { id: 'asc' }, take: 100 }),
      );
      expect(mockPrisma.staff.findMany.mock.calls[1][0]).toEqual(
        expect.objectContaining({
          orderBy: { id: 'asc' },
          take: 100,
          cursor: { id: 's099' },
          skip: 1,
        }),
      );
      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 't-1' }),
        }),
      );
    });

    it('handles staff with null profile fields and no roles', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 's3',
          user_id: 'u3',
          profiles: { id: 'u3', full_name: null, email: null },
        },
      ]);
      mockPrisma.user_roles.findMany.mockResolvedValue([]);
      const result = await service.eligibleHod(
        't-1',
        undefined,
        tenantWideScope,
      );
      expect(result[0].profile).toEqual({ id: 'u3', full_name: '', email: '' });
      expect(result[0].user_roles).toEqual([]);
    });

    it('skips role lookup when there is no staff', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([]);
      const result = await service.eligibleHod(
        't-1',
        undefined,
        tenantWideScope,
      );
      expect(result).toEqual([]);
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('departmentPresets', () => {
    it('returns presets for a known level', () => {
      expect(service.departmentPresets('secondary').length).toBeGreaterThan(0);
    });

    it('returns [] for an unknown level', () => {
      expect(service.departmentPresets('nope')).toEqual([]);
    });

    it('returns [] when level is undefined', () => {
      expect(service.departmentPresets()).toEqual([]);
    });
  });

  describe('institutionLevel', () => {
    it('returns null when tenant is empty', async () => {
      expect(await service.institutionLevel('')).toEqual({ level: null });
    });

    it('returns the organization type', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({
        type: 'university',
      });
      expect(await service.institutionLevel('t-1', tenantWideScope)).toEqual({
        level: 'university',
      });
    });

    it('returns null when no organization is found', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue(null);
      expect(await service.institutionLevel('t-1', tenantWideScope)).toEqual({
        level: null,
      });
    });
  });

  it('pairs HOD support reads and role projections to a school scope', async () => {
    const scope = { tenantWide: false, organizationIds: ['school-a'] };
    mockPrisma.hod_assignments.findMany.mockResolvedValue([]);

    await service.listAssignments('t-1', {}, scope);
    await service.orphanedCount('t-1', scope);
    mockPrisma.staff.findMany.mockResolvedValue([]);
    await service.eligibleHod('t-1', undefined, scope);
    await service.institutionLevel('t-1', scope);

    for (const [args] of mockPrisma.hod_assignments.findMany.mock.calls) {
      expect(args.where.departments).toEqual({
        OR: [
          { organization_id: { in: ['school-a'] } },
          { organization_id: null },
        ],
      });
    }
    expect(mockPrisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: [{ organization_id: { in: ['school-a'] } }],
        }),
      }),
    );
    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        // `organizations` has no organization_id column; the school is the row.
        where: { tenant_id: 't-1', id: { in: ['school-a'] } },
      }),
    );
  });

  it('does not narrow the institution lookup for a tenant-wide caller', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue(null);
    await service.institutionLevel('t-1', tenantWideScope);
    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't-1' } }),
    );
  });

  it('matches no school for an empty school scope', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue(null);
    await service.institutionLevel('t-1', {
      tenantWide: false,
      organizationIds: [],
    });
    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't-1', id: { in: [] } },
      }),
    );
  });
});
