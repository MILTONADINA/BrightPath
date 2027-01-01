/**
 * Feature 36 J135: the plan feature list, drafted by one operator and published
 * by another, on the whole migration chain (PGlite) with the real guards.
 * Faked: who is signed in and the second-factor proof. Operator grants seeded.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  seedTenant,
  startChainDb,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlanCatalogueAuthority } from './plan-catalogue-authority';
import { rosteredAuthority } from './plan-catalogue-authority.spec-helper';
import { EntitlementOperationMapController } from './entitlement-operation-map.controller';
import { EntitlementOperationMapService } from './entitlement-operation-map.service';
import { PlanFeatureCatalogController } from './plan-feature-catalog.controller';
import { PlanFeatureCatalogService } from './plan-feature-catalog.service';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionElevation: (_db: unknown, _sub: string, session: string | null) =>
    Promise.resolve(session === 'stepped-up' ? { factorId: 'factor' } : null),
  loadSessionAssurance: (_db: unknown, _sub: string, session: string) =>
    Promise.resolve(
      session === 'stepped-up' || session === 'lapsed'
        ? {
            elevation: {
              factorId: 'factor',
              elevatedAtMs: Date.now(),
              principalEpoch: 0,
            },
            hasVerifiedFactor: true,
          }
        : { elevation: null, hasVerifiedFactor: false },
    ),
}));

type Caller = {
  sub: string;
  tenant_id: string | null;
  sessionId: string;
  actorSub?: string;
  impersonationSessionId?: string;
};

const BASE = '/platform/plan-features';
const MAPS = '/platform/entitlement-operation-maps';
const KEY = 'fees.sms';

describe('feature 36 J135 the plan feature list is written by two operators', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let caller: Caller;
  let maker: string;
  let checker: string;
  let nobody: string;
  let unrostered: string;
  let tenant: string;
  let schooled: string;
  let labelled: string;
  let service: PlanFeatureCatalogService;

  const http = () => request(app.getHttpServer());
  const as = (sub: string, extra: Partial<Caller> = {}) => {
    caller = { sub, tenant_id: null, sessionId: 'stepped-up', ...extra };
  };

  async function person(tenantId: string | null = null) {
    const id = randomUUID();
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users (id) VALUES (${id}::uuid)`,
    );
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${`${id}@example.test`}, 'Test Person', 'active')
      ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = 'active'`);
    return id;
  }

  async function operator(tenantId: string | null = null) {
    const id = await person(tenantId);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.users (id, email, first_name, last_name)
      VALUES (${id}::uuid, ${`${id}@example.test`}, 'Test', 'Operator')
      ON CONFLICT (id) DO NOTHING`);
    await prisma.access_grants.create({
      data: {
        scope_kind: 'PLATFORM',
        principal_id: id,
        operations: ['saas.catalog.manage', 'saas.catalog.approve'],
        role: 'platform_operator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'x'.repeat(40),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
    return id;
  }

  const body = (over: Record<string, unknown> = {}) => ({
    intent_id: randomUUID(),
    feature_key: KEY,
    name: 'Fee reminders by SMS',
    is_active: true,
    reason: 'A paid feature',
    ...over,
  });
  const publish = (id: string, intent = randomUUID()) =>
    http().post(`${BASE}/${id}/publish`).send({ intent_id: intent });
  const draft = async (over: Record<string, unknown> = {}) => {
    as(maker);
    const made = await http().post(BASE).send(body(over)).expect(201);
    return (made.body as { id: string }).id;
  };
  const counts = async () => ({
    drafts: await prisma.plan_feature_drafts.count(),
    features: await prisma.plan_feature_catalog.count(),
  });

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    maker = await operator();
    checker = await operator();
    nobody = await person();
    unrostered = await operator();
    tenant = await seedTenant(prisma);
    // Rostered and holding a platform grant, but an account of a school.
    schooled = await operator(tenant);
    // Rostered and wearing the role label, with no grant.
    labelled = await person();
    await prisma.user_roles.create({
      data: { user_id: labelled, role: 'platform_admin' },
    });
    const module = await Test.createTestingModule({
      controllers: [
        PlanFeatureCatalogController,
        EntitlementOperationMapController,
      ],
      providers: [
        PlanFeatureCatalogService,
        EntitlementOperationMapService,
        {
          provide: PlanCatalogueAuthority,
          useFactory: () =>
            rosteredAuthority(
              () => prisma,
              () => [maker, checker, nobody, schooled, labelled],
            ),
        },
        { provide: PrismaService, useValue: prisma },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    })
      // Only the session: the identity provider cannot be called from a test.
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.use(
      (
        req: { user?: Caller; __bff?: boolean },
        _res: unknown,
        next: () => void,
      ) => {
        req.user = { ...caller };
        req.__bff = true;
        next();
      },
    );
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    service = module.get(PlanFeatureCatalogService);
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  it('publishes a second operator draft, which a map can then pick', async () => {
    const id = await draft();
    expect((await counts()).features).toBe(0);
    as(maker);
    await publish(id).expect(403);
    as(checker);
    await publish(id).expect(201);
    const choices = await http()
      .get(`${MAPS}/choices?kind=feature`)
      .expect(200);
    expect(choices.body).toMatchObject({
      items: [{ value: KEY, name: 'Fee reminders by SMS' }],
    });
    await publish(id).expect(409);
    const page = await http().get(BASE).expect(200);
    expect(page.body).toMatchObject({
      items: [{ id, newest: true, published_by: checker }],
      next_cursor: null,
    });
  });

  it('publishes only the newest draft of a key', async () => {
    const older = await draft({ name: 'Older name' });
    const newer = await draft({ name: 'Newer name', is_active: false });
    as(checker);
    await publish(older).expect(409);
    await publish(newer).expect(201);
    expect(
      await prisma.plan_feature_catalog.findUniqueOrThrow({
        where: { key: KEY },
      }),
    ).toMatchObject({ name: 'Newer name', is_active: false });
  });

  it.each([
    ['no roster entry', () => ({ sub: unrostered })],
    ['rostered with no grant', () => ({ sub: nobody })],
    ['the role label and no grant', () => ({ sub: labelled })],
    ['a school account', () => ({ sub: schooled, tenant_id: tenant })],
    ['a support session', () => ({ sub: maker, actorSub: checker })],
    ['no second factor', () => ({ sub: maker, sessionId: 'none' })],
  ])('refuses %s and writes nothing', async (_name, who) => {
    const before = await counts();
    const who_ = who();
    as(who_.sub, who_);
    const refused = await http().post(BASE).send(body());
    expect([403, 401]).toContain(refused.status);
    expect(await counts()).toEqual(before);
  });

  it('reads the second factor again after the lock and keeps the key free', async () => {
    const intent = randomUUID();
    const before = await counts();
    as(maker, { sessionId: 'lapsed' });
    const sent = body({ intent_id: intent, feature_key: 'fees.lapsed' });
    const refused = await http()
      .post(BASE)
      .set('Idempotency-Key', intent)
      .send(sent);
    expect(refused.status).toBe(403);
    expect(await counts()).toEqual(before);
    as(maker);
    await http()
      .post(BASE)
      .set('Idempotency-Key', intent)
      .send(sent)
      .expect(201);
  });

  it('proves no effect on a refusal before the first write', async () => {
    const id = await draft({ feature_key: 'fees.proof' });
    await expect(
      service.publish(maker, id, randomUUID(), 'stepped-up'),
    ).rejects.toMatchObject({ provenNoEffect: true });
    await expect(
      service.draft(maker, body({ feature_key: 'fees.proof2' }), 'lapsed'),
    ).rejects.toMatchObject({ provenNoEffect: true });
  });

  it('refuses the same intent with other content', async () => {
    const intent = randomUUID();
    await draft({ intent_id: intent, feature_key: 'fees.one' });
    await http()
      .post(BASE)
      .send(body({ intent_id: intent, feature_key: 'fees.two' }))
      .expect(409);
  });

  it('refuses a stored answer once the grant has ended', async () => {
    const intent = randomUUID();
    const sent = body({ intent_id: intent, feature_key: 'fees.replay' });
    as(maker);
    await http()
      .post(BASE)
      .set('Idempotency-Key', intent)
      .send(sent)
      .expect(201);
    await prisma.access_grants.updateMany({
      where: { principal_id: maker },
      data: { status: 'REVOKED' },
    });
    await http()
      .post(BASE)
      .set('Idempotency-Key', intent)
      .send(sent)
      .expect(403);
  });

  it('lets no backend role write the catalogue past the functions', async () => {
    const [grants] = await prisma.$queryRaw<
      { insert: boolean; update: boolean }[]
    >(Prisma.sql`SELECT
      has_table_privilege('service_role', 'public.plan_feature_catalog', 'INSERT') AS insert,
      has_table_privilege('authenticated', 'public.plan_feature_catalog', 'UPDATE') AS update`);
    expect(grants).toEqual({ insert: false, update: false });
  });
});
