import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PlatformHodAuditService } from './platform-hod-audit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformHodAuditService', () => {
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
    };
    service = new PlatformHodAuditService(prisma as unknown as PrismaService);
  });

  describe('isPlatformAdmin', () => {
    it('true when the user carries a platform_admin role', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'platform_admin' },
      ]);
      expect(await service.isPlatformAdmin('u1')).toEqual({
        isPlatformAdmin: true,
      });
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'u1' },
        select: { role: true },
        take: 100,
      });
    });

    it('true via a super_admin alias (normalized)', async () => {
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'super_admin' }]);
      expect(await service.isPlatformAdmin('u1')).toEqual({
        isPlatformAdmin: true,
      });
    });

    it('false when the user has no platform-admin role', async () => {
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);
      expect(await service.isPlatformAdmin('u1')).toEqual({
        isPlatformAdmin: false,
      });
    });
  });

  describe('departments', () => {
    it('returns empty when the caller has no tenant', async () => {
      withTenant(null);
      expect(await service.departments('u1')).toEqual([]);
      expect(prisma.departments.findMany).not.toHaveBeenCalled();
    });

    it('returns empty when the tenant has no departments', async () => {
      withTenant('t1');
      prisma.departments.findMany.mockResolvedValue([]);
      expect(await service.departments('u1')).toEqual([]);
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
      const out = await service.departments('u1');
      expect(out).toEqual([
        { id: 'd1', name: 'Science', has_hod: true },
        { id: 'd2', name: 'Arts', has_hod: true },
        { id: 'd3', name: 'Sports', has_hod: false },
      ]);
      expect(prisma.departments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
    });
  });

  describe('orphanedHods', () => {
    it('returns empty when the caller has no tenant', async () => {
      withTenant(null);
      expect(await service.orphanedHods('u1')).toEqual([]);
    });

    it('returns empty when no HOD-role users exist', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([]);
      expect(await service.orphanedHods('u1')).toEqual([]);
    });

    it('returns empty when every HOD is already assigned', async () => {
      withTenant('t1');
      prisma.user_roles.findMany.mockResolvedValue([{ user_id: 'h1' }]);
      prisma.hod_assignments.findMany.mockResolvedValue([{ user_id: 'h1' }]);
      expect(await service.orphanedHods('u1')).toEqual([]);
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
      const out = await service.orphanedHods('u1');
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
  });

  describe('assignHod', () => {
    const dto = { hodId: 'h1', departmentId: 'd1' };

    it('throws when the caller has no tenant', async () => {
      withTenant(null);
      await expect(service.assignHod('u1', dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws when the department is not in the tenant', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue(null);
      await expect(service.assignHod('u1', dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('is idempotent — returns success without creating a duplicate', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.hod_assignments.findFirst.mockResolvedValue({ id: 'existing' });
      expect(await service.assignHod('u1', dto)).toEqual({ success: true });
      expect(prisma.hod_assignments.create).not.toHaveBeenCalled();
    });

    it('creates a tenant-scoped assignment when none exists', async () => {
      withTenant('t1');
      prisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      prisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      prisma.hod_assignments.findFirst.mockResolvedValue(null);
      expect(await service.assignHod('u1', dto)).toEqual({ success: true });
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
      prisma.departments.findFirst.mockResolvedValue({ id: 'd1' });
      prisma.user_roles.findFirst.mockResolvedValue(null);
      prisma.staff.findFirst.mockResolvedValue(null);
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(service.assignHod('u1', dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
