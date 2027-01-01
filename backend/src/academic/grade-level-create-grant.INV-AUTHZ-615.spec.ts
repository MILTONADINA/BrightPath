/**
 * Feature 30 AS-GL4, INV-AUTHZ-615: the Grade Levels screen's create and school
 * list over the real routes, guard chain, validation and services. Only the
 * session and persistence are synthetic; the holder has no user_roles row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicGradeLevelSetupController } from '../academic-grade-level-setup.controller';
import {
  OTHER_TENANT,
  PAST,
  SCHOOL,
  SIBLING,
  TENANT,
  grantWorld,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { createGradeLevelOnGrant } from './grade-level-create-intent.helper';

const HOLDER = '30000000-0000-4000-8000-000000000009';
const COLLEAGUE = '30000000-0000-4000-8000-00000000000a';

let world: GrantWorld = grantWorld();
let actor: Row;
let app: INestApplication;
const prisma = new Proxy({} as Record<string | symbol, unknown>, {
  get: (_, key) => (world.db as Record<string | symbol, unknown>)[key],
});
const session = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest<{ user: object }>().user = {
      tenant_id: TENANT,
      ...actor,
    };
    return true;
  },
};

const holding = (overrides: Row = {}) =>
  world.grant({
    principal_id: HOLDER,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
    ...overrides,
  });
const body = (overrides: Row = {}): Row => ({
  intent_id: randomUUID(),
  organization_id: SCHOOL,
  name: 'Grade 1',
  code: 'G1',
  level: 1,
  education_level: 'primary',
  ...overrides,
});
const post = (data: Row) =>
  request(app.getHttpServer()).post('/academic/grade-levels').send(data);
const written = () => [
  ...world.rows('grade_levels'),
  ...world.rows('academic_effect_intents'),
];

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [AcademicGradeLevelSetupController],
    providers: [{ provide: PrismaService, useValue: prisma }],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(session)
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterAll(async () => app.close());
beforeEach(() => {
  actor = { sub: HOLDER, sessionId: 'holder' };
  world = grantWorld();
});

describe('INV-AUTHZ-615 POST /academic/grade-levels', () => {
  it('writes the level and its intent at the granted school', async () => {
    holding();
    const sent = body();
    const response = await post(sent);
    expect(response.status).toBe(201);
    expect(world.rows('grade_levels')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        code: 'G1',
      }),
    ]);
    expect(world.rows('academic_effect_intents')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        operation: 'GRADE_LEVEL_CREATE',
        idempotency_key: sent.intent_id,
        actor_id: HOLDER,
      }),
    ]);
  });

  it.each<[string, () => unknown]>([
    ['a person with no grant', () => undefined],
    [
      'a role label only',
      () =>
        world
          .rows('user_roles')
          .push({ user_id: HOLDER, tenant_id: TENANT, role: 'admin' }),
    ],
    [
      'a teacher grant',
      () =>
        holding({
          role: 'teacher',
          operations: [...ROLE_CAPABILITIES.teacher],
        }),
    ],
    [
      'a grant at a sibling school',
      () => holding({ organization_id: SIBLING }),
    ],
    ["another tenant's grant", () => holding({ tenant_id: OTHER_TENANT })],
    ['an ended grant', () => holding({ effective_to: PAST })],
    ['a withdrawn grant', () => world.revoke(holding())],
    [
      'a support session',
      () => {
        holding();
        actor = { ...actor, actorSub: randomUUID() };
      },
    ],
  ])('refuses %s and writes nothing', async (_, arrange) => {
    arrange();
    expect([403, 404]).toContain((await post(body())).status);
    expect(written()).toHaveLength(0);
  });

  it('refuses a grant withdrawn while the request waited for the lock', async () => {
    const grant = holding();
    (world.db as Record<string, unknown>).$executeRaw = () => {
      world.revoke(grant);
      return Promise.resolve(1);
    };
    expect((await post(body())).status).toBe(403);
    expect(written()).toHaveLength(0);
  });

  it('answers a repeat with the first result and writes nothing more', async () => {
    holding();
    const sent = body();
    const first = await post(sent);
    const again = await post(sent).set('Idempotency-Key', randomUUID());
    expect(again.status).toBe(201);
    expect(again.body).toEqual(first.body);
    expect(world.rows('grade_levels')).toHaveLength(1);
  });

  it('refuses a stored answer once the grant is withdrawn', async () => {
    const grant = holding();
    const sent = body();
    await post(sent);
    world.revoke(grant);
    expect((await post(sent)).status).toBe(403);
  });

  it.each<[string, Row]>([
    ['other content', { name: 'Grade 2' }],
    ['another school', { organization_id: SIBLING }],
  ])('refuses the same intent with %s', async (_, change) => {
    holding();
    holding({ organization_id: SIBLING });
    const sent = body();
    await post(sent);
    expect((await post({ ...sent, ...change })).status).toBe(409);
    expect(world.rows('grade_levels')).toHaveLength(1);
  });

  it('refuses the same intent from another person', async () => {
    holding();
    holding({ principal_id: COLLEAGUE });
    const sent = body();
    await post(sent);
    actor = { sub: COLLEAGUE, sessionId: 'colleague' };
    expect((await post(sent)).status).toBe(409);
    expect(world.rows('grade_levels')).toHaveLength(1);
  });

  it('marks a refusal of the writing transaction as proven no effect', async () => {
    const write = (actorId: string, dto: Row) =>
      createGradeLevelOnGrant(prisma, actorId, TENANT, dto as never);
    const sent = body();
    await expect(write(HOLDER, sent)).rejects.toMatchObject({
      status: 403,
      provenNoEffect: true,
    });
    holding();
    await write(HOLDER, sent);
    await expect(
      write(HOLDER, { ...sent, name: 'Grade 2' }),
    ).rejects.toMatchObject({ status: 409, provenNoEffect: true });
  });

  // SEC-025: a create can never name no school, so it is never tenant-wide.
  it('refuses a null school', async () => {
    holding();
    expect((await post(body({ organization_id: null }))).status).toBe(400);
    expect(written()).toHaveLength(0);
  });

  it.each(['intent_id', 'organization_id'])(
    'refuses a body without %s',
    async (field) => {
      holding();
      const sent = body();
      delete sent[field];
      expect((await post(sent)).status).toBe(400);
      expect(written()).toHaveLength(0);
    },
  );
});

describe('AS-GL4 GET /academic/grade-level-schools', () => {
  const get = (query = '') =>
    request(app.getHttpServer()).get(`/academic/grade-level-schools${query}`);

  it('answers exactly the held schools, a page at a time', async () => {
    holding();
    holding({ organization_id: SIBLING });
    const first = await get('?limit=1');
    expect(first.body).toMatchObject({
      data: [{ id: SCHOOL }],
      meta: { hasMore: true, nextCursor: SCHOOL },
    });
    const second = await get(`?limit=1&after=${SCHOOL}`);
    expect(second.body).toMatchObject({
      data: [{ id: SIBLING }],
      meta: { hasMore: false, nextCursor: null },
    });
  });

  it('refuses a person with no grant and a page over 100', async () => {
    expect((await get()).status).toBe(403);
    holding();
    expect((await get('?limit=101')).status).toBe(400);
  });
});
