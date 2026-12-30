import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RolesController } from './roles.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { RolesPermissionsController } from './roles-permissions.controller';
import { PrismaService } from '../prisma/prisma.service';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { ROLE_CONTEXT_RESPONSE_SELECT } from './role-context-response.mapper';
import {
  expectRefusal,
  fixture,
  mocksCalledDuring,
} from './refusal-proof.spec-helper';

describe('RolesController', () => {
  let controller: RolesController;
  let contextsController: RolesContextsController;
  let permissionsController: RolesPermissionsController;

  const mockPrismaService = {
    user_roles: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      // R30-04: deleteRoleContext resolves the target row's role via findFirst
      // before the revoke-ceiling check.
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { target_is_owner: false, owner_would_remain: true },
      ]),
    $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
      callback(mockPrismaService),
    ),
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;

  // R20-05: createRoleContext/updateRoleContext now enforce the role ceiling via
  // assertInviterCanGrant, which resolves the ACTING user's roles from
  // user_roles.findMany before any write. Seed that lookup so the acting user
  // (sub: 'user-1') is treated as the given role for the next ceiling check.
  const asActorRoles = (...roles: string[]) =>
    mockPrismaService.user_roles.findMany.mockResolvedValueOnce(
      roles.map((role) => ({ role, organization_id: null })),
    );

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
    mockPrismaService.profiles.findFirst.mockResolvedValue({ id: 'user-2' });
    mockPrismaService.user_roles.findFirst.mockReset();
    mockPrismaService.user_roles.findFirst.mockResolvedValue({
      role: 'teacher',
      organization_id: null,
    });
    mockPrismaService.user_roles.findMany.mockReset();
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'owner', organization_id: null },
    ]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== GET ROLES ==========
  // F-017 dedup: getMyRoles (GET /auth/roles) was removed — the canonical
  // handler is AuthController.getCurrentUserRoles (tenant-scoped, no role gate).

  describe('getEffectiveRoles', () => {
    it('returns effective roles scoped to the caller tenant', async () => {
      // FR-006: the full ROLE_CONTEXT_RESPONSE_SELECT row, projected by name.
      const roles = [
        {
          id: 'r-1',
          user_id: 'user-2',
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
          role: 'principal',
          department: null,
          title: null,
          created_at: null,
          updated_at: null,
        },
      ];
      mockPrismaService.user_roles.findMany
        .mockResolvedValueOnce([
          { role: 'principal', organization_id: 'school-a' },
        ])
        .mockResolvedValueOnce(roles);
      const result = await controller.getEffectiveRoles(mockReq, 'user-2');
      expect(result).toEqual(roles);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenLastCalledWith({
        where: {
          user_id: 'user-2',
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-a'] },
        },
        orderBy: { created_at: 'desc' },
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('fails closed (no cross-tenant query) when caller has no tenant', async () => {
      const result = await controller.getEffectiveRoles(
        { user: { sub: 'u-1' } } as any,
        'user-2',
      );
      expect(result).toEqual([]);
      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getUserRoleContexts', () => {
    it('returns role contexts scoped to the caller tenant', async () => {
      mockPrismaService.user_roles.findMany
        .mockResolvedValueOnce([{ role: 'admin', organization_id: null }])
        .mockResolvedValueOnce([]);
      await controller.getUserRoleContexts(mockReq, 'user-2');
      expect(mockPrismaService.user_roles.findMany).toHaveBeenLastCalledWith({
        where: { user_id: 'user-2', tenant_id: 'tenant-1' },
        orderBy: { created_at: 'desc' },
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('fails closed when caller has no tenant', async () => {
      const result = await controller.getUserRoleContexts(
        { user: { sub: 'u-1' } } as any,
        'user-2',
      );
      expect(result).toEqual([]);
      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  // ========== CONTEXTS — now in RolesContextsController ==========

  describe('getAllContexts', () => {
    it('should return all role contexts for the tenant', async () => {
      // A tenant-wide caller (organization_id IS NULL — every legacy role row
      // and every single-school tenant) still lists the whole tenant.
      mockPrismaService.user_roles.findMany.mockImplementation((args: any) =>
        Promise.resolve(
          args?.where?.user_id === 'user-1'
            ? [{ role: 'admin', organization_id: null }]
            : [],
        ),
      );
      await contextsController.getAllContexts(mockReq);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 51,
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    // INV-TENANCY-002: a tenant-only predicate behind an @Roles(ADMIN) gate
    // handed every school's staff-to-role map — and the ids the PATCH/DELETE
    // routes accept — to an admin whose own role row names ONE school.
    it('narrows the listing to the schools a school-scoped admin holds', async () => {
      mockPrismaService.user_roles.findMany.mockImplementation((args: any) =>
        Promise.resolve(
          args?.where?.user_id === 'user-1'
            ? [{ role: 'admin', organization_id: 'school-a' }]
            : [],
        ),
      );
      await contextsController.getAllContexts(mockReq);
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-a'] },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 51,
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('fails closed (does NOT list all tenants) when caller has no tenant', async () => {
      await expect(
        contextsController.getAllContexts({ user: { sub: 'u-1' } } as any),
      ).rejects.toThrow('No tenant context');
      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  // ========== CREATE / UPDATE / DELETE CONTEXTS ==========

  describe('createRoleContext', () => {
    it('should create a new role context', async () => {
      asActorRoles('admin');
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
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('rejects a target with no profile in the caller tenant', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);

      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'orphan-user',
          role: 'teacher',
        } as any),
      ).rejects.toThrow('User not found in tenant');

      expect(mockPrismaService.user_roles.findMany).not.toHaveBeenCalled();
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    it('IGNORES a body-supplied tenant_id (no spoof) — uses the JWT tenant', async () => {
      asActorRoles('admin');
      const data = {
        user_id: 'user-2',
        role: 'teacher',
        tenant_id: 'custom-tenant',
      };
      mockPrismaService.user_roles.create.mockResolvedValue({ id: 'rc-2' });
      await contextsController.createRoleContext(mockReq, data as any);
      expect(mockPrismaService.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('throws Forbidden when caller has no tenant (no fallback to body)', async () => {
      await expect(
        contextsController.createRoleContext(
          { user: { sub: 'u-1' } } as any,
          { user_id: 'u', role: 'teacher', tenant_id: 'x' } as any,
        ),
      ).rejects.toThrow('No tenant context');
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    // R7-22 + R20-05: an arbitrary role string must be rejected before the write
    // (the DTO only checks @IsString/@MaxLength, so the controller is the gate).
    // The ceiling guard subsumes the catalogue check (throws "Unknown role").
    it('rejects an invalid role string on create (no write)', async () => {
      asActorRoles('admin');
      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'user-2',
          role: 'not-a-real-role',
        } as any),
      ).rejects.toThrow('Unknown role: not-a-real-role');
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    it('canonicalises a valid role on create (uppercase/alias → canonical)', async () => {
      asActorRoles('admin');
      mockPrismaService.user_roles.create.mockResolvedValue({ id: 'rc-3' });
      await contextsController.createRoleContext(mockReq, {
        user_id: 'user-2',
        role: 'TEACHER',
      } as any);
      expect(mockPrismaService.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          role: 'teacher',
          tenant_id: 'tenant-1',
        }),
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    // R20-05: vertical privilege escalation guard on the direct write path.
    it('rejects an ADMIN actor minting an owner context (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'victim',
          role: 'owner',
        } as any),
      ).rejects.toThrow(
        'Only a platform admin or owner may grant a platform or governance role',
      );
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an ADMIN actor minting a platform_admin context (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'victim',
          role: 'platform_admin',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    it('fails closed when the acting user has no recognised role', async () => {
      asActorRoles(); // acting user has zero roles
      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'victim',
          role: 'teacher',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    // SEC-F5-REV: /roles/contexts is @Roles(ADMIN). A PLATFORM_ADMIN-only row
    // cannot pass RolesGuard there, so it must not donate ceiling or scope.
    it('SEC-F5-REV a PLATFORM_ADMIN-only row does not authorize minting a platform_admin context', async () => {
      asActorRoles('platform_admin');
      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'user-2',
          role: 'platform_admin',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an OWNER actor minting a platform_admin context', async () => {
      asActorRoles('owner');

      await expect(
        contextsController.createRoleContext(mockReq, {
          user_id: 'user-2',
          role: 'platform_admin',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(mockPrismaService.user_roles.create).not.toHaveBeenCalled();
    });
  });

  describe('updateRoleContext', () => {
    it('updates only within the caller tenant (updateMany scoped) + returns the row', async () => {
      asActorRoles('admin'); // admin may grant teacher (SEC-F5-REV: ADMIN rows only)
      mockPrismaService.user_roles.updateMany.mockResolvedValue({ count: 1 });
      // FR-003 (feature 36): the holder of the row is read in the same tx and
      // its authority generation is bumped with the role change.
      mockPrismaService.user_roles.findFirst
        .mockResolvedValueOnce({ role: 'teacher', organization_id: null })
        .mockResolvedValueOnce({ user_id: 'user-2' })
        .mockResolvedValueOnce({ id: 'rc-1', role: 'teacher' });
      const ownerRows = [{ target_is_owner: false, owner_would_remain: true }];
      mockPrismaService.$queryRaw.mockImplementation(
        async (sql: { strings?: readonly string[] }) =>
          (sql?.strings ?? []).join('').includes('authority_generations')
            ? [{ generation: 2n }]
            : ownerRows,
      );
      try {
        const result = await contextsController.updateRoleContext(
          mockReq,
          'rc-1',
          { role: 'teacher' } as any,
        );
        expect(result?.role).toBe('teacher');
      } finally {
        mockPrismaService.$queryRaw.mockReset().mockResolvedValue(ownerRows);
      }
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            action: 'AUTHORITY_GENERATION_BUMP',
            resource_id: 'user-2',
          }),
        }),
      );
      expect(mockPrismaService.user_roles.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'rc-1',
          tenant_id: 'tenant-1',
          role: 'teacher',
          organization_id: null,
        },
        data: { role: 'teacher' },
      });
    });

    it('404s a cross-tenant id (count 0)', async () => {
      asActorRoles('admin');
      mockPrismaService.user_roles.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        contextsController.updateRoleContext(mockReq, 'rc-x', {
          role: 'teacher',
        } as any),
      ).rejects.toThrow('Role context not found');
    });

    // R7-22 + R20-05: a bogus/non-canonical role string must be rejected before
    // any write; the ceiling guard subsumes the catalogue check ("Unknown role").
    it('rejects an update with an invalid role string (no write)', async () => {
      asActorRoles('admin');
      await expect(
        contextsController.updateRoleContext(mockReq, 'rc-1', {
          role: 'super-hacker',
        } as any),
      ).rejects.toThrow('Unknown role: super-hacker');
      expect(mockPrismaService.user_roles.updateMany).not.toHaveBeenCalled();
    });

    it('canonicalises a valid role on update (e.g. school_admin → admin)', async () => {
      asActorRoles('admin');
      mockPrismaService.user_roles.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.user_roles.findUnique.mockResolvedValue({ id: 'rc-1' });
      await contextsController.updateRoleContext(mockReq, 'rc-1', {
        role: 'school_admin',
        title: 'Head',
      } as any);
      expect(mockPrismaService.user_roles.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'rc-1',
          tenant_id: 'tenant-1',
          role: 'teacher',
          organization_id: null,
        },
        data: { role: 'admin', title: 'Head' },
      });
    });

    it('passes through an update with no role field (title only)', async () => {
      asActorRoles('admin');
      mockPrismaService.user_roles.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.user_roles.findUnique.mockResolvedValue({ id: 'rc-1' });
      await contextsController.updateRoleContext(mockReq, 'rc-1', {
        title: 'Bursar',
      } as any);
      expect(mockPrismaService.user_roles.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'rc-1',
          tenant_id: 'tenant-1',
          role: 'teacher',
          organization_id: null,
        },
        data: { title: 'Bursar' },
      });
    });

    // R20-05: an ADMIN actor may not re-point a role context at owner.
    it('rejects an ADMIN actor updating a context to owner (role ceiling)', async () => {
      asActorRoles('admin');
      await expect(
        contextsController.updateRoleContext(mockReq, 'rc-1', {
          role: 'owner',
        } as any),
      ).rejects.toThrow(
        'Only a platform admin or owner may grant a platform or governance role',
      );
      expect(mockPrismaService.user_roles.updateMany).not.toHaveBeenCalled();
    });

    // SEC-F5-REV: an OWNER row no longer donates ceiling on this @Roles(ADMIN)
    // route, so an owner context cannot be demoted here at all (the final-owner
    // continuity rule itself is covered by tenant-owner-continuity.guard.spec).
    it('SEC-F5-REV an OWNER row does not authorize demoting an owner context', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'owner',
      });
      asActorRoles('owner');

      await expect(
        contextsController.updateRoleContext(mockReq, 'sole-owner-role', {
          role: 'teacher',
        } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.user_roles.updateMany).not.toHaveBeenCalled();
    });

    it.each(['owner', 'platform_admin'])(
      'rejects an ADMIN demoting an existing %s context to teacher',
      async (currentRole) => {
        mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
          role: currentRole,
        });
        asActorRoles('admin');

        await expect(
          contextsController.updateRoleContext(mockReq, 'rc-privileged', {
            role: 'teacher',
          } as any),
        ).rejects.toBeInstanceOf(ForbiddenException);

        expect(mockPrismaService.user_roles.updateMany).not.toHaveBeenCalled();
      },
    );
  });

  describe('deleteRoleContext', () => {
    it('deletes only within the caller tenant (deleteMany scoped)', async () => {
      // R30-04: the revoke path first resolves the target row's role then
      // ceiling-checks the actor. An admin removing a teacher row is allowed.
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'teacher',
        organization_id: 'school-a',
      });
      asActorRoles('admin'); // revoke ceiling for 'teacher' -> ok
      mockPrismaService.user_roles.deleteMany.mockResolvedValue({ count: 1 });
      const result = await contextsController.deleteRoleContext(
        mockReq,
        'rc-1',
      );
      expect(result).toEqual({ success: true });
      expect(mockPrismaService.user_roles.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 'rc-1',
          tenant_id: 'tenant-1',
          role: 'teacher',
          organization_id: 'school-a',
        },
      });
    });

    it('404s a cross-tenant id (target row not found in tenant)', async () => {
      // The fail-closed resolve returns null for a row outside the caller tenant.
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce(null);
      await expect(
        contextsController.deleteRoleContext(mockReq, 'rc-x'),
      ).rejects.toThrow('Role context not found');
      expect(mockPrismaService.user_roles.deleteMany).not.toHaveBeenCalled();
    });

    // R30-04: revoke is ceiling-bound. An ADMIN may not delete an OWNER's role
    // row — without this an admin could strip the incumbent owner and lock them
    // out via DELETE /auth/roles/contexts/:id. Fail closed: NO delete occurs.
    it('rejects an ADMIN deleting an owner role row (revoke ceiling)', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'owner',
        organization_id: null,
      });
      asActorRoles('admin'); // revoke ceiling for 'owner' -> Forbidden
      await expect(
        contextsController.deleteRoleContext(mockReq, 'rc-owner'),
      ).rejects.toThrow(
        'Only a platform admin or owner may grant a platform or governance role',
      );
      expect(mockPrismaService.user_roles.deleteMany).not.toHaveBeenCalled();
    });

    // SEC-F5-REV: /roles/contexts is @Roles(ADMIN); an OWNER row does not
    // donate revoke ceiling there (governance rows are managed elsewhere).
    it('SEC-F5-REV an OWNER row does not authorize deleting an owner role row', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'owner',
        organization_id: null,
      });
      asActorRoles('admin', 'owner');
      await expect(
        contextsController.deleteRoleContext(mockReq, 'rc-owner'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.user_roles.deleteMany).not.toHaveBeenCalled();
    });

    it('SEC-F5-REV an ADMIN still deletes a teacher role row', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'teacher',
        organization_id: null,
      });
      asActorRoles('admin');
      mockPrismaService.user_roles.deleteMany.mockResolvedValue({ count: 1 });
      await expect(
        contextsController.deleteRoleContext(mockReq, 'rc-teacher'),
      ).resolves.toEqual({ success: true });
    });

    it('SEC-F5-REV an ADMIN cannot delete a sole owner role row', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'owner',
        organization_id: null,
      });
      asActorRoles('admin');

      await expect(
        contextsController.deleteRoleContext(mockReq, 'sole-owner-role'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.user_roles.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects an OWNER deleting a platform_admin role row', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValueOnce({
        role: 'platform_admin',
        organization_id: null,
      });
      asActorRoles('owner');

      await expect(
        contextsController.deleteRoleContext(mockReq, 'rc-pa'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(mockPrismaService.user_roles.deleteMany).not.toHaveBeenCalled();
    });
  });

  // ========== CHECK PERMISSION — now in RolesPermissionsController ==========

  describe('checkPermission', () => {
    it('should give a platform_admin label no permission inside a tenant', async () => {
      // INV-AUTHZ-350: the target holds only the platform label.
      mockPrismaService.user_roles.findFirst.mockImplementationOnce(
        ({ where }: { where: { role: { in: string[] } } }) =>
          Promise.resolve(
            where.role.in.includes('platform_admin')
              ? { id: 'platform-grant' }
              : null,
          ),
      );
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'delete',
        entityType: 'students',
      } as any);
      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
      // R5-15/R5-16: the target lookup MUST be scoped to the caller's tenant
      // (or tenant-global), never an unscoped cross-tenant permission oracle.
      expect(mockPrismaService.user_roles.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'user-1',
          OR: [{ tenant_id: 'tenant-1' }, { tenant_id: null }],
          role: { in: ['owner'] },
        },
        select: { id: true },
      });
    });

    it('returns Permission denied (fail closed) when the caller has no tenant', async () => {
      // No tenant context -> cannot scope the lookup -> deny without querying.
      const result = await permissionsController.checkPermission(
        { user: { sub: 'user-1' } } as any,
        { userId: 'user-1', action: 'read', entityType: 'students' } as any,
      );
      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
      expect(mockPrismaService.user_roles.findFirst).not.toHaveBeenCalled();
    });

    it('should allow owner all permissions via wildcard', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        id: 'owner-grant',
      });
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'create',
        entityType: 'anything',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should allow teacher to create assessments', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        id: 'teacher-grant',
      });
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'create',
        entityType: 'assessments',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should deny teacher to delete students', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue(null);
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'delete',
        entityType: 'students',
      } as any);
      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('should deny access for unknown role', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue(null);
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'read',
        entityType: 'students',
      } as any);
      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('should allow finance to create invoices', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        id: 'finance-grant',
      });
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'create',
        entityType: 'invoices',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should allow parent to read grades', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        id: 'parent-grant',
      });
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'read',
        entityType: 'grades',
      } as any);
      expect(result).toEqual({ allowed: true });
    });

    it('should check multiple roles and allow if any matches', async () => {
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        id: 'teacher-grant',
      });
      const result = await permissionsController.checkPermission(mockReq, {
        userId: 'user-1',
        action: 'create',
        entityType: 'grades',
      } as any);
      expect(result).toEqual({ allowed: true });
    });
  });

  // ========== IDENTITY LOOKUP — now in RolesPermissionsController ==========

  describe('getIdentityByUsername', () => {
    it('scopes the lookup to the caller tenant (R4-16, no cross-tenant leak)', async () => {
      const profile = {
        id: 'u-1',
        email: 'john@example.com',
        full_name: 'John',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.profiles.findFirst.mockResolvedValue(profile);
      const result = await permissionsController.getIdentityByUsername(
        mockReq,
        'john@example.com',
      );
      expect(result).toEqual(profile);
      // The where MUST carry the caller's tenant_id alongside the OR clause —
      // without it an admin of tenant A could read any user in any tenant.
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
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
      await permissionsController.getIdentityByUsername(
        mockReq,
        'John@Example.COM',
      );
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            OR: expect.arrayContaining([{ email: 'john@example.com' }]),
          }),
        }),
      );
    });

    it('throws 400 (not a 500) when username is omitted (R4-16)', async () => {
      await expect(
        permissionsController.getIdentityByUsername(
          mockReq,
          undefined as never,
        ),
      ).rejects.toMatchObject({ status: 400 });
      expect(mockPrismaService.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('returns null without querying when the caller has no tenant', async () => {
      const noTenant = { user: { sub: 'u-1' } } as never;
      const result = await permissionsController.getIdentityByUsername(
        noTenant,
        'john',
      );
      expect(result).toBeNull();
      expect(mockPrismaService.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('should return null when user not found', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);
      const result = await permissionsController.getIdentityByUsername(
        mockReq,
        'nobody',
      );
      expect(result).toBeNull();
    });
  });

  describe('getIdentity', () => {
    it('scopes the by-id lookup to the caller tenant (R4-16)', async () => {
      const profile = {
        id: 'u-1',
        email: 'john@e.com',
        full_name: 'John',
        tenant_id: 'tenant-1',
      };
      mockPrismaService.profiles.findFirst.mockResolvedValue(profile);
      const result = await permissionsController.getIdentity(mockReq, 'u-1');
      expect(result).toEqual(profile);
      expect(mockPrismaService.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'u-1', tenant_id: 'tenant-1' },
        select: { id: true, email: true, full_name: true, tenant_id: true },
      });
    });

    it('returns null without querying when the caller has no tenant', async () => {
      const noTenant = { user: { sub: 'u-1' } } as never;
      const result = await permissionsController.getIdentity(noTenant, 'u-1');
      expect(result).toBeNull();
      expect(mockPrismaService.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('should return null when user not found (cross-tenant id 404s)', async () => {
      mockPrismaService.profiles.findFirst.mockResolvedValue(null);
      const result = await permissionsController.getIdentity(mockReq, 'bad-id');
      expect(result).toBeNull();
    });
  });

  // ========== BRANCH COVERAGE ==========
  // F-017 dedup: getMyRoles (GET /auth/roles) was removed from RolesController
  // (the canonical handler is AuthController.getCurrentUserRoles). This probe
  // now exercises the falsy-tenant branch on a surviving handler instead.
  it('getEffectiveRoles — falsy tenant/sub', async () => {
    // A tenantless caller fails closed: an empty answer, no role read at all
    // (a NULL tenant predicate must never match every tenant's rows).
    const roleReads = await mocksCalledDuring(
      { mockPrismaService },
      async () => {
        await expect(
          controller.getEffectiveRoles(
            fixture({ user: { sub: '', tenant_id: '' } }),
            'user-2',
          ),
        ).resolves.toEqual([]);
      },
    );
    expect(roleReads).toBe(0);
  });

  it('getAllContexts — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockPrismaService, mockReq },
      () =>
        contextsController.getAllContexts(
          fixture({
            user: { sub: '', tenant_id: '' },
          }),
        ),
      ForbiddenException,
      'No tenant context',
    );
  });

  it('createRoleContext — falsy tenant/sub', async () => {
    await expectRefusal(
      { mockPrismaService, mockReq },
      () =>
        contextsController.createRoleContext(
          fixture({ user: { sub: '', tenant_id: '' } }),
          fixture({}),
        ),
      ForbiddenException,
      'No tenant context',
    );
  });
});

