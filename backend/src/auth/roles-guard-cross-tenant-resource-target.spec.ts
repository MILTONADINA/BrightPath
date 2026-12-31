import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { APP_ROLES } from './app-roles';
import { RolesGuard, type RoleScopedRequest } from './roles.guard';
import { MiscAdminController } from '../misc/misc-admin.controller';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from './live-operator.spec-helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';

describe('RolesGuard explicit cross-tenant resource targets', () => {
  // FR-014: the trusted tenant is the live profile tenant of the snapshot; the
  // global platform administrator's profile has none.
  const reads = requestSnapshotReads({ tenantId: null });
  const prisma = {
    ...reads,
    // INV-AUTHZ-350: platform-1 is a live platform operator.
    ...liveOperatorGrantReads('platform-1'),
    profiles: {
      ...reads.profiles,
      findMany: tenantlessProfileReads().findMany,
    },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { ...reads.organizations, findMany: jest.fn() },
    schools: { findMany: jest.fn() },
  };
  const profileIn = (tenantId: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: tenantId,
      organization_id: null,
      status: 'active',
      updated_at: new Date('2026-01-01T00:00:00Z'),
      must_change_password: false,
    });
  /** Role reads stay in the live profile tenant, never the supplied one. */
  const expectRoleReadsOnlyIn = (tenantId: string | null) => {
    for (const [args] of prisma.user_roles.findMany.mock.calls) {
      expect(args.where.tenant_id).toBe(tenantId);
    }
  };
  const guard = new RolesGuard(new Reflector(), prisma as never);

  function contextFor(
    handler: keyof MiscAdminController,
    request: Partial<RoleScopedRequest>,
  ): ExecutionContext {
    const built = {
      user: { sub: 'platform-1' },
      headers: {},
      query: {},
      params: {},
      body: {},
      ...request,
    } as RoleScopedRequest;
    return {
      switchToHttp: () => ({ getRequest: () => built }),
      getHandler: () => MiscAdminController.prototype[handler],
      getClass: () => MiscAdminController,
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    profileIn(null);
    prisma.user_roles.findMany.mockResolvedValue([
      {
        role: APP_ROLES.PLATFORM_ADMIN,
        tenant_id: null,
        organization_id: null,
      },
    ]);
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.organizations.findMany.mockResolvedValue([]);
    prisma.schools.findMany.mockResolvedValue([]);
  });

  it('admits the documented GET target for a NULL-tenant global platform admin', async () => {
    const context = contextFor('listOverrides', {
      query: { tenantId: TENANT_B },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'platform-1', tenant_id: null },
      }),
    );
  });

  it('admits the documented POST body target for the same global authority', async () => {
    const context = contextFor('createOverride', {
      body: { tenant_id: TENANT_B },
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('denies a tenant-scoped platform role targeting a different tenant', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      {
        role: APP_ROLES.PLATFORM_ADMIN,
        tenant_id: TENANT_A,
        organization_id: null,
      },
    ]);
    profileIn(TENANT_A);
    const context = contextFor('createOverride', {
      user: { sub: 'platform-1', tenant_id: TENANT_A },
      body: { tenant_id: TENANT_B },
    });

    // INV-AUTHZ-350: the tenant-filed label is dropped before any target check.
    await expect(guard.canActivate(context)).rejects.toThrow(
      'No roles assigned to this user',
    );
  });

  it('denies a NULL-tenant non-platform role even on a decorated route', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: APP_ROLES.ADMIN, tenant_id: null, organization_id: null },
    ]);

    await expect(
      guard.canActivate(
        contextFor('listOverrides', { query: { tenantId: TENANT_B } }),
      ),
    ).rejects.toThrow('Insufficient permissions');
  });

  it('keeps X-Tenant-ID spoof detection active on a decorated route', async () => {
    const context = contextFor('listOverrides', {
      headers: { 'x-tenant-id': TENANT_B },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      'Tenant context mismatch',
    );
    expectRoleReadsOnlyIn(null);
  });

  it('keeps generic query/body spoof detection active on other admin routes', async () => {
    const context = contextFor('createWhitelist', {
      body: { tenant_id: TENANT_B },
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException('Tenant context mismatch'),
    );
    expectRoleReadsOnlyIn(null);
  });

  it('preserves PATCH and DELETE for the global platform administrator', async () => {
    await expect(
      guard.canActivate(
        contextFor('updateOverride', {
          params: { id: '33333333-3333-4333-8333-333333333333' },
          body: { is_enabled: false },
        }),
      ),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(
        contextFor('removeOverride', {
          params: { id: '33333333-3333-4333-8333-333333333333' },
        }),
      ),
    ).resolves.toBe(true);
  });
});

/**
 * Feature 82 D3 anchor (BP-BLUEPRINT-0418-AC-001, FR-004, US-82.2). Valid TLS,
 * a row policy that would pass and a valid signed URL are presented; the
 * principal holds the route only at another leaf school, so NestJS denies on
 * the explicit tenant/school predicate and the denial reveals nothing about
 * the requested resource.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT domain', () => {
  const LEAF_OWN = '33333333-3333-4333-8333-333333333331';
  const LEAF_OTHER = '33333333-3333-4333-8333-333333333332';
  const RESOURCE = '44444444-4444-4444-8444-444444444444';

  it('BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource', async () => {
    const reads = requestSnapshotReads({ tenantId: TENANT_A });
    const prisma = {
      ...reads,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'admin', tenant_id: TENANT_A, organization_id: LEAF_OWN },
          ]),
        findFirst: jest.fn(),
      },
      organizations: {
        ...reads.organizations,
        findMany: jest.fn().mockResolvedValue([{ id: LEAF_OTHER }]),
      },
      schools: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === 'roles' ? [APP_ROLES.ADMIN] : undefined,
      ),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector, prisma as never);
    const request = {
      secure: true,
      protocol: 'https',
      user: { sub: 'staff-1', tenant_id: TENANT_A },
      headers: {
        'x-forwarded-proto': 'https',
        'x-rls-policy': 'tenant_iso:pass',
      },
      params: { id: RESOURCE },
      query: {
        organization_id: LEAF_OTHER,
        token: 'signed-url-token',
        expires: '9999999999',
      },
      body: {},
    } as unknown as RoleScopedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    const denial = await guard.canActivate(context).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(denial).toBeInstanceOf(NotFoundException);
    expect(
      JSON.stringify((denial as NotFoundException).getResponse()),
    ).not.toContain(RESOURCE);
    // The school predicate is explicit and tenant-bound (service_role bypasses RLS).
    expect(prisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [LEAF_OTHER] }, tenant_id: TENANT_A },
      }),
    );

    // A different tenant claim with the same valid transport is refused: the
    // FR-014 snapshot reads roles only in the live profile tenant, and the
    // tenant mismatch denies on its own boundary.
    prisma.user_roles.findMany.mockClear();
    const spoof = {
      ...request,
      query: { tenant_id: TENANT_B },
    } as unknown as RoleScopedRequest;
    await expect(
      guard.canActivate({
        ...context,
        switchToHttp: () => ({ getRequest: () => spoof }),
      } as unknown as ExecutionContext),
    ).rejects.toThrow('Tenant context mismatch');
    for (const [args] of prisma.user_roles.findMany.mock.calls) {
      expect(args.where).toEqual({ user_id: 'staff-1', tenant_id: TENANT_A });
    }
  });
});
