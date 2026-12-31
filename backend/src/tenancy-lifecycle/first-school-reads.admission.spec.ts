/**
 * Feature 36 "First-school activation by a grant-only operator", rulings 2 and
 * 3: the two reads. Controllers are taken from their modules, so an unmounted
 * route answers 404 here. Real: the guards, authority, adapter, resolver and
 * request snapshot. Stubbed: SupabaseGuard (session only) and the step-up
 * port, which neither read asks.
 */
import { INestApplication, Type, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import {
  CALLER,
  platformAuthorityWorld,
  SCHOOL_TENANT,
} from '../auth/platform-operator-authority.world.spec-helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';
import { TenancyLifecycleModule } from './tenancy-lifecycle.module';

/** Stored grant only: its user_roles row is removed. */
const OPERATOR = CALLER.live;
/** A tenant-less live profile that holds no grant. */
const ELIGIBLE = CALLER.noGrant;

const controllerOf = (module: Type, name: string): Type[] =>
  (Reflect.getMetadata('controllers', module) as Type[]).filter(
    (c) => c.name === name,
  );

function world() {
  const w = platformAuthorityWorld();
  const roles = w.user_roles.rows;
  roles.splice(0, roles.length, ...roles.filter((r) => r.user_id !== OPERATOR));
  for (const p of w.profiles.rows) p.full_name = `Person ${String(p.id)}`;
  // The shared fake has no `notIn`; honour it as Postgres does.
  const read = w.profiles.findMany;
  w.profiles.findMany = jest.fn(async (args: Parameters<typeof read>[0]) => {
    const id = args.where?.id as { notIn?: string[] } | undefined;
    const rows = await read(args);
    return rows.filter((r) => !id?.notIn?.includes(String(r.id)));
  });
  const tenant = w.tenants.rows.find((t) => t.id === SCHOOL_TENANT);
  Object.assign(tenant ?? {}, { name: 'Hill School', currency: 'KES' });
  return w;
}

describe('first-school operator reads (feature 36)', () => {
  let app: INestApplication;
  let w: ReturnType<typeof world>;
  let secondFactor = true;

  beforeEach(async () => {
    w = world();
    secondFactor = true;
    w.prisma.$queryRaw = jest.fn(() =>
      Promise.resolve(
        secondFactor
          ? [
              {
                factor_id: 'factor-1',
                elevated_at: new Date(),
                principal_epoch: 1,
                has_verified_factor: true,
              },
            ]
          : [{ factor_id: null, has_verified_factor: true }],
      ),
    ) as never;
    const moduleRef = await Test.createTestingModule({
      controllers: [
        ...controllerOf(
          TenancyLifecycleModule,
          'TenantActivationSubjectController',
        ),
        ...controllerOf(
          RoleGrantsModule,
          'PlatformOperatorCandidatesController',
        ),
      ],
      providers: [
        { provide: PrismaService, useValue: w.prisma },
        RoleGrantResolver,
        RoleGrantTenancyLifecycleGrants,
        {
          provide: TENANCY_LIFECYCLE_GRANTS,
          useExisting: RoleGrantTenancyLifecycleGrants,
        },
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useValue: { hasFreshElevation: () => Promise.resolve(false) },
        },
        TenancyLifecycleAuthority,
        {
          provide: APP_GUARD,
          useFactory: (reflector: Reflector) =>
            new MfaPolicyGuard(reflector, w.prisma),
          inject: [Reflector],
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: () => true,
      })
      .compile();
    app = moduleRef.createNestApplication();
    // The session, published before every guard as SupabaseStrategy would.
    app.use(
      (
        req: Record<string, unknown> & { headers: Record<string, string> },
        _res: unknown,
        next: () => void,
      ) => {
        const sub = req.headers['x-test-subject'];
        req.user = {
          sub,
          userId: sub,
          sessionId: `session-${sub}`,
          tenant_id: w.profiles.rows.find((r) => r.id === sub)?.tenant_id,
        };
        void requestAuthorizationSnapshot(w.prisma, req).then(() => next());
      },
    );
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
  });

  afterEach(async () => app.close());

  const get = (path: string, who: string) =>
    request(app.getHttpServer())
      .get(`/api/v1${path}`)
      .set('x-test-subject', who);
  const SUBJECT = `/platform/tenants/${SCHOOL_TENANT}/activation-subject`;
  const CANDIDATES = '/access/role-grants/platform/candidates';

  it('a grant-only operator reads only the id and name of the tenant', async () => {
    const res = await get(SUBJECT, OPERATOR);
    expect([res.status, res.body]).toEqual([
      200,
      { id: SCHOOL_TENANT, name: 'Hill School' },
    ]);
  });

  it('an unknown tenant is 404', async () => {
    const res = await get(
      '/platform/tenants/30000000-0000-4000-8000-000000000001/activation-subject',
      OPERATOR,
    );
    expect(res.status).toBe(404);
  });

  it('a grant-only operator lists who can become a second operator', async () => {
    const res = await get(CANDIDATES, OPERATOR);
    const ids = (res.body.items as Array<{ id: string }>).map((i) => i.id);
    expect(res.status).toBe(200);
    // Not the caller, not a school user; revoked and expired holders return.
    expect(ids).toEqual([ELIGIBLE, CALLER.revoked, CALLER.expired].sort());
    expect(res.body.items[0]).toEqual({
      id: ids[0],
      display_name: `Person ${ids[0]}`,
    });
    expect([res.body.next_cursor, res.body.pagination]).toEqual([
      null,
      'LIVE_KEYSET',
    ]);
  });

  it('a page over 100 is refused', async () => {
    expect((await get(`${CANDIDATES}?limit=101`, OPERATOR)).status).toBe(400);
  });

  it.each(['noGrant', 'revoked', 'expired', 'tenantRow'] as const)(
    'both reads refuse a caller without a usable grant: %s',
    async (who) => {
      expect((await get(SUBJECT, CALLER[who])).status).toBe(403);
      expect((await get(CANDIDATES, CALLER[who])).status).toBe(403);
    },
  );

  it('both reads refuse a session without a second factor', async () => {
    secondFactor = false;
    expect((await get(SUBJECT, OPERATOR)).status).toBe(403);
    expect((await get(CANDIDATES, OPERATOR)).status).toBe(403);
  });
});
