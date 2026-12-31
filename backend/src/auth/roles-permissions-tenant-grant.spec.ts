import { RolesPermissionsController } from './roles-permissions.controller';

/**
 * INV-TENANCY-013: a permission check for another user answers only from that
 * user's grants in the caller's tenant. A tenant-A admin must not learn that a
 * tenant-B user holds a global platform_admin row.
 */

type Grant = {
  user_id: string;
  tenant_id: string | null;
  role: string;
  organization_id: string | null;
};

function matchesWhere(g: Grant, where: Record<string, unknown>): boolean {
  if (where.user_id !== undefined && where.user_id !== g.user_id) return false;
  if (Array.isArray(where.OR)) {
    const ok = (where.OR as Array<{ tenant_id: string | null }>).some(
      (c) => c.tenant_id === g.tenant_id,
    );
    if (!ok) return false;
  }
  const role = where.role as { in?: string[] } | undefined;
  if (role?.in && !role.in.includes(g.role)) return false;
  const org = where.organization_id as { in?: string[] } | undefined;
  if (org?.in && !org.in.includes(g.organization_id ?? '')) return false;
  return true;
}

function grantsDb(grants: Grant[]) {
  return {
    user_roles: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const hit = grants.find((g) => matchesWhere(g, where));
          return hit ? { id: `${hit.user_id}:${hit.role}` } : null;
        },
      ),
      findMany: jest.fn(async () => []),
    },
  };
}

const globalPlatformAdminOfB: Grant = {
  user_id: 'platform-b',
  tenant_id: null,
  role: 'platform_admin',
  organization_id: null,
};

describe('RolesPermissionsController.checkPermission cross-tenant disclosure (INV-TENANCY-013)', () => {
  it('a tenant-A admin cannot learn that a tenant-B user holds a global platform_admin row', async () => {
    const prisma = grantsDb([globalPlatformAdminOfB]);
    const ctrl = new RolesPermissionsController(prisma as never);
    const res = await ctrl.checkPermission(
      {
        user: { sub: 'admin-a', tenant_id: 't-A' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { userId: 'platform-b', action: 'read', entityType: 'students' } as never,
    );
    expect(res).toEqual({ allowed: false, reason: 'Permission denied' });
  });

  it('a tenant-A admin cannot learn that a tenant-B user holds a global owner row', async () => {
    const prisma = grantsDb([{ ...globalPlatformAdminOfB, role: 'owner' }]);
    const ctrl = new RolesPermissionsController(prisma as never);
    const res = await ctrl.checkPermission(
      {
        user: { sub: 'admin-a', tenant_id: 't-A' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { userId: 'platform-b', action: 'read', entityType: 'students' } as never,
    );
    expect(res).toEqual({ allowed: false, reason: 'Permission denied' });
  });

  it('a caller checking its own identity still sees its own global grant', async () => {
    const prisma = grantsDb([
      { ...globalPlatformAdminOfB, user_id: 'admin-a', role: 'owner' },
    ]);
    const ctrl = new RolesPermissionsController(prisma as never);
    const res = await ctrl.checkPermission(
      {
        user: { sub: 'admin-a', tenant_id: 't-A' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { userId: 'admin-a', action: 'read', entityType: 'students' } as never,
    );
    expect(res).toEqual({ allowed: true });
  });

  it('a caller asking about itself gets no authority from its own platform label (INV-AUTHZ-350)', async () => {
    const prisma = grantsDb([
      { ...globalPlatformAdminOfB, user_id: 'admin-a' },
    ]);
    const ctrl = new RolesPermissionsController(prisma as never);
    const res = await ctrl.checkPermission(
      {
        user: { sub: 'admin-a', tenant_id: 't-A' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { userId: 'admin-a', action: 'read', entityType: 'students' } as never,
    );
    expect(res).toEqual({ allowed: false, reason: 'Permission denied' });
  });

  it('a tenant-A admin still sees a tenant-A user grant in its own tenant', async () => {
    const prisma = grantsDb([
      {
        user_id: 'teacher-a',
        tenant_id: 't-A',
        role: 'teacher',
        organization_id: null,
      },
    ]);
    const ctrl = new RolesPermissionsController(prisma as never);
    const res = await ctrl.checkPermission(
      {
        user: { sub: 'admin-a', tenant_id: 't-A' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never,
      { userId: 'teacher-a', action: 'read', entityType: 'students' } as never,
    );
    expect(res).toEqual({ allowed: true });
  });
});
