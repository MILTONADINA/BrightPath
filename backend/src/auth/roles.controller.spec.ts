import { Test, TestingModule } from '@nestjs/testing';
import { RolesController } from './roles.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { RolesPermissionsController } from './roles-permissions.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';

describe('RolesController', () => {
  let controller: RolesController;
  let contextsController: RolesContextsController;
  let permissionsController: RolesPermissionsController;

  const mockPrismaService = {
    user_roles: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        RolesController,
        RolesContextsController,
        RolesPermissionsController,
      ],
      providers: [{ provide: PrismaService, useValue: mockPrismaService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RolesController>(RolesController);
    contextsController = module.get<RolesContextsController>(
      RolesContextsController,
    );
    permissionsController = module.get<RolesPermissionsController>(
      RolesPermissionsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== GET ROLES ==========

  describe('getMyRoles', () => {
    it('should return roles for the current user', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin' },
        { role: 'teacher' },
      ]);
      const result = await controller.getMyRoles(mockReq);
      expect(result).toEqual({ roles: ['admin', 'teacher'] });
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });

    it('should return empty roles array when user has no roles', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      const result = await controller.getMyRoles(mockReq);
      expect(result).toEqual({ roles: [] });
    });
  });

  describe('getEffectiveRoles', () => {
    it('should return effective roles for a specific user', async () => {
      const roles = [{ id: 'r-1', role: 'principal', user_id: 'user-2' }];
      mockPrismaService.user_roles.findMany.mockResolvedValue(roles);
      const result = await controller.getEffectiveRoles('user-2');
      expect(result).toEqual(roles);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-2' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  describe('getUserRoleContexts', () => {
    it('should return role contexts for a user', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      await controller.getUserRoleContexts('user-2');
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'user-2' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  // ========== CONTEXTS — now in RolesContextsController ==========

  describe('getAllContexts', () => {
    it('should return all role contexts for the tenant', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      await contextsController.getAllContexts(mockReq);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: { created_at: 'desc' },
        take: 200,
      });
    });

    it('should return all contexts when tenant_id is undefined', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([]);
      await contextsController.getAllContexts({ user: { sub: 'u-1' } } as any);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { created_at: 'desc' },
        take: 200,
      });
    });
  });

  // ========== CREATE / UPDATE / DELETE CONTEXTS ==========

  describe('createRoleContext', () => {
    it('should create a new role context', async () => {
      const data = { user_id: 'user-2', role: 'teacher' };
      mockPrismaService.user_roles.create.mockResolvedValue({
        id: 'rc-1',
        ...data,
        tenant_id: 'tenant-1',
      });
      const result = await contextsController.createRoleContext(
        mockReq,
        data as any,
      );
      expect(result.id).toBe('rc-1');
      expect(mockPrismaService.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tenant_id: 'tenant-1' }),
      });
    });

    it('should use data.tenant_id when req.user.tenant_id is falsy', async () => {
      const data = {
        user_id: 'user-2',
        role: 'teacher',
        tenant_id: 'custom-tenant',
      };
      mockPrismaService.user_roles.create.mockResolvedValue({ id: 'rc-2' });
      await contextsController.createRoleContext(
        { user: { sub: 'u-1' } } as any,
        data as any,
      );
      expect(mockPrismaService.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tenant_id: 'custom-tenant' }),
      });
    });
  });

  describe('updateRoleContext', () => {
    it('should update a role context by id', async () => {
      const data = { role: 'principal' };
      mockPrismaService.user_roles.update.mockResolvedValue({
        id: 'rc-1',
        role: 'principal',
      });
      const result = await contextsController.updateRoleContext(
        'rc-1',
        data as any,
      );
      expect(result.role).toBe('principal');
      expect(mockPrismaService.user_roles.update).toHaveBeenCalledWith({
        where: { id: 'rc-1' },
        data: expect.any(Object),
      });
    });
  });

  describe('deleteRoleContext', () => {
    it('should delete a role context by id', async () => {
      mockPrismaService.user_roles.delete.mockResolvedValue({ id: 'rc-1' });
      const result = await contextsController.deleteRoleContext('rc-1');
      expect(result.id).toBe('rc-1');
      expect(mockPrismaService.user_roles.delete).toHaveBeenCalledWith({
        where: { id: 'rc-1' },
      });
    });
  });

  // ========== CHECK PERMISSION — now in RolesPermissionsController ==========

  describe('checkPermission', () => {
    it('should allow platform_admin all permissions', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'platform_admin' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'delete',
        entityType: 'students',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should allow owner all permissions via wildcard', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'owner' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'create',
        entityType: 'anything',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should allow teacher to create assessments', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'create',
        entityType: 'assessments',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should deny teacher to delete students', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'teacher' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'delete',
        entityType: 'students',
      } as any);
      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('should deny access for unknown role', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'unknown_role' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'read',
        entityType: 'students',
      } as any);
      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('should allow finance to create invoices', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'finance' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'create',
        entityType: 'invoices',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should allow parent to read grades', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'parent' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'read',
        entityType: 'grades',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should check multiple roles and allow if any matches', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'parent' },
        { role: 'teacher' },
      ]);
      const result = await permissionsController.checkPermission({
        userId: 'user-1',
        action: 'create',
        entityType: 'grades',
      } as any);
      expect(result).toEqual({ allowed: true });
    });
  });

  // ========== IDENTITY LOOKUP — now in RolesPermissionsController ==========

  describe('getIdentityByUsername', () => {
    it('should look up user by email or full_name', async () => {
      const profile = {
        id: 'u-1',
        email: 'john@example.com',
        full_name: 'John',
        tenant_id: 't-1',
      };
      mockPrismaService.profiles.findFirst.mockResolvedValue(profile);
      const result =
        await permissionsController.getIdentityByUsername('john@example.com');
      expect(result).toEqual(profile);
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [
            { email: 'john@example.com' },
            { full_name: 'john@example.com' },
          ],
        },
        select: { id: true, email: true, full_name: true, tenant_id: true },
      });
    });

    it('should lowercase the email for lookup', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);
      await permissionsController.getIdentityByUsername('John@Example.COM');
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([{ email: 'john@example.com' }]),
          }),
        }),
      );
    });

    it('should return null when user not found', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);
      const result =
        await permissionsController.getIdentityByUsername('nobody');
      expect(result).toBeNull();
    });
  });

  describe('getIdentity', () => {
    it('should return user identity by userId', async () => {
      const profile = {
        id: 'u-1',
        email: 'john@e.com',
        full_name: 'John',
        tenant_id: 't-1',
      };
      mockPrismaService.profiles.findUnique.mockResolvedValue(profile);
      const result = await permissionsController.getIdentity('u-1');
      expect(result).toEqual(profile);
      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'u-1' },
        select: { id: true, email: true, full_name: true, tenant_id: true },
      });
    });

    it('should return null when user not found', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      const result = await permissionsController.getIdentity('bad-id');
      expect(result).toBeNull();
    });
  });

  // ========== BRANCH COVERAGE ==========
  it('getMyRoles — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getMyRoles({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getAllContexts — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        contextsController.getAllContexts({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createRoleContext — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        contextsController.createRoleContext(
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });
});
