import { Test, TestingModule } from '@nestjs/testing';
import { RolesPermissionsController } from './roles-permissions.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { CheckRolePermissionDto } from './dto/check-role-permission.dto';

/**
 * Regression coverage for R5-15 / R5-16: POST /auth/roles/permissions/check must
 * evaluate the body-supplied userId ONLY within the caller's tenant. The
 * service-role Prisma client bypasses RLS, so an unscoped user_roles.findMany let
 * a tenant-A admin pass a tenant-B UUID and read that user's cross-tenant
 * privilege profile (allowed:true => platform_admin) as a permission oracle.
 *
 * R4-16 (getIdentityByUsername / getIdentity tenant-scoping) must stay intact.
 */
describe('RolesPermissionsController', () => {
  let controller: RolesPermissionsController;

  const prisma = {
    user_roles: { findMany: jest.fn() },
    profiles: { findFirst: jest.fn() },
  };

  // tenant comes from the signed JWT, never the client body.
  const req = { user: { sub: 'admin-A', tenant_id: 't-A' } } as never;

  const dto = (
    over: Partial<CheckRolePermissionDto> = {},
  ): CheckRolePermissionDto => ({
    userId: 'target-user',
    action: 'read',
    entityType: 'students',
    ...over,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RolesPermissionsController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(RolesPermissionsController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('checkPermission (R5-15 / R5-16)', () => {
    it('scopes the user_roles lookup to the caller tenant + global rows', async () => {
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);

      await controller.checkPermission(req, dto());

      expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(1);
      const where = prisma.user_roles.findMany.mock.calls[0][0].where;
      // Without the tenant_id scope this is a cross-tenant enumeration.
      expect(where).toEqual({
        user_id: 'target-user',
        OR: [{ tenant_id: 't-A' }, { tenant_id: null }],
      });
    });

    it('does NOT leak a cross-tenant platform_admin (target out of tenant => deny)', async () => {
      // A target whose only roles live in another tenant resolves zero rows
      // under the scoped query, so the platform_admin short-circuit is unreachable.
      prisma.user_roles.findMany.mockResolvedValue([]);

      const result = await controller.checkPermission(
        req,
        dto({ userId: 'tenant-B-superadmin' }),
      );

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('still allows platform_admin when it is a tenant-global row in scope', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'platform_admin' },
      ]);

      const result = await controller.checkPermission(req, dto());

      expect(result).toEqual({ allowed: true });
    });

    it('grants per-entity permission for an in-tenant role', async () => {
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);

      const result = await controller.checkPermission(
        req,
        dto({ action: 'read', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: true });
    });

    it('denies an action the in-tenant role does not cover', async () => {
      prisma.user_roles.findMany.mockResolvedValue([{ role: 'parent' }]);

      const result = await controller.checkPermission(
        req,
        dto({ action: 'delete', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('refuses without hitting the DB when the caller has no tenant', async () => {
      const noTenant = { user: { sub: 'admin-A' } } as never;

      const result = await controller.checkPermission(noTenant, dto());

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getIdentityByUsername (R4-16 must stay intact)', () => {
    it('binds the caller tenant_id and 400s on an empty username', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'i-1',
        email: 'jdoe@x.io',
        full_name: 'J Doe',
        tenant_id: 't-A',
      });

      await controller.getIdentityByUsername(req, 'jdoe@x.io');
      const where = prisma.profiles.findFirst.mock.calls[0][0].where;
      expect(where.tenant_id).toBe('t-A');

      await expect(
        controller.getIdentityByUsername(req, '   '),
      ).rejects.toThrow('username is required');
    });
  });

  describe('getIdentity (R4-16 must stay intact)', () => {
    it('scopes the by-id lookup to the caller tenant', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);

      await controller.getIdentity(req, 'some-uuid');
      const where = prisma.profiles.findFirst.mock.calls[0][0].where;
      expect(where).toEqual({ id: 'some-uuid', tenant_id: 't-A' });
    });

    it('returns null without a DB hit when caller has no tenant', async () => {
      const noTenant = { user: { sub: 'admin-A' } } as never;

      const result = await controller.getIdentity(noTenant, 'some-uuid');

      expect(result).toBeNull();
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });
  });
});
