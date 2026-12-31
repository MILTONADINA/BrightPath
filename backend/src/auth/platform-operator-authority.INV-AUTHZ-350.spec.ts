/**
 * INV-AUTHZ-350 (feature 30 FR-040, FR-041): the real RolesGuard over every
 * compiled route that requires the platform role. A role row without a live
 * platform-operator grant admits on none of them.
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import { APP_ROLES, type AppRole } from './app-roles';
import { decideMfaPolicy } from './mfa-policy.guard';
import { ASSESSED_PLATFORM_ROUTES } from './platform-operator-authority.routes.spec-helper';
import {
  isPlatformPath,
  LISTED_PLATFORM_ROUTES,
  PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD,
  proveListedRoute,
  unlistedPlatformRoutes,
} from './platform-routes-outside-roles-guard.spec-helper';
import {
  CALLER,
  REFUSED_CALLERS,
  platformAuthorityWorld,
  requestOf,
  type CallerName,
} from './platform-operator-authority.world.spec-helper';
import { buildRequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { RolesGuard } from './roles.guard';

const reflector = new Reflector();
const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
const population: CompiledRoute[] = compiled.filter((route) =>
  reflector
    .getAllAndOverride<AppRole[]>(ROLES_KEY, [route.handler, route.controller])
    ?.includes(APP_ROLES.PLATFORM_ADMIN),
);

async function decide(
  route: CompiledRoute,
  caller: CallerName,
): Promise<string> {
  const guard = new RolesGuard(reflector, platformAuthorityWorld().prisma);
  try {
    await guard.canActivate(routeContext(route, requestOf(caller)));
    return 'ADMIT';
  } catch (error) {
    if (error instanceof HttpException) return String(error.getStatus());
    throw error;
  }
}

const snapshotOf = (caller: CallerName) =>
  buildRequestAuthorizationSnapshot(platformAuthorityWorld().prisma, {
    subjectId: CALLER[caller],
    sessionId: `session-${caller}`,
  });

describe('INV-AUTHZ-350 every platform route', () => {
  it('covers at least the 144 assessed routes, each behind RolesGuard or listed', () => {
    const bindings = population.map((route) => route.binding);
    expect(ASSESSED_PLATFORM_ROUTES).toHaveLength(144);
    expect(
      ASSESSED_PLATFORM_ROUTES.filter(
        (b) => !bindings.includes(b) && !(b in LISTED_PLATFORM_ROUTES),
      ),
    ).toEqual([]);
    expect(
      population
        .filter((route) => !routeGuards(route).includes(RolesGuard))
        .map((route) => route.binding)
        .filter((b) => !(b in LISTED_PLATFORM_ROUTES)),
    ).toEqual([]);
  });

  it('closes over every route under /platform/ by path, role marker or none', () => {
    expect(compiled.filter(isPlatformPath).length).toBeGreaterThanOrEqual(118);
    expect(unlistedPlatformRoutes(compiled)).toEqual([]);
    // Planted: a handler under /platform/ with no guard and no role is red.
    class PlantedController {
      open(): void {}
    }
    const planted: CompiledRoute = {
      ...compiled.filter(isPlatformPath)[0],
      binding: 'GET /api/v1/platform/planted',
      controller: PlantedController,
      handler: PlantedController.prototype.open,
    };
    expect(unlistedPlatformRoutes([...compiled, planted])).toEqual([
      'GET /api/v1/platform/planted',
    ]);
  });

  it('pins the /platform/ routes where RolesGuard checks no role', () => {
    // @SkipRoles or @Public passes the guard, so a new one is a new open door
    // until its own check is read. These five: check-admin answers the caller's
    // own flag, stripe-settings the publishable key, the two provisioning
    // routes have their own guard, country-profiles asks for a catalogue
    // operator in its service.
    const skipped = compiled
      .filter(isPlatformPath)
      .filter((route) =>
        [SKIP_ROLES_KEY, IS_PUBLIC_KEY].some((key) =>
          reflector.getAllAndOverride<boolean>(key, [
            route.handler,
            route.controller,
          ]),
        ),
      )
      .map((route) => route.binding);
    expect(skipped.sort()).toEqual([
      'GET /api/v1/platform/check-admin/:userId',
      'GET /api/v1/platform/stripe-settings',
      // Operator pickers (BM-242): the live operator grant guard admits.
      'GET /api/v1/platform/tenants',
      'GET /api/v1/platform/tenants/:tenantId/subscription',
      'GET /api/v1/platform/tenants/provision/:intentId',
      'POST /api/v1/platform/tenants/provision',
      'PUT /api/v1/platform/country-profiles/:code',
    ]);
  });

  it('keeps the list outside RolesGuard closed: each group names its ruling', () => {
    for (const group of PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD) {
      expect(group.ledger).toMatch(/^Ledger BM-\d+$/);
      expect(group.review).toMatch(/^merge-receipts\/verifier-.+\.json$/);
      expect(group.ruling).toContain('owner confirms before main');
    }
    const listed = Object.keys(LISTED_PLATFORM_ROUTES);
    expect(listed).toHaveLength(
      PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD.reduce(
        (count, group) => count + Object.keys(group.routes).length,
        0,
      ),
    );
    expect(
      listed.filter((b) => !compiled.some((route) => route.binding === b)),
    ).toEqual([]);
  });

  it.each(Object.keys(LISTED_PLATFORM_ROUTES))(
    '%s is outside RolesGuard and has the admission the list names',
    async (binding) => {
      await proveListedRoute(
        compiled.find((route) => route.binding === binding) as CompiledRoute,
      );
    },
  );

  it.each(population.map((route) => [route.binding, route] as const))(
    '%s refuses a role row without a live grant and admits the live operator',
    async (_binding, route) => {
      const answers: Record<string, string> = {};
      for (const caller of [...REFUSED_CALLERS, 'live'] as const)
        answers[caller] = await decide(route, caller);
      expect(answers).toEqual({
        noGrant: '403',
        revoked: '403',
        expired: '403',
        tenantRow: '403',
        live: 'ADMIT',
      });
    },
  );
});

describe('INV-AUTHZ-350 the request snapshot', () => {
  it.each(REFUSED_CALLERS)(
    'drops the platform label of the %s caller',
    async (caller) => {
      expect((await snapshotOf(caller)).roleRows).toEqual([]);
    },
  );

  it('keeps the platform label of the live operator', async () => {
    expect((await snapshotOf('live')).roleRows).toEqual([
      { role: 'platform_admin', organization_id: null },
    ]);
  });

  it('drops the alias super_admin and keeps the other roles', async () => {
    const world = platformAuthorityWorld();
    world.user_roles.rows.push(
      {
        id: 'alias',
        user_id: CALLER.revoked,
        tenant_id: null,
        organization_id: null,
        role: ' Super_Admin ',
      },
      {
        id: 'other',
        user_id: CALLER.revoked,
        tenant_id: null,
        organization_id: null,
        role: 'vendor',
      },
    );
    const snapshot = await buildRequestAuthorizationSnapshot(world.prisma, {
      subjectId: CALLER.revoked,
      sessionId: 'session-revoked',
    });
    expect(snapshot.roleRows.map((row) => row.role)).toEqual(['vendor']);
  });

  // Narrowing only: the dropped label still carries its second-factor rule.
  it.each(REFUSED_CALLERS)(
    'still requires a second factor of the %s caller',
    async (caller) => {
      expect(
        decideMfaPolicy(await snapshotOf(caller), undefined, undefined),
      ).not.toBe('allow');
    },
  );

  it('refuses when the grant store cannot be read', async () => {
    const world = platformAuthorityWorld();
    world.access_grants.findMany.mockRejectedValue(new Error('store down'));
    await expect(
      buildRequestAuthorizationSnapshot(world.prisma, {
        subjectId: CALLER.live,
        sessionId: 'session-live',
      }),
    ).rejects.toThrow('authorization snapshot unavailable');
  });
});
