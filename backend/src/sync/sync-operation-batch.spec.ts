import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { classifySyncBatchError } from './sync-operation-batch.classify';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';

const INTENT_A = '11111111-1111-4111-8111-111111111111';
const INTENT_B = '22222222-2222-4222-8222-222222222222';
const INTENT_C = '33333333-3333-4333-8333-333333333333';
const INTENT_D = '44444444-4444-4444-8444-444444444444';

function item(intent: string): SyncOperationRecordDto {
  // A catalogue operation: an unknown one is refused before submit (F-2).
  return {
    intent_id: intent,
    operation_id: 'attendance_records.upsert',
  } as SyncOperationRecordDto;
}

describe('FR-012 batch typed per-item result', () => {
  const submit = jest.fn();
  const service = new SyncOperationBatchService({
    submit,
  } as unknown as SyncOperationService);

  beforeEach(() => submit.mockReset());

  it('FR-012 returns COMMITTED for an applied item', async () => {
    submit.mockResolvedValue({ success: true });
    const results = await service.submitBatch(
      [item(INTENT_A)],
      'user-1',
      'tenant-1',
      ['teacher'],
    );
    expect(results).toEqual([{ intent_id: INTENT_A, status: 'COMMITTED' }]);
  });

  it('FR-012 keeps processing after a refused item and types every result', async () => {
    submit
      .mockResolvedValueOnce({ success: true })
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_CONFLICT, 'stale'),
      )
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.SYNC_OPERATION_NOT_LISTED, 'off'),
      )
      .mockRejectedValueOnce(new Error('connection reset after write'));
    const results = await service.submitBatch(
      [item(INTENT_A), item(INTENT_B), item(INTENT_C), item(INTENT_D)],
      'user-1',
      'tenant-1',
    );
    expect(results.map((r) => r.status)).toEqual([
      'COMMITTED',
      'CONFLICTED',
      'UNSUPPORTED_VERSION',
      'INDETERMINATE',
    ]);
    expect(submit).toHaveBeenCalledTimes(4);
  });

  it('FR-012 never returns the error message, only a stable code', async () => {
    submit.mockRejectedValue(
      new DomainException(
        ErrorCode.SYNC_CONFLICT,
        'student Ana Doe belongs to school X',
      ),
    );
    const [result] = await service.submitBatch(
      [item(INTENT_A)],
      'user-1',
      'tenant-1',
    );
    expect(result).toEqual({
      intent_id: INTENT_A,
      status: 'CONFLICTED',
      code: ErrorCode.SYNC_CONFLICT,
    });
    expect(JSON.stringify(result)).not.toContain('Ana Doe');
  });

  it('FR-012 types authorization and validation refusals as UNAUTHORIZED and REJECTED', () => {
    expect(classifySyncBatchError(new ForbiddenException('role')).status).toBe(
      'UNAUTHORIZED',
    );
    expect(
      classifySyncBatchError(
        new DomainException(ErrorCode.SYNC_USER_CONTEXT_MISMATCH, 'x'),
      ).status,
    ).toBe('UNAUTHORIZED');
    expect(classifySyncBatchError(new BadRequestException('bad')).status).toBe(
      'REJECTED',
    );
    expect(classifySyncBatchError(new NotFoundException('gone')).status).toBe(
      'REJECTED',
    );
    expect(
      classifySyncBatchError(
        new DomainException(ErrorCode.SYNC_OPERATION_DIGEST_MISMATCH, 'digest'),
      ).status,
    ).toBe('REJECTED');
  });

  it('FR-012 maps a dependency-missing or throttled item to PENDING, not a failure', () => {
    expect(
      classifySyncBatchError(
        new DomainException(ErrorCode.SYNC_DEPENDENCY_MISSING, 'dep'),
      ).status,
    ).toBe('PENDING');
    expect(
      classifySyncBatchError(
        new DomainException(ErrorCode.SYNC_QUEUE_FULL, 'full'),
      ).status,
    ).toBe('PENDING');
  });

  it('FR-012 treats a server or unknown failure after a possible effect as INDETERMINATE', () => {
    expect(classifySyncBatchError(new Error('socket hang up')).status).toBe(
      'INDETERMINATE',
    );
    expect(classifySyncBatchError(undefined).status).toBe('INDETERMINATE');
  });
});
