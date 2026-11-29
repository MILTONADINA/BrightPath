import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { semanticDigest } from './sync-operation-digest.helper';

/**
 * Independent verification of commit 2a8a924bca at the HTTP boundary, with
 * the application's one global pipe (BrightPathValidationPipe, app-setup.ts).
 *
 *   features/feature-22-learner-membership.md:98 (FR-006): "This feature is
 *   online-only in every admitted profile ..."; feature 57 FR-011: dispatch
 *   MUST NOT "discard the intent as success"; FR-012: "A batch MUST return a
 *   typed result per item".
 *
 * An old client (apps/flutter/lib/core/offline/intent/intent_catalogue.dart
 * still lists students.delete and classes.delete) replays a queued delete.
 * What the server answers: a typed, non-retryable 400 VALIDATION.* refusal,
 * never a success and never an effect, single. The batch case recorded a
 * cost (F-2: one removed operation refused the WHOLE batch with 400). Since
 * the F-2 decision the batch answers such an item alone with
 * UNSUPPORTED_VERSION and processes its neighbours.
 */
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';

let seq = 0;
function item(operationId: string, payload?: Record<string, unknown>) {
  seq += 1;
  return {
    operation_id: operationId,
    intent_id: `72000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: ['intent', 'old', String(seq)].join('-'),
    semantic_digest: semanticDigest(operationId, RECORD_ID, payload ?? {}),
    sequence: seq,
    dependencies: [],
    record_id: RECORD_ID,
    ...(payload ? { payload } : {}),
  };
}

const ATTENDANCE = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-14',
  status: 'submitted',
};

describe('FR-006 (feature 22) at HTTP: an old queued students.delete / classes.delete intent', () => {
  let app: INestApplication;
  const submit = jest.fn();
  const submitBatch = jest.fn();

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [SyncOperationController],
      providers: [
        { provide: SyncOperationService, useValue: { submit } },
        { provide: SyncOperationBatchService, useValue: { submitBatch } },
        { provide: SyncOperationStatusService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'u-admin', tenant_id: 'tenant-A' };
          req.userRoles = ['admin'];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OfflineRecoveryAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => {
    submit.mockReset().mockResolvedValue({ success: true });
    submitBatch.mockReset().mockResolvedValue([]);
  });

  it.each(['students.delete', 'classes.delete'])(
    'POST /sync/intents %s: typed 400 VALIDATION refusal on operation_id, never success, never reaches the service',
    async (operationId) => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sync/intents')
        .send(item(operationId));
      expect(res.status).toBe(400);
      expect(String(res.body.code)).toMatch(/^VALIDATION\./);
      expect(JSON.stringify(res.body)).toContain('operation_id');
      expect(res.body).not.toHaveProperty('success');
      expect(submit).not.toHaveBeenCalled();
    },
  );

  it('control: a catalogue attendance intent passes the same pipe and reaches the service', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/sync/intents')
      .send(item('attendance_records.upsert', ATTENDANCE));
    expect(res.status).toBe(201);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  // F-2, decided (CTO): the batch validates its items one by one (feature 57
  // line 155). The pipe no longer refuses the whole batch for one removed
  // operation; both items reach the batch service, which answers the delete
  // alone (sync-batch-item-validation.F-2.http.spec.ts, end to end).
  it('POST /sync/intents/batch: one old delete no longer refuses the whole batch; both items reach the per-item batch service', async () => {
    const attendance = item('attendance_records.upsert', ATTENDANCE);
    const old = item('students.delete');
    const res = await request(app.getHttpServer())
      .post('/api/v1/sync/intents/batch')
      .send({ items: [attendance, old] });
    expect(res.status).toBe(201);
    expect(res.body).not.toHaveProperty('success');
    expect(submitBatch).toHaveBeenCalledTimes(1);
    const items = submitBatch.mock.calls[0][0] as Array<{
      operation_id: string;
      intent_id: string;
    }>;
    expect(items.map((i) => [i.operation_id, i.intent_id])).toEqual([
      ['attendance_records.upsert', attendance.intent_id],
      ['students.delete', old.intent_id],
    ]);
  });
});
