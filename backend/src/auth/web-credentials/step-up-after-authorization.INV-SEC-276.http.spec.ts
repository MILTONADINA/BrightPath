/**
 * INV-SEC-276: the global purpose-elevation (step-up) stage is evaluated only
 * for a caller that release admission and authorization would otherwise
 * allow. Matrix proof over real controllers of each route class, through
 * HTTP, with the stage wired the OLD way (global APP_GUARD, before every
 * route guard) and the NEW way (APP_INTERCEPTOR after every guard):
 *
 *  - the set of allowed (route, principal, state) cells is IDENTICAL, so the
 *    reorder makes no route more permissive;
 *  - every changed cell was refused before and is refused after; only the
 *    refusal changes, and it changes from AUTH.ELEVATION.REQUIRED to the
 *    release or authorization refusal;
 *  - after the change, a caller refused by a release gate or an authorization
 *    guard is never told AUTH.ELEVATION.REQUIRED (a disabled route does not
 *    reveal its ceremony).
 *
 * Route classes: a role-grant route with class-level RolesGuard and a route
 * RecentReauthGuard (UserRolesController.assignRole), a platform lifecycle
 * route whose only step-up is the global stage
 * (PlatformTenantsController.createTenant), a mapped route behind a route
 * release gate and school capability (IdentityInvitationsController.issue),
 * and an unmapped read (UserRolesController.listRoles). Guards are the real
 * classes' positions with test doubles for authentication, roles, capability
 * and release; the BFF intake double is a global guard before the stage, as
 * BffIntakeGate is in app.module.ts. The elevation decision, the
 * RecentReauthGuard and the Nest pipeline are real.
 */
import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { SchoolCapabilityGuard } from '../role-grants/school-capability.guard';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { RolesGuard } from '../roles.guard';
import { SupabaseGuard } from '../supabase.guard';
import { UserRolesController } from '../../users/user-roles.controller';
import { UsersRolesAdminService } from '../../users/users-roles-admin.service';
import { PlatformTenantsController } from '../../platform/platform-tenants.controller';
import { PlatformService } from '../../platform/platform.service';
import { PlatformTenantsService } from '../../platform/platform-tenants.service';
import { PlatformTenantPrincipalService } from '../../platform/platform-tenant-principal.service';
import { PlatformTenantAnalyticsService } from '../../platform/platform-tenant-analytics.service';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { IdentityInvitationsController } from '../../identity/identity-invitations.controller';
import { IdentityInvitationsService } from '../../identity/identity-invitations.service';
import { InvitationIssueGate } from '../../identity/identity-invitation-gates.guard';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationGuard } from './purpose-elevation.guard';
import { PurposeElevationInterceptor } from './purpose-elevation.interceptor';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
// Bearer channel: a fresh purpose-free reauth proof exists only for the
// session the test double names 's-fresh'.
jest.mock('../session-reauth-proof.helper', () => ({
  REAUTH_FRESHNESS_WINDOW_MS: 300000,
  findRecentSessionReauthProof: async (
    _prisma: unknown,
    key: { sessionId: string },
  ) => (key.sessionId === 's-fresh' ? { id: 'proof' } : null),
}));

type Cell = {
  channel: 'bff' | 'bearer';
  release: 'on' | 'off';
  routeRelease: 'on' | 'off';
  cap: 'yes' | 'no';
  stepUp: 'yes' | 'no';
};
type Route = { label: string; verb: 'get' | 'post'; path: string };

const ID = '11111111-1111-4111-8111-111111111111';
const header = (req: { headers: Record<string, unknown> }, name: string) =>
  req.headers[name];

/** Stage-one release admission (the global release guards' position). */
@Injectable()
class StageOneRelease implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (header(req, 'x-release') === 'off')
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    return true;
  }
}

function principalOf(req: { headers: Record<string, unknown> }) {
  return {
    sub: 'u1',
    userId: 'u1',
    tenant_id: 't1',
    role: 'admin',
    roles: ['admin'],
    sessionId: header(req, 'x-step-up') === 'yes' ? 's-fresh' : 's-stale',
  };
}

