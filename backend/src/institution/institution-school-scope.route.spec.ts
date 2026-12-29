/**
 * INV-TENANCY-002 (ADR-006, one school per leaf), ledger BM-148: the
 * institution and portal-compat routes over learners and school records, over
 * HTTP with the real controllers, the real RolesGuard and ParentChildGuard and
 * the real services, against stored rows. Only the session is stubbed. A
 * signed profile admitting every school level stands in for the release.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request = require('supertest');
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ACTIVE_RELEASE_PROFILE,
  type ActiveReleaseProfile,
} from '../common/active-release-profile';
import {
  type Row,
  table,
} from '../locale-policy/locale-policy-stored-rows.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionJssPathwayController } from './institution-jss-pathway.controller';
import { InstitutionPrePrimaryController } from './institution-pre-primary.controller';
import { InstitutionPrimaryHomeworkController } from './institution-primary-homework.controller';
import { InstitutionSecondaryCourseRegController } from './institution-secondary-course-reg.controller';
import { InstitutionSecondaryController } from './institution-secondary.controller';
import { InstitutionStatsController } from './institution-stats.controller';
import { PortalCompatController } from './portal-compat.controller';
import { InstitutionJssPathwayService } from './services/institution-jss-pathway.service';
import { InstitutionPrimaryHomeworkService } from './services/institution-primary-homework.service';
import { InstitutionStatsService } from './services/institution-stats.service';
import { PortalCompatService } from './services/portal-compat.service';
import { PrePrimaryMilestonesService } from './services/pre-primary-milestones.service';
import { PrePrimaryService } from './services/pre-primary.service';
import { SecondaryPrefectService } from './services/secondary-prefect.service';
import { SecondarySubjectCombinationService } from './services/secondary-subject-combination.service';
import { SecondaryService } from './services/secondary.service';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
const A = '00000000-0000-4000-8000-0000000000c1';
const B = '00000000-0000-4000-8000-0000000000c2';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
const OWN = '00000000-0000-4000-8000-0000000000e1';
const SIBLING = '00000000-0000-4000-8000-0000000000e2';
const FOREIGN = '00000000-0000-4000-8000-0000000000e3';
const MISSING = '00000000-0000-4000-8000-0000000000e9';
const CLASS_A = '00000000-0000-4000-8000-0000000000f1';
const CLASS_B = '00000000-0000-4000-8000-0000000000f2';
const OTHER_ID = '00000000-0000-4000-8000-0000000000f9';
const DAY = '2026-12-01';

const ALL_LEVELS: ActiveReleaseProfile = {
  profileId: 'TEST_ALL_LEVELS_FIXTURE',
  signed: true,
  rows: [],
  admittedLevels: ['PRE_PRIMARY', 'PRIMARY', 'JUNIOR_SECONDARY', 'SECONDARY'],
};

type Who = { role: string; school: string | null };
const staffOfA: Who = { role: 'principal', school: A };
const tenantWide: Who = { role: 'principal', school: null };
// Course registration admits ADMIN, TEACHER and STUDENT only.
const adminOfA: Who = { role: 'admin', school: A };

const student = (id: string, school: string, tenant = TENANT): Row => ({
  id,
  tenant_id: tenant,
  organization_id: school,
  deleted_at: null,
});
const inSchool = (school: string | null) => ({ organization_id: school });

/** A stored table with the reads of the shared helper plus count and writes. */
function store(rows: Row[]) {
  const read = table(rows);
  const written = jest.fn((args: { data?: Row; create?: Row }) =>
    Promise.resolve({ id: OTHER_ID, ...(args.data ?? args.create) }),
  );
  // Prisma's to-one shorthand (`students: {…}`) means `students: { is: {…} }`.
  const long = ({ where }: { where: Row }) => {
    const { students } = where;
    return {
      where: students ? { ...where, students: { is: students } } : where,
    };
  };
  return {
    ...read,
    count: async (query: { where: Row }) =>
      (await read.findMany(long(query))).length,
    create: written,
    upsert: written,
    updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
  };
}

