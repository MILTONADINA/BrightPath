/**
 * Feature 21 FR-009.a: the guards that narrow a learner or guardian by role
 * label refuse a person with no role unless the person proves current staff
 * membership at the named learner's school. Proven on the real controllers and
 * their decorators, with services, database and authentication replaced.
 */
import {
  Module,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AttendanceController } from '../../attendance/attendance.controller';
import { AttendanceService } from '../../attendance/attendance.service';
import { RolesGuard } from '../../auth/roles.guard';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { GradesReadController } from '../../grades/grades-read.controller';
import { GradesService } from '../../grades/grades.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { StudentsRecordsController } from '../../students/students-records.controller';
import { StudentsService } from '../../students/students.service';
import { TimetableStudentController } from '../../timetable/timetable-student.controller';
import { TimetableStudentService } from '../../timetable/timetable-student.service';

jest.setTimeout(300_000);

const LEARNER = '60000000-0000-4000-8000-000000000001';
const AT_SIBLING = '60000000-0000-4000-8000-000000000002';
const PAST = new Date('2020-01-01T00:00:00Z');

const reached = jest.fn(() => Promise.resolve({ data: [] }));
const service = new Proxy(
  {},
  {
    get: (_target, key) =>
      typeof key === 'string' && !['then', 'constructor'].includes(key)
        ? reached
        : undefined,
  },
);

@Module({
  controllers: [
    TimetableStudentController,
    AttendanceController,
    StudentsRecordsController,
    GradesReadController,
  ],
  providers: [
    { provide: TimetableStudentService, useValue: service },
    { provide: AttendanceService, useValue: service },
    { provide: StudentsService, useValue: service },
    { provide: GradesService, useValue: service },
  ],
})
class LearnerRoutes {}

function schoolWorld(): GrantWorld {
  const learner = (id: string, organization_id: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id,
    profile_id: null,
    deleted_at: null,
  });
  const world = grantWorld({
    students: [learner(LEARNER, SCHOOL), learner(AT_SIBLING, SIBLING)],
    user_roles: [],
  });
  // Nobody holds anything until a case says so.
  world.rows('access_grants').splice(0);
  return world;
}

type Arrange = (world: GrantWorld) => unknown;
const nothing: Arrange = () => undefined;
const teacher =
  (over: Row = {}): Arrange =>
  (world) =>
    world.grant({
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      ...over,
    });
const labelled =
  (role: string): Arrange =>
  (world) =>
    world.rows('user_roles').push({
      id: 'role-row',
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role,
    });

let app: INestApplication;
afterEach(() => app?.close());

/**
 * `admitting` stands RolesGuard down, as a role-refusal admission does: the
 * request then reaches the learner guards with no role at all.
 */
/** Reads of the grant store made while answering the last request. */
let grantReads: jest.SpyInstance;

async function ask(
  path: string,
  arrange: Arrange,
  admitting: boolean,
  session: Row = {},
) {
  const world = schoolWorld();
  arrange(world);
  grantReads = jest.spyOn(
    world.db.access_grants as ReturnType<typeof table>,
    'findMany',
  );
  let builder = Test.createTestingModule({
    imports: [PrismaModule, LearnerRoutes],
  })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(world.db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...session,
        };
        return true;
      },
    });
  if (admitting)
    builder = builder
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true });
  app = (await builder.compile()).createNestApplication();
  await app.init();
  // Start-up may call the stand-in services; only the request counts.
  reached.mockClear();
  return request(app.getHttpServer()).get(path);
}

const routes = (learner: string): [string, string][] => [
  ['timetable', `/timetables/student/${learner}`],
  ['attendance records', `/attendance/student/${learner}/records`],
  ['certificates', `/students/${learner}/certificates`],
  ['grades of a learner', `/grades/student/${learner}`],
  ['grade list', `/grades?studentId=${learner}`],
];

