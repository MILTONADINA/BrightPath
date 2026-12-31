/**
 * Feature 21 FR-018.a: a guardian with a live guardian relationship reads the
 * learner's record on the routes that opt in, with no role label and no grant.
 * The real guard chain and controllers; only the database, authentication and
 * the environment are stubbed.
 */
import {
  Module,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AttendanceController } from '../../attendance/attendance.controller';
import { AttendanceRecordsService } from '../../attendance/attendance-records.service';
import { AttendanceService } from '../../attendance/attendance.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { StudentsRecordsController } from '../../students/students-records.controller';
import { StudentsService } from '../../students/students.service';
import { TimetableStudentController } from '../../timetable/timetable-student.controller';
import { TimetableStudentService } from '../../timetable/timetable-student.service';
import type { RoleScopedRequest } from '../roles.guard';
import { SupabaseGuard } from '../supabase.guard';
import { admitGuardian } from './guardian-route';
import {
  grantWorld,
  matches,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
  type GrantWorld,
  type Row,
} from './named-grant-route.spec-helper';

jest.setTimeout(300_000);

const LEARNER = '60000000-0000-4000-8000-000000000001';
const ANOTHER = '60000000-0000-4000-8000-000000000002';
const GUARDIAN = '70000000-0000-4000-8000-000000000001';
const STRANGER = '30000000-0000-4000-8000-000000000009';
const PAST = new Date('2020-01-01T00:00:00Z');

@Module({
  controllers: [
    TimetableStudentController,
    AttendanceController,
    StudentsRecordsController,
  ],
  providers: [
    TimetableStudentService,
    // The real chain to the read, so the admitted school has to travel it.
    AttendanceService,
    AttendanceRecordsService,
    { provide: StudentsService, useValue: {} },
  ],
})
class LearnerRoutes {}

const learner = (id: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  profile_id: null,
  current_status: 'active',
  deleted_at: null,
  ...over,
});

const relationship = (over: Row = {}): Row => ({
  id: '80000000-0000-4000-8000-000000000001',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  learner_id: LEARNER,
  party_type: 'guardian',
  party_id: GUARDIAN,
  purpose: 'guardian',
  state: 'active',
  effective_from: PAST,
  effective_to: null,
  ...over,
});

interface Setup {
  relationship?: Row | null;
  learner?: Row;
  guardianUser?: string;
}

function world({
  relationship: held = relationship(),
  learner: own = {},
  guardianUser = PERSON,
}: Setup = {}): GrantWorld {
  const built = grantWorld({
    students: [learner(LEARNER, own), learner(ANOTHER)],
    learner_relationships: held ? [held] : [],
    user_roles: [],
    student_enrollments: [
      {
        id: 'enrolment',
        tenant_id: TENANT,
        student_id: LEARNER,
        deleted_at: null,
        status: 'enrolled',
        class_section_id: 'section',
        class_sections: {
          classes: { organization_id: SCHOOL },
          programs: null,
        },
      },
    ],
    timetables: [
      { id: 'tt', tenant_id: TENANT, organization_id: SCHOOL, is_active: true },
    ],
    timetable_entries: [
      {
        id: 'entry',
        tenant_id: TENANT,
        timetable_id: 'tt',
        class_section_id: 'section',
        day_of_week: 1,
        period_number: 1,
      },
    ],
  });
  built.rows('access_grants').splice(0);
  // The legacy link read asks for a relation this world does not hold.
  const guardians = [
    { id: GUARDIAN, tenant_id: TENANT, user_id: guardianUser },
  ];
  built.db.guardians = {
    ...table(guardians),
    findFirst: () => Promise.resolve(null),
    findMany: ({ where }: { where: Row }) =>
      Promise.resolve(guardians.filter((row) => matches(row, where))),
  };
  // The enrolment read filters through a relation the world does not model.
  const enrolments = built.rows('student_enrollments');
  built.db.student_enrollments = {
    ...table(enrolments),
    findFirst: ({ where }: { where: Row }) =>
      Promise.resolve(
        enrolments.find((row) => row.student_id === where.student_id) ?? null,
      ),
  };
  // The entry read filters through its register; stand in for that relation.
  // One register of each kind: the school's, a sibling school's, one with no
  // school stamped, and one whose stamp disagrees with its class.
  const mark = (
    studentId: string,
    status: string,
    day: number,
    stamped: string | null,
    classSchool: string,
  ): Row => ({
    id: `${studentId}-${day}`,
    student_id: studentId,
    status,
    attendance_records: {
      date: new Date(Date.UTC(2020, 0, day)),
      tenant_id: TENANT,
      organization_id: stamped,
      classes: { organization_id: classSchool },
    },
  });
  const marks: Row[] = [
    mark(LEARNER, 'present', 1, SCHOOL, SCHOOL),
    mark(LEARNER, 'absent', 2, SIBLING, SIBLING),
    mark(LEARNER, 'late', 3, null, SCHOOL),
    mark(LEARNER, 'excused', 4, SCHOOL, SIBLING),
    mark(ANOTHER, 'present', 1, SCHOOL, SCHOOL),
  ];
  // The relation filter of the register, as the database applies it.
  const inSchool = (register: Row, asked: Row) =>
    Object.entries(asked).every(([key, value]) =>
      key === 'classes'
        ? matches(register.classes as Row, value as Row)
        : register[key] === value,
    );
  const marksOf = ({ where }: { where: Row }) =>
    marks.filter(
      (row) =>
        row.student_id === where.student_id &&
        inSchool(
          row.attendance_records as Row,
          where.attendance_records as Row,
        ),
    );
  built.db.attendance_entries = {
    ...table(marks),
    findMany: (args: { where: Row }) => Promise.resolve(marksOf(args)),
    count: (args: { where: Row }) => Promise.resolve(marksOf(args).length),
  };
  return built;
}

