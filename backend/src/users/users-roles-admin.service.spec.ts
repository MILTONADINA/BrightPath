import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UsersRolesAdminService } from './users-roles-admin.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersRolesAdminService', () => {
  let service: UsersRolesAdminService;

  const mockPrisma = {
    user_roles: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersRolesAdminService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UsersRolesAdminService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('assignRole', () => {
    it('rejects when the caller has no tenant', async () => {
      await expect(
        service.assignRole('user-1', 'teacher', undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an invalid role string', async () => {
      await expect(
        service.assignRole('user-1', 'not-a-real-role', 'tenant-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('creates a tenant-scoped role row when none exists', async () => {
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r1',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'TEACHER', 'tenant-1');
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: { user_id: 'user-1', tenant_id: 'tenant-1', role: 'teacher' },
        select: { id: true, role: true, tenant_id: true },
      });
    });

    it('is idempotent — returns existing row without creating', async () => {
      mockPrisma.user_roles.findFirst.mockResolvedValue({
        id: 'r1',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'teacher', 'tenant-1');
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });
  });

  describe('setRoles', () => {
    it('rejects without a tenant (tenant-scope guard)', async () => {
      await expect(
        service.setRoles('user-1', ['teacher'], undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('adds missing and removes obsolete roles within the tenant', async () => {
      mockPrisma.user_roles.findMany
        .mockResolvedValueOnce([{ role: 'teacher' }, { role: 'hod' }]) // current
        .mockResolvedValueOnce([
          { id: 'r2', role: 'teacher', tenant_id: 'tenant-1' },
          { id: 'r3', role: 'principal', tenant_id: 'tenant-1' },
        ]); // final list
      const tx = {
        user_roles: {
          deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          createMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      mockPrisma.$transaction.mockImplementation(
        async (cb: (t: typeof tx) => unknown) => cb(tx),
      );

      await service.setRoles('user-1', ['teacher', 'principal'], 'tenant-1');

      expect(tx.user_roles.deleteMany).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          role: { in: ['hod'] },
        },
      });
      expect(tx.user_roles.createMany).toHaveBeenCalledWith({
        data: [{ user_id: 'user-1', tenant_id: 'tenant-1', role: 'principal' }],
        skipDuplicates: true,
      });
    });
  });
});
