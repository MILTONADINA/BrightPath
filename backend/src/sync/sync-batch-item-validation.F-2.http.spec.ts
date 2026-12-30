import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

/**
 * F-2 of docs/evidence/verify-attendance-sync-authority-20261128.md, decided:
 * POST /sync/intents/batch validates its items one by one.
 *
 *   features/feature-57-api-sync.md:155: "A batch of 100 intents with one
 *   unsupported version: the other 99 are processed; the one item gets
 *   `UNSUPPORTED_VERSION`."
 *   features/feature-57-api-sync.md:210: "whole-request `400` for arbitrary
 *   table/credential".
 *
 * An old client still queues students.delete / classes.delete (removed from
 * the catalogue, feature 22 FR-006). Through the real HTTP pipe, the real
 * batch service and the real single-operation service (fake database), such
 * an item gets the typed, non-retryable UNSUPPORTED_VERSION
 * (SYNC.ENVELOPE.REFUSED) alone; it is never executed or reported as success,
 * reads nothing (so its answer cannot depend on whether the learner exists),
 * and the attendance marks beside it are applied. A structurally invalid
 * envelope is still one 400.
 */
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const MARK_1 = '44444444-4444-4444-8444-444444444441';
const MARK_2 = '44444444-4444-4444-8444-444444444442';

