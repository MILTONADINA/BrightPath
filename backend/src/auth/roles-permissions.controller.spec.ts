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
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    profiles: { findFirst: jest.fn() },
  };

  // tenant comes from the signed JWT, never the client body.
  const req = {
    user: { sub: 'admin-A', tenant_id: 't-A' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as never;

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
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'grant-1' });

      await controller.checkPermission(req, dto());

      expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
      const where = prisma.user_roles.findFirst.mock.calls[0][0].where;
      // Without the tenant_id scope this is a cross-tenant enumeration.
      expect(where).toEqual(
        expect.objectContaining({
          user_id: 'target-user',
          OR: [{ tenant_id: 't-A' }, { tenant_id: null }],
          role: { in: expect.arrayContaining(['platform_admin', 'owner']) },
        }),
      );
    });

    it('does NOT leak a cross-tenant platform_admin (target out of tenant => deny)', async () => {
      // A target whose only roles live in another tenant resolves zero rows
      // under the scoped query, so the platform_admin short-circuit is unreachable.
      prisma.user_roles.findFirst.mockResolvedValue(null);

      const result = await controller.checkPermission(
        req,
        dto({ userId: 'tenant-B-superadmin' }),
      );

      expect(result).toEqual({ allowed: false, reason: 'Permission denied' });
    });

    it('restricts a school-scoped evaluator to grants from the same school', async () => {
      prisma.user_roles.findFirst.mockResolvedValue(null);
      const schoolReq = {
        user: { sub: 'admin-A', tenant_id: 't-A' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      } as never;

      await controller.checkPermission(schoolReq, dto());

      expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          user_id: 'target-user',
          organization_id: { in: ['school-A'] },
        }),
        select: { id: true },
      });
    });

    it('still allows platform_admin when it is a tenant-global row in scope', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'global-platform' });

      const result = await controller.checkPermission(req, dto());

      expect(result).toEqual({ allowed: true });
    });

    it('grants per-entity permission for an in-tenant role', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'teacher-grant' });

      const result = await controller.checkPermission(
        req,
        dto({ action: 'read', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: true });
    });

    it('denies an action the in-tenant role does not cover', async () => {
      prisma.user_roles.findFirst.mockResolvedValue(null);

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
      expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
    });

    it('INV-TRUTH-004: finds an authorizing role beyond a 100-row prefix', async () => {
      prisma.user_roles.findMany.mockResolvedValue(
        Array.from({ length: 100 }, () => ({ role: 'parent' })),
      );
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'late-principal' });

      const result = await controller.checkPermission(
        req,
        dto({ action: 'update', entityType: 'students' }),
      );

      expect(result).toEqual({ allowed: true });
      expect(
        prisma.user_roles.findFirst.mock.calls[0][0].where.role.in,
      ).toEqual(expect.arrayContaining(['principal']));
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

    it('cannot resolve a sibling-school identity', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);
      const schoolReq = {
        user: { sub: 'admin-A', tenant_id: 't-A' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      } as never;

      await controller.getIdentity(schoolReq, 'school-B-user');

      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'school-B-user',
          tenant_id: 't-A',
          organization_id: { in: ['school-A'] },
        },
        select: { id: true, email: true, full_name: true, tenant_id: true },
      });
    });

    it('returns null without a DB hit when caller has no tenant', async () => {
      const noTenant = { user: { sub: 'admin-A' } } as never;

      const result = await controller.getIdentity(noTenant, 'some-uuid');

      expect(result).toBeNull();
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });
  });
});
