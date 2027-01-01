/**
 * Feature 36 J112 J113 J114 on the whole migration chain (PGlite): the real
 * routes, guards, grant rows and roster mark. Faked: who is signed in and the
 * identity provider's second factor and step-up proofs, and the role rule of
 * the plan builder's reads.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { rosterFixture } from '../auth/role-grants/authority-source.spec-helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { BillingCatalogController } from '../billing/billing-catalog.controller';
import { BillingCatalogService } from '../billing/billing-catalog.service';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { startChainDb } from '../enrolment-read/enrolment-read-db.spec-helper';
import { planScreensGrants } from '../platform/plan-screens-grants.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard } from '../auth/roles.guard';
import {
  PriceCatalogueController,
  PriceCatalogueWriteGuard,
} from './price-catalogue.controller';
import { PriceCatalogueService } from './price-catalogue.service';
import { SessionElevationTenancyLifecycleStepUp } from './session-elevation-step-up.adapter';
import {
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
let factorLive = true;
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionElevation: () =>
    Promise.resolve(
      factorLive
        ? { factorId: 'f', elevatedAtMs: Date.now(), principalEpoch: 0 }
        : null,
    ),
}));

const DAY = 86_400_000;
const DUTIES = ['saas.price_catalog.draft', 'saas.price_catalog.publish'];

describe('feature-36 J112 J113 J114 price catalogue', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let maker: string;
  let checker: string;
  let labelled: string;
  let caller: Record<string, unknown>;
  let stepUp = true;
  /** Runs inside the writing transaction's step-up read, after the lock. */
  let whileWaiting:
    ((tx: Prisma.TransactionClient) => Promise<unknown>) | null = null;

  const as = (sub: string, extra: Record<string, unknown> = {}) => {
    caller = { sub, userId: sub, tenant_id: null, sessionId: 's', ...extra };
  };
  const http = () => request(app.getHttpServer());
  const path = '/platform/price-catalogue';
  const addon = (over: object = {}) => ({
    intent_id: randomUUID(),
    kind: 'ADDON',
    action: 'OFFER',
    key: 'sms_pack',
    name: 'SMS pack',
    price: '250.00',
    currency: 'KES',
    reason: 'New add-on',
    ...over,
  });
  const count = async () =>
    (
      await prisma.$queryRaw<{ n: number }[]>(
        Prisma.sql`SELECT count(*)::int AS n FROM public.plan_catalogue_versions`,
      )
    )[0].n;

  async function person() {
    const id = randomUUID();
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users (id) VALUES (${id}::uuid)`,
    );
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.profiles (id, email, full_name, status)
      VALUES (${id}::uuid, ${`${id}@example.test`}, 'Test Person', 'active')
      ON CONFLICT (id) DO UPDATE SET status = 'active'`);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.users (id, email, first_name, last_name)
      VALUES (${id}::uuid, ${`${id}@example.test`}, 'Test', 'Operator')
      ON CONFLICT (id) DO NOTHING`);
    return id;
  }

  const grant = (id: string) =>
    prisma.access_grants.create({
      data: {
        scope_kind: 'PLATFORM',
        principal_id: id,
        operations: ['saas.catalog.manage'],
        role: 'platform_operator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - DAY),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
  const endGrant = (id: string, end: Date | null) =>
    prisma.access_grants.updateMany({
      where: { principal_id: id },
      data: { effective_to: end },
    });
  const ended = () => new Date(Date.now() - 1000);

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    maker = await person();
    checker = await person();
    labelled = await person();
    await grant(maker);
    await grant(checker);
    const roster = rosterFixture({
      sequence: 1,
      issuedAt: new Date(Date.now() - DAY / 2),
      expiresAt: new Date(Date.now() + DAY / 2),
      rawEntries: [maker, checker].map((person_id) => ({
        person_id,
        capabilities: DUTIES,
        effective_from: new Date(Date.now() - DAY / 2).toISOString(),
        expires_at: new Date(Date.now() + DAY / 2).toISOString(),
        revoked: false,
      })),
    }).current();

    const module = await Test.createTestingModule({
      controllers: [PriceCatalogueController, BillingCatalogController],
      providers: [
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            context: {
              policy: { sessionHandle: () => 'test' },
              store: {
                load: () =>
                  Promise.resolve({
                    binding: {
                      userId: caller.sub,
                      tenantId: null,
                      sessionId: 's',
                      generation: 1,
                    },
                  }),
              },
              crypto: { digestHandle: () => 'test' },
            },
            purposeElevation: {
              isElevated: async (_c: object, _p: string, tx?: object) => {
                if (tx && whileWaiting)
                  await whileWaiting(tx as Prisma.TransactionClient);
                return stepUp;
              },
            },
          },
        },
        IdempotencyInterceptor,
        PriceCatalogueService,
        PriceCatalogueWriteGuard,
        SessionElevationTenancyLifecycleStepUp,
        BillingCatalogService,
        RolesGuard,
        TenancyLifecycleAuthority,
        AuthoritySourceResolver,
        ...planScreensGrants,
        {
          provide: TENANCY_LIFECYCLE_STEP_UP,
          useClass: SessionElevationTenancyLifecycleStepUp,
        },
        {
          provide: OPERATOR_ROSTER_SOURCE,
          useValue: { current: () => Promise.resolve(roster) },
        },
        {
          provide: OPERATOR_ROSTER_MARK,
          useValue: new PrismaOperatorRosterMark(prisma),
        },
        {
          provide: TENANT_OWNER_RECORD_SOURCE,
          useClass: PrismaTenantOwnerRecords,
        },
        {
          provide: TENANT_OWNER_STEP_UP_SOURCE,
          useValue: { latestStepUp: () => Promise.resolve(null) },
        },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      // The builder reads are not this item: their role rule is faked.
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.use(
      (
        req: { user?: object; __bff?: boolean },
        _r: unknown,
        next: () => void,
      ) => {
        req.user = { ...caller };
        req.__bff = true;
        next();
      },
    );
    app.useGlobalInterceptors(module.get(IdempotencyInterceptor));
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  beforeEach(() => {
    stepUp = true;
    factorLive = true;
    whileWaiting = null;
  });

  const draftAndPublish = async (body: object) => {
    as(maker);
    const drafted = await http().post(path).send(body).expect(201);
    as(checker);
    await http()
      .post(`${path}/${drafted.body.id}/publications`)
      .send({ intent_id: randomUUID() })
      .expect(201);
    return drafted.body as { id: string };
  };

  it('publishes each kind for the plan builder to read', async () => {
    await draftAndPublish(addon());
    await draftAndPublish({
      intent_id: randomUUID(),
      kind: 'PARAMETER',
      action: 'OFFER',
      key: 'max_seats',
      name: 'Seats',
      unit: 'seat',
      currency: 'KES',
      lines: [{ min_units: 1, max_units: 500, amount: '8.50' }],
      reason: 'Seat price',
    });
    await draftAndPublish({
      intent_id: randomUUID(),
      kind: 'PRICING_RULE',
      action: 'OFFER',
      key: 'multi_school',
      name: 'Several schools',
      lines: [{ min_units: 2, max_units: 9, rate: '10' }],
      reason: 'Group discount',
    });
    as(labelled, { role: 'platform_admin' });
    const addons = await http().get('/addon-catalog').expect(200);
    expect(addons.body).toMatchObject([
      { key: 'sms_pack', price: '250', currency: 'KES' },
    ]);
    const parameters = await http().get('/parameter-catalog').expect(200);
    expect(parameters.body[0].pricing_tiers).toEqual([
      { min: 1, max: 500, price_per_unit: '8.50' },
    ]);
    const rules = await http().get('/pricing-rules').expect(200);
    expect(rules.body[0].config).toEqual({
      tiers: [{ min_schools: 2, max_schools: 9, discount_pct: 10 }],
    });

    as(maker);
    const list = await http().get(`${path}?kind=ADDON`).expect(200);
    expect(list.body.items[0]).toMatchObject({
      price: '250.00',
      published_by: checker,
      latest: true,
    });

    await draftAndPublish(
      addon({
        action: 'RETIRE',
        name: undefined,
        price: undefined,
        currency: undefined,
      }),
    );
    as(labelled, { role: 'platform_admin' });
    expect((await http().get('/addon-catalog').expect(200)).body).toEqual([]);
  });

  it('refuses without the grant, the duty, the step-up or a second person', async () => {
    const before = await count();
    as(labelled, { role: 'platform_admin' });
    await http().post(path).send(addon()).expect(403);
    await http().get(`${path}?kind=ADDON`).expect(403);
    as(maker, { actorSub: labelled, impersonationSessionId: randomUUID() });
    await http().post(path).send(addon()).expect(403);
    as(maker, { tenant_id: randomUUID() });
    stepUp = false;
    await http().post(path).send(addon()).expect(403);
    stepUp = true;
    await endGrant(maker, ended());
    as(maker);
    await http().post(path).send(addon()).expect(403);
    await endGrant(maker, null);
    expect(await count()).toBe(before);
    const drafted = await http().post(path).send(addon()).expect(201);
    const own = await http()
      .post(`${path}/${drafted.body.id}/publications`)
      .send({ intent_id: randomUUID() })
      .expect(403);
    expect(JSON.stringify(own.body)).toContain('SECOND_OPERATOR_REQUIRED');
  });

  it.each([
    [
      'the second factor ends',
      (_tx: Prisma.TransactionClient) => Promise.resolve((factorLive = false)),
    ],
    [
      'the grant ends',
      (tx: Prisma.TransactionClient) =>
        tx.access_grants.updateMany({
          where: { principal_id: maker },
          data: { effective_to: ended() },
        }),
    ],
  ])('writes nothing when %s during the lock wait', async (_name, change) => {
    const before = await count();
    const body = addon();
    const key = randomUUID();
    as(maker);
    whileWaiting = change;
    const refused = await http()
      .post(path)
      .set('Idempotency-Key', key)
      .send(body);
    expect([401, 403]).toContain(refused.status);
    expect(await count()).toBe(before);
    whileWaiting = null;
    factorLive = true;
    await endGrant(maker, null);
    await http().post(path).set('Idempotency-Key', key).send(body).expect(201);
  });

  it('gives a stored answer only to a holder of the live grant', async () => {
    const body = addon();
    const key = randomUUID();
    as(maker);
    const send = () => http().post(path).set('Idempotency-Key', key).send(body);
    const first = await send().expect(201);
    const again = await send().expect(201);
    expect(again.body.id).toBe(first.body.id);
    await endGrant(maker, ended());
    await send().expect(403);
    await endGrant(maker, null);
  });

  it('gives a stored answer as the record is now, not as it was', async () => {
    const body = addon({ key: 'replayed' });
    const key = randomUUID();
    as(maker);
    const send = () => http().post(path).set('Idempotency-Key', key).send(body);
    expect((await send().expect(201)).body.latest).toBe(true);
    await http()
      .post(path)
      .send(addon({ key: 'replayed' }))
      .expect(201);
    expect((await send().expect(201)).body.latest).toBe(false);
  });

  it('binds one intent to one content and publishes only the newest draft', async () => {
    as(maker);
    const body = addon({ key: 'storage' });
    const first = await http().post(path).send(body).expect(201);
    const key = randomUUID();
    await http()
      .post(path)
      .set('Idempotency-Key', key)
      .send({ ...body, price: '1.00' })
      .expect(409);
    // The refusal wrote nothing, so the key is free for the drafted content.
    await http().post(path).set('Idempotency-Key', key).send(body).expect(201);
    await http()
      .post(path)
      .send(addon({ key: 'storage' }))
      .expect(201);
    as(checker);
    await http()
      .post(`${path}/${first.body.id}/publications`)
      .send({ intent_id: randomUUID() })
      .expect(409);
  });

  it('refuses a shape the plan builder cannot price', async () => {
    as(maker);
    const before = await count();
    await http()
      .post(path)
      .send({
        intent_id: randomUUID(),
        kind: 'PARAMETER',
        action: 'OFFER',
        key: 'max_seats',
        name: 'Seats',
        unit: 'seat',
        currency: 'KES',
        lines: [
          { min_units: 1, max_units: 500, amount: '8.50' },
          { min_units: 500, max_units: 900, amount: '8.00' },
        ],
        reason: 'Overlap',
      })
      .expect(409);
    expect(await count()).toBe(before);
  });
});