function intent(
  n: number,
  operationId: string,
  recordId: string,
  payload?: Record<string, unknown>,
) {
  return {
    operation_id: operationId,
    intent_id: `73000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    idempotency_key: `intent-batch-item-${n}`,
    semantic_digest: semanticDigest(operationId, recordId, payload ?? {}),
    sequence: n,
    dependencies: [],
    record_id: recordId,
    ...(payload ? { payload } : {}),
  };
}

function mark(n: number, id: string) {
  return intent(n, 'attendance_records.upsert', id, {
    id,
    class_id: CLASS_ID,
    date: '2026-08-14',
    status: 'submitted',
  });
}

const BATCH = [
  mark(1, MARK_1),
  intent(2, 'students.delete', STUDENT_ID),
  mark(3, MARK_2),
];

function world(studentExists: boolean) {
  const student = studentExists ? { id: STUDENT_ID, deleted_at: null } : null;
  const prisma = withOperationDefaults({
    // The teacher holds the capture grant (the marks' subject is not the grant).
    ...captureGrantStore(ANY_TEACHER_CAPTURE),
    students: {
      findFirst: jest.fn().mockResolvedValue(student),
      findMany: jest.fn().mockResolvedValue(student ? [student] : []),
    },
  });
  const helper = { softDeleteSafe: jest.fn() };
  const upsert = {
    upsert: jest.fn(
      async (
        _table: string,
        record: Record<string, unknown>,
        _u: string,
        _t: string,
        _r: string[],
        _tx: unknown,
        admitted: () => Promise<void>,
      ) => {
        await admitted();
        return { success: true, id: record.id };
      },
    ),
  };
  const deleteAuthz = { assertCanDelete: jest.fn() };
  const service = new SyncOperationService(
    helper as never,
    upsert as never,
    deleteAuthz as never,
    prisma,
  );
  return { prisma, helper, upsert, deleteAuthz, service };
}

async function appFor(
  service: SyncOperationService,
): Promise<INestApplication> {
  const moduleRef: TestingModule = await Test.createTestingModule({
    controllers: [SyncOperationController],
    providers: [
      { provide: SyncOperationService, useValue: service },
      {
        provide: SyncOperationBatchService,
        useValue: new SyncOperationBatchService(service),
      },
      { provide: SyncOperationStatusService, useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: 'u-teacher', tenant_id: 'tenant-A' };
        req.userRoles = ['teacher'];
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

async function send(body: unknown, studentExists = true) {
  const w = world(studentExists);
  const app = await appFor(w.service);
  try {
    const res = await request(app.getHttpServer())
      .post('/api/v1/sync/intents/batch')
      .send(body);
    return { res, ...w };
  } finally {
    await app.close();
  }
}

describe('F-2 / feature 57 line 155: one removed operation never refuses a whole /sync/intents/batch', () => {
  it('[mark, old students.delete, mark]: both marks are applied, the delete alone is UNSUPPORTED_VERSION and never executed', async () => {
    const { res, upsert, deleteAuthz, helper, prisma } = await send({
      items: BATCH,
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual([
      { intent_id: BATCH[0].intent_id, status: 'COMMITTED' },
      {
        intent_id: BATCH[1].intent_id,
        status: 'UNSUPPORTED_VERSION',
        code: ErrorCode.SYNC_ENVELOPE_REFUSED,
      },
      { intent_id: BATCH[2].intent_id, status: 'COMMITTED' },
    ]);
    expect(upsert.upsert).toHaveBeenCalledTimes(2);
    expect(upsert.upsert.mock.calls.map((c) => [c[0], c[1].id])).toEqual([
      ['attendance_records', MARK_1],
      ['attendance_records', MARK_2],
    ]);
    expect(deleteAuthz.assertCanDelete).not.toHaveBeenCalled();
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.students.findMany).not.toHaveBeenCalled();
    // Two intents claimed (the marks), none for the delete.
    const claimed = prisma.sync_operation_intents.createMany.mock.calls.map(
      (c) => JSON.stringify(c[0]),
    );
    expect(claimed).toHaveLength(2);
    expect(claimed.join('')).not.toContain(BATCH[1].intent_id);
  });

  it('the delete refusal is identical whether the learner exists or not', async () => {
    const exists = await send({ items: BATCH }, true);
    const missing = await send({ items: BATCH }, false);
    expect(exists.res.status).toBe(201);
    expect(missing.res.status).toBe(201);
    expect(JSON.stringify(exists.res.body[1])).toBe(
      JSON.stringify(missing.res.body[1]),
    );
    expect(JSON.stringify(exists.res.body)).toBe(
      JSON.stringify(missing.res.body),
    );
  });

  it.each(['classes.delete', 'students.upsert', 'unknown.operation'])(
    'any operation outside the catalogue (%s) is answered alone, typed and non-retryable',
    async (operationId) => {
      const { res, upsert } = await send({
        items: [mark(1, MARK_1), intent(2, operationId, STUDENT_ID)],
      });
      expect(res.status).toBe(201);
      expect(res.body.map((r: { status: string }) => r.status)).toEqual([
        'COMMITTED',
        'UNSUPPORTED_VERSION',
      ]);
      expect(res.body[1].code).toBe(ErrorCode.SYNC_ENVELOPE_REFUSED);
      expect(upsert.upsert).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['items is not an array', { items: mark(1, MARK_1) }],
    ['the body is an array', [mark(1, MARK_1)]],
    [
      'over the 100-item cap',
      { items: Array.from({ length: 101 }, (_, i) => mark(i + 1, MARK_1)) },
    ],
    ['an empty batch', { items: [] }],
    [
      'an item names a table (feature 57 line 210)',
      {
        items: [
          mark(1, MARK_1),
          { ...intent(2, 'students.delete', STUDENT_ID), table: 'students' },
        ],
      },
    ],
    [
      'an item without an intent id',
      {
        items: [
          mark(1, MARK_1),
          { ...intent(2, 'students.delete', STUDENT_ID), intent_id: undefined },
        ],
      },
    ],
    [
      'an operation id that is not an identifier',
      {
        items: [
          mark(1, MARK_1),
          intent(2, 'students delete; drop', STUDENT_ID),
        ],
      },
    ],
  ])(
    'a structurally invalid envelope is still one 400 (%s), nothing processed',
    async (_label, body) => {
      const { res, upsert, prisma } = await send(body);
      expect(res.status).toBe(400);
      expect(String(res.body.code)).toMatch(/^VALIDATION\./);
      expect(Array.isArray(res.body)).toBe(false);
      expect(upsert.upsert).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );
});
