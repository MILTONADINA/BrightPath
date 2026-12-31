/**
 * Feature 57, ruling on `sync.replay` (b1231 P4-35), on the replayed migration
 * chain in PGlite: a typed intent is admitted by the rule of its online
 * operation, checked again when it is sent.
 *
 * Real: RolesGuard, the intent admission guard and the services. Only
 * SupabaseGuard is stubbed, to say who is signed in. The admitting cases run
 * WITHOUT the global feature 56 replay dispatch; the last case mounts it and
 * pins that the shipped product still refuses a submit (no sync operation has a
 * declared replay contract). The teachers are ROLE-LABEL teachers who also hold the stored
 * capture grant: a holder of only a stored grant waits for staff admission.
 */
import { randomUUID } from 'node:crypto';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { API_REPLAY_CONFIG } from '../common/api-replay/api-replay-dispatch.helper';
import { ApiReplayDispatchInterceptor } from '../common/api-replay/api-replay-dispatch.interceptor';
import { loadApiReplayConfig } from '../common/api-replay/api-replay-window.config';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  siblingSchool,
  signUpSchool,
  startWholeChain,
  tenantPerson,
} from '../common/testing/whole-chain-school.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncRecordController } from './sync-record.controller';
import { SyncController } from './sync.controller';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';

