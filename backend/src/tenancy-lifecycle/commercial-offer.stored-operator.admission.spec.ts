/**
 * Feature 36 "First-school activation by a grant-only operator" (ruling 1):
 * the commercial-offer routes admit the holder of the STORED operator grant.
 *
 * Real: RolesGuard, TenancyLifecycleAuthority, the role-grant adapter and
 * resolver, the request snapshot, CommercialOfferService and the error filter.
 * Stubbed: SupabaseGuard (session only) and the step-up port, which needs the
 * BFF ceremony runtime and is proven by its own spec.
 */
import { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import {
  CALLER,
  platformAuthorityWorld,
  SCHOOL_TENANT,
} from '../auth/platform-operator-authority.world.spec-helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { CommercialOfferController } from './commercial-offer.controller';
import { CommercialOfferService } from './commercial-offer.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';

const ROUTE = '/api/v1/platform/commercial-offers';
/** Stored grant only: no user_roles row at all. */
const AUTHOR = CALLER.live;
const APPROVER = '10000000-0000-4000-8000-000000000006';

type Offer = Record<string, unknown> & {
  id: string;
  state: string;
  authored_by: string;
};

function world() {
  const w = platformAuthorityWorld();
  const grantOnly = (rows: Array<Record<string, unknown>>) =>
    rows.splice(
      0,
      rows.length,
      ...rows.filter((r) => r.user_id !== AUTHOR && r.user_id !== APPROVER),
    );
  grantOnly(w.user_roles.rows);
  const copy = (rows: Array<Record<string, unknown>>) => ({
    ...rows.find((r) => r.id === AUTHOR),
    id: APPROVER,
  });
  w.profiles.rows.push(copy(w.profiles.rows));
  w.public_users.rows.push(copy(w.public_users.rows));
  w.access_grants.rows.push({
    ...w.access_grants.rows.find((r) => r.principal_id === AUTHOR),
    id: 'grant-approver',
    principal_id: APPROVER,
  });
  const offers: Offer[] = [];
  Object.assign(w.prisma, {
    $transaction: (run: (tx: unknown) => unknown) => run(w.prisma),
    commercial_offers: {
      findUnique: async ({ where }: { where: Partial<Offer> }) =>
        offers.find((o) =>
          Object.entries(where).every(([k, v]) => o[k] === v),
        ) ?? null,
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) =>
        offers.find((o) => o.id === where.id),
      findFirst: async () => null,
      findMany: async () => offers,
      create: async ({ data }: { data: Omit<Offer, 'id'> }) => {
        const row = {
          ...data,
          id: '20000000-0000-4000-8000-000000000001',
        } as Offer;
        offers.push(row);
        return row;
      },
      updateMany: async ({ data }: { data: Partial<Offer> }) => {
        Object.assign(offers[0], data);
        return { count: 1 };
      },
    },
  });
  return { ...w, offers };
}

const draft = {
  intent_id: 'intent-draft-0001',
  offer_key: 'school-standard',
  eligible_tenant_id: SCHOOL_TENANT,
  country_code: 'KE',
  currency: 'KES',
  price_amount: '1000.00',
  billing_period: 'annual',
  tax_code: 'VAT',
  tax_rate: '0.1600',
  entitlements: { students: 100 },
  terms_ref: 'terms-1',
  valid_from: '2026-01-01T00:00:00.000Z',
  valid_to: '2030-01-01T00:00:00.000Z',
};

describe('commercial offers admit the stored operator grant (feature 36 FR-008, FR-032)', () => {
  let app: INestApplication;
  let w: ReturnType<typeof world>;
  let secondFactor = true;
  let actorSub: string | undefined;

  beforeEach(async () => {
    w = world();
    secondFactor = true;
    actorSub = undefined;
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
          : [],
      ),
    ) as never;
    const moduleRef = await Test.createTestingModule({
      controllers: [CommercialOfferController],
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
          useValue: { hasFreshElevation: () => Promise.resolve(true) },
        },
        TenancyLifecycleAuthority,
        CommercialOfferService,
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: async (ctx: {
          switchToHttp(): { getRequest(): Record<string, unknown> };
        }) => {
          const req = ctx.switchToHttp().getRequest();
          const sub = (req.headers as Record<string, string>)['x-test-subject'];
          req.user = {
            sub,
            userId: sub,
            sessionId: `session-${sub}`,
            actorSub,
            tenant_id: w.profiles.rows.find((r) => r.id === sub)?.tenant_id,
          };
          await requestAuthorizationSnapshot(w.prisma, req);
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterEach(async () => app.close());

  const list = (who: string) =>
    request(app.getHttpServer()).get(ROUTE).set('x-test-subject', who);

  it('a grant-only operator drafts, a second grant-only operator approves, and both list', async () => {
    const created = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-test-subject', AUTHOR)
      .send(draft);
    expect([created.status, created.body.state]).toEqual([201, 'draft']);
    const approved = await request(app.getHttpServer())
      .post(`${ROUTE}/${created.body.id}/approve`)
      .set('x-test-subject', APPROVER)
      .send({ intent_id: 'intent-approve-0001' });
    expect([approved.status, approved.body.state]).toEqual([201, 'approved']);
    expect((await list(AUTHOR)).status).toBe(200);
  });

  it('the author cannot approve their own draft', async () => {
    const created = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-test-subject', AUTHOR)
      .send(draft);
    const own = await request(app.getHttpServer())
      .post(`${ROUTE}/${created.body.id}/approve`)
      .set('x-test-subject', AUTHOR)
      .send({ intent_id: 'intent-approve-0001' });
    expect(own.status).toBe(409);
    expect(w.offers[0].state).toBe('draft');
  });

  it('a grant-only operator without a second factor is refused', async () => {
    secondFactor = false;
    expect((await list(AUTHOR)).status).toBe(403);
  });

  it('a support session is never admitted by the grant', async () => {
    actorSub = APPROVER;
    expect((await list(AUTHOR)).status).toBe(403);
  });

  it.each(['noGrant', 'revoked', 'expired', 'tenantRow'] as const)(
    'a platform_admin label without a usable grant is refused: %s',
    async (who) => {
      expect((await list(CALLER[who])).status).toBe(403);
    },
  );
});
