/**
 * BP-ATTENDANCE-CORRECT-001 / FR-010 on the register phone capture writes
 * (features/feature-31-record-boundaries.md, "Correcting a mark on a submitted
 * register"). Driven over HTTP through the real AttendanceModule controllers
 * and SchoolCapabilityGuard; only authentication and the role guard are stood in.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushAttendanceDto } from '../sync/dto/sync-push-attendance.dto';
import { upsertAttendance } from '../sync/sync-upsert.runners';
import { AttendanceModule } from './attendance.module';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import {
  DAY_MS,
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

async function start(world: CorrectionWorld) {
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
          impersonationSessionId: req.headers['x-impersonation'],
        };
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = stubRequest(context);
        req.userRoles = world.tables.user_roles
          .filter(
            (row) =>
              row.user_id === req.user?.sub &&
              row.tenant_id === req.user?.tenant_id,
          )
          .map((row) => row.role);
        return req.userRoles.length > 0;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, moduleRef };
}

let world: CorrectionWorld;
let app: INestApplication;
let prisma: PrismaService;
let audit: AuditService;

beforeEach(async () => {
  world = correctionWorld();
  const started = await start(world);
  app = started.app;
  prisma = started.moduleRef.get(PrismaService);
  audit = started.moduleRef.get(AuditService);
});

afterEach(async () => {
  await app.close();
});

const INTENT = 'c0000000-0000-4000-8000-000000000001';
const INTENT_2 = 'c0000000-0000-4000-8000-000000000002';

const correction = (overrides: Row = {}): Row => ({
  intent_id: INTENT,
  student_id: ID.STUDENT,
  base_version_no: 1,
  base_status: 'present',
  status: 'absent',
  reason: 'Marked present by mistake',
  ...overrides,
});

function post(path: string, body: Row, actor = ID.TEACHER, tenant = ID.TENANT) {
  return request(app.getHttpServer())
    .post(path)
    .set('x-actor', actor)
    .set('x-tenant', tenant)
    .send(body);
}

const correct = (body: Row = correction(), actor?: string, tenant?: string) =>
  post(`/attendance/records/${ID.RECORD}/corrections`, body, actor, tenant);

const reopen = (body: Row, actor = ID.HEAD) =>
  post(`/attendance/records/${ID.RECORD}/reopen`, body, actor);

const REOPEN = { intent_id: INTENT_2, reason: 'A mark needs correcting' };

function expectNothingWritten() {
  expect(world.corrections()).toEqual([]);
  expect(world.entry().status).toBe('present');
  expect(world.tables.audit_logs).toEqual([]);
}

describe('AC1: a permitted teacher corrects with a reason; both versions remain', () => {
  it.each(['submitted', 'completed'])(
    'appends version 2 on a %s register and leaves version 1 as stored',
    async (status) => {
      world.register().status = status;
      const before = world.register().updated_at as Date;

      const res = await correct().expect(201);

      expect(res.body).toMatchObject({
        record_id: ID.RECORD,
        student_id: ID.STUDENT,
        intent_id: INTENT,
        version_no: 2,
        status: 'absent',
        previous_status: 'present',
        reason: 'Marked present by mistake',
        corrected_by: ID.TEACHER,
      });
      expect(world.entry().status).toBe('present');
      expect(world.register().status).toBe(status);
      expect((world.register().updated_at as Date).getTime()).toBeGreaterThan(
        before.getTime(),
      );
      expect(world.corrections()).toHaveLength(1);
      expect(world.corrections()[0]).toMatchObject({
        tenant_id: ID.TENANT,
        organization_id: ID.SCHOOL,
        attendance_entry_id: ID.ENTRY,
        version_no: 2,
      });
      expect(world.tables.audit_logs).toHaveLength(1);
      expect(world.tables.audit_facts).toEqual([
        expect.objectContaining({
          catalogue_operation_id: 'attendance.register.mark.correct',
        }),
      ]);
    },
  );

  it('appends version 3 over version 2 and keeps all three', async () => {
    await correct().expect(201);
    const res = await correct(
      correction({
        intent_id: INTENT_2,
        base_version_no: 2,
        base_status: 'absent',
        status: 'late',
      }),
    ).expect(201);

    expect(res.body).toMatchObject({
      version_no: 3,
      status: 'late',
      previous_status: 'absent',
    });
    expect(world.corrections().map((row) => row.status)).toEqual([
      'absent',
      'late',
    ]);
    expect(world.entry().status).toBe('present');
  });

  it('refuses a stale base version and states the current one', async () => {
    await correct().expect(201);
    const res = await correct(correction({ intent_id: INTENT_2 })).expect(409);

    expect(res.body).toMatchObject({
      code: 'ATTENDANCE_CORRECTION_CONFLICT',
      details: { current_version_no: 2, current_status: 'absent' },
    });
    expect(world.corrections()).toHaveLength(1);
  });

  it('refuses a learner who has no stored mark on the register', async () => {
    const res = await correct(
      correction({ student_id: ID.UNMARKED_STUDENT }),
    ).expect(404);

    expect(res.body.code).toBe('ATTENDANCE_MARK_NOT_FOUND');
    expectNothingWritten();
  });

  it.each([
    ['no published window', [], 'ATTENDANCE_POLICY_NOT_CONFIGURED'],
    [
      'a closed window',
      [{ correction_window_days: 0 }],
      'ATTENDANCE_CORRECTION_WINDOW_CLOSED',
    ],
  ])('refuses with %s', async (_name, configurations, code) => {
    const published = world.tables.attendance_policy_versions[0];
    published.configuration = configurations[0] ?? {};
    world.register().marked_at = new Date(Date.now() - 2 * DAY_MS);

    const res = await correct().expect(409);

    expect(res.body.code).toBe(code);
    expectNothingWritten();
  });
});

describe('AC2: a reason is mandatory', () => {
  it.each([
    ['no reason', { reason: undefined }],
    ['a blank reason', { reason: '   ' }],
    ['a status outside the register vocabulary', { status: 'gone' }],
    ['no base version', { base_version_no: undefined }],
  ])('refuses %s with 400', async (_name, override) => {
    await correct(correction(override)).expect(400);
    expectNothingWritten();
  });
});

describe('AC3: only a person permitted to mark that class', () => {
  it.each([
    ['a teacher not assigned to the class', ID.OTHER_TEACHER],
    ['a principal role label with no grant', ID.LABEL_ONLY],
  ])('refuses %s with 403', async (_name, actor) => {
    await correct(correction(), actor).expect(403);
    expectNothingWritten();
  });

  it('refuses a teacher whose grant was revoked', async () => {
    const [own] = world.tables.access_grants;
    world.tables.access_grant_revocations.push({
      tenant_id: ID.TENANT,
      grant_id: own.id,
    });
    await correct().expect(403);
    expectNothingWritten();
  });

  it('refuses an impersonated request', async () => {
    await correct().set('x-impersonation', 'session-1').expect(403);
    expectNothingWritten();
  });
});

describe('AC4: another school or tenant is refused', () => {
  it('gives a sibling school, another tenant and a missing register one refusal', async () => {
    const sibling = await correct(correction(), ID.SIBLING_TEACHER).expect(403);
    const foreign = await correct(
      correction(),
      ID.TEACHER,
      ID.OTHER_TENANT,
    ).expect(403);
    const missing = await post(
      `/attendance/records/${ID.MISSING}/corrections`,
      correction(),
    ).expect(403);

    expect(sibling.body).toEqual(missing.body);
    expect(foreign.body).toEqual(missing.body);
    expectNothingWritten();
  });

  it('refuses a register stamped with another school than its class', async () => {
    world.register().organization_id = ID.SIBLING;
    await correct().expect(403);
    expectNothingWritten();
  });
});

describe('AC5: approved or published refuses until the approver reopens', () => {
  it.each(['approved', 'published', 'draft'])(
    'refuses a %s register',
    async (status) => {
      world.register().status = status;
      const res = await correct().expect(409);

      expect(res.body).toMatchObject({
        code: 'ATTENDANCE_CORRECTION_CONFLICT',
        details: { register_status: status },
      });
      expectNothingWritten();
    },
  );

  it('refuses when an approval lands between the read and the write', async () => {
    world.hooks.beforeRegisterUpdate = () => {
      world.register().status = 'approved';
    };
    const res = await correct().expect(409);

    expect(res.body.code).toBe('ATTENDANCE_CORRECTION_CONFLICT');
    expectNothingWritten();
  });

  it('lets the approver reopen, changing no mark, and then accepts the correction', async () => {
    world.register().status = 'approved';

    const res = await reopen(REOPEN).expect(201);

    expect(res.body).toMatchObject({
      record_id: ID.RECORD,
      intent_id: INTENT_2,
      status: 'submitted',
      reason: REOPEN.reason,
      reopened_by: ID.HEAD,
    });
    expect(world.register().status).toBe('submitted');
    expect(world.entry().status).toBe('present');
    expect(world.tables.audit_facts).toEqual([
      expect.objectContaining({
        catalogue_operation_id: 'attendance.register.reopen',
      }),
    ]);
    await correct().expect(201);
  });

  it('refuses a teacher who may not approve', async () => {
    world.register().status = 'approved';
    await reopen(REOPEN, ID.TEACHER).expect(403);
    expect(world.register().status).toBe('approved');
    expect(world.reopenings()).toEqual([]);
  });

  it('refuses a principal role label with no grant', async () => {
    world.register().status = 'approved';
    await reopen(REOPEN, ID.LABEL_ONLY).expect(403);
    expect(world.register().status).toBe('approved');
  });

  it.each([
    ['a leader label with only a teacher grant', ID.TEACHING_HEAD],
    ['an administrator of the sibling school', ID.SIBLING_HEAD],
    ['an administrator grant with no approver role', ID.UNLABELLED_ADMIN],
  ])('refuses %s', async (_who, actor) => {
    world.register().status = 'approved';
    await reopen(REOPEN, actor).expect(403);
    expect(world.register().status).toBe('approved');
    expect(world.reopenings()).toEqual([]);
  });

  it('gives an administrator one refusal for another school, tenant or id', async () => {
    world.register().status = 'approved';
    const sibling = await reopen(REOPEN, ID.SIBLING_HEAD).expect(403);
    const missing = await post(
      `/attendance/records/${ID.MISSING}/reopen`,
      REOPEN,
      ID.HEAD,
    ).expect(403);
    expect(missing.body).toEqual(sibling.body);
    expect(world.register().status).toBe('approved');
  });

  it('refuses a reopen with no reason, and one of a register that is not approved', async () => {
    await reopen({ intent_id: INTENT_2 }).expect(400);
    const res = await reopen(REOPEN).expect(409);
    expect(res.body.details).toEqual({ register_status: 'submitted' });
    expect(world.reopenings()).toEqual([]);
  });

  it('does not reopen a register twice for one intent, even once approved again', async () => {
    world.register().status = 'approved';
    const first = await reopen(REOPEN).expect(201);
    world.register().status = 'approved';

    const replay = await reopen(REOPEN).expect(201);

    expect(replay.body).toEqual(first.body);
    expect(world.register().status).toBe('approved');
    expect(world.reopenings()).toHaveLength(1);
    const reused = await reopen({ ...REOPEN, reason: 'Another' }).expect(409);
    expect(reused.body.code).toBe('ATTENDANCE_INTENT_CONFLICT');
  });
});

describe('AC6: the sync refusals are unchanged', () => {
  const replay = (status: string) =>
    plainToInstance(SyncPushAttendanceDto, {
      id: ID.RECORD,
      class_id: ID.CLASS,
      date: (world.register().date as Date).toISOString().slice(0, 10),
      _base_updated_at: (world.register().updated_at as Date).toISOString(),
      entries: [{ student_id: ID.STUDENT, status }],
    });

  it.each(['submitted', 'approved'])(
    'still refuses a replay of the corrected mark on a %s register, with the current base',
    async (status) => {
      await correct().expect(201);
      world.register().status = status;

      await expect(
        upsertAttendance(
          prisma,
          audit,
          replay('absent'),
          ID.TEACHER,
          ID.TENANT,
          ['teacher'],
        ),
      ).rejects.toMatchObject({ code: 'SYNC.CONFLICT' });

      expect(world.entry().status).toBe('present');
      expect(world.corrections()).toHaveLength(1);
    },
  );
});

describe('AC7: a repeated request adds no second version', () => {
  it('returns the appended version again, also after the register is approved', async () => {
    const first = await correct().expect(201);
    const again = await correct().expect(201);
    world.register().status = 'approved';
    const later = await correct().expect(201);

    expect(again.body).toEqual(first.body);
    expect(later.body).toEqual(first.body);
    expect(world.corrections()).toHaveLength(1);
    expect(world.tables.audit_logs).toHaveLength(1);
  });

  it('refuses the same intent with a different request', async () => {
    await correct().expect(201);
    const res = await correct(correction({ status: 'late' })).expect(409);

    expect(res.body.code).toBe('ATTENDANCE_INTENT_CONFLICT');
    expect(world.corrections()).toHaveLength(1);
  });
});

const edit = (overrides: Row = {}, status = 'excused') =>
  post('/attendance/entries', {
    attendance_record_id: ID.RECORD,
    student_id: ID.STUDENT,
    status,
    ...overrides,
  });

const REASONED = { correction_reason: 'Sick note received' };

describe('an in-place edit cannot be outrun by a correction', () => {
  it('refuses a correction that does not say which mark the caller saw', async () => {
    await correct(correction({ base_status: undefined })).expect(400);
    expectNothingWritten();
  });

  it('refuses a correction of the mark an in-place edit has replaced', async () => {
    await edit(REASONED).expect(201);

    const res = await correct().expect(409);

    expect(res.body).toMatchObject({
      code: 'ATTENDANCE_CORRECTION_CONFLICT',
      details: { current_version_no: 1, current_status: 'excused' },
    });
    expect(world.corrections()).toEqual([]);
    const reviewed = await correct(
      correction({ base_status: 'excused' }),
    ).expect(201);
    expect(reviewed.body).toMatchObject({ previous_status: 'excused' });
  });

  it('refuses when an in-place edit lands between the read and the write', async () => {
    world.hooks.beforeRegisterUpdate = () => {
      world.entry().status = 'excused';
      const seen = world.register().updated_at as Date;
      world.register().updated_at = new Date(seen.getTime() + 5);
    };

    const res = await correct().expect(409);

    expect(res.body.code).toBe('ATTENDANCE_CORRECTION_CONFLICT');
    expect(world.corrections()).toEqual([]);
  });

  it('refuses the same intent restated against another seen mark', async () => {
    await correct().expect(201);
    const res = await correct(correction({ base_status: 'late' })).expect(409);
    expect(res.body.code).toBe('ATTENDANCE_INTENT_CONFLICT');
  });
});

describe('a reopened register cannot be overwritten without a reason and the prior value', () => {
  const patch = (status: string, actor = ID.TEACHER) =>
    request(app.getHttpServer())
      .patch(`/attendance/records/${ID.RECORD}`)
      .set('x-actor', actor)
      .set('x-tenant', ID.TENANT)
      .send({ status });

  async function reopened() {
    world.register().status = 'approved';
    await reopen(REOPEN).expect(201);
  }

  it('does not go back to draft, so a mark changes only with a reason that keeps the prior value', async () => {
    await reopened();

    await patch('draft').expect(409);

    expect(world.register().status).toBe('submitted');
    await edit({}, 'absent').expect(409);
    expect(world.entry().status).toBe('present');
    await edit(REASONED).expect(201);
    const kept = world.tables.audit_logs.filter(
      (row) => row.resource_type === 'AttendanceEntry',
    );
    expect(kept).toEqual([
      expect.objectContaining({
        resource_id: ID.ENTRY,
        changes: expect.objectContaining({
          reason: REASONED.correction_reason,
          prior: expect.objectContaining({ status: 'present' }),
          next: expect.objectContaining({ status: 'excused' }),
        }),
      }),
    ]);
  });

  it.each(['submitted', 'completed'])(
    'refuses to return a %s register to draft',
    async (status) => {
      world.register().status = status;
      await patch('draft').expect(409);
      expect(world.register().status).toBe(status);
    },
  );

  it('refuses when the register is committed between the read and the draft save', async () => {
    world.register().status = 'draft';
    world.hooks.beforeRegisterUpdate = () => {
      world.register().status = 'submitted';
    };
    await patch('draft').expect(409);
  });

  it('still saves a draft as a draft and submits it', async () => {
    world.register().status = 'draft';
    await patch('draft').expect(200);
    await patch('submitted').expect(200);
    expect(world.register().status).toBe('submitted');
  });

  it('keeps its mark when a batch over many registers passes the lookup cap', async () => {
    await reopened();
    const id = (kind: string, n: number) =>
      `${kind}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    const registers = [...Array(25).keys()].map((n) => id('a1', n));
    const students = [
      ID.STUDENT,
      ...[...Array(19).keys()].map((n) => id('a2', n)),
    ];
    const [reopenedMark] = world.tables.attendance_entries.splice(0);
    for (const record of registers) {
      world.tables.attendance_records.push({
        ...world.register(),
        id: record,
        status: 'submitted',
      });
      for (const student of students) {
        world.tables.attendance_entries.push({
          ...reopenedMark,
          id: randomUUID(),
          attendance_record_id: record,
          student_id: student,
        });
      }
    }
    // Stored last: past the first 500 rows of records x students.
    world.tables.attendance_entries.push(reopenedMark);
    const batch = [
      ...registers.map((record, n) => ({
        attendance_record_id: record,
        student_id: students[1 + (n % 19)],
        status: 'present',
      })),
      {
        attendance_record_id: ID.RECORD,
        student_id: ID.STUDENT,
        status: 'absent',
      },
    ];

    await expect(
      upsertAttendanceEntriesInTransaction(
        prisma,
        batch as Prisma.attendance_entriesUncheckedCreateInput[],
        ID.TENANT,
        undefined,
        ID.TEACHER,
      ),
    ).rejects.toMatchObject({ status: 409 });

    expect(reopenedMark.status).toBe('present');
  });

  it('refuses a sync push that returns it to draft', async () => {
    await reopened();
    const push = plainToInstance(SyncPushAttendanceDto, {
      id: ID.RECORD,
      class_id: ID.CLASS,
      date: (world.register().date as Date).toISOString().slice(0, 10),
      _base_updated_at: (world.register().updated_at as Date).toISOString(),
      status: 'draft',
      entries: [],
    });

    await expect(
      upsertAttendance(prisma, audit, push, ID.TEACHER, ID.TENANT, ['teacher']),
    ).rejects.toMatchObject({ code: 'SYNC.CONFLICT' });

    expect(world.register().status).toBe('submitted');
  });
});
