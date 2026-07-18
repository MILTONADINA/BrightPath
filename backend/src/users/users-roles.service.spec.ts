import { Test, TestingModule } from '@nestjs/testing';
import { UsersRolesService } from './users-roles.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersRolesService', () => {
  let service: UsersRolesService;

  const mockPrismaService = {
    user_roles: {
      findMany: jest.fn(),
    },
    hod_assignments: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersRolesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UsersRolesService>(UsersRolesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // getUserRoles
  // =========================================================================
  describe('getUserRoles', () => {
    it('maps multiple roles, tenant_id, and no HOD => is_hod false, no department_id', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: 'tenant-1' },
        { role: 'class_teacher', tenant_id: 'tenant-1' },
      ]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      const result = await service.getUserRoles('user-1', 'user-1');

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1' },
        select: { role: true, tenant_id: true },
        take: 100,
      });
      expect(mockPrismaService.hod_assignments.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', end_date: null },
        select: { department_id: true },
      });
      expect(result).toEqual([
        {
          role: 'teacher',
          tenant_id: 'tenant-1',
          department_id: undefined,
          is_hod: false,
        },
        {
          role: 'class_teacher',
          tenant_id: 'tenant-1',
          department_id: undefined,
          is_hod: false,
        },
      ]);
    });

    it('returns [] when the user has no roles', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      const result = await service.getUserRoles('user-1', 'user-1');

      expect(result).toEqual([]);
    });

    it('sets is_hod true and department_id from an active hod_assignments row', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: 'tenant-1' },
      ]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue({
        department_id: 'dept-9',
      });

      const result = await service.getUserRoles('user-1', 'user-1');

      expect(result).toEqual([
        {
          role: 'teacher',
          tenant_id: 'tenant-1',
          department_id: 'dept-9',
          is_hod: true,
        },
      ]);
    });

    it('treats an HOD role as is_hod even without an hod_assignments row (department_id undefined)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'hod', tenant_id: 'tenant-1' },
        { role: 'hod_tvet', tenant_id: 'tenant-1' },
      ]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      const result = await service.getUserRoles('user-1', 'user-1');

      expect(result).toEqual([
        {
          role: 'hod',
          tenant_id: 'tenant-1',
          department_id: undefined,
          is_hod: true,
        },
        {
          role: 'hod_tvet',
          tenant_id: 'tenant-1',
          department_id: undefined,
          is_hod: true,
        },
      ]);
    });

    it('maps a null tenant_id to undefined', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: null },
      ]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      const result = await service.getUserRoles('user-1', 'user-1');

      expect(result[0].tenant_id).toBeUndefined();
    });

    it('scopes a lookup of ANOTHER user to the caller tenant (no cross-tenant read)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      await service.getUserRoles('victim-2', 'caller-1', 'tenant-A');

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'victim-2', tenant_id: 'tenant-A' },
        select: { role: true, tenant_id: true },
        take: 100,
      });
    });

    // R44: the hod_assignments lookup for a NON-self target must ALSO be
    // tenant-scoped, else the target's HOD department_id/is_hod from ANOTHER
    // tenant leaks via the @SkipRoles GET /users/:id/roles path.
    it('tenant-scopes the hod_assignments lookup for a non-self target', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: 'tenant-A' },
      ]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      await service.getUserRoles('victim-2', 'caller-1', 'tenant-A');

      expect(mockPrismaService.hod_assignments.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'victim-2', end_date: null, tenant_id: 'tenant-A' },
        select: { department_id: true },
      });
    });

    it('falls back to an unmatchable empty tenant when the caller has none', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      await service.getUserRoles('victim-2', 'caller-1', undefined);

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'victim-2', tenant_id: '' },
        select: { role: true, tenant_id: true },
        take: 100,
      });
    });
  });

  // =========================================================================
  // getMaxRoleLevel
  // =========================================================================
  describe('getMaxRoleLevel', () => {
    it('returns maxLevel 0 when the user has no roles', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);

      const result = await service.getMaxRoleLevel('user-1', 'user-1');

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1' },
        select: { role: true },
        take: 100,
      });
      expect(result).toEqual({ maxLevel: 0 });
    });

    it('inverts the lowest (most privileged) level: platform_admin (5) => 95', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'platform_admin' },
      ]);

      const result = await service.getMaxRoleLevel('user-1', 'user-1');

      expect(result).toEqual({ maxLevel: 95 });
    });

    it('uses the minimum level across multiple roles (owner 10 + teacher 42 => 90)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher' },
        { role: 'owner' },
      ]);

      const result = await service.getMaxRoleLevel('user-1', 'user-1');

      // min(42, 10) = 10 => 100 - 10 = 90
      expect(result).toEqual({ maxLevel: 90 });
    });

    it('returns 0 when all roles are unknown (Infinity level)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'not_a_real_role' },
      ]);

      const result = await service.getMaxRoleLevel('user-1', 'user-1');

      expect(result).toEqual({ maxLevel: 0 });
    });

    it('clamps to 0 for student (level 100 => 100 - 100 = 0)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'student' },
      ]);

      const result = await service.getMaxRoleLevel('user-1', 'user-1');

      expect(result).toEqual({ maxLevel: 0 });
    });

    it('tenant-scopes a lookup of ANOTHER user (no cross-tenant level read)', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);

      const result = await service.getMaxRoleLevel(
        'victim-2',
        'caller-1',
        'tenant-A',
      );

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'victim-2', tenant_id: 'tenant-A' },
        select: { role: true },
        take: 100,
      });
      expect(result).toEqual({ maxLevel: 0 });
    });
  });
});
