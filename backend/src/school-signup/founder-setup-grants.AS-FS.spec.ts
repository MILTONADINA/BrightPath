import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { GradeLevelsService } from '../academic/grade-levels.service';
import { AcademicCalendarVersionController } from '../academic-versions/academic-calendar-version.controller';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  SCHOOL,
  SIBLING,
  TENANT,
  grantWorld,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { isSchoolCapability } from '../auth/role-grants/school-capability.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ClassesGradeLevelsController } from '../classes/classes-grade-levels.controller';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { ClassesService } from '../classes/classes.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { UxJourneysModule } from '../ux-journeys/ux-journeys.module';
import { PolicySignupFounderIssuer } from './school-signup-policy-issuer.helper';
import { FOUNDER_SETUP_CAPABILITIES } from './school-signup-setup-grants.helper';

// Real controllers, guards, validation, services and grant readers over the
// grants the production sign-up issuer writes. Only the session (SupabaseGuard)
// and persistence are synthetic. No user_roles row exists.
const FOUNDER = '30000000-0000-4000-8000-000000000001';
const SECOND_ADMIN = '30000000-0000-4000-8000-000000000003';
const POLICY = '70000000-0000-4000-8000-000000000001';
const LEVEL_ID = 'BP-ACADEMIC-LEVEL-001';
const SETUP = [
  LEVEL_ID,
  'BP-ACADEMIC-CALENDAR-001',
  'BP-ACADEMIC-COHORT-001',
  'BP-INVITATION-ISSUE-001',
];
const ROUTES = ['/academic/grade-levels', '/classes/grade-levels'];
const BODY = {
  name: 'Grade 1',
  code: 'G1',
  level: 1,
  education_level: 'primary',
};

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

/** A new one-person school: the founder's grants come from the sign-up writer. */
async function signUp() {
  world = grantWorld();
  world.rows('access_grants').length = 0;
  world.rows('profiles').push({
    id: SECOND_ADMIN,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  (world.db as Record<string, unknown>).$queryRaw = (
    strings: TemplateStringsArray,
  ) => {
    const sql = strings.join('?');
    return Promise.resolve(
      sql.includes('school_signup_policy_versions')
        ? [{ id: POLICY, version: 1 }]
        : [{ now: new Date(Date.now() - 1000) }],
    );
  };
  await new PolicySignupFounderIssuer().issue(
    world.db as never,
    {
      tenantId: TENANT,
      schoolId: SCHOOL,
      organizationId: SCHOOL,
      signupId: randomUUID(),
    },
    FOUNDER,
  );
  (world.db as Record<string, unknown>).$queryRaw = () =>
    Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]);
}

const named = () => world.rows('access_grants').filter((g) => g.role === null);
const levels = () => world.rows('grade_levels');
const server = () => request(app.getHttpServer());
const create = (route: string, school = SCHOOL) =>
  server()
    .post(route)
    .send({ ...BODY, organization_id: school });

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [
      AcademicGradeLevelsController,
      ClassesGradeLevelsController,
      AcademicCalendarVersionController,
      AcademicCohortVersionController,
    ],
    providers: [
      GradeLevelsService,
      ClassesService,
      ClassesGradeLevelsService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker((token) =>
      token === ConfigService
        ? { get: () => undefined }
        : typeof token === 'function'
          ? {}
          : undefined,
    )
    .overrideGuard(SupabaseGuard)
    .useValue(session)
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterAll(async () => app.close());
beforeEach(async () => {
  actor = { sub: FOUNDER, sessionId: 'founder-session' };
  await signUp();
});

describe('AS-FS1 the founding sign-up issues the named set-up grants', () => {
  it('writes the closed list at exactly that school, from the policy issuer', () => {
    expect(named().map((g) => g.operations)).toEqual(SETUP.map((id) => [id]));
    for (const grant of named()) {
      expect(grant).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: FOUNDER,
        granted_by: POLICY,
        scope_kind: 'SCHOOL',
        delegable: false,
        mfa_condition: 'NONE',
        effective_to: null,
        purposes: [],
      });
    }
    expect(new Set(named().map((g) => g.intent_id)).size).toBe(SETUP.length);
    const issued = world
      .rows('access_grant_events')
      .filter((e) => named().some((g) => g.id === e.grant_id));
    expect(issued).toHaveLength(SETUP.length);
    for (const event of issued) {
      expect(event).toMatchObject({ kind: 'ISSUED', actor_id: POLICY });
      expect(event.reason).toMatch(/^founder-setup:signup:[0-9a-f-]{36}$/);
    }
    expect(world.rows('user_roles')).toEqual([]);
  });

  it.each(ROUTES)(
    'the founder creates the first grade level on %s',
    async (route) => {
      expect((await create(route)).status).toBe(201);
      expect(levels()).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          code: 'G1',
        }),
      ]);
      const listed = await server().get('/academic/grade-levels');
      expect(listed.status).toBe(200);
      expect(listed.body.data).toHaveLength(1);
      expect(listed.body.pagination).toBe('LIVE_KEYSET');
    },
  );
});

