/**
 * PS-AC1..PS-AC4 (feature 30, b1231 platform screens): each platform route the
 * platform-admin screens call admits a STORED platform-operator grant through
 * the real guard chain, and refuses everyone else. SupabaseGuard is stubbed only
 * to supply the session; RolesGuard and the operator grant guard are real.
 */
import { ExecutionContext, INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantStoreFake,
  OPERATOR,
  seedOperator,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantRestrictionController } from '../tenancy-lifecycle/tenant-restriction.controller';
import { EntitlementSuspensionController } from '../tenancy-lifecycle/entitlement-suspension.controller';
import { TenantSubscriptionTermsController } from '../tenancy-lifecycle/tenant-subscription-terms.controller';
import { PlatformController } from './platform.controller';
import { PlatformRevenueController } from './platform-revenue.controller';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformTenantsController } from './platform-tenants.controller';

const ID = '7b0d2a52-7a39-4f2b-9a57-1c2a3d4e5f60';
const STRANGER = '3e000000-0000-4000-8000-00000000003e';

type Route = [
  method: 'get' | 'post' | 'patch',
  path: string,
  controller: Type<unknown>,
];

const ROUTES: Route[] = [
  ['get', '/platform/tenants', PlatformTenantsController],
  ['post', '/platform/tenants', PlatformTenantsController],
  ['get', `/platform/tenants/${ID}`, PlatformTenantsController],
  ['patch', `/platform/tenants/${ID}`, PlatformTenantsController],
  ['get', '/platform/subscriptions/summary', PlatformTenantsController],
  ['get', '/platform/dashboard/tenants', PlatformRevenueController],
  ['get', '/platform/dashboard/payment-issues', PlatformRevenueController],
  ['get', '/platform/quota-breaches', PlatformController],
  ['get', '/platform/system/health', PlatformSystemController],
  [
    'post',
    `/platform/tenants/${ID}/subscriptions/${ID}/suspensions`,
    EntitlementSuspensionController,
  ],
  [
    'post',
    `/platform/tenants/${ID}/subscriptions/${ID}/suspensions/${ID}/lift`,
    EntitlementSuspensionController,
  ],
  ['post', `/platform/tenants/${ID}/trials`, TenantSubscriptionTermsController],
  ['post', `/platform/tenants/${ID}/restrictions`, TenantRestrictionController],
  [
    'post',
    `/platform/tenants/${ID}/restrictions/${ID}/lift`,
    TenantRestrictionController,
  ],
];

const CONTROLLERS = [...new Set(ROUTES.map(([, , controller]) => controller))];

function world() {
  const store = grantStoreFake();
  const labels: { user_id: string; role: string }[] = [];
  seedOperator(store, {
    effective_from: new Date('2020-01-01T00:00:00.000Z'),
  });
  store.profiles.rows.push({
    id: STRANGER,
    tenant_id: null,
    status: 'active',
    archived_at: null,
  });
  const db = Object.assign(store, {
    user_roles: {
      findMany: jest.fn(async (args: { where: { user_id: string } }) =>
        labels
          .filter((row) => row.user_id === args.where.user_id)
          .map((row) => ({
            role: row.role,
            tenant_id: null,
            organization_id: null,
          })),
      ),
    },
    tenants: {
      findUnique: jest.fn(async () => ({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      })),
      groupBy: jest.fn(async () => []),
    },
    tenant_subscription: { count: jest.fn(async () => 0) },
    tenant_security_settings: { findUnique: jest.fn(async () => null) },
  });
  return { db, labels };
}

describe('PS platform operator doors (real guard chain)', () => {
  let app: INestApplication<App>;
  let state: ReturnType<typeof world>;
  let session: Record<string, unknown>;

  beforeAll(async () => {
    state = world();
    const prisma = new Proxy(
      {},
      { get: (_t, key) => Reflect.get(state.db, key) },
    );
    const module = await Test.createTestingModule({
      controllers: CONTROLLERS,
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .useMocker((token) =>
        // The REAL lifecycle authority over the same grant store: only the
        // step-up is answered here (it has its own specs).
        token === TenancyLifecycleAuthority
          ? new TenancyLifecycleAuthority(
              new RoleGrantTenancyLifecycleGrants(
                new RoleGrantResolver(prisma as PrismaService),
              ),
              { hasFreshElevation: () => Promise.resolve(true) },
            )
          : new Proxy(
              {},
              {
                get: (_t, key) =>
                  typeof key === 'string' && key !== 'then'
                    ? jest.fn(async () => ({}))
                    : undefined,
              },
            ),
      )
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = session;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(async () => app?.close());

  beforeEach(() => {
    state = world();
  });

  const signIn = (sub: string, extra: object = {}) => {
    session = { sub, id: sub, userId: sub, ...extra };
  };

  const status = async ([method, path]: Route): Promise<number> =>
    (await request(app.getHttpServer())[method](path).send({})).status;

  // Guards run before pipes, so "admitted" is any answer that is not the
  // refusal: 400 (empty body) still proves the door opened.
  it.each(ROUTES)('PS-AC1 admits a stored grant: %s %s', async (...route) => {
    signIn(OPERATOR);
    expect([401, 403]).not.toContain(await status(route));
  });

  it.each(ROUTES)('PS-AC2 refuses without a grant: %s %s', async (...route) => {
    signIn(STRANGER);
    expect(await status(route)).toBe(403);
  });

  it.each(ROUTES)(
    'PS-AC3 refuses a school account, even holding a platform grant: %s %s',
    async (...route) => {
      state.db.profiles.rows.find((row) => row.id === OPERATOR)!.tenant_id =
        TENANT_A;
      signIn(OPERATOR, { tenant_id: TENANT_A });
      expect(await status(route)).toBe(403);
    },
  );

  it.each(ROUTES)(
    'PS-AC4 refuses a support session: %s %s',
    async (...route) => {
      signIn(OPERATOR, {
        actorSub: STRANGER,
        impersonationSessionId: ID,
      });
      expect(await status(route)).toBe(403);
    },
  );

  it('PS-AC5 role-label case: a platform_admin label with no grant is refused', async () => {
    state.labels.push({ user_id: STRANGER, role: 'platform_admin' });
    signIn(STRANGER);
    for (const route of ROUTES) expect(await status(route)).toBe(403);
  });

  it('the vendor admission on the subscription summary is unchanged', async () => {
    state.labels.push({ user_id: STRANGER, role: 'vendor' });
    signIn(STRANGER);
    expect(
      await status([
        'get',
        '/platform/subscriptions/summary',
        PlatformTenantsController,
      ]),
    ).toBe(200);
  });
});
