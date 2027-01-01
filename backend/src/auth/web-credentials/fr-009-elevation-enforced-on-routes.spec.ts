/**
 * Feature 42 FR-009 (BP-SESSION-ELEVATE-001): purpose-bound elevation is
 * ENFORCED on the operations it protects. On the BFF_SESSION channel the
 * role-grant routes (RecentReauthGuard) and the tenant-lifecycle routes
 * (global PurposeElevationGuard) require a live elevation for their mapped
 * purpose; the purpose-free reauth proof is never a fallback; an unmapped
 * step-up route is denied; the native Bearer path is unchanged.
 */
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { RolesContextsController } from '../roles-contexts.controller';
import { UserRolesController } from '../../users/user-roles.controller';
import { UsersDeprovisionController } from '../../users/users-deprovision.controller';
import { PlatformTenantsController } from '../../platform/platform-tenants.controller';
import {
  ELEVATION_PURPOSE_ROUTES,
  elevationPurposeFor,
} from './elevation-purpose-routes';
import { PurposeElevationGuard } from './purpose-elevation.guard';
import { PurposeElevationVerifier } from './purpose-elevation.helper';
import { SessionElevationStore } from './session-elevation.store';
import {
  ELEVATION_WINDOW_MS,
  elevationWindowMs,
  PLATFORM_ELEVATION_PURPOSES,
  type ElevationPurpose,
} from './session-elevation.policy';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
const mockProofLookup = jest.fn(async () => ({ id: 'purpose-free-proof' }));
jest.mock('../session-reauth-proof.helper', () => ({
  REAUTH_FRESHNESS_WINDOW_MS: 300000,
  findRecentSessionReauthProof: (...args: unknown[]) =>
    mockProofLookup(...(args as [])),
}));

const T0 = Date.UTC(2026, 10, 12, 9, 0, 0);
const SCOPE = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 3,
};

function elevationRows() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([k, v]) => row[k] === v);
  const session_elevations = {
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of rows)
          if (matches(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        return { count };
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      rows.push({ revoked_at: null, ...data });
      return data;
    }),
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        [...rows].reverse().find((row) => matches(row, where)) ?? null,
    ),
  };
  const tx = { session_elevations };
  return {
    ...tx,
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
}

function runtime(now: number, tenantId: string | null = 't1') {
  const prisma = elevationRows();
  const store = new SessionElevationStore(prisma as never);
  const runtimeSlice = {
    context: {
      policy: { sessionHandle: () => 'handle-1' },
      store: {
        load: async () => ({
          binding: {
            userId: 'u1',
            tenantId,
            sessionId: 's1',
            generation: SCOPE.sessionGeneration,
          },
        }),
      },
      crypto: { digestHandle: () => 'digest-1' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: {
        active: async () => [{ providerFactorId: 'f1', factorVersion: 1 }],
      } as never,
      elevations: store,
      platformOperator: async () => true,
      now: () => now,
    }),
  };
  const grant = (purpose: ElevationPurpose) =>
    store.grant(
      { ...SCOPE, tenantId },
      purpose,
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0,
    );
  return { runtimeSlice: runtimeSlice as never, grant, store };
}