/**
 * The stored double accepts any filter; the real client refuses a key the
 * model does not declare, so a read or count that sends one fails here too.
 */
function refuseUnknownFilters(name: string, stored: ReturnType<typeof store>) {
  const model = Prisma.dmmf.datamodel.models.find((m) => m.name === name);
  if (!model) throw new Error(`No model ${name}`);
  const known = new Set([
    'AND',
    'OR',
    'NOT',
    ...model.fields.map((field) => field.name),
  ]);
  for (const method of ['count', 'findMany', 'findFirst'] as const) {
    const real = stored[method] as (query: { where?: Row }) => unknown;
    Object.assign(stored, {
      [method]: (query: { where?: Row } = {}) => {
        const unknown = Object.keys(query.where ?? {}).find(
          (key) => !known.has(key),
        );
        return unknown
          ? Promise.reject(new Error(`${name} has no filter ${unknown}`))
          : real(query);
      },
    });
  }
}

function world(who: Who) {
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    organizationId: who.school,
    roles: [{ role: who.role, tenant_id: TENANT, organization_id: who.school }],
  });
  const homework = (id: string, school: string, classId: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: null,
    class_id: classId,
    classes: inSchool(school),
    title: id,
    due_date: null,
    created_at: new Date(),
  });
  const scoped = (id: string, school: string | null): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: school,
    is_active: true,
    name: id,
    combination_name: id,
    academic_year_id: OTHER_ID,
    class_teacher_id: null,
    capacity: null,
    created_at: new Date('2026-01-01T00:00:00Z'),
    _count: { student_subject_combinations: 0 },
  });
  const tables = {
    students: store([
      student(OWN, A),
      student(SIBLING, B),
      student(FOREIGN, A, OTHER_TENANT),
    ]),
    classes: store([
      { id: CLASS_A, tenant_id: TENANT, organization_id: A },
      { id: CLASS_B, tenant_id: TENANT, organization_id: B },
    ]),
    subjects: store([{ id: OTHER_ID, tenant_id: TENANT }]),
    lms_assignments: store([
      homework('homework-a', A, CLASS_A),
      homework('homework-b', B, CLASS_B),
    ]),
    class_sections: store([
      { ...scoped('section-a', A), class_id: CLASS_A, classes: inSchool(A) },
      { ...scoped('section-b', B), class_id: CLASS_B, classes: inSchool(B) },
    ]),
    subject_combinations: store([scoped('mine', A), scoped('theirs', B)]),
    developmental_milestones: store([
      scoped('shared', null),
      scoped('mine', A),
      scoped('theirs', B),
      { ...scoped(OTHER_ID, A) },
    ]),
    student_clubs: store([scoped('mine', A), scoped('theirs', B)]),
    student_pathway_selections: store([
      { tenant_id: TENANT, status: 'approved', students: inSchool(A) },
      { tenant_id: TENANT, status: 'approved', students: inSchool(B) },
    ]),
    daily_activity_reports: store([]),
    child_milestone_progress: store([]),
    reading_levels: store([]),
    academic_years: store([
      { id: OTHER_ID, tenant_id: TENANT, is_current: true },
    ]),
    student_subject_combinations: store([]),
    staff: store([{ id: OTHER_ID, tenant_id: TENANT, user_id: PERSON }]),
    prefect_board: store([]),
    university_applications: store([]),
  };
  for (const [name, stored] of Object.entries(tables)) {
    refuseUnknownFilters(name, stored);
  }
  const db = {
    ...reads,
    ...tables,
    // The pathway lookup is the route's own raw read; the rest are the guard's.
    $queryRaw: jest.fn((strings: unknown, ...values: unknown[]) =>
      String(strings).includes('subject_pathways')
        ? Promise.resolve([{ id: OTHER_ID }])
        : (reads.$queryRaw as jest.Mock)(strings, ...values),
    ),
    $executeRaw: jest.fn(() => Promise.resolve(0)),
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) =>
    run(db),
  );
  const writes = () =>
    Object.values(tables).reduce(
      (sum, t) =>
        sum + t.create.mock.calls.length + t.updateMany.mock.calls.length,
      0,
    );
  return { db, tables, writes };
}