/**
 * The BFF intake's position: a GLOBAL guard before the step-up stage that
 * establishes the cookie principal (BffIntakeGate in app.module.ts).
 */
@Injectable()
class BffIntakeDouble implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (header(req, 'x-channel') === 'bff') {
      req.user = principalOf(req);
      req.__bff = true;
    }
    return true;
  }
}

/** SupabaseGuard's position: the route guard that authenticates a Bearer. */
const authenticate: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (req.user === undefined) req.user = principalOf(req);
    return true;
  },
};
const capability: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (header(req, 'x-cap') !== 'yes') throw new ForbiddenException();
    req.organizationScope = { tenantId: 't1' };
    req.authorizedRoles = ['admin'];
    return true;
  },
};
const routeRelease: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (header(req, 'x-route-release') === 'off')
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    return true;
  },
};

let elevated = false;
const runtime = {
  context: {
    policy: { sessionHandle: () => 'handle-1' },
    store: {
      load: async () => ({
        binding: {
          userId: 'u1',
          tenantId: 't1',
          sessionId: 's1',
          generation: 1,
        },
      }),
    },
    crypto: { digestHandle: () => 'digest-1' },
  },
  purposeElevation: { isElevated: async () => elevated },
};

const anyService = () =>
  new Proxy(
    {},
    {
      // Not a thenable: Nest must not await the double as a promise.
      get: (_t, key) =>
        key === 'then' ? undefined : jest.fn(async () => ({ ok: true })),
    },
  );

function routeOf(label: string, controller: object, handler: string): Route {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller));
  const fn = (controller as { prototype: Record<string, object> }).prototype[
    handler
  ];
  const sub = String(Reflect.getMetadata(PATH_METADATA, fn));
  const method: unknown = Reflect.getMetadata(METHOD_METADATA, fn);
  const path = `/${base}/${sub}`
    .replace(/\/+/g, '/')
    .replace(/\/$/, '')
    .replace(/:[A-Za-z]+/g, ID);
  return { label, verb: method === 0 ? 'get' : 'post', path };
}

const ROUTES: Route[] = [
  routeOf(
    'role-grant (RolesGuard + RecentReauthGuard)',
    UserRolesController,
    'assignRole',
  ),
  routeOf(
    'platform lifecycle (global step-up only)',
    PlatformTenantsController,
    'createTenant',
  ),
  routeOf(
    'route release gate + school capability',
    IdentityInvitationsController,
    'issue',
  ),
  routeOf('unmapped read', UserRolesController, 'listRoles'),
];

function cells(): Cell[] {
  const out: Cell[] = [];
  for (const channel of ['bff', 'bearer'] as const)
    for (const release of ['on', 'off'] as const)
      for (const routeRel of ['on', 'off'] as const)
        for (const cap of ['yes', 'no'] as const)
          for (const stepUp of ['yes', 'no'] as const)
            out.push({ channel, release, routeRelease: routeRel, cap, stepUp });
  return out;
}

