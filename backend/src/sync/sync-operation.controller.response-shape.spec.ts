import { NotFoundException } from '@nestjs/common';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  publishedResponseType,
  responseShapeMismatches,
  routeResponseMismatches,
} from '../common/testing/response-shape.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationStatusService } from './sync-operation-status.service';

/**
 * INV-CONTRACT-023: the batch route publishes an array of `SyncBatchItemResult`
 * and the status route `SyncIntentStatusResult`. (POST /sync/intents is left
 * for the follow-up: its replay answers `{ success: true }`, a different body.)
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
      Object.assign(new SyncOperationRecordDto(), { intent_id }),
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
});