describe.each(ROUTES)('AS-FS2 refusals on POST %s', (route) => {
  it.each<[string, () => unknown, string]>([
    [
      'a second administrator with only the role grant',
      () => {
        world.grant({
          principal_id: SECOND_ADMIN,
          role: 'school_administrator',
          operations: [...ROLE_CAPABILITIES.school_administrator],
        });
        actor = { sub: SECOND_ADMIN, sessionId: 'second' };
      },
      SCHOOL,
    ],
    ['the founder at another school', () => undefined, SIBLING],
    [
      'the founder in a support session',
      () => {
        actor = { ...actor, actorSub: SECOND_ADMIN };
      },
      SCHOOL,
    ],
  ])('refuses %s', async (_, arrange, school) => {
    arrange();
    expect([403, 404]).toContain((await create(route, school)).status);
    expect(levels()).toEqual([]);
  });
});

describe('AS-FS3 the named set-up grants admit no publication', () => {
  // The calendar and cohort acts include publishing. Their ids are stored only:
  // a reader for one must exclude publication before it joins the catalogue.
  it('only the grade-level id of the list has a school-grant reader', () => {
    expect(FOUNDER_SETUP_CAPABILITIES.filter(isSchoolCapability)).toEqual([
      LEVEL_ID,
    ]);
  });

  // A staff member who holds only copies of the founder's named rows.
  beforeEach(() => {
    const rows = named().map((g) => ({
      ...g,
      id: randomUUID(),
      principal_id: SECOND_ADMIN,
    }));
    world.grant({
      principal_id: SECOND_ADMIN,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
    });
    world.rows('access_grants').push(...rows);
    actor = { sub: SECOND_ADMIN, sessionId: 'second' };
  });

  it.each([
    `/academic/calendars/${randomUUID()}/publish`,
    '/academic/cohorts',
    `/academic/cohorts/${randomUUID()}/supersede`,
  ])('refuses POST %s', async (path) => {
    expect((await server().post(path).send({})).status).toBe(403);
  });
});

describe('AS-FS1 GET /me/capabilities', () => {
  it('offers the founder the grade-level id', async () => {
    const module = await Test.createTestingModule({
      imports: [UxJourneysModule],
    })
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(world.db)
      .overrideProvider(ReleaseAuthorityProfileReader)
      .useValue({
        installed: () => false,
        publicationOpens: () => Promise.resolve([]),
      })
      .overrideProvider(RELEASE_ADMISSION_SET)
      .useValue({ projection: new Set(['BP-REPORT-VIEW-001']) })
      .overrideGuard(SupabaseGuard)
      .useValue(session)
      .compile();
    const other = module.createNestApplication({ logger: false });
    await other.init();
    world.rows('profiles')[0].organization_id = SCHOOL;
    const response = await request(other.getHttpServer()).get(
      '/me/capabilities?surface=portal',
    );
    await other.close();
    expect(response.status).toBe(200);
    expect(
      (response.body.items as { operation_id: string }[]).map(
        (item) => item.operation_id,
      ),
    ).toContain(LEVEL_ID);
  });
});
