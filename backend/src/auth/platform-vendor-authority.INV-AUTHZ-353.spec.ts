/**
 * INV-AUTHZ-353 (feature 30 FR-043): `vendor` is a platform role with
 * platform-wide aggregate reads only. A vendor row filed under a tenant or a
 * school is no authority, and no vendor reaches a route that returns per-school
 * or personal data. The real RolesGuard decides over the real compiled routes.
 */
import { INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { PlatformService } from '../platform/platform.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, type AppRole } from './app-roles';
import { LISTED_PLATFORM_ROUTES } from './platform-routes-outside-roles-guard.spec-helper';
import {
  CALLER,
  SCHOOL_TENANT,
  platformAuthorityWorld,
} from './platform-operator-authority.world.spec-helper';
import { buildRequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';
import { ROLES_KEY } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { SupabaseGuard } from './supabase.guard';

/** A school user whose own tenant holds a `vendor` row for them. */
const TENANT_VENDOR = '10000000-0000-4000-8000-000000000011';
/** A tenant-less principal with a global `vendor` row: no grant exists for it. */
const VENDOR = '10000000-0000-4000-8000-000000000012';

/** The whole of what a vendor may reach: platform-wide counts and plan lists. */
const VENDOR_AGGREGATE_ROUTES = [
  'GET /api/v1/addon-catalog',
  'GET /api/v1/feature-catalog',
  'GET /api/v1/parameter-catalog',
  'GET /api/v1/platform/metrics',
  'GET /api/v1/platform/subscriptions/summary',
  'GET /api/v1/pricing-rules',
];

function world() {
  const w = platformAuthorityWorld();
  for (const [id, tenant] of [
    [TENANT_VENDOR, SCHOOL_TENANT],
    [VENDOR, null],
  ] as const) {
    w.user_roles.rows.push({
      id: `role-${id}`,
      user_id: id,
      tenant_id: tenant,
      organization_id: null,
      role: 'vendor',
    });
    w.profiles.rows.push({
      id,
      tenant_id: tenant,
      organization_id: null,
      school_id: null,
      status: 'active',
      archived_at: null,
      updated_at: null,
      must_change_password: false,
    });
    w.public_users.rows.push({
      id,
      tenant_id: tenant,
      status: 'active',
      deleted_at: null,
    });
  }
  return w;
}

const reflector = new Reflector();
const population: CompiledRoute[] = compiledRoutesOf(
  loadAppModule({ fullSurface: true }),
).filter((route) => {
  const roles = reflector.getAllAndOverride<AppRole[]>(ROLES_KEY, [
    route.handler,
    route.controller,
  ]);
  return (
    roles?.includes(APP_ROLES.VENDOR) ||
    roles?.includes(APP_ROLES.PLATFORM_ADMIN)
  );
});

async function admitted(principal: string): Promise<string[]> {
  const found: string[] = [];
  for (const route of population) {
    const guard = new RolesGuard(reflector, world().prisma);
    const req = {
      user: { sub: principal, userId: principal, sessionId: 'session' },
      headers: {},
      params: {},
      query: {},
      body: {},
    };
    try {
      await guard.canActivate(routeContext(route, req));
      found.push(route.binding);
    } catch (error) {
      const status = (error as { getStatus?: () => number }).getStatus?.();
      if (status !== 403) throw error;
    }
  }
  return found.sort();
}

describe('INV-AUTHZ-353 the vendor column over every platform route', () => {
  it('drives at least the assessed platform routes', () => {
    // The listed routes are outside RolesGuard: INV-AUTHZ-350 drives each and
    // shows a tenant-less vendor refused there.
    const listed = Object.keys(LISTED_PLATFORM_ROUTES);
    expect(
      population.filter((route) => listed.includes(route.binding)),
    ).toEqual([]);
    expect(population.length + listed.length).toBeGreaterThanOrEqual(144);
  });

  it('admits a vendor row filed in a tenant on none of them', async () => {
    expect(await admitted(TENANT_VENDOR)).toEqual([]);
  });

  it('admits a tenant-less vendor on the aggregate reads and nothing else', async () => {
    expect(await admitted(VENDOR)).toEqual(VENDOR_AGGREGATE_ROUTES);
  });
});

describe('INV-AUTHZ-353 the cross-tenant transfer list, through its route', () => {
  let app: INestApplication;
  const list = jest.fn().mockResolvedValue({ data: [], next_cursor: null });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PlatformAdminController],
      providers: [
        RolesGuard,
        { provide: PrismaService, useValue: world().prisma },
        {
          provide: PlatformService,
          useValue: { getTransferRequests: list },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      // Another route's disclosure guard; the transfer list does not carry it.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => false })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.use((req: Request, _res: Response, next: NextFunction) => {
      const sub = String(req.headers['x-test-principal']);
      Object.assign(req, {
        user: { sub, userId: sub, sessionId: 'session' },
      });
      next();
    });
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => list.mockClear());

  const read = (principal: string) =>
    request(app.getHttpServer())
      .get('/platform/transfer-requests')
      .set('x-test-principal', principal);

  it.each([
    ['a vendor row filed in a tenant', TENANT_VENDOR],
    ['a vendor with no grant', VENDOR],
  ])('refuses %s before the list is read', async (_name, principal) => {
    await read(principal).expect(403);
    expect(list).not.toHaveBeenCalled();
  });

  it('still answers the live platform operator', async () => {
    await read(CALLER.live).expect(200);
    expect(list).toHaveBeenCalledTimes(1);
  });
});

describe('INV-AUTHZ-353 the rows every later reader sees', () => {
  const snapshotRoles = async (principal: string) =>
    (
      await buildRequestAuthorizationSnapshot(world().prisma, {
        subjectId: principal,
        sessionId: 'session',
      })
    ).roleRows.map((row) => row.role);

  it('drops a tenant-filed vendor row and keeps the tenant-less one', async () => {
    expect(await snapshotRoles(TENANT_VENDOR)).toEqual([]);
    expect(await snapshotRoles(VENDOR)).toEqual(['vendor']);
  });

  it('gives a tenant-filed vendor row no scope inside its tenant either', async () => {
    await expect(
      resolveActorRoleRows(world().prisma, SCHOOL_TENANT, TENANT_VENDOR),
    ).resolves.toEqual([]);
  });
});
