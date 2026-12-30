import { NotFoundException } from '@nestjs/common';
import {
  transactionalFixture,
  withOperationDefaults,
} from '../../test/support/sync-operation-prisma-mock';
import {
  publishedResponseType,
  responseShapeMismatches,
  routeResponseMismatches,
} from '../common/testing/response-shape.spec-helper';
import { capturingTeacher } from '../attendance/attendance-capture-grant.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import type { SyncDeleteAuthzService } from './sync-delete-authz.service';
import type { SyncHelperService } from './sync-helper.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncUpsertService } from './sync-upsert.service';

/**
 * INV-CONTRACT-023: POST /sync/intents publishes `SyncOperationResult` (the
 * upsert fields are optional: a committed-intent replay answers
 * `{ success: true }` alone), the batch route an array of
 * `SyncBatchItemResult` and the status route `SyncIntentStatusResult`.
 */
const INTENTS = [
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',
];
const SCHOOL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const RECORD = '44444444-4444-4444-8444-444444444444';

describe('INV-CONTRACT-023 sync operation responses match their published DTOs', () => {
  it('submitBatch: committed, refused-with-code and indeterminate items', async () => {
    const submit = jest
      .fn()
      .mockResolvedValueOnce({ success: true })
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_CONFLICT, 'Conflict retained'),
      )
      .mockRejectedValueOnce(new Error('connection reset'));
    const batch = new SyncOperationBatchService({
      submit,
    } as never);
    const items = INTENTS.map((intent_id) =>
      // A catalogue operation: an unknown one is refused before submit (F-2).
      Object.assign(new SyncOperationRecordDto(), {
        intent_id,
        operation_id: 'attendance_records.upsert',
      }),
    );
    const body = await batch.submitBatch(items, 'user-1', 'tenant-1');
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      SyncOperationController.prototype.submitBatch,
    ) as Record<string, { isArray?: boolean }>;
    expect(responses['201'].isArray).toBe(true);
    expect(body.map((item) => item.status)).toEqual([
      'COMMITTED',
      'CONFLICTED',
      'INDETERMINATE',
    ]);
    const item = publishedResponseType(SyncOperationController, 'submitBatch');
    expect(body.flatMap((row) => responseShapeMismatches(item, row))).toEqual(
      [],
    );
  });

  it('status: an intent row, a conflict row, and the 404', async () => {
    const roles = [{ role: 'teacher', organization_id: SCHOOL }];
    const committed = new SyncOperationStatusService(
      withOperationDefaults(
        {
          sync_operation_intents: {
            findFirst: jest.fn().mockResolvedValue({
              status: 'COMMITTED',
              operation_id: 'attendance_records.upsert',
              record_id: RECORD,
            }),
          },
        },
        roles,
      ),
    );
    const conflicted = new SyncOperationStatusService(
      withOperationDefaults(
        {
          sync_conflicts: {
            findFirst: jest.fn().mockResolvedValue({
              id: INTENTS[2],
              operation_id: 'grades.upsert',
              record_id: RECORD,
            }),
          },
        },
        roles,
      ),
    );
    const bodies = [
      await committed.status(INTENTS[0], 'tenant-1', 'user-1'),
      await conflicted.status(INTENTS[1], 'tenant-1', 'user-1'),
    ];
    await expect(
      new SyncOperationStatusService(withOperationDefaults({}, roles)).status(
        INTENTS[0],
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(bodies.map((b) => b.status)).toEqual(['COMMITTED', 'CONFLICTED']);
    expect(
      bodies.flatMap((b) =>
        routeResponseMismatches(SyncOperationController, 'status', b),
      ),
    ).toEqual([]);
  });

  it('submit: an applied upsert (real attendance upsert) and the replay of the committed intent', async () => {
    const recordId = INTENTS[0];
    const classId = INTENTS[1];
    const payload = {
      id: recordId,
      class_id: classId,
      date: '2026-08-15',
      status: 'submitted',
    };
    const operation = (): SyncOperationRecordDto =>
      Object.assign(new SyncOperationRecordDto(), {
        operation_id: 'attendance_records.upsert',
        intent_id: INTENTS[2],
        idempotency_key: 'intent-shape-sync-0001',
        semantic_digest: semanticDigest(
          'attendance_records.upsert',
          recordId,
          payload,
        ),
        sequence: 1,
        dependencies: [],
        record_id: recordId,
        base_version: '2026-11-10T09:00:00.000Z',
        payload,
      });
    const written = new Date('2026-08-15T07:30:00.000Z');
    const classRow = { id: classId, organization_id: SCHOOL };
    const { outer, inner, durable } = transactionalFixture({
      // FR-002: the writer holds the capture grant in the class's school and
      // is assigned to the class (no role-label bypass).
      ...capturingTeacher([{ organizationId: SCHOOL }]),
      // No lifecycle transition: an active tenant admits the local client.
      tenant_lifecycle_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue(classRow),
        findMany: jest.fn().mockResolvedValue([classRow]),
      },
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ ...data, updated_at: written }),
        ),
      },
    });
    const service = new SyncOperationService(
      {} as SyncHelperService,
      new SyncUpsertService(outer, { log: jest.fn() } as never),
      {} as SyncDeleteAuthzService,
      outer,
    );
    const roles = ['admin'];
    const first = await service.submit(
      operation(),
      'user-1',
      'tenant-1',
      roles,
    );
    // The committed intent row is what the replay reads back.
    for (const client of [outer, inner]) {
      client.sync_operation_intents.findFirst.mockResolvedValue(durable[0]);
    }
    const replay = await service.submit(
      operation(),
      'user-1',
      'tenant-1',
      roles,
    );
    expect(first).toEqual({
      success: true,
      id: recordId,
      server_updated_at: written.toISOString(),
      created: true,
    });
    expect(replay).toEqual({ success: true });
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(SyncOperationController, 'submit', body),
      ),
    ).toEqual([]);
  });
});
