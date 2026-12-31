import type {
  ExecutionContext,
  INestApplication,
  ModuleMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  grantWorld,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ClassesGradeLevelsController } from '../classes/classes-grade-levels.controller';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { ClassesService } from '../classes/classes.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { grantCapability } from '../school-capability-grants/school-capability-grants.lifecycle.helper';
import { GradeLevelsService } from './grade-levels.service';

// Real controllers, RolesGuard, step-up guard, validation, services and grant
// readers. Only the session (SupabaseGuard) and persistence are synthetic.
const CAPABILITY = 'BP-ACADEMIC-LEVEL-001';
const ADMIN = '30000000-0000-4000-8000-000000000002';
const ROUTES = ['/academic/grade-levels', '/classes/grade-levels'];
const LEVEL = {
  name: 'Grade 1',
  code: 'G1',
  level: 1,
  education_level: 'primary',
};

let world: GrantWorld = grantWorld();
let actor: Row;
let app: INestApplication;
const db: Record<string | symbol, unknown> = {};
const prisma = new Proxy(db, {
  get: (_, key) => (world.db as Record<string | symbol, unknown>)[key],
});

const asAdmin = () => (actor = { sub: ADMIN, sessionId: 'admin-session' });
const asStaff = () => (actor = { sub: PERSON, sessionId: 'staff-session' });

function newSchool() {
  world = grantWorld({
    session_reauth_proofs: [
      {
        tenant_id: TENANT,
        user_id: ADMIN,
        session_id: 'admin-session',
        authenticated_at: new Date(),
        method: 'password',
      },
    ],
    // The step-up the grant route binds to one school (feature 30 FR-086).
    session_elevations: [
      {
        id: 'e1000000-0000-4000-8000-000000000001',
        tenant_id: TENANT,
        user_id: ADMIN,
        session_id: 'admin-session',
        purpose: 'ROLE_GRANT',
        revoked_at: null,
        granted_at: new Date(),
      },
    ],
  });
  world.rows('profiles').push({
    id: ADMIN,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  world.grant({
    principal_id: ADMIN,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
  });
  // This school has no published duty rules (feature 82 FR-017).
  (world.db as Record<string, unknown>).$queryRaw = (
    sql?: unknown,
  ) =>
    Promise.resolve(
      Array.isArray(sql) && sql.join('').includes('access_duty_')
        ? []
        : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
    );
}

beforeAll(async () => {
  const metadata: ModuleMetadata = {
    controllers: [AcademicGradeLevelsController, ClassesGradeLevelsController],
    providers: [
      GradeLevelsService,
      ClassesService,
      ClassesGradeLevelsService,
      { provide: PrismaService, useValue: prisma },
    ],
  };
  const module = await Test.createTestingModule(metadata)
    .useMocker((token) =>
      token === ConfigService
        ? { get: () => undefined }
        : typeof token === 'function'
          ? {}
          : undefined,
    )
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          tenant_id: TENANT,
          ...actor,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterAll(async () => app.close());
beforeEach(() => {
  newSchool();
  asStaff();
});

const server = () => request(app.getHttpServer());
const levels = () => world.rows('grade_levels');
const create = (route: string, body: object = {}) =>
  server()
    .post(route)
    .send({ ...LEVEL, ...body });
// The product's one grant writer: issuer, self, step-up and grantee rules run.
const issue = (personId: string, mfaVerified = true) =>
  grantCapability(
    world.db as never,
    {
      tenantId: TENANT,
      principalId: ADMIN,
      impersonated: false,
      mfaVerified,
    },
    {
      organizationId: SCHOOL,
      sessionId: 'admin-session',
      capability: CAPABILITY,
      personId,
      intentId: 'e0000000-0000-4000-8000-000000000001',
      effectiveTo: new Date(Date.now() + 86_400_000),
      reason: 'Sets up the class levels',
    },
  );
const refusal = (code: string) =>
  expect.objectContaining({ response: { code } });

describe('AS-YG2 a new school grants the first grade level', () => {
  it.each(ROUTES)(
    'the administrator grants it and that person creates on %s',
    async (route) => {
      await issue(PERSON);
      expect(world.rows('access_grants').filter((row) => !row.role)).toEqual([
        expect.objectContaining({
          operations: [CAPABILITY],
          principal_id: PERSON,
          granted_by: ADMIN,
        }),
      ]);

      asStaff();
      expect(world.rows('user_roles')).toEqual([]);
      const created = await create(route);
      expect(created.status).toBe(201);
      expect(levels()).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          code: 'G1',
        }),
      ]);
      const listed = await server().get('/academic/grade-levels');
      expect(listed.status).toBe(200);
      expect(listed.body.data).toEqual([
        expect.objectContaining({ code: 'G1' }),
      ]);
    },
  );

  it('the administrator cannot grant it to themselves', async () => {
    await expect(issue(ADMIN)).rejects.toEqual(
      refusal('CAPABILITY_GRANT_SELF'),
    );
    asAdmin();
    for (const route of ROUTES) expect((await create(route)).status).toBe(403);
    expect(levels()).toEqual([]);
  });

  it('the grant is refused without the step-up', async () => {
    await expect(issue(PERSON, false)).rejects.toEqual(
      refusal('CAPABILITY_GRANT_SECOND_FACTOR_REQUIRED'),
    );
    expect(world.rows('access_grants').filter((row) => !row.role)).toEqual([]);
  });
});