/**
 * BPB-SECURITY-PRINCIPAL-THREAT D4 surface (US-82.2, BP-BLUEPRINT-0418-AC-001).
 * Transport and data-plane trust signals (a valid TLS hop, a row policy that
 * would pass, a valid signed URL) reach the roles surface, but the current
 * principal holds no grant on the named school. Each application boundary
 * denies on its own explicit predicate: RolesGuard from the per-request
 * authorization snapshot, the handler from its tenant + school predicate. The
 * denial carries opaque ids only.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT surface', () => {
  const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const PRINCIPAL_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const TARGET_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  const trustSignalHeaders = {
    'x-forwarded-proto': 'https',
    'x-ssl-client-verify': 'SUCCESS',
    'x-signed-url-valid': 'true',
    'x-rls-would-pass': 'true',
  };

  it('BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource', async () => {
    // Boundary 1 (CLIENT_TO_NESTJS): RolesGuard decides from the snapshot.
    const reads = requestSnapshotReads();
    const prisma = {
      ...reads,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'admin', tenant_id: 'tenant-1', organization_id: SCHOOL_A },
          ]),
        findFirst: jest.fn(),
      },
      organizations: {
        ...reads.organizations,
        findMany: jest.fn().mockResolvedValue([{ id: SCHOOL_B }]),
      },
      schools: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === 'roles' ? ['admin'] : undefined,
      ),
    };
    const guard = new RolesGuard(reflector as never, prisma as never);
    const warn = jest
      .spyOn(
        (guard as unknown as { logger: { warn: jest.Mock } }).logger,
        'warn',
      )
      .mockImplementation(() => undefined);
    const request: Record<string, unknown> = {
      user: { sub: PRINCIPAL_ID, tenant_id: 'tenant-1' },
      headers: { ...trustSignalHeaders },
      params: {},
      query: { organization_id: SCHOOL_B, signature: 'valid-signed-url' },
      body: {},
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    };

    const denial = await guard
      .canActivate(context as never)
      .then(() => null)
      .catch((error: unknown) => error);
    expect(denial).toBeInstanceOf(NotFoundException);
    const message = (denial as Error).message;
    expect(message).not.toContain(SCHOOL_B);
    expect(message).not.toContain(PRINCIPAL_ID);
    // The named school was resolved under the explicit tenant predicate.
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [SCHOOL_B] }, tenant_id: 'tenant-1' },
      }),
    );
    // The snapshot holds only the school-A leaf grant; no trust signal or
    // header became a grant.
    const snapshot = (request as { authorizationSnapshot?: any })
      .authorizationSnapshot;
    expect(snapshot.authority.grants).toEqual([
      expect.objectContaining({ scope: 'SCHOOL', organizationId: SCHOOL_A }),
    ]);
    // The denial is logged with opaque references only.
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = String(warn.mock.calls[0][0]);
    expect(logged).not.toContain(SCHOOL_B);
    expect(logged).not.toContain(SCHOOL_A);
    expect(logged).not.toContain(PRINCIPAL_ID);

    // Boundary 2 (NESTJS_TO_DATA_PLANE): the handler called directly applies
    // its own tenant + school predicate. A row policy that "would pass" is not
    // consulted: the service-role read is bound to school A and returns no row.
    const handlerPrisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([{ role: 'admin', organization_id: SCHOOL_A }])
          .mockResolvedValueOnce([]),
      },
    };
    const handler = new RolesController(handlerPrisma as never);
    await expect(
      handler.getEffectiveRoles(
        {
          user: { sub: PRINCIPAL_ID, tenant_id: 'tenant-1' },
          headers: { ...trustSignalHeaders },
        } as never,
        TARGET_ID,
      ),
    ).resolves.toEqual([]);
    expect(handlerPrisma.user_roles.findMany).toHaveBeenLastCalledWith({
      where: {
        user_id: TARGET_ID,
        tenant_id: 'tenant-1',
        organization_id: { in: [SCHOOL_A] },
      },
      // FR-006: the explicit response projection.
      select: ROLE_CONTEXT_RESPONSE_SELECT,
      orderBy: { created_at: 'desc' },
    });
    warn.mockRestore();
  });
});
