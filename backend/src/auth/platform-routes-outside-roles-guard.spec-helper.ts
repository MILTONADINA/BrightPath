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
import { RolesGuard } from './roles.guard';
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
    };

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

export const PLATFORM_ROUTES_OUTSIDE_ROLES_GUARD: readonly OutsideRolesGuardGroup[] =
  [OWNER_ADMITTED_PLATFORM_ROUTES];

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
  const refuse = () =>
    jest
      .fn()
      .mockRejectedValue(new ForbiddenException('refused by the authority'));
  const authority = { assert: refuse(), assertGranted: refuse() };
  let tenant: string | null = OWN;
  const module = await Test.createTestingModule({
    controllers: [route.controller as Type<unknown>],
    providers: [{ provide: TenancyLifecycleAuthority, useValue: authority }],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest<object>(), {
          user: {
            sub: PERSON,
            id: PERSON,
            userId: PERSON,
            tenant_id: tenant,
          },
        });
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: false });
  await app.init();
  try {
    const [method, pattern] = route.binding.split(' ');
    const call = async (pathTenant: string) => {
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
    };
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

/** A listed route is outside RolesGuard and really has what it names. */
export async function proveListedRoute(route: CompiledRoute): Promise<void> {
  const admission = LISTED_PLATFORM_ROUTES[route.binding];
  const guards = routeGuards(route);
  expect(guards).not.toContain(RolesGuard);
  if ('guard' in admission) {
    expect(guards).toContain(admission.guard);
    return;
  }
  expect(guards).toEqual([SupabaseGuard]);
  await proveOwnerAuthority(route, admission);
}