describe('a typed intent is admitted like its online operation', () => {
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let shipped: INestApplication;
  let prisma: PrismaService;
  let tenant: string;
  let school: string;
  let otherSchool: string;
  let teacher: string;
  let ungranted: string;
  let elsewhere: string;
  let labelOnly: string;
  let classId: string;
  let learner: string;
  let session: { sub: string; actorSub?: string } = { sub: '' };
  let day = 1;

  const nextDate = () => `2026-11-${String(day++).padStart(2, '0')}`;

  const register = (
    recordId: string,
    date: string,
    status: 'present' | 'absent' = 'present',
    baseVersion?: string,
  ): SyncOperationRecordDto => {
    const payload = {
      class_id: classId,
      date,
      entries: [{ student_id: learner, status }],
    };
    const intentId = randomUUID();
    return {
      operation_id: 'attendance_records.upsert',
      intent_id: intentId,
      idempotency_key: `intent:${intentId}`,
      semantic_digest: semanticDigest(
        'attendance_records.upsert',
        recordId,
        payload,
      ),
      sequence: 1,
      dependencies: [],
      record_id: recordId,
      ...(baseVersion ? { base_version: baseVersion } : {}),
      payload,
    } as unknown as SyncOperationRecordDto;
  };

  async function grant(userId: string, at: string): Promise<string> {
    const made = await prisma.access_grants.create({
      data: {
        tenant_id: tenant,
        scope_kind: 'SCHOOL',
        organization_id: at,
        principal_id: userId,
        operations: ['BP-ATTENDANCE-CAPTURE-001'],
        effective_from: new Date('2020-01-01T00:00:00.000Z'),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
        role: 'teacher',
      },
    });
    return made.id;
  }

  async function person(role: string, at: string): Promise<string> {
    const id = await tenantPerson(prisma, tenant, at);
    await prisma.user_roles.create({
      data: { tenant_id: tenant, organization_id: at, user_id: id, role },
    });
    return id;
  }

  async function classWithLearner(teacherId: string): Promise<void> {
    const staff = await prisma.staff.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        user_id: teacherId,
        staff_number: `S-${teacherId.slice(0, 8)}`,
        employee_type: 'teaching',
        designation: 'Teacher',
        gender: 'female',
        phone: '0000000000',
      },
    });
    const year = await prisma.academic_years.create({
      data: {
        tenant_id: tenant,
        name: 'Year',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        status: 'active',
      },
    });
    const level = await prisma.grade_levels.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        name: 'Level',
        code: 'L1',
        level: 1,
      },
    });
    const made = await prisma.classes.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        academic_year_id: year.id,
        grade_level_id: level.id,
        name: 'Class',
        class_teacher_id: staff.id,
      },
    });
    classId = made.id;
    const section = await prisma.class_sections.create({
      data: { tenant_id: tenant, class_id: classId, name: 'A' },
    });
    const student = await prisma.students.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        admission_number: 'ADM-1',
        first_name: 'Learner',
        last_name: 'One',
        date_of_birth: new Date('2015-01-01'),
        gender: 'female',
      },
    });
    learner = student.id;
    await prisma.student_enrollments.create({
      data: {
        tenant_id: tenant,
        student_id: learner,
        class_section_id: section.id,
        grade_level_id: level.id,
        academic_year_id: year.id,
        enrollment_date: new Date('2026-01-01'),
      },
    });
  }

  const marks = async (recordId: string) =>
    (
      await prisma.attendance_entries.findMany({
        where: { tenant_id: tenant, attendance_record_id: recordId },
        select: { status: true },
      })
    ).map((entry) => entry.status);

  const counts = async () => ({
    records: await prisma.attendance_records.count({
      where: { tenant_id: tenant },
    }),
    intents: await prisma.sync_operation_intents.count({
      where: { tenant_id: tenant },
    }),
  });

  const http = () => request(app.getHttpServer());
  const batch = (items: SyncOperationRecordDto[]) =>
    http().post('/api/v1/sync/intents/batch').send({ items });
  const single = (record: SyncOperationRecordDto) =>
    http()
      .post('/api/v1/sync/intents')
      .set('Idempotency-Key', record.idempotency_key)
      .send(record);
  const statusOf = (intentId: string) =>
    http().get(`/api/v1/sync/intents/${intentId}/status`);
  /** The batch answer of one item. */
  const sent = async (record: SyncOperationRecordDto) => {
    const answer = await batch([record]);
    expect(answer.status).toBe(201);
    return answer.body[0] as { status: string; code?: string };
  };

  /** `replayDispatch`: the global feature 56 interceptor the product mounts. */
  async function boot(replayDispatch: boolean): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        SyncOperationController,
        SyncController,
        SyncRecordController,
      ],
      providers: [
        SyncOperationService,
        SyncOperationBatchService,
        SyncOperationStatusService,
        SyncHelperService,
        SyncUpsertService,
        SyncDeleteAuthzService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
        ...(replayDispatch
          ? [
              {
                provide: API_REPLAY_CONFIG,
                useValue: loadApiReplayConfig(process.env),
              },
              {
                provide: APP_INTERCEPTOR,
                useClass: ApiReplayDispatchInterceptor,
              },
            ]
          : []),
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { ...session, tenant_id: tenant };
          return true;
        },
      })
      .compile();
    const made = moduleRef.createNestApplication();
    made.setGlobalPrefix('api/v1');
    made.useGlobalPipes(new BrightPathValidationPipe());
    await made.init();
    return made;
  }

  beforeAll(async () => {
    db = await startWholeChain();
    prisma = db.prisma;
    ({ tenant, school } = await signUpSchool(prisma));
    otherSchool = await siblingSchool(prisma, tenant);
    teacher = await person('teacher', school);
    await grant(teacher, school);
    ungranted = await person('teacher', school);
    elsewhere = await person('teacher', otherSchool);
    await grant(elsewhere, otherSchool);
    // A sync writer whose label no online register route admits.
    labelOnly = await person('deputy_principal', school);
    await grant(labelOnly, school);
    await classWithLearner(teacher);

    app = await boot(false);
    shipped = await boot(true);
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await shipped?.close();
    await db?.stop();
  });

  it('a granted teacher sends one register; a double send and a second request have one effect', async () => {
    session = { sub: teacher };
    const record = register(randomUUID(), nextDate());
    const before = await counts();

    const [first, second] = await Promise.all([
      batch([record]),
      batch([record]),
    ]);
    expect([first.body[0].status, second.body[0].status]).toEqual([
      'COMMITTED',
      'COMMITTED',
    ]);
    expect((await single(record)).status).toBe(201);
    expect(await counts()).toEqual({
      records: before.records + 1,
      intents: before.intents + 1,
    });
    expect(await marks(record.record_id)).toEqual(['present']);
    const status = await statusOf(record.intent_id);
    expect(status.status).toBe(200);
    expect(status.body.status).toBe('COMMITTED');
  }, 120_000);

  it('refuses without the grant, for another school and for a support session', async () => {
    const before = await counts();
    const cases: { sub: string; actorSub?: string }[] = [
      { sub: ungranted },
      { sub: elsewhere },
      { sub: labelOnly },
      { sub: teacher, actorSub: randomUUID() },
    ];
    for (const who of cases) {
      session = who;
      const record = register(randomUUID(), nextDate());
      const item = await sent(record);
      expect({ who, status: item.status }).toEqual({
        who,
        status: who.sub === elsewhere ? 'REJECTED' : 'UNAUTHORIZED',
      });
      expect((await single(record)).status).toBeGreaterThanOrEqual(403);
    }
    session = { sub: teacher, actorSub: randomUUID() };
    expect((await statusOf(randomUUID())).status).toBe(403);
    expect(await counts()).toEqual(before);
  }, 120_000);

  it('a grant that ended after capture refuses when the intent is sent', async () => {
    const leaver = await person('teacher', school);
    const grantId = await grant(leaver, school);
    await prisma.access_grants.update({
      where: { id: grantId, tenant_id: tenant },
      data: { status: 'REVOKED' },
    });
    session = { sub: leaver };
    const before = await counts();
    expect((await sent(register(randomUUID(), nextDate()))).status).toBe(
      'UNAUTHORIZED',
    );
    expect(await counts()).toEqual(before);
  });

  it('a register somebody else changed is a conflict to the sender and is not overwritten', async () => {
    session = { sub: teacher };
    const date = nextDate();
    const made = register(randomUUID(), date);
    expect((await sent(made)).status).toBe('COMMITTED');
    const captured = await prisma.attendance_records.findFirstOrThrow({
      where: { id: made.record_id, tenant_id: tenant },
    });
    // Somebody else changes the register after the sender saw it.
    await prisma.attendance_records.update({
      where: { id: made.record_id, tenant_id: tenant },
      data: {
        notes: 'changed by somebody else',
        updated_at: new Date(captured.updated_at.getTime() + 60_000),
      },
    });

    const correction = register(
      made.record_id,
      date,
      'absent',
      captured.updated_at.toISOString(),
    );
    const answer = await sent(correction);

    expect(answer.status).toBe('CONFLICTED');
    expect(await marks(made.record_id)).toEqual(['present']);
  });

  it('a committed register is not corrected by replay: the sender gets a conflict', async () => {
    session = { sub: teacher };
    const date = nextDate();
    const made = register(randomUUID(), date);
    expect((await sent(made)).status).toBe('COMMITTED');
    const submitted = await prisma.attendance_records.update({
      where: { id: made.record_id, tenant_id: tenant },
      data: { status: 'submitted' },
    });

    const answer = await sent(
      register(
        made.record_id,
        date,
        'absent',
        submitted.updated_at.toISOString(),
      ),
    );

    expect(answer.status).toBe('CONFLICTED');
    expect(await marks(made.record_id)).toEqual(['present']);
  });

  it('a release-restricted runtime keeps refusing every intent route', async () => {
    session = { sub: teacher };
    const before = await counts();
    const env = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const record = register(randomUUID(), nextDate());
      for (const call of [
        () => single(record),
        () => batch([record]),
        () => statusOf(record.intent_id),
      ]) {
        const answer = await call();
        expect(answer.status).toBe(404);
        expect(JSON.stringify(answer.body)).toContain(
          'RELEASE.OPERATION.DISABLED',
        );
      }
    } finally {
      if (env === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = env;
    }
    expect(await counts()).toEqual(before);
  });

  it('the other sync write routes keep the profile gate for a granted teacher', async () => {
    session = { sub: teacher };
    const before = await counts();
    const id = randomUUID();
    for (const call of [
      () => http().post('/api/v1/sync/attendance_records').send({ id }),
      () => http().post('/api/v1/sync/record/attendance_records').send({ id }),
      () =>
        http()
          .patch(`/api/v1/sync/record/attendance_records/${id}`)
          .send({ id }),
      () => http().delete(`/api/v1/sync/record/attendance_records/${id}`),
    ]) {
      const answer = await call();
      expect(answer.status).toBe(404);
      expect(JSON.stringify(answer.body)).toContain(
        'RELEASE.OPERATION.DISABLED',
      );
    }
    expect(await counts()).toEqual(before);
  });

  it('the replay dispatch of the product still refuses a submit, writing nothing', async () => {
    session = { sub: teacher };
    const before = await counts();
    const record = register(randomUUID(), nextDate());
    const server = shipped.getHttpServer();
    for (const [path, body] of [
      ['/api/v1/sync/intents', record],
      ['/api/v1/sync/intents/batch', { items: [record] }],
    ] as const) {
      const answer = await request(server)
        .post(path)
        .set('Idempotency-Key', record.idempotency_key)
        .send(body);
      expect(answer.status).toBe(400);
      expect(JSON.stringify(answer.body)).toContain(
        'IDEMPOTENCY.KEY.UNSUPPORTED',
      );
    }
    expect(await counts()).toEqual(before);
  });
});
