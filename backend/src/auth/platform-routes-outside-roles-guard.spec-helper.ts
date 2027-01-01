/**
 * The platform routes that are outside RolesGuard, read by INV-AUTHZ-350 and
 * INV-AUTHZ-353. Closed and exact: a route is either behind RolesGuard or listed
 * here with what admits instead, and a listed route is proved to have it. A new
 * group is one more entry of PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD.
 */
import {
  ForbiddenException,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  routeGuards,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import type { TenancyLifecycleCapability } from '../common/capabilities/tenancy-lifecycle.capabilities';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { PlatformPerformanceDutyGuard } from '../platform-performance/platform-performance-duty.guard';
import { PlatformInvitationGate } from '../identity/platform-administrator-invitations.controller';
import { IdentityInvitationsService } from '../identity/identity-invitations.service';
import { PrismaService } from '../prisma/prisma.service';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  CALLER,
  platformAuthorityWorld,
} from './platform-operator-authority.world.spec-helper';
import { RecentReauthGuard } from './recent-reauth.guard';
import type { RequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';
import { RolesGuard } from './roles.guard';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { SupabaseGuard } from './supabase.guard';

export type Admission =
  /** A guard on the route admits. */
  | { guard: Type<CanActivate> }
  /**
   * No guard admits: behind SupabaseGuard (authentication only) the handler
   * checks the path tenant and asks the owner authority for this capability.
   */
  | {
      ownerAuthority: TenancyLifecycleCapability;
      asks: 'assert' | 'assertGranted';
    }
  /**
   * After a recent sign-in the handler asks the lifecycle authority for this
   * capability; the holder may act on any tenant, so no path check precedes it.
   */
  | {
      handlerAuthority: TenancyLifecycleCapability;
      asks: 'assert' | 'assertGranted';
    }
  /**
   * The service admits: a second-factor session of a person, not a support
   * session, holding a live platform operator grant. The named guard on the
   * route is release admission only and decides nothing about the caller.
   */
  | { operatorGrantInService: Type<CanActivate> }
  /**
   * Behind RolesGuard with @SkipRoles, so no role label is read: the named
   * guard admits by the live stored operator grant.
   */
  | { skipRolesGuard: Type<CanActivate> };

export interface OutsideRolesGuardGroup {
  name: string;
  reason: string;
  ledger: string;
  review: string;
  ruling: string;
  routes: Readonly<Record<string, Admission>>;
}

export const OWNER_ADMITTED_PLATFORM_ROUTES: OutsideRolesGuardGroup = {
  name: 'OWNER_ADMITTED_PLATFORM_ROUTES',
  reason:
    'Feature 30 FR-050: the tenant owner holds no platform role and acts on their own tenant; the owner authority (owner record and TENANT_LIFECYCLE step-up) admits.',
  ledger: 'Ledger BM-163',
  review: 'merge-receipts/verifier-owner-admitted-platform-routes.json',
  ruling: 'supervisor ruling 2026-12-23, owner confirms before main',
  routes: {
    'POST /api/v1/platform/tenants/:tenantId/cancellations': {
      ownerAuthority: 'tenant.cancel',
      asks: 'assert',
    },
    'POST /api/v1/platform/tenants/:tenantId/deletion-plans': {
      ownerAuthority: 'tenant.delete',
      asks: 'assert',
    },
    'POST /api/v1/platform/tenants/:tenantId/deletion-plans/:planId/execute': {
      ownerAuthority: 'tenant.delete',
      asks: 'assert',
    },
    'GET /api/v1/platform/tenants/:tenantId/deletion-plans/:planId': {
      ownerAuthority: 'tenant.lifecycle.read',
      asks: 'assertGranted',
    },
    'GET /api/v1/platform/tenants/:tenantId/lifecycle': {
      ownerAuthority: 'tenant.lifecycle.read',
      asks: 'assertGranted',
    },
  },
};

export const SELF_GATED_PLATFORM_ROUTES: OutsideRolesGuardGroup = {
  name: 'SELF_GATED_PLATFORM_ROUTES',
  reason:
    'Each admits by its own gate and no role label: the SAAS_ACTIVATE authority (feature 30 FR-050), or the live platform operator grant read by the invitation service (BP-INVITATION-ISSUE-001).',
  ledger: 'Ledger BM-163',
  review: 'merge-receipts/verifier-owner-admitted-platform-routes.json',
  ruling: 'supervisor ruling 2026-12-23, owner confirms before main',
  routes: {
    'GET /api/v1/platform/tenants/:tenantId/activation-offers': {
      handlerAuthority: 'saas.activate',
      asks: 'assertGranted',
    },
    'POST /api/v1/platform/tenants/:tenantId/subscriptions': {
      handlerAuthority: 'saas.activate',
      asks: 'assert',
    },
    'POST /api/v1/platform/tenants/:tenantId/administrator-invitations': {
      operatorGrantInService: PlatformInvitationGate,
    },
  },
};

export const PLATFORM_DUTY_ROUTES: OutsideRolesGuardGroup = {
  name: 'PLATFORM_DUTY_ROUTES',
  reason:
    'Feature 55 AC-J056-3: the platform performance duty admits (signed roster entry naming it plus a live operator grant, feature 30 FR-091) and no role label.',
  ledger: 'Ledger BM-242',
  // An independent review of this entry alone, 2027-01-01; it covers no other entry.
  review: 'merge-receipts/verifier-b0101-status-reads.json',
  ruling: 'supervisor ruling 2026-12-23, owner confirms before main',
  routes: {
    'GET /api/v1/platform/performance': { guard: PlatformPerformanceDutyGuard },
    'GET /api/v1/analytics/performance/metrics': {
      guard: PlatformPerformanceDutyGuard,
    },
  },
};

export const OPERATOR_RELEASE_PLATFORM_ROUTES: OutsideRolesGuardGroup = {
  name: 'OPERATOR_RELEASE_PLATFORM_ROUTES',
  reason:
    'The operator release screens (BM-242, J032/J034) are admitted by the live stored platform operator grant (INV-AUTHZ-044), never by a role label; the handler then asks its roster-and-grant authority.',
  ledger: 'Ledger BM-242',
  review: 'merge-receipts/verifier-operator-release-192eb45455.json',
  ruling: 'supervisor ruling 2026-12-23, owner confirms before main',
  routes: {
    'GET /api/v1/platform/commercial-offers': {
      guard: PlatformOperatorGrantGuard,
    },
    'POST /api/v1/platform/commercial-offers': {
      guard: PlatformOperatorGrantGuard,
    },
    'POST /api/v1/platform/commercial-offers/:offerId/approve': {
      guard: PlatformOperatorGrantGuard,
    },
    'POST /api/v1/platform/tenants/:tenantId/trials': {
      guard: PlatformOperatorGrantGuard,
    },
    'GET /api/v1/platform/tenants/:tenantId/trial-offers': {
      guard: PlatformOperatorGrantGuard,
    },
    'GET /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions':
      { guard: PlatformOperatorGrantGuard },
    'POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions':
      { guard: PlatformOperatorGrantGuard },
    'POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions/:suspensionId/lift':
      { guard: PlatformOperatorGrantGuard },
    'GET /api/v1/platform/tenant-choices': {
      guard: PlatformOperatorGrantGuard,
    },
    'GET /api/v1/platform/tenants': {
      skipRolesGuard: PlatformOperatorGrantGuard,
    },
    'GET /api/v1/platform/tenants/:tenantId/subscription': {
      skipRolesGuard: PlatformOperatorGrantGuard,
    },
  },
};

export const PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD: readonly OutsideRolesGuardGroup[] =
  [
    OWNER_ADMITTED_PLATFORM_ROUTES,
    SELF_GATED_PLATFORM_ROUTES,
    PLATFORM_DUTY_ROUTES,
    OPERATOR_RELEASE_PLATFORM_ROUTES,
  ];

export const LISTED_PLATFORM_ROUTES: Readonly<Record<string, Admission>> =
  Object.assign(
    {},
    ...PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD.map((group) => group.routes),
  ) as Record<string, Admission>;

const OWN = '11111111-1111-4111-8111-111111111111';
const OTHER = '99999999-9999-4999-8999-999999999999';
const PERSON = '22222222-2222-4222-8222-222222222222';
const PLAN = '44444444-4444-4444-8444-444444444444';

/**
 * Drives the real handler: another tenant's path and a tenant-less vendor are
 * refused before the authority is asked, and for the own tenant the authority's
 * refusal is the answer. A handler that stops asking reaches its service and
 * fails here.
 */
async function proveOwnerAuthority(
  route: CompiledRoute,
  admission: Extract<Admission, { ownerAuthority: unknown }>,
): Promise<void> {
  const authority = refusingAuthority();
  let tenant: string | null = OWN;
  const module = await Test.createTestingModule({
    controllers: [route.controller as Type<unknown>],
    providers: [{ provide: TenancyLifecycleAuthority, useValue: authority }],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue(
      signedIn(() => ({
        sub: PERSON,
        id: PERSON,
        userId: PERSON,
        tenant_id: tenant,
      })),
    )
    .compile();
  const app = module.createNestApplication({ logger: false });
  await app.init();
  try {
    const call = (pathTenant: string) => send(app, route, pathTenant);
    expect(await call(OTHER)).toBe(403);
    tenant = null;
    expect(await call(OWN)).toBe(403);
    expect(authority.assert).not.toHaveBeenCalled();
    expect(authority.assertGranted).not.toHaveBeenCalled();
    tenant = OWN;
    expect(await call(OWN)).toBe(403);
    expect(authority[admission.asks]).toHaveBeenCalledWith(
      PERSON,
      admission.ownerAuthority,
      expect.anything(),
      OWN,
    );
  } finally {
    await app.close();
  }
}

/**
 * The routes under /platform/, by their path and not by any role marker, that
 * neither run RolesGuard nor are listed with what admits instead.
 */
export function unlistedPlatformRoutes(
  routes: readonly CompiledRoute[],
): string[] {
  return routes
    .filter((route) => isPlatformPath(route))
    .filter((route) => !routeGuards(route).includes(RolesGuard))
    .map((route) => route.binding)
    .filter((binding) => !(binding in LISTED_PLATFORM_ROUTES));
}

export const isPlatformPath = (route: CompiledRoute): boolean =>
  route.binding.split(' ')[1].startsWith('/api/v1/platform/');

/** One request to the route with the given path tenant; answers the status. */
async function send(
  app: INestApplication,
  route: CompiledRoute,
  pathTenant: string,
): Promise<number> {
  const [method, pattern] = route.binding.split(' ');
  const path = pattern
    .replace('/api/v1', '')
    .replace(':tenantId', pathTenant)
    .replace(':planId', PLAN);
  const server = app.getHttpServer() as Parameters<typeof request>[0];
  const sent =
    method === 'GET'
      ? request(server).get(path)
      : request(server).post(path).send({});
  return (await sent).status;
}

const refusingAuthority = () => {
  const refuse = () =>
    jest
      .fn()
      .mockRejectedValue(new ForbiddenException('refused by the authority'));
  return { assert: refuse(), assertGranted: refuse() };
};

/**
 * A stale sign-in is refused before the authority is asked; after it the
 * authority's refusal is the answer, asked for exactly this capability.
 */
async function proveHandlerAuthority(
  route: CompiledRoute,
  admission: Extract<Admission, { handlerAuthority: unknown }>,
): Promise<void> {
  const authority = refusingAuthority();
  let recent = false;
  const module = await Test.createTestingModule({
    controllers: [route.controller as Type<unknown>],
    providers: [{ provide: TenancyLifecycleAuthority, useValue: authority }],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn(() => ({ sub: PERSON, tenant_id: null })))
    .overrideGuard(RecentReauthGuard)
    .useValue({ canActivate: () => recent })
    .compile();
  const app = module.createNestApplication({ logger: false });
  await app.init();
  try {
    expect(await send(app, route, OTHER)).toBe(403);
    expect(authority.assert).not.toHaveBeenCalled();
    expect(authority.assertGranted).not.toHaveBeenCalled();
    recent = true;
    expect(await send(app, route, OTHER)).toBe(403);
    const anyArgument: unknown = expect.anything();
    expect(authority[admission.asks]).toHaveBeenCalledWith(
      PERSON,
      admission.handlerAuthority,
      ...(admission.asks === 'assert' ? [anyArgument] : []),
    );
  } finally {
    await app.close();
  }
}

/**
 * The real service: a support session and a session without a second factor
 * are refused before any grant is read; a person with the platform label and no
 * grant is refused by that read; the live operator gets past it (404 here, the
 * tenant does not exist).
 */
async function proveOperatorGrantInService(
  route: CompiledRoute,
  releaseGate: Type<CanActivate>,
): Promise<void> {
  const world = platformAuthorityWorld();
  const prisma = Object.assign(world.prisma, {
    tenants: { findUnique: jest.fn().mockResolvedValue(null) },
  });
  const grantRead = jest.spyOn(prisma.access_grants, 'findMany');
  let session: { sub: string; actorSub: string; secondFactor: boolean } = {
    sub: CALLER.live,
    actorSub: 'support-1',
    secondFactor: true,
  };
  const module = await Test.createTestingModule({
    controllers: [route.controller as Type<unknown>],
    providers: [
      IdentityInvitationsService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<object>();
        const { sub, actorSub, secondFactor } = session;
        Object.assign(req, { user: { sub, actorSub: actorSub || undefined } });
        attachSnapshot(req, {
          kind: 'request',
          subjectId: sub,
          mfa: { sessionProven: secondFactor },
        } as RequestAuthorizationSnapshot);
        return true;
      },
    })
    .overrideGuard(releaseGate)
    .useValue({ canActivate: () => true })
    .overrideGuard(RecentReauthGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication({ logger: false });
  await app.init();
  try {
    expect(await send(app, route, OTHER)).toBe(403);
    session = { sub: CALLER.live, actorSub: '', secondFactor: false };
    expect([401, 403]).toContain(await send(app, route, OTHER));
    expect(grantRead).not.toHaveBeenCalled();
    session = { sub: CALLER.noGrant, actorSub: '', secondFactor: true };
    expect(await send(app, route, OTHER)).toBe(403);
    expect(grantRead).toHaveBeenCalled();
    session = { sub: CALLER.live, actorSub: '', secondFactor: true };
    expect(await send(app, route, OTHER)).toBe(404);
  } finally {
    await app.close();
  }
}

const signedIn = (user: () => object): CanActivate => ({
  canActivate(context: ExecutionContext) {
    Object.assign(context.switchToHttp().getRequest<object>(), {
      user: user(),
    });
    return true;
  },
});

/** A listed route is outside RolesGuard and really has what it names. */
export async function proveListedRoute(route: CompiledRoute): Promise<void> {
  const admission = LISTED_PLATFORM_ROUTES[route.binding];
  const guards = routeGuards(route);
  if ('skipRolesGuard' in admission) {
    expect(guards).toEqual(
      expect.arrayContaining([RolesGuard, admission.skipRolesGuard]),
    );
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, route.handler)).toBe(true);
    return;
  }
  expect(guards).not.toContain(RolesGuard);
  if ('guard' in admission) {
    expect(guards).toContain(admission.guard);
    return;
  }
  if ('operatorGrantInService' in admission) {
    expect(guards).toEqual([
      SupabaseGuard,
      admission.operatorGrantInService,
      RecentReauthGuard,
    ]);
    await proveOperatorGrantInService(route, admission.operatorGrantInService);
    return;
  }
  if ('handlerAuthority' in admission) {
    expect(guards).toEqual([SupabaseGuard, RecentReauthGuard]);
    await proveHandlerAuthority(route, admission);
    return;
  }
  expect(guards).toEqual([SupabaseGuard]);
  await proveOwnerAuthority(route, admission);
}
