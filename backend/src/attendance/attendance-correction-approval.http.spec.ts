/**
 * BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 16-20): the
 * correction screen's reads, the second person and what refuses them, over HTTP
 * through the real AttendanceModule controllers and SchoolCapabilityGuard. Only
 * authentication and the role guard are stood in.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceCorrectionApprovalController } from './attendance-correction-approval.controller';
import { AttendanceCorrectionScreenController } from './attendance-correction-screen.controller';
import { AttendanceModule } from './attendance.module';
import { AttendanceRegisterCorrectionController } from './attendance-register-correction.controller';
import {
  ID,
  correctionWorld,
  type CorrectionWorld,
  type Row,
} from './attendance-register-correction.spec-helper';

interface StubRequest {
  headers: Record<string, string | undefined>;
  user?: Row;
  userRoles?: unknown[];
}

const stubRequest = (context: ExecutionContext) =>
  context.switchToHttp().getRequest<StubRequest>();

let world: CorrectionWorld;
let app: INestApplication;
/** People whose session proved a second factor. */
let proven: Set<string>;

const REQUEST_INTENT = 'c0000000-0000-4000-8000-00000000000a';
const DECIDE_INTENT = 'c0000000-0000-4000-8000-00000000000b';

beforeEach(async () => {
  world = correctionWorld();
  proven = new Set();
  // The second-factor read: its first bound value is the person asked about.
  (world.prisma.$queryRaw as jest.Mock).mockImplementation(
    (query: { values: unknown[] }) =>
      Promise.resolve(
        proven.has(String(query.values[0]))
          ? [
              {
                factor_id: 'factor-1',
                elevated_at: new Date(),
                principal_epoch: 1,
                has_verified_factor: true,
              },
            ]
          : [],
      ),
  );
  const moduleRef = await Test.createTestingModule({
    controllers: Reflect.getMetadata(
      'controllers',
      AttendanceModule,
    ) as never[],
    providers: [
      ...(Reflect.getMetadata('providers', AttendanceModule) as never[]),
      { provide: PrismaService, useValue: world.prisma },
      { provide: AuditService, useValue: { log: jest.fn() } },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = stubRequest(context);
        req.user = {
          sub: req.headers['x-actor'],
          tenant_id: req.headers['x-tenant'],
          sessionId: 'session-1',
          impersonationSessionId: req.headers['x-impersonation'],
        };
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => false })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});

afterEach(async () => {
  await app.close();
});

interface As {
  actor?: string;
  tenant?: string;
  support?: boolean;
}

function call(method: 'get' | 'post', path: string, as: As = {}) {
  const req = request(app.getHttpServer())
    [method](path)
    .set('x-actor', as.actor ?? ID.TEACHER)
    .set('x-tenant', as.tenant ?? ID.TENANT);
  return as.support ? req.set('x-impersonation', 'support-1') : req;
}

const body = (overrides: Row = {}): Row => ({
  intent_id: REQUEST_INTENT,
  student_id: ID.STUDENT,
  base_version_no: 1,
  base_status: 'present',
  status: 'absent',
  reason: 'Marked present by mistake',
  ...overrides,
});

const sheet = (as?: As) =>
  call('get', `/attendance/records/${ID.RECORD}/correction-sheet`, as);
const correct = (as?: As, sent: Row = body()) =>
  call('post', `/attendance/records/${ID.RECORD}/corrections`, as).send(sent);
const propose = (as?: As, sent: Row = body()) =>
  call('post', `/attendance/records/${ID.RECORD}/correction-requests`, as).send(
    sent,
  );
const requests = () => world.tables.attendance_correction_requests;
const decide = (as: As, overrides: Row = {}) =>
  call(
    'post',
    `/attendance/correction-requests/${String(requests()[0]?.id)}/decision`,
    as,
  ).send({
    intent_id: DECIDE_INTENT,
    decision: 'approve',
    base_version_no: 1,
    reason: 'Checked against the paper register',
    ...overrides,
  });

const askForSecondPerson = () => {
  world.tables.attendance_policy_versions[0].configuration = {
    correction_window_days: 7,
    correction_second_person: true,
  };
};
const grantsOf = (person: string) =>
  world.tables.access_grants.filter((g) => g.principal_id === person);
const requireFactor = (person: string) =>
  grantsOf(person).forEach((g) => (g.mfa_condition = 'REQUIRED'));
/** The grant ends while the request waits for the school lock. */
const endAtLock = (person: string) =>
  (world.prisma.$executeRaw as jest.Mock).mockImplementationOnce(() => {
    grantsOf(person).forEach((g) => (g.status = 'REVOKED'));
    return Promise.resolve(0);
  });
const head = () => {
  proven.add(ID.HEAD);
  return { actor: ID.HEAD };
};

/** Gives OTHER_TEACHER a section of the class, so both may mark it. */
const coTeacher = () => {
  world.tables.staff.push({
    ...world.tables.staff[0],
    id: 'staff-other',
    user_id: ID.OTHER_TEACHER,
  });
  world.tables.class_sections.push({
    id: 'section-2',
    tenant_id: ID.TENANT,
    class_id: ID.CLASS,
    class_teacher_id: 'staff-other',
  });
  return { actor: ID.OTHER_TEACHER };
};

function expectNoMarkWritten() {
  expect(world.corrections()).toEqual([]);
  expect(world.entry().status).toBe('present');
}

describe('a teacher with only the grant corrects a mark from the screen reads', () => {
  it('picks the class, the day and the learner, corrects and reads the history', async () => {
    const classes = await call('get', '/attendance/correctable-classes').expect(
      200,
    );
    expect(classes.body.data).toEqual([
      expect.objectContaining({ id: ID.CLASS, name: 'Grade 4' }),
    ]);
    const days = await call(
      'get',
      `/attendance/correctable-classes/${ID.CLASS}/registers`,
    ).expect(200);
    expect(days.body.data).toEqual([
      expect.objectContaining({ id: ID.RECORD, status: 'submitted' }),
    ]);
    const before = await sheet().expect(200);
    expect(before.body).toMatchObject({
      window_open: true,
      second_person_required: false,
      marks: {
        data: [
          {
            learner_name: 'Test Learner',
            status: 'present',
            version_no: 1,
            history: [],
          },
        ],
      },
    });
    await correct().expect(201);
    const after = await sheet().expect(200);
    expect(after.body.marks.data[0]).toMatchObject({
      status: 'absent',
      version_no: 2,
      original_status: 'present',
      history: [{ version_no: 2, reason: 'Marked present by mistake' }],
    });
    expect(world.entry().status).toBe('present');
  });

  it('shows no class, day or mark without the grant', async () => {
    for (const actor of [ID.LABEL_ONLY, ID.HEAD]) {
      await call('get', '/attendance/correctable-classes', { actor }).expect(
        403,
      );
      await sheet({ actor }).expect(403);
    }
    await sheet({ actor: ID.SIBLING_TEACHER }).expect(403);
    await sheet({ tenant: ID.OTHER_TENANT }).expect(403);
    await sheet({ support: true }).expect(403);
    await call('get', `/attendance/correctable-classes/${ID.CLASS}/registers`, {
      actor: ID.OTHER_TEACHER,
    }).expect(403);
  });

  it('says a closed window on the sheet and refuses with its code', async () => {
    world.register().marked_at = new Date(Date.now() - 30 * 86_400_000);
    const read = await sheet().expect(200);
    expect(read.body.window_open).toBe(false);
    const refused = await correct().expect(409);
    expect(refused.body.code).toBe('ATTENDANCE_CORRECTION_WINDOW_CLOSED');
    expectNoMarkWritten();
  });
});

describe('a correction by one person is bound to its sender and re-read at the write', () => {
  it('refuses the same intent from another person', async () => {
    await correct().expect(201);
    const res = await correct(coTeacher()).expect(409);
    expect(res.body.code).toBe('ATTENDANCE_INTENT_CONFLICT');
  });

  it('refuses a grant that ended while it waited for the lock', async () => {
    endAtLock(ID.TEACHER);
    await correct().expect(403);
    expectNoMarkWritten();
  });

  it('asks for the second factor a grant takes, then admits with it', async () => {
    requireFactor(ID.TEACHER);
    const res = await correct().expect(403);
    expect(res.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expectNoMarkWritten();
    proven.add(ID.TEACHER);
    await correct().expect(201);
  });

  it('refuses the learner correcting their own mark', async () => {
    world.tables.students[0].profile_id = ID.TEACHER;
    await correct().expect(403);
    expectNoMarkWritten();
  });
});

describe('a published policy that asks for a second person', () => {
  beforeEach(askForSecondPerson);

  it('holds the correction until an approver with the grant and factor decides', async () => {
    const direct = await correct().expect(409);
    expect(direct.body.details).toMatchObject({ second_person_required: true });
    await propose().expect(201);
    const waiting = await sheet().expect(200);
    expect(waiting.body.marks.data[0]).toMatchObject({
      status: 'present',
      pending: true,
    });
    expectNoMarkWritten();

    const queue = await call('get', '/attendance/correction-requests', {
      actor: ID.HEAD,
    }).expect(200);
    expect(queue.body.data).toEqual([
      expect.objectContaining({
        learner_name: 'Test Learner',
        own_request: false,
        status: 'absent',
      }),
    ]);

    const unproven = await decide({ actor: ID.HEAD }).expect(403);
    expect(unproven.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expectNoMarkWritten();

    await decide(head()).expect(201);
    expect(world.corrections()).toEqual([
      expect.objectContaining({
        status: 'absent',
        version_no: 2,
        corrected_by: ID.TEACHER,
        intent_id: REQUEST_INTENT,
      }),
    ]);
    expect(requests()[0]).toMatchObject({
      state: 'approved',
      decided_by: ID.HEAD,
    });
    // The same decision again answers the same, and writes nothing more.
    await decide(head()).expect(201);
    expect(world.corrections()).toHaveLength(1);
    await decide(head(), { decision: 'reject' }).expect(409);
  });

  it('rejects without writing a mark', async () => {
    await propose().expect(201);
    await decide(head(), { decision: 'reject' }).expect(201);
    expectNoMarkWritten();
    expect(requests()[0]).toMatchObject({ state: 'rejected' });
  });

  it('never lets the requester decide their own request', async () => {
    world.grant(ID.TEACHER, ID.SCHOOL, 'school_administrator');
    proven.add(ID.TEACHER);
    await propose().expect(201);
    await decide({ actor: ID.TEACHER }).expect(403);
    expectNoMarkWritten();
  });

  it.each([
    ['a role label only', { actor: ID.LABEL_ONLY }],
    ['an administrator of the sibling school', { actor: ID.SIBLING_HEAD }],
    ['another tenant', { actor: ID.HEAD, tenant: ID.OTHER_TENANT }],
    ['a support session', { actor: ID.HEAD, support: true }],
    ['a teacher without the approval grant', { actor: ID.OTHER_TEACHER }],
  ])('refuses a decision by %s', async (_name, as) => {
    await propose().expect(201);
    proven.add(as.actor);
    await decide(as).expect(403);
    expectNoMarkWritten();
    expect(requests()[0].state).toBe('pending');
  });

  it('refuses an approver whose grant ended while it waited for the lock', async () => {
    await propose().expect(201);
    endAtLock(ID.HEAD);
    await decide(head()).expect(403);
    expectNoMarkWritten();
    expect(requests()[0].state).toBe('pending');
  });

  it('answers 409 when the mark moved since the request or another version is named', async () => {
    await propose().expect(201);
    await decide(head(), { base_version_no: 2 }).expect(409);
    world.entry().status = 'late';
    await decide(head()).expect(409);
    expect(world.corrections()).toEqual([]);
    expect(requests()[0].state).toBe('pending');
  });

  it.each([
    ['a role label only', { actor: ID.LABEL_ONLY }],
    ['a grant of the sibling school', { actor: ID.SIBLING_TEACHER }],
    ['another tenant', { tenant: ID.OTHER_TENANT }],
    ['a support session', { support: true }],
  ])('refuses a request by %s', async (_name, as) => {
    await propose(as).expect(403);
    expect(requests()).toEqual([]);
  });

  it('re-reads the grant and second factor at the write of a request', async () => {
    requireFactor(ID.TEACHER);
    const res = await propose().expect(403);
    expect(res.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    proven.add(ID.TEACHER);
    endAtLock(ID.TEACHER);
    await propose().expect(403);
    expect(requests()).toEqual([]);
  });

  it('keeps one waiting request per mark and refuses its intent to another person', async () => {
    await propose().expect(201);
    await propose().expect(201);
    expect(requests()).toHaveLength(1);
    const other = await propose(coTeacher()).expect(409);
    expect(other.body.code).toBe('ATTENDANCE_INTENT_CONFLICT');
    const second = await propose(undefined, body({ intent_id: DECIDE_INTENT }));
    expect(second.status).toBe(409);
    expect(requests()).toHaveLength(1);
  });
});

describe('a stored answer passes the same live read', () => {
  const view = (controller: { prototype: object }, handler: string) =>
    Reflect.getMetadata(
      'idempotency:replay-view',
      (controller.prototype as Record<string, object>)[handler],
    ) as (
      prisma: unknown,
      tenant: string,
      cached: unknown,
      context: unknown,
    ) => Promise<unknown>;
  const context = (actor: string, id: string, intent: string) => ({
    switchToHttp: () => ({
      getRequest: () => ({
        user: { sub: actor, tenant_id: ID.TENANT, sessionId: 'session-1' },
        params: { id },
        body: { intent_id: intent },
      }),
    }),
  });
  const replay = (
    controller: { prototype: object },
    handler: string,
    actor: string,
    id: string,
    intent: string,
  ) =>
    view(controller, handler)(
      world.prisma,
      ID.TENANT,
      'stored',
      context(actor, id, intent),
    );

  it('answers a correction to its sender while the grant is live', async () => {
    await correct().expect(201);
    const again = (actor: string) =>
      replay(
        AttendanceRegisterCorrectionController,
        'correct',
        actor,
        ID.RECORD,
        REQUEST_INTENT,
      );
    await expect(again(ID.TEACHER)).resolves.toBe('stored');
    await expect(again(ID.OTHER_TEACHER)).rejects.toThrow();
    grantsOf(ID.TEACHER).forEach((g) => (g.status = 'REVOKED'));
    await expect(again(ID.TEACHER)).rejects.toThrow();
  });

  it('answers a request and a decision only with live authority', async () => {
    askForSecondPerson();
    await propose().expect(201);
    await decide(head()).expect(201);
    const asked = () =>
      replay(
        AttendanceCorrectionScreenController,
        'propose',
        ID.TEACHER,
        ID.RECORD,
        REQUEST_INTENT,
      );
    const decided = () =>
      replay(
        AttendanceCorrectionApprovalController,
        'decide',
        ID.HEAD,
        String(requests()[0].id),
        DECIDE_INTENT,
      );
    await expect(asked()).resolves.toBe('stored');
    await expect(decided()).resolves.toBe('stored');
    proven.clear();
    await expect(decided()).rejects.toThrow();
    grantsOf(ID.TEACHER).forEach((g) => (g.status = 'REVOKED'));
    await expect(asked()).rejects.toThrow();
  });
});