describe('FR-009.a a person with no role and no grant', () => {
  it.each(routes(LEARNER))(
    'is refused the %s by the real chain',
    async (_name, path) => {
      const res = await ask(path, nothing, false);
      expect(res.status).toBe(403);
      expect(reached).not.toHaveBeenCalled();
    },
  );

  it.each(routes(LEARNER))(
    'is refused the %s even when the role gate admits',
    async (_name, path) => {
      const res = await ask(path, nothing, true);
      expect([403, 404]).toContain(res.status);
      expect(reached).not.toHaveBeenCalled();
    },
  );

  it('is refused a list that names no learner', async () => {
    const res = await ask('/grades', nothing, true);
    expect(res.status).toBe(403);
    expect(reached).not.toHaveBeenCalled();
  });
});

/** Certificates also sit behind the school scope guard, which needs role rows. */
const openToStaff = (learner: string) =>
  routes(learner).filter(([name]) => name !== 'certificates');

describe('FR-009.a a staff member by role grant, with no role label', () => {
  it.each(openToStaff(LEARNER))(
    'passes the learner guard on the %s of their school',
    async (_name, path) => {
      const res = await ask(path, teacher(), true);
      expect(res.status).toBe(200);
      expect(reached).toHaveBeenCalled();
    },
  );

  it('passes on a list that names no learner', async () => {
    const res = await ask('/grades', teacher(), true);
    expect(res.status).toBe(200);
  });

  it('is still decided by the school scope guard for certificates', async () => {
    const res = await ask(`/students/${LEARNER}/certificates`, teacher(), true);
    expect(res.status).toBe(404);
    expect(reached).not.toHaveBeenCalled();
  });

  it.each(openToStaff(AT_SIBLING))(
    'is refused the %s of a sibling school',
    async (_name, path) => {
      const res = await ask(path, teacher(), true);
      expect(res.status).toBe(403);
      expect(reached).not.toHaveBeenCalled();
    },
  );

  it.each<[string, Arrange]>([
    ['ended', teacher({ effective_to: PAST })],
    ['of another tenant', teacher({ tenant_id: SIBLING })],
    ['a named grant only', teacher({ role: null, operations: ['x'] })],
    ['revoked', (world) => world.revoke(teacher()(world) as Row)],
  ])('is refused when the grant is %s', async (_name, arrange) => {
    const res = await ask(`/timetables/student/${LEARNER}`, arrange, true);
    expect(res.status).toBe(403);
    expect(reached).not.toHaveBeenCalled();
  });
});

describe('FR-009.a a label holder is unchanged', () => {
  it.each(openToStaff(LEARNER))(
    'a teacher by label reads the %s through the real chain',
    async (_name, path) => {
      const res = await ask(path, labelled('teacher'), false);
      expect(res.status).toBe(200);
    },
  );

  it('a parent by label with no link is still refused', async () => {
    const res = await ask(
      `/timetables/student/${LEARNER}`,
      labelled('parent'),
      false,
    );
    expect(res.status).toBe(403);
    expect(reached).not.toHaveBeenCalled();
  });
});

/** The two markers an impersonated or support session carries. */
const impersonations: [string, Row][] = [
  ['an impersonation session', { impersonationSessionId: 'support-1' }],
  ['a support actor', { actorSub: '30000000-0000-4000-8000-000000000008' }],
];

describe.each(impersonations)('FR-009.a %s', (_case, session) => {
  // The timetable runs the learner link guard; the grades route runs the
  // closed grade channel before it.
  it.each([
    ['timetable', `/timetables/student/${LEARNER}`],
    ['grades of a learner', `/grades/student/${LEARNER}`],
    ['grade list that names no learner', '/grades'],
  ])(
    'is not staff on the %s by its subject grants, and reads none',
    async (_name, path) => {
      const res = await ask(path, teacher(), true, session);
      expect(res.status).toBe(403);
      expect(reached).not.toHaveBeenCalled();
      expect(grantReads).not.toHaveBeenCalled();
    },
  );

  // As on dev: a subject who has a label is decided by that label.
  it('of a subject with a teacher label reads as before', async () => {
    const res = await ask(
      `/timetables/student/${LEARNER}`,
      labelled('teacher'),
      false,
      session,
    );
    expect(res.status).toBe(200);
  });
});
