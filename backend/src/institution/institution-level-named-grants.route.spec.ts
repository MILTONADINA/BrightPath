/**
 * Feature 62 ITEM44-LEVEL-GRANTS (PROVISIONAL), over HTTP: the real
 * InstitutionModule with its real guards, level admission and services over
 * stored access_grants rows. The person has no user_roles row. Only the
 * session is stubbed; a signed profile admitting every level stands in for the
 * release.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  refusals,
  type Row,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ACTIVE_RELEASE_PROFILE,
  type ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
} from '../common/active-release-profile';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { InstitutionModule } from './institution.module';

const ALL_LEVELS: ActiveReleaseProfile = {
  profileId: 'TEST_ALL_LEVELS_FIXTURE',
  signed: true,
  rows: [],
  admittedLevels: ['PRE_PRIMARY', 'PRIMARY', 'JUNIOR_SECONDARY', 'SECONDARY'],
};

const PRE = 'institution.pre_primary.read';
const PRIMARY = 'institution.primary.read';
const JUNIOR = 'institution.junior_secondary.read';
const SECONDARY = 'institution.secondary.read';

/** `mine-*` records belong to SCHOOL, `theirs-*` to SIBLING. */
const both = (row: (id: string, school: string) => Row) => [
  row('mine', SCHOOL),
  row('theirs', SIBLING),
];

function world(): GrantWorld {
  const scoped = (id: string, school: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: school,
    is_active: true,
    name: id,
    combination_name: id,
    class_id: `class-${id}`,
    classes: { organization_id: school },
    class_teacher_id: null,
    capacity: null,
    status: 'pending',
    due_date: null,
    created_at: new Date('2026-01-01T00:00:00Z'),
    _count: { student_subject_combinations: 0 },
  });
  const learner = (id: string, school: string): Row => ({
    ...scoped(id, school),
    students: { organization_id: school },
    status: 'pending',
  });
  const built = grantWorld({
    classes: both((id, school) => ({
      id: `class-${id}`,
      tenant_id: TENANT,
      organization_id: school,
    })),
    lms_assignments: both(scoped),
    class_sections: both(scoped),
    subject_combinations: both(scoped),
    student_clubs: both(scoped),
    student_pathway_selections: both((id, school) => ({
      ...learner(id, school),
      status: 'approved',
    })),
    child_milestone_progress: both(learner),
    daily_activity_reports: [],
    prefect_board: both(learner),
    university_applications: both(learner),
  });
  // Prisma's to-one shorthand (`students: {…}`) means `students: { is: {…} }`.
  for (const name of [
    'student_pathway_selections',
    'child_milestone_progress',
    'daily_activity_reports',
    'prefect_board',
    'university_applications',
  ]) {
    const stored = built.db[name] as ReturnType<typeof table>;
    const long = (query: { where?: Row } = {}) => {
      const students = query.where?.students as Row | undefined;
      return students && !('is' in students)
        ? { where: { ...query.where, students: { is: students } } }
        : query;
    };
    built.db[name] = {
      ...stored,
      count: (query?: { where?: Row }) => stored.count(long(query)),
    };
  }
  return built;
}

async function get(
  built: GrantWorld,
  path: string,
  user: Row = {},
  profile: ActiveReleaseProfile = ALL_LEVELS,
) {
  const module = await Test.createTestingModule({
    imports: [InstitutionModule],
  })
    .useMocker((token) =>
      token === ConfigService ? { get: () => undefined } : {},
    )
    .overrideProvider(PrismaService)
    .useValue(built.db)
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideProvider(ACTIVE_RELEASE_PROFILE)
    .useValue(profile)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...user,
        };
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  await app.init();
  try {
    return await request(app.getHttpServer() as never).get(path);
  } finally {
    await app.close();
  }
}

const ids = (body: unknown) => (body as Array<{ id: string }>).map((r) => r.id);
const whole = (body: unknown) => body;

/** path, capability, what SCHOOL's holder reads, the answer read. */
const ROUTES: Array<[string, string, unknown, (body: unknown) => unknown]> = [
  [
    '/institution/pre-primary/stats',
    PRE,
    { totalMilestoneRecords: 1, todayReports: 0 },
    whole,
  ],
  [
    '/institution/primary/stats',
    PRIMARY,
    { activeHomework: 1, activePrefects: 1 },
    whole,
  ],
  ['/institution/primary/homework', PRIMARY, ['mine'], ids],
  [
    '/institution/junior-secondary/stats',
    JUNIOR,
    { activePathways: 1, clubCount: 1 },
    whole,
  ],
  [
    '/institution/secondary/stats',
    SECONDARY,
    { pendingApplications: 1, activeCombinations: 1 },
    whole,
  ],
  ['/institution/secondary/form-streams', SECONDARY, ['mine'], ids],
  ['/institution/secondary/form-rankings', SECONDARY, [], whole],
  ['/institution/secondary/subject-combinations', SECONDARY, ['mine'], ids],
];

describe.each(ROUTES)(
  'ITEM44-LEVEL-GRANTS GET %s',
  (path, capability, mine, read) => {
    it('admits a holder of the named grant who has no role row', async () => {
      const built = world();
      built.named(capability);
      const answer = await get(built, path);
      expect(answer.status).toBe(200);
      expect(read(answer.body)).toEqual(mine);
    });

    it("answers another school's holder with none of this school", async () => {
      const built = world();
      // Staff of the sibling school, holding the grant there.
      built.grant({ organization_id: SIBLING, role: 'teacher' });
      built.named(capability, { organization_id: SIBLING });
      const answer = await get(built, path);
      expect(answer.status).toBe(200);
      expect(JSON.stringify(answer.body)).not.toContain('mine');
      const named = await get(built, `${path}?organization_id=${SCHOOL}`);
      expect(named.status).toBe(404);
    });

    it.each(refusals(capability).filter(([name]) => !name.includes('sibling')))(
      'refuses %s',
      async (_name, arrange) => {
        const built = world();
        arrange(built);
        expect((await get(built, path)).status).toBe(403);
      },
    );

    it('refuses the grant of another act', async () => {
      const built = world();
      built.named(capability === PRE ? PRIMARY : PRE);
      expect((await get(built, path)).status).toBe(403);
    });

    it('refuses an impersonated request', async () => {
      const built = world();
      built.named(capability);
      const answer = await get(built, path, { actorSub: OTHER_TENANT });
      expect(answer.status).toBe(403);
    });

    it('stays behind level admission', async () => {
      const built = world();
      built.named(capability);
      const answer = await get(built, path, {}, UNSIGNED_EMPTY_RELEASE_PROFILE);
      expect(answer.status).toBe(404);
    });
  },
);

describe('ITEM44-LEVEL-GRANTS reaches no other route', () => {
  it.each([
    '/institution/secondary/prefect-board',
    '/institution/primary/reading-levels',
    '/institution/pre-primary/activity-assessments',
  ])('refuses every level grant on GET %s', async (path) => {
    const built = world();
    for (const capability of [PRE, PRIMARY, JUNIOR, SECONDARY]) {
      built.named(capability);
    }
    expect((await get(built, path)).status).toBe(403);
  });
});