/** Reads of the learner and relationship tables made by the last request. */
let learnerReads: jest.SpyInstance[] = [];
const watch = (built: GrantWorld) =>
  ['students', 'learner_relationships'].flatMap((name) => {
    const rows = built.db[name] as ReturnType<typeof table>;
    return [jest.spyOn(rows, 'findFirst'), jest.spyOn(rows, 'findMany')];
  });

let app: INestApplication;
const saved = {
  flag: process.env.IDENTITY_RELATIONSHIPS_ENABLED,
  vercel: process.env.VERCEL,
};
let flagName: string;
beforeAll(async () => {
  ({ IDENTITY_RELATIONSHIPS_FLAG_ENV: flagName } =
    await import('../../identity/learner-relationship-live-set.helper'));
});
beforeEach(() => {
  process.env[flagName] = 'on';
});
afterEach(async () => {
  await app?.close();
  if (saved.flag === undefined) delete process.env[flagName];
  else process.env[flagName] = saved.flag;
  if (saved.vercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = saved.vercel;
});

async function ask(path: string, setup: Setup = {}, user: Row = {}) {
  const built = world(setup);
  learnerReads = watch(built);
  app = (
    await Test.createTestingModule({ imports: [PrismaModule, LearnerRoutes] })
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(built.db)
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
      .compile()
  ).createNestApplication();
  await app.init();
  return request(app.getHttpServer()).get(path);
}

const routes = (id: string): [string, string][] => [
  ['timetable', `/timetables/student/${id}`],
  ['attendance records', `/attendance/student/${id}/records`],
];

describe.each(routes(LEARNER))(
  'FR-018.a the guardian of a learner and the %s',
  (_name, path) => {
    it('reads it with no role label and no grant', async () => {
      const res = await ask(path);
      expect(res.status).toBe(200);
    });

    it.each<[string, Setup]>([
      ['no relationship', { relationship: null }],
      ['an ended one', { relationship: relationship({ effective_to: PAST }) }],
      ['a revoked one', { relationship: relationship({ state: 'revoked' }) }],
      ['a disputed one', { relationship: relationship({ state: 'disputed' }) }],
      ['a payer only', { relationship: relationship({ purpose: 'payer' }) }],
      [
        'one of another tenant',
        { relationship: relationship({ tenant_id: OTHER_TENANT }) },
      ],
      [
        'one recorded at a sibling school',
        { relationship: relationship({ organization_id: SIBLING }) },
      ],
      ['a guardian record bound to someone else', { guardianUser: STRANGER }],
      ['a removed learner', { learner: { deleted_at: PAST } }],
      ['a withdrawn learner', { learner: { current_status: 'withdrawn' } }],
    ])('is refused with %s', async (_case, setup) => {
      const res = await ask(path, setup);
      expect(res.status).toBe(403);
    });

    it.each<[string, Row]>([
      ['an impersonated session', { impersonationSessionId: GUARDIAN }],
      ['a support actor', { actorSub: STRANGER }],
    ])('is refused to %s, and reads nothing', async (_case, session) => {
      const res = await ask(path, {}, session);
      expect(res.status).toBe(403);
      for (const read of learnerReads) expect(read).not.toHaveBeenCalled();
    });

    it('stays closed in a release-restricted runtime', async () => {
      process.env.VERCEL = '1';
      expect((await ask(path)).status).toBe(403);
    });

    it('stays closed while identity relationships are off', async () => {
      delete process.env[flagName];
      expect((await ask(path)).status).toBe(403);
    });
  },
);

describe('FR-018.a the relationship opens nothing else', () => {
  it.each([
    ['a second learner', `studentId=${ANOTHER}`],
    ['another school', `organizationId=${SIBLING}`],
  ])('refuses a request that also names %s', async (_case, query) => {
    for (const [, path] of routes(LEARNER))
      expect((await ask(`${path}?${query}`)).status).toBe(403);
  });

  it('returns the marks of that learner and that school only', async () => {
    const res = await ask(`/attendance/student/${LEARNER}/records`);
    expect(res.body).toMatchObject({
      data: [{ status: 'present', date: '2020-01-01' }],
      meta: { total: 1 },
    });
    expect((res.body as { data: unknown[] }).data).toHaveLength(1);
  });

  const moved: Setup = {
    learner: { organization_id: SIBLING },
    relationship: relationship({ organization_id: SIBLING }),
  };

  it('returns the new school registers of a learner who moved', async () => {
    const res = await ask(`/attendance/student/${LEARNER}/records`, moved);
    expect(res.body).toMatchObject({
      data: [{ status: 'absent', date: '2020-01-02' }],
      meta: { total: 1 },
    });
  });

  it('shows no timetable of the school the learner left', async () => {
    const res = await ask(`/timetables/student/${LEARNER}`, moved);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it.each(routes(ANOTHER))(
    'refuses the %s of another learner',
    async (_name, path) => {
      expect((await ask(path)).status).toBe(403);
    },
  );

  it('refuses a route that does not opt in', async () => {
    const res = await ask(`/students/${LEARNER}/certificates`);
    expect(res.status).toBe(403);
  });

  it('lists the learner timetable entries', async () => {
    const res = await ask(`/timetables/student/${LEARNER}`);
    expect(res.body).toHaveLength(1);
  });
});

// The parent and child link check refuses behind the admission as well, so the
// admission's own conditions are read here without it.
describe('FR-018.a the admission decision on its own', () => {
  const decide = (setup: Setup, query: Record<string, string> = {}) => {
    const asked = Object.assign({} as RoleScopedRequest, {
      params: { studentId: LEARNER },
      query,
      body: {},
    });
    return admitGuardian(
      {
        reflector: new Reflector(),
        prisma: Object.assign(new PrismaService(), world(setup).db),
      },
      new ExecutionContextHost(
        [asked],
        TimetableStudentController,
        Object.getOwnPropertyDescriptor(
          TimetableStudentController.prototype,
          'getStudentSchedule',
        )?.value as () => unknown,
      ),
      asked,
      { userId: PERSON, tenantId: TENANT },
    );
  };

  it('admits the guardian of the one learner named', async () => {
    await expect(decide({})).resolves.toBe(true);
  });

  it('refuses without a live relationship', async () => {
    await expect(decide({ relationship: null })).resolves.toBe(false);
  });

  it('refuses a request that names two learners', async () => {
    await expect(decide({}, { student_id: ANOTHER })).resolves.toBe(false);
  });

  it('refuses while identity relationships are off', async () => {
    delete process.env[flagName];
    await expect(decide({})).resolves.toBe(false);
  });
});
