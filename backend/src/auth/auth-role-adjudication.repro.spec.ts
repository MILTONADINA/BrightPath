import { AuthDevController } from './auth-dev.controller';
import { RolesPermissionsController } from './roles-permissions.controller';

/**
 * Convergence adjudication repro (module auth). The user_roles fake evaluates
 * the where clause it receives (user_id, OR over tenant_id, role.in,
 * organization_id.in), so a predicate that admits a row changes the outcome.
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

describe('adjudication: dev self-assign never writes a tenantless grant (tenant-isolation)', () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    if (original === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original;
  });

  it('a caller without a tenant claim gets no role row written', async () => {
    process.env.NODE_ENV = 'test';
    const prisma = {
      $queryRaw: jest.fn(async () => []),
      $executeRaw: jest.fn(async () => 1),
    };
    const ctrl = new AuthDevController(prisma as never);
    await ctrl
      .devAssignRole({ user: { sub: 'user-1' } } as never, {} as never)
      .catch(() => undefined);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});

describe('adjudication: permission check does not disclose another tenant global grant (tenant-isolation)', () => {
  it('a tenant-A admin cannot learn that a tenant-B user holds a global platform_admin row', async () => {
    const prisma = grantsDb([
      {
        user_id: 'platform-b',
        tenant_id: null,
        role: 'platform_admin',
        organization_id: null,
      },
    ]);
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
});
