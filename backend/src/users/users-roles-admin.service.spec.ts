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

  // R20-05: assertInviterCanGrant resolves the actor's roles via
  // user_roles.findMany. Make the acting user an admin by default so the role
  // ceiling passes for ordinary (admin-or-lower) grants.
  const asActorRoles = (...roles: string[]) =>
    mockPrisma.user_roles.findMany.mockResolvedValueOnce(
      roles.map((role) => ({ role })),
    );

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
        service.assignRole('user-1', 'teacher', undefined, 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an invalid role string', async () => {
      await expect(
        service.assignRole('user-1', 'not-a-real-role', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('creates a tenant-scoped role row when none exists', async () => {
      asActorRoles('admin');
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r1',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'TEACHER', 'tenant-1', 'admin-1');
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: { user_id: 'user-1', tenant_id: 'tenant-1', role: 'teacher' },
        select: { id: true, role: true, tenant_id: true },
      });
    });

    it('is idempotent — returns existing row without creating', async () => {
      asActorRoles('admin');
      mockPrisma.user_roles.findFirst.mockResolvedValue({
        id: 'r1',
        role: 'teacher',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'teacher', 'tenant-1', 'admin-1');
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    // R20-05: vertical privilege escalation guard.
    it('rejects an ADMIN actor granting owner (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        service.assignRole('victim-1', 'owner', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an ADMIN actor granting platform_admin (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        service.assignRole('victim-1', 'platform_admin', 'tenant-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('fails closed when the actor id is missing', async () => {
      await expect(
        service.assignRole('victim-1', 'teacher', 'tenant-1', undefined),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('allows an OWNER actor to grant owner (governance granter)', async () => {
      asActorRoles('owner');
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.user_roles.create.mockResolvedValue({
        id: 'r9',
        role: 'owner',
        tenant_id: 'tenant-1',
      });
      await service.assignRole('user-1', 'owner', 'tenant-1', 'owner-1');
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: { user_id: 'user-1', tenant_id: 'tenant-1', role: 'owner' },
        select: { id: true, role: true, tenant_id: true },
      });
    });
  });

  describe('setRoles', () => {
    it('rejects without a tenant (tenant-scope guard)', async () => {
      await expect(
        service.setRoles('user-1', ['teacher'], undefined, 'admin-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('adds missing and removes obsolete roles within the tenant', async () => {
      // R20-05: granting 'principal' (level 15) requires an actor at least that
      // privileged; 'admin' (35) is correctly rejected by the ceiling, so the
      // actor here is 'owner' (10), who may grant both 'teacher' and 'principal'.
      asActorRoles('owner'); // ceiling resolution for 'teacher'
      asActorRoles('owner'); // ceiling resolution for 'principal'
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

      await service.setRoles(
        'user-1',
        ['teacher', 'principal'],
        'tenant-1',
        'admin-1',
      );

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

    // R20-05: a single over-privileged role in the desired set is rejected
    // before ANY write occurs (fail closed, per element).
    it('rejects an ADMIN actor when the desired set contains owner', async () => {
      asActorRoles('admin'); // ceiling resolution for 'teacher' -> ok
      asActorRoles('admin'); // ceiling resolution for 'owner' -> Forbidden
      await expect(
        service.setRoles(
          'victim-1',
          ['teacher', 'owner'],
          'tenant-1',
          'admin-1',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
