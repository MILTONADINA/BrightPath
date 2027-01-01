/**
 * Feature 36 J135 (FR-010) on a real database: the operation-map routes with the
 * real grant and MFA guards, PrismaService and the whole migration chain
 * (PGlite), read back through the suspension resolver. Faked: who is signed in
 * and the second-factor proof. The operator grant rows are seeded (no product
 * route is exercised here to write them).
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
import { resolveMappedOperations } from '../tenancy-lifecycle/entitlement-suspension.helper';
import { EntitlementOperationMapController } from './entitlement-operation-map.controller';
import { EntitlementOperationMapService } from './entitlement-operation-map.service';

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

const BASE = '/platform/entitlement-operation-maps';
const FEATURE = 'maps.reports';
const OPERATION = 'platform.plan_entitlements.list';

describe('feature-36 J135 entitlement operation maps on the migration chain', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let caller: Caller;
  let maker: string;
  let checker: string;
  let nobody: string;
  let operation: string;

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
    reason: 'Reports are a paid feature',
    entries: [{ entitlement_key: FEATURE, operation_id: operation }],
    ...over,
  });
  const publish = (version: number, intent = randomUUID()) =>
    http().post(`${BASE}/${version}/publish`).send({ intent_id: intent });
  const counts = async () =>
    (
      await prisma.$queryRaw<{ rows: number; approved: number }[]>(Prisma.sql`
        SELECT count(*)::int AS rows,
          count(*) FILTER (WHERE state = 'approved')::int AS approved
        FROM public.entitlement_operation_maps`)
    )[0];

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    maker = await operator();
    checker = await operator();
    nobody = await person();
    operation = OPERATION;
    await prisma.plan_feature_catalog.create({
      data: { key: FEATURE, name: 'Reports', is_active: true },
    });
    const module = await Test.createTestingModule({
      controllers: [EntitlementOperationMapController],
      providers: [
        EntitlementOperationMapService,
        {
          provide: PlanCatalogueAuthority,
          useFactory: () =>
            rosteredAuthority(
              () => prisma,
              () => [maker, checker, nobody],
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
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  it('offers features and tenant operations as pickable lists', async () => {
    as(maker);
    const features = await http().get(`${BASE}/choices?kind=feature`);
    expect(features.status).toBe(200);
    expect(features.body).toMatchObject({
      items: [{ value: FEATURE, name: 'Reports' }],
      pagination: 'LIVE_KEYSET',
    });
    const operations = await http().get(
      `${BASE}/choices?kind=operation&limit=100`,
    );
    expect(operations.status).toBe(200);
    const page = operations.body as { items: { value: string }[] };
    expect(page.items.length).toBeGreaterThan(0);
    // The operator's own control-plane routes are not tenant entitlements.
    expect(page.items.map((i) => i.value)).not.toContain(OPERATION);
    operation = page.items[0].value;
  });

  it('refuses a key or operation that is on neither list and writes nothing', async () => {
    as(maker);
    for (const entry of [
      { entitlement_key: 'maps.unknown', operation_id: operation },
      { entitlement_key: FEATURE, operation_id: 'made.up.operation' },
      { entitlement_key: FEATURE, operation_id: OPERATION },
    ]) {
      await http()
        .post(BASE)
        .send(body({ entries: [entry] }))
        .expect(409);
    }
    expect(await counts()).toEqual({ rows: 0, approved: 0 });
  });

  it('a granted operator drafts and only a second one publishes', async () => {
    as(maker);
    const request_ = body();
    const made = await http().post(BASE).send(request_);
    expect(made.status).toBe(201);
    const version = (made.body as { map_version: number }).map_version;
    // An exact replay returns the first draft; a changed one conflicts.
    const again = await http().post(BASE).send(request_).expect(201);
    expect((again.body as { map_version: number }).map_version).toBe(version);
    await http()
      .post(BASE)
      .send({ ...request_, reason: 'Something else' })
      .expect(409);
    await expect(
      resolveMappedOperations(prisma, version, [FEATURE]),
    ).rejects.toThrow('No approved operation map');

    // The drafter.
    await publish(version).expect(403);
    // No live grant.
    as(nobody);
    await publish(version).expect(403);
    await http().get(BASE).expect(403);
    await http().get(`${BASE}/${version}`).expect(403);
    await http().get(`${BASE}/choices?kind=feature`).expect(403);
    await http().post(BASE).send(body()).expect(403);
    // A school's own person, even when a platform grant row names them.
    const tenant = await seedTenant(prisma);
    const school = await operator(tenant);
    as(school, { tenant_id: tenant });
    await publish(version).expect(403);
    await http().post(BASE).send(body()).expect(403);
    // No second-factor proof.
    as(checker, { sessionId: 'password-only' });
    await publish(version).expect(403);
    await http().post(BASE).send(body()).expect(403);
    // A support session, by either marker.
    for (const marker of [
      { actorSub: maker },
      { impersonationSessionId: randomUUID() },
    ]) {
      as(checker, marker);
      await publish(version).expect(403);
      await http().post(BASE).send(body()).expect(403);
      await http().get(BASE).expect(403);
    }
    expect(await counts()).toEqual({ rows: 1, approved: 0 });

    as(checker);
    const intent = randomUUID();
    const published = await publish(version, intent).expect(201);
    expect(published.body).toMatchObject({
      map_version: version,
      state: 'approved',
      drafted_by: maker,
      approved_by: checker,
      entries: [{ entitlement_key: FEATURE, operation_id: operation }],
    });
    await publish(version, intent).expect(201);
    await publish(version).expect(409);
    await publish(version + 100).expect(404);
    expect(await resolveMappedOperations(prisma, version, [FEATURE])).toEqual([
      operation,
    ]);
  });

  it('lists versions newest first in keyset pages', async () => {
    as(maker);
    await http().post(BASE).send(body()).expect(201);
    const first = await http().get(`${BASE}?limit=1`).expect(200);
    const page = first.body as {
      items: { map_version: number; entry_count: number }[];
      next_cursor: number;
      operator_id: string;
    };
    expect(page).toMatchObject({
      operator_id: maker,
      pagination: 'LIVE_KEYSET',
      items: [{ state: 'draft', entry_count: 1 }],
    });
    const second = await http()
      .get(`${BASE}?limit=1&cursor=${page.next_cursor}`)
      .expect(200);
    expect(second.body).toMatchObject({
      items: [{ state: 'approved' }],
      next_cursor: null,
    });
    await http().get(`${BASE}?limit=101`).expect(400);
  });

  const draftVersion = async () => {
    as(maker);
    const made = await http().post(BASE).send(body()).expect(201);
    return (made.body as { map_version: number }).map_version;
  };

  it('publishes only the newest draft that was read', async () => {
    const older = await draftVersion();
    const newer = await draftVersion();
    as(checker);
    await publish(older).expect(409);
    await publish(newer).expect(201);
  });

  it('refuses a proof that ran out before the write, and keeps the intent free', async () => {
    const version = await draftVersion();
    const before = await counts();
    // The request's own proof still passes; the read inside the write does not.
    as(checker, { sessionId: 'lapsed' });
    const intent = randomUUID();
    const refused = await publish(version, intent).expect(403);
    expect(refused.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    expect(await counts()).toEqual(before);
    as(checker);
    await publish(version, intent).expect(201);
  });

  it('gives a stored answer only to an operator who still holds the duty', async () => {
    const version = await draftVersion();
    as(checker);
    const intent = randomUUID();
    const send = () => publish(version, intent).set('Idempotency-Key', intent);
    await send().expect(201);
    await send().expect(201);
    const ended = await prisma.access_grants.updateMany({
      where: { principal_id: checker },
      data: { effective_to: new Date(Date.now() - 1000) },
    });
    expect(ended.count).toBe(1);
    await send().expect(403);
    await prisma.access_grants.updateMany({
      where: { principal_id: checker },
      data: { effective_to: null },
    });
  });

  it('leaves the two database functions the only writers', async () => {
    const [grants] = await prisma.$queryRaw<Record<string, boolean>[]>(
      Prisma.sql`SELECT
        has_table_privilege('service_role', 'public.entitlement_operation_maps', 'INSERT') AS insert,
        has_table_privilege('service_role', 'public.entitlement_operation_maps', 'UPDATE') AS update,
        has_table_privilege('service_role', 'public.entitlement_operation_maps', 'SELECT') AS select`,
    );
    expect(grants).toEqual({ insert: false, update: false, select: true });
    await expect(
      prisma.$executeRaw(Prisma.sql`
        UPDATE public.entitlement_operation_maps SET source_ref = 'rewritten'
        WHERE state = 'approved'`),
    ).rejects.toThrow(/approved/);
  });
});
