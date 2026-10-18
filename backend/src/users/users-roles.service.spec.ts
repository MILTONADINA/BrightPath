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

      const result = await service.getUserRoles('user-1', 'user-1', 'tenant-1');

      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
        },
        select: { role: true, tenant_id: true },
        distinct: ['role', 'tenant_id'],
      });
      expect(mockPrismaService.hod_assignments.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          end_date: null,
          tenant_id: 'tenant-1',
        },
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

      const result = await service.getUserRoles('user-1', 'user-1', 'tenant-1');

      expect(result).toEqual([]);
    });

    it('sets is_hod true and department_id from an active hod_assignments row', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', tenant_id: 'tenant-1' },
      ]);
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue({
        department_id: 'dept-9',
      });

      const result = await service.getUserRoles('user-1', 'user-1', 'tenant-1');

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

      const result = await service.getUserRoles('user-1', 'user-1', 'tenant-1');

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

      const result = await service.getUserRoles('user-1', 'user-1', 'tenant-1');

      expect(result[0].tenant_id).toBeUndefined();
    });

    it('rejects another user before querying either role or HOD metadata', async () => {
      await expect(
        service.getUserRoles('victim-2', 'caller-1', 'tenant-A'),
      ).rejects.toThrow('limited to your own user');

      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
      expect(
        mockPrismaService.hod_assignments.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('INV-TRUTH-004: returns a distinct role hidden after 100 school bindings', async () => {
      mockPrismaService.user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.distinct
            ? [
                { role: 'teacher', tenant_id: 'tenant-1' },
                { role: 'owner', tenant_id: 'tenant-1' },
              ]
            : Array.from({ length: 100 }, () => ({
                role: 'teacher',
                tenant_id: 'tenant-1',
              })),
        ),
      );
      mockPrismaService.hod_assignments.findFirst.mockResolvedValue(null);

      const result = await service.getUserRoles('user-1', 'user-1', 'tenant-1');

      expect(result.map(({ role }) => role)).toEqual(['teacher', 'owner']);
    });
  });
});