const label = (role: string) => () =>
  world.rows('user_roles').push({
    user_id: PERSON,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role,
  });

describe.each(ROUTES)('AS-YG3 refusals on POST %s', (route) => {
  it.each<[string, () => unknown]>([
    ['no grant', () => undefined],
    ['only an administrator role label', label('admin')],
    ['only an owner role label', label('owner')],
    [
      'only a school_administrator role grant',
      () =>
        world.grant({
          role: 'school_administrator',
          operations: [...ROLE_CAPABILITIES.school_administrator],
        }),
    ],
    [
      'a grant at a sibling school named as this one',
      () => world.named(CAPABILITY, { organization_id: SIBLING }),
    ],
    ['a withdrawn grant', () => world.revoke(world.named(CAPABILITY))],
    [
      'a support session',
      () => {
        world.named(CAPABILITY);
        actor = { ...actor, actorSub: ADMIN };
      },
    ],
  ])('refuses %s', async (_, arrange) => {
    arrange();
    const response = await create(route, { organization_id: SCHOOL });
    expect([403, 404]).toContain(response.status);
    expect(levels()).toEqual([]);
  });

  it('writes the granted school when the body says null', async () => {
    world.named(CAPABILITY);
    expect((await create(route, { organization_id: null })).status).toBe(201);
    expect(levels()).toEqual([
      expect.objectContaining({ organization_id: SCHOOL }),
    ]);
  });

  it('asks for the school when the person holds two', async () => {
    world.grant({ role: 'teacher', organization_id: SIBLING });
    world.named(CAPABILITY);
    world.named(CAPABILITY, { organization_id: SIBLING });
    expect((await create(route)).status).toBe(400);
    expect(levels()).toEqual([]);
    expect((await create(route, { organization_id: SIBLING })).status).toBe(
      201,
    );
    expect(levels()).toEqual([
      expect.objectContaining({ organization_id: SIBLING }),
    ]);
  });
});

describe('AS-YG3 refusals on GET /academic/grade-levels', () => {
  it.each<[string, () => unknown]>([
    ['no grant', () => undefined],
    [
      'only a school_administrator role grant',
      () =>
        world.grant({
          role: 'school_administrator',
          operations: [...ROLE_CAPABILITIES.school_administrator],
        }),
    ],
    ['a withdrawn grant', () => world.revoke(world.named(CAPABILITY))],
  ])('refuses %s', async (_, arrange) => {
    arrange();
    expect((await server().get('/academic/grade-levels')).status).toBe(403);
  });

  it('shows only the granted school', async () => {
    levels().push(
      { id: 'a', tenant_id: TENANT, organization_id: SCHOOL, code: 'A' },
      { id: 'b', tenant_id: TENANT, organization_id: SIBLING, code: 'B' },
    );
    world.named(CAPABILITY);
    const listed = await server().get('/academic/grade-levels');
    expect(listed.status).toBe(200);
    expect(listed.body.data).toEqual([expect.objectContaining({ code: 'A' })]);
  });
});
