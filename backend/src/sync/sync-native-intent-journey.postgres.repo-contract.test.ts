/**
 * Feature 57, native typed-intent journey step 5 (b1229 b3 P4-35), on the
 * replayed migration chain in PGlite.
 *
 * Route cases: the real RolesGuard, admission guard and services. Only
 * SupabaseGuard is stubbed, to say who is signed in. `sync.replay` is
 * unadmitted in the shipped policy, so no route case admits anyone.
 *
 * Service cases are NOT admission: they call SyncOperationService under the
 * gate, with ROLE-LABEL teachers who also hold the stored capture grant.
 * AuditService is mocked, so no audit row is proved here.
 */
import { randomUUID } from 'node:crypto';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SERIALIZABLE_TX } from '../common/joined-transaction.helper';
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
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';

const DATE = '2026-11-12';

describe('native typed-intent journey on PostgreSQL', () => {
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let prisma: PrismaService;
  let operations: SyncOperationService;
  let statuses: SyncOperationStatusService;
  let tenant: string;
  let school: string;
  let teacher: string;
  let ungranted: string;
  let nobody: string;
  let classId: string;
  let session = '';

  const attendance = (recordId: string): SyncOperationRecordDto => {
    const payload = {
      id: recordId,
      class_id: classId,
      date: DATE,
      status: 'submitted',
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
      payload,
    } as SyncOperationRecordDto;
  };

  async function teacherOf(
    withGrant: boolean,
    of: { tenant: string; school: string } = { tenant, school },
  ): Promise<string> {
    const id = await tenantPerson(prisma, of.tenant, of.school);
    await prisma.user_roles.create({
      data: {
        tenant_id: of.tenant,
        organization_id: of.school,
        user_id: id,
        role: 'teacher',
      },
    });
    if (!withGrant) return id;
    await prisma.access_grants.create({
      data: {
        tenant_id: of.tenant,
        scope_kind: 'SCHOOL',
        organization_id: of.school,
        principal_id: id,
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
    return id;
  }

  /** A class of the school whose class teacher is `userId`. */
  async function classTaughtBy(userId: string): Promise<string> {
    const staff = await prisma.staff.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        user_id: userId,
        staff_number: `S-${userId.slice(0, 8)}`,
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
    return made.id;
  }

  const stored = async () => ({
    records: await prisma.attendance_records.count({
      where: { tenant_id: tenant },
    }),
    intents: await prisma.sync_operation_intents.count({
      where: { tenant_id: tenant },
    }),
  });

  beforeAll(async () => {
    db = await startWholeChain();
    prisma = db.prisma;
    ({ tenant, school } = await signUpSchool(prisma));
    teacher = await teacherOf(true);
    ungranted = await teacherOf(false);
    nobody = await tenantPerson(prisma, tenant, school);
    classId = await classTaughtBy(teacher);

    const moduleRef = await Test.createTestingModule({
      controllers: [SyncOperationController],
      providers: [
        SyncOperationService,
        SyncOperationBatchService,
        SyncOperationStatusService,
        SyncHelperService,
        SyncUpsertService,
        SyncDeleteAuthzService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: session, tenant_id: tenant };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    operations = moduleRef.get(SyncOperationService);
    statuses = moduleRef.get(SyncOperationStatusService);
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  const routes = () => {
    const record = attendance(randomUUID());
    const server = app.getHttpServer();
    return [
      () => request(server).post('/api/v1/sync/intents').send(record),
      () =>
        request(server)
          .post('/api/v1/sync/intents/batch')
          .send({ items: [record] }),
      () =>
        request(server).get(`/api/v1/sync/intents/${record.intent_id}/status`),
    ];
  };

  it('every intent route refuses an authorised teacher while sync.replay is unadmitted, writing nothing', async () => {
    session = teacher;
    for (const call of routes()) {
      const answer = await call();
      expect(answer.status).toBe(404);
      expect(JSON.stringify(answer.body)).toContain(
        'RELEASE.OPERATION.DISABLED',
      );
    }
    expect(await stored()).toEqual({ records: 0, intents: 0 });
  });

  it('every intent route refuses a person with no write role', async () => {
    session = nobody;
    for (const call of routes()) {
      expect((await call()).status).toBe(403);
    }
    expect(await stored()).toEqual({ records: 0, intents: 0 });
  });

  it('service, not admission: a teacher without the stored capture grant writes nothing', async () => {
    await expect(
      operations.submit(attendance(randomUUID()), ungranted, tenant, [
        'teacher',
      ]),
    ).rejects.toMatchObject({ status: 403 });
    expect(await stored()).toEqual({ records: 0, intents: 0 });
  });

  it('service, not admission: one intent commits once, a replay answers alike, and another tenant cannot read its status', async () => {
    const intent = attendance(randomUUID());

    // The harness pool holds one connection, so this also proves the commit
    // transaction waits for no second one.
    await expect(
      operations.submit(intent, teacher, tenant, ['teacher']),
    ).resolves.toMatchObject({ success: true, created: true });
    // The attendance runner joins the commit transaction. A nested start would
    // write its transaction id into the shared options and fail every later
    // serializable transaction of the process.
    expect(SERIALIZABLE_TX).toEqual({ isolationLevel: 'Serializable' });
    await expect(
      operations.submit(intent, teacher, tenant, ['teacher']),
    ).resolves.toEqual({ success: true });
    expect(await stored()).toEqual({ records: 1, intents: 1 });
    await expect(
      statuses.status(intent.intent_id, tenant, teacher),
    ).resolves.toMatchObject({ status: 'COMMITTED' });
    const outsider = await signUpSchool(prisma);
    await expect(
      statuses.status(intent.intent_id, outsider.tenant, outsider.person),
    ).rejects.toMatchObject({ status: 404 });
  }, 120_000);

  it('service, not admission: a granted teacher of another tenant or of a sibling school writes nothing to this class', async () => {
    const before = await stored();
    const other = await signUpSchool(prisma);
    const foreign = await teacherOf(true, other);
    await expect(
      operations.submit(attendance(randomUUID()), foreign, other.tenant, [
        'teacher',
      ]),
    ).rejects.toMatchObject({ status: 400, code: 'SYNC.DEPENDENCY_MISSING' });

    const sibling = (await siblingSchool(prisma, tenant)).valueOf();
    const neighbour = await teacherOf(true, { tenant, school: sibling });
    await expect(
      operations.submit(attendance(randomUUID()), neighbour, tenant, [
        'teacher',
      ]),
    ).rejects.toMatchObject({ status: 404 });
    expect(await stored()).toEqual(before);
    expect(
      await prisma.attendance_records.count({
        where: { tenant_id: other.tenant },
      }),
    ).toBe(0);
  }, 120_000);
});