function http(
  controller: { name: string },
  handler: string,
  request: Record<string, unknown>,
) {
  return {
    getType: () => 'http',
    getClass: () => controller,
    getHandler: () => ({ name: handler }),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const bffRequest = () => ({
  __bff: true,
  user: {
    userId: 'u1',
    tenant_id: 't1',
    role: 'school_admin',
    sub: 'u1',
    sessionId: 's1',
  },
});
const bffPlatformRequest = () => ({
  __bff: true,
  user: {
    userId: 'u1',
    tenant_id: null,
    role: 'platform_operator',
    sub: 'u1',
    sessionId: 's1',
  },
});
const bearerRequest = () => ({
  user: { sub: 'u1', tenant_id: 't1', sessionId: 's1' },
});

async function codeOf(p: Promise<unknown>) {
  try {
    await p;
    return 'ALLOWED';
  } catch (error) {
    return (error as { code?: string }).code ?? (error as Error).name;
  }
}

describe('FR-009 purpose-bound elevation is enforced on role-grant and tenant-lifecycle routes', () => {
  beforeEach(() => mockProofLookup.mockClear());

  it('maps every RecentReauthGuard handler of the role-grant controllers to a purpose', () => {
    for (const controller of [
      UserRolesController,
      RolesContextsController,
      UsersDeprovisionController,
    ]) {
      const proto = controller.prototype as unknown as Record<string, unknown>;
      expect(Object.getOwnPropertyNames(proto).length).toBeGreaterThan(0);
      for (const name of Object.getOwnPropertyNames(proto)) {
        if (name === 'constructor') continue;
        const guards: unknown[] =
          Reflect.getMetadata(GUARDS_METADATA, proto[name] as object) ?? [];
        if (guards.includes(RecentReauthGuard))
          expect(elevationPurposeFor(controller.name, name)).toBe('ROLE_GRANT');
      }
    }
  });

  it('maps tenant create, PATCH (status change) and delete to the platform-scope PLATFORM_TENANT_LIFECYCLE (feature 36: operator control plane) on existing handlers', () => {
    const proto = PlatformTenantsController.prototype as unknown as Record<
      string,
      unknown
    >;
    expect(
      Object.keys(ELEVATION_PURPOSE_ROUTES.PlatformTenantsController).length,
    ).toBeGreaterThan(0);
    for (const handler of Object.keys(
      ELEVATION_PURPOSE_ROUTES.PlatformTenantsController,
    )) {
      expect(typeof proto[handler]).toBe('function');
      expect(elevationPurposeFor('PlatformTenantsController', handler)).toBe(
        'PLATFORM_TENANT_LIFECYCLE',
      );
    }
  });

  it('BFF role grant without elevation is 403 AUTH.ELEVATION.REQUIRED; the purpose-free proof is never consulted', async () => {
    const { runtimeSlice } = runtime(T0 + 1000);
    const guard = new RecentReauthGuard({} as never, runtimeSlice);
    await expect(
      codeOf(
        guard.canActivate(
          http(UserRolesController, 'assignRole', bffRequest()),
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);
    expect(mockProofLookup).not.toHaveBeenCalled();
  });

  it('BFF role grant with a live ROLE_GRANT elevation is allowed', async () => {
    const { runtimeSlice, grant } = runtime(T0 + 1000);
    await grant('ROLE_GRANT');
    const guard = new RecentReauthGuard({} as never, runtimeSlice);
    await expect(
      codeOf(
        guard.canActivate(http(UserRolesController, 'setRoles', bffRequest())),
      ),
    ).resolves.toBe('ALLOWED');
  });

  it('a live SCHOOL_DUTY elevation satisfies no route of another purpose (INV-AUTHZ-610)', async () => {
    const { runtimeSlice, grant } = runtime(T0 + 1000);
    await grant('SCHOOL_DUTY');
    const guard = new RecentReauthGuard({} as never, runtimeSlice);
    const routes = Object.entries(ELEVATION_PURPOSE_ROUTES).flatMap(
      ([name, handlers]) =>
        Object.keys(handlers).map((handler) => ({ name, handler })),
    );
    const own = routes.filter(
      ({ name, handler }) =>
        elevationPurposeFor(name, handler) === 'SCHOOL_DUTY',
    );
    // A closed list: a school's own duty rules (feature 82 FR-015).
    expect(own).toEqual(
      ['draft', 'approve', 'publish'].map((handler) => ({
        name: 'SchoolDutyRulesController',
        handler,
      })),
    );
    for (const { name, handler } of own) {
      await expect(
        codeOf(guard.canActivate(http({ name }, handler, bffRequest()))),
      ).resolves.toBe('ALLOWED');
    }
    // Role grants, tenant acts and every other mapped route.
    const others = routes.filter((route) => !own.includes(route));
    expect(others.length).toBeGreaterThan(10);
    for (const { name, handler } of others) {
      await expect(
        codeOf(guard.canActivate(http({ name }, handler, bffRequest()))),
      ).resolves.not.toBe('ALLOWED');
    }
  });

  it('SCHOOL_DUTY is its own power, lives as long as the others and ends as they do (INV-AUTHZ-610)', async () => {
    const { grant, store } = runtime(T0 + 1000);
    const scope = { ...SCOPE, tenantId: 't1' };
    const decide = (purpose: ElevationPurpose, at = T0 + 1000) =>
      store.decide(
        { ...scope, purpose, currentFactor: { id: 'f1', version: 1 } },
        at,
      );
    await grant('SCHOOL_DUTY');
    await expect(decide('SCHOOL_DUTY')).resolves.toEqual({ elevated: true });
    for (const other of [
      'ROLE_GRANT',
      'FACTOR_CHANGE',
      'TENANT_LIFECYCLE',
    ] as const)
      await expect(decide(other)).resolves.toMatchObject({ elevated: false });
    expect(PLATFORM_ELEVATION_PURPOSES).not.toContain('SCHOOL_DUTY');
    expect(elevationWindowMs('SCHOOL_DUTY')).toBe(ELEVATION_WINDOW_MS);
    await expect(
      decide('SCHOOL_DUTY', T0 + ELEVATION_WINDOW_MS),
    ).resolves.toMatchObject({ elevated: false });
    // A role or school change rotates or ends the session: purpose-free.
    await store.endForSessionRotation(scope, T0 + 2000);
    await expect(decide('SCHOOL_DUTY', T0 + 3000)).resolves.toMatchObject({
      elevated: false,
    });
  });

  it('an unmapped step-up route on the BFF channel is denied even with every purpose elevated', async () => {
    const { runtimeSlice, grant } = runtime(T0 + 1000);
    for (const p of [
      'ROLE_GRANT',
      'FACTOR_CHANGE',
      'TENANT_LIFECYCLE',
    ] as const)
      await grant(p);
    const guard = new RecentReauthGuard({} as never, runtimeSlice);
    await expect(
      codeOf(
        guard.canActivate(
          http({ name: 'SomeNewController' }, 'mutate', bffRequest()),
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);
  });

  it('BFF channel with no ceremonies runtime denies (no fallback)', async () => {
    const guard = new RecentReauthGuard({} as never, null);
    await expect(
      codeOf(
        guard.canActivate(
          http(UserRolesController, 'assignRole', bffRequest()),
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);
  });

  it('Bearer behaviour is unchanged: the recent session reauth proof admits', async () => {
    const guard = new RecentReauthGuard({} as never, null);
    await expect(
      codeOf(
        guard.canActivate(
          http(UserRolesController, 'assignRole', bearerRequest()),
        ),
      ),
    ).resolves.toBe('ALLOWED');
    expect(mockProofLookup).toHaveBeenCalledTimes(1);
  });

  it('global guard: BFF tenant status change by the tenant-less operator needs PLATFORM_TENANT_LIFECYCLE, admits with it, and a tenant TENANT_LIFECYCLE elevation never admits it', async () => {
    const denied = runtime(T0 + 1000, null);
    const guardA = new PurposeElevationGuard(denied.runtimeSlice);
    await expect(
      codeOf(
        guardA.canActivate(
          http(PlatformTenantsController, 'updateTenant', bffPlatformRequest()),
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);
    const tenantOnly = runtime(T0 + 1000, 't1');
    await tenantOnly.grant('TENANT_LIFECYCLE');
    await expect(
      codeOf(
        new PurposeElevationGuard(tenantOnly.runtimeSlice).canActivate(
          http(PlatformTenantsController, 'updateTenant', bffRequest()),
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);
    const allowed = runtime(T0 + 1000, null);
    await allowed.grant('PLATFORM_TENANT_LIFECYCLE');
    const guardB = new PurposeElevationGuard(allowed.runtimeSlice);
    await expect(
      codeOf(
        guardB.canActivate(
          http(PlatformTenantsController, 'updateTenant', bffPlatformRequest()),
        ),
      ),
    ).resolves.toBe('ALLOWED');
  });

  it('global guard leaves Bearer and unmapped routes to the route guards', async () => {
    const guard = new PurposeElevationGuard(null);
    await expect(
      codeOf(
        guard.canActivate(
          http(PlatformTenantsController, 'deleteTenant', bearerRequest()),
        ),
      ),
    ).resolves.toBe('ALLOWED');
    await expect(
      codeOf(
        guard.canActivate(
          http(PlatformTenantsController, 'getTenants', bffRequest()),
        ),
      ),
    ).resolves.toBe('ALLOWED');
  });
});