async function build(mode: 'guard-first' | 'authorization-first') {
  const stage =
    mode === 'guard-first'
      ? {
          provide: APP_GUARD,
          useFactory: () => new PurposeElevationGuard(runtime as never),
        }
      : { provide: APP_INTERCEPTOR, useClass: PurposeElevationInterceptor };
  const module = await Test.createTestingModule({
    controllers: [
      UserRolesController,
      PlatformTenantsController,
      IdentityInvitationsController,
    ],
    providers: [
      { provide: APP_GUARD, useClass: StageOneRelease },
      { provide: APP_GUARD, useClass: BffIntakeDouble },
      stage,
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
      { provide: PrismaService, useValue: {} },
      { provide: UsersRolesAdminService, useValue: anyService() },
      { provide: PlatformService, useValue: anyService() },
      { provide: PlatformTenantsService, useValue: anyService() },
      { provide: PlatformTenantPrincipalService, useValue: anyService() },
      { provide: PlatformTenantAnalyticsService, useValue: anyService() },
      { provide: IdentityInvitationsService, useValue: anyService() },
      RecentReauthGuard,
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(authenticate)
    .overrideGuard(RolesGuard)
    .useValue(capability)
    .overrideGuard(SchoolCapabilityGuard)
    .useValue(capability)
    .overrideGuard(PlatformOperatorGrantGuard)
    .useValue(capability)
    .overrideGuard(InvitationIssueGate)
    .useValue(routeRelease)
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

const codeOf = (body: unknown): string => {
  const b = body as { code?: unknown; error?: { code?: unknown } };
  return String(b.code ?? b.error?.code ?? 'NONE');
};

async function outcomes(app: INestApplication) {
  const result = new Map<string, string>();
  for (const route of ROUTES)
    for (const cell of cells()) {
      elevated = cell.stepUp === 'yes';
      const res = await request(app.getHttpServer())
        [route.verb](route.path)
        .set('x-channel', cell.channel)
        .set('x-release', cell.release)
        .set('x-route-release', cell.routeRelease)
        .set('x-cap', cell.cap)
        .set('x-step-up', cell.stepUp)
        .send({});
      const allowed = res.status >= 200 && res.status < 300;
      result.set(
        `${route.label} | ${JSON.stringify(cell)}`,
        allowed ? 'ALLOWED' : `${res.status} ${codeOf(res.body)}`,
      );
    }
  return result;
}

describe('INV-SEC-276 step-up is evaluated only for a caller release and authorization allow', () => {
  let before: Map<string, string>;
  let after: Map<string, string>;

  beforeAll(async () => {
    const old = await build('guard-first');
    before = await outcomes(old);
    await old.close();
    const now = await build('authorization-first');
    after = await outcomes(now);
    await now.close();
  }, 120_000);

  const allowed = (m: Map<string, string>) =>
    [...m]
      .filter(([, v]) => v === 'ALLOWED')
      .map(([k]) => k)
      .sort();

  it('covers every route class with allowed and refused cells', () => {
    expect(after.size).toBe(ROUTES.length * 32);
    for (const route of ROUTES) {
      const mine = [...after].filter(([k]) => k.startsWith(route.label));
      expect(mine.some(([, v]) => v === 'ALLOWED')).toBe(true);
      expect(mine.some(([, v]) => v !== 'ALLOWED')).toBe(true);
    }
  });

  it('no route becomes more permissive: the allowed (route, principal, state) set is identical', () => {
    expect(allowed(after)).toEqual(allowed(before));
  });

  it('every changed cell was refused before and after, and only the elevation refusal was replaced', () => {
    const changed = [...after].filter(([k, v]) => before.get(k) !== v);
    expect(changed.length).toBeGreaterThan(0);
    for (const [key, now] of changed) {
      expect([key, before.get(key)]).toEqual([
        key,
        '403 AUTH.ELEVATION.REQUIRED',
      ]);
      expect(now).not.toBe('ALLOWED');
      expect(now).not.toContain(ErrorCode.AUTH_ELEVATION_REQUIRED);
    }
  });

  it('after the change, a release-refused or authorization-refused caller is never told the ceremony', () => {
    for (const [key, now] of after) {
      const cell = JSON.parse(key.split(' | ')[1]) as Cell;
      const refusedAnyway =
        cell.release === 'off' ||
        cell.cap === 'no' ||
        (key.startsWith('route release gate') && cell.routeRelease === 'off');
      if (refusedAnyway) {
        expect([key, now]).not.toEqual([key, 'ALLOWED']);
        expect([key, now]).not.toEqual([key, '403 AUTH.ELEVATION.REQUIRED']);
      }
    }
  });

  it('before the change the defect was observable (a disabled route answered the ceremony)', () => {
    const leaked = [...before].filter(
      ([k, v]) =>
        k.startsWith('route release gate') &&
        k.includes('"routeRelease":"off"') &&
        v === '403 AUTH.ELEVATION.REQUIRED',
    );
    expect(leaked.length).toBeGreaterThan(0);
  });
});