async function appFor(db: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [
      InstitutionJssPathwayController,
      InstitutionPrePrimaryController,
      InstitutionPrimaryHomeworkController,
      InstitutionSecondaryController,
      InstitutionSecondaryCourseRegController,
      InstitutionStatsController,
      PortalCompatController,
    ],
    providers: [
      InstitutionJssPathwayService,
      InstitutionPrimaryHomeworkService,
      InstitutionStatsService,
      PortalCompatService,
      PrePrimaryService,
      PrePrimaryMilestonesService,
      SecondaryService,
      SecondaryPrefectService,
      SecondarySubjectCombinationService,
      { provide: PrismaService, useValue: db },
      { provide: ACTIVE_RELEASE_PROFILE, useValue: ALL_LEVELS },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

async function send(
  who: Who,
  method: 'get' | 'post',
  path: string,
  body?: Row,
) {
  const built = world(who);
  const app: INestApplication = await appFor(built.db);
  try {
    const call = request(app.getHttpServer() as never)[method](path);
    const answer = await (body ? call.send(body) : call);
    return { answer, writes: built.writes(), tables: built.tables };
  } finally {
    await app.close();
  }
}

/** The 7 routes that write about one learner or into one class. */
const LEARNER_WRITES: Array<[string, (id: string) => [string, Row]]> = [
  [
    'pathway select',
    (id) => [
      '/institution/junior-secondary/pathways/select',
      { student_id: id, academic_year_id: OTHER_ID, pathway_id: OTHER_ID },
    ],
  ],
  [
    'daily report',
    (id) => [`/preprimary/students/${id}/daily-report`, { date: DAY }],
  ],
  [
    'daily report send',
    (id) => [`/preprimary/students/${id}/daily-report/send`, { date: DAY }],
  ],
  [
    'milestone progress',
    (id) => [
      `/preprimary/students/${id}/milestone-progress`,
      { milestoneId: OTHER_ID, status: 'achieved' },
    ],
  ],
  [
    'reading assessment',
    (id) => [
      `/primary/students/${id}/reading-assessment`,
      { reading_level: 'B' },
    ],
  ],
];

const refusal = (body: unknown, id: string) =>
  JSON.stringify(body).split(id).join('<id>');

describe.each(LEARNER_WRITES)('%s', (_name, route) => {
  const to = (who: Who, id: string) => send(who, 'post', ...route(id));

  it("writes for a learner of the caller's school", async () => {
    const { answer, writes } = await to(staffOfA, OWN);
    expect(answer.status).toBeLessThan(300);
    expect(writes).toBeGreaterThan(0);
  });

  it('answers a sibling school learner as one that does not exist, writing nothing', async () => {
    const sibling = await to(staffOfA, SIBLING);
    const missing = await to(staffOfA, MISSING);
    expect([sibling.answer.status, sibling.writes]).toEqual([404, 0]);
    expect(refusal(sibling.answer.body, SIBLING)).toEqual(
      refusal(missing.answer.body, MISSING),
    );
  });

  it("refuses another tenant's learner, writing nothing", async () => {
    const { answer, writes } = await to(staffOfA, FOREIGN);
    expect([answer.status, writes]).toEqual([404, 0]);
  });

  it('keeps tenant-wide staff able to reach either school', async () => {
    const { answer, writes } = await to(tenantWide, SIBLING);
    expect(answer.status).toBeLessThan(300);
    expect(writes).toBeGreaterThan(0);
  });
});

describe('homework into a class', () => {
  const to = (who: Who, classId: string) =>
    send(who, 'post', '/institution/primary/homework', {
      class_id: classId,
      subject_id: OTHER_ID,
      title: 'Sums',
    });

  it("creates in the caller's school and records that school", async () => {
    const { answer, tables } = await to(staffOfA, CLASS_A);
    expect(answer.status).toBe(201);
    expect(tables.lms_assignments.create.mock.calls[0][0].data).toMatchObject({
      organization_id: A,
    });
  });

  it('answers a sibling school class as a missing one, writing nothing', async () => {
    const sibling = await to(staffOfA, CLASS_B);
    const missing = await to(staffOfA, MISSING);
    expect([sibling.answer.status, sibling.writes]).toEqual([404, 0]);
    expect(sibling.answer.body).toEqual(missing.answer.body);
  });
});

describe('a new subject combination', () => {
  const body = {
    combination_code: 'PCM',
    combination_name: 'Sciences',
    subjects: ['physics'],
  };
  const path = '/institution/secondary/subject-combinations';

  it("is filed in the caller's one school", async () => {
    const { tables } = await send(staffOfA, 'post', path, body);
    expect(
      tables.subject_combinations.create.mock.calls[0][0].data,
    ).toMatchObject({ organization_id: A });
  });

  it('stays tenant-wide for tenant-wide staff', async () => {
    const { tables } = await send(tenantWide, 'post', path, body);
    expect(
      tables.subject_combinations.create.mock.calls[0][0].data,
    ).toMatchObject({ organization_id: null });
  });
});

describe('a sibling learner pathway', () => {
  it.each([
    [SIBLING, 404],
    [FOREIGN, 404],
    [OWN, 200],
  ])('read of %s answers %i', async (id, status) => {
    const { answer } = await send(
      staffOfA,
      'get',
      `/institution/junior-secondary/students/${id}/pathway`,
    );
    expect(answer.status).toBe(status);
  });
});

describe('a course registration', () => {
  const path = '/institution/secondary/course-registrations';
  const register = (combination_id: string) =>
    send(adminOfA, 'post', path, { student_id: OWN, combination_id });

  it("takes the learner's own school's combination", async () => {
    const { answer, tables } = await register('mine');
    expect(answer.status).toBe(201);
    expect(tables.student_subject_combinations.create).toHaveBeenCalledTimes(1);
  });

  it("answers a sibling school's combination as a missing one, writing nothing", async () => {
    const sibling = await register('theirs');
    const missing = await register(MISSING);
    expect([sibling.answer.status, sibling.writes]).toEqual([404, 0]);
    expect(sibling.answer.body).toEqual(missing.answer.body);
  });
});

describe('school record lists and counts', () => {
  const ids = (body: unknown) =>
    (body as { id: string }[]).map((r) => r.id).sort();

  it.each<[string, string[], string[]]>([
    [
      '/institution/primary/homework',
      ['homework-a'],
      ['homework-a', 'homework-b'],
    ],
    [
      '/institution/secondary/form-streams',
      ['section-a'],
      ['section-a', 'section-b'],
    ],
    [
      '/institution/secondary/subject-combinations',
      ['mine'],
      ['mine', 'theirs'],
    ],
    [
      '/institution/pre-primary/milestones',
      [OTHER_ID, 'mine', 'shared'],
      [OTHER_ID, 'mine', 'shared', 'theirs'],
    ],
  ])('%s lists the own school only', async (path, own, all) => {
    expect(ids((await send(staffOfA, 'get', path)).answer.body)).toEqual(own);
    expect(ids((await send(tenantWide, 'get', path)).answer.body)).toEqual(all);
  });

  it.each<[string, object, object]>([
    [
      '/institution/junior-secondary/stats',
      { activePathways: 1, clubCount: 1 },
      { activePathways: 2, clubCount: 2 },
    ],
    [
      '/institution/primary/stats',
      { activeHomework: 1 },
      { activeHomework: 2 },
    ],
    [
      '/institution/secondary/stats',
      { activeCombinations: 1 },
      { activeCombinations: 2 },
    ],
  ])('%s counts the own school only', async (path, own, all) => {
    expect((await send(staffOfA, 'get', path)).answer.body).toMatchObject(own);
    expect((await send(tenantWide, 'get', path)).answer.body).toMatchObject(
      all,
    );
  });
});
