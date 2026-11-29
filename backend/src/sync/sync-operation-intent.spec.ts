import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const DEPENDENCY_ID = '44444444-4444-4444-8444-444444444444';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function operation(
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-dispatch-0001',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      ATTENDANCE_PAYLOAD,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: ATTENDANCE_PAYLOAD,
    ...overrides,
  } as SyncOperationRecordDto;
}

function storedIntent(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT_ID,
    operation_id: 'attendance_records.upsert',
    record_id: RECORD_ID,
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      ATTENDANCE_PAYLOAD,
    ),
    idempotency_key: 'intent-dispatch-0001',
    status: 'PENDING',
    ...overrides,
  };
}

describe('SyncOperationService intent dispatch (FR-011 intent_id-keyed)', () => {
  let service: SyncOperationService;
  const mockUpsert = { upsert: jest.fn() };
  // The runner's write, after its authorization point (sync-target-admitted).
  const mockWrite = jest.fn();
  const mockHelper = { softDeleteSafe: jest.fn() };
  const mockAuthz = { assertCanDelete: jest.fn() };
  const mockIntents = {
    createMany: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
    updateMany: jest.fn(),
  };
  const mockPrisma = { sync_operation_intents: mockIntents };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    mockIntents.findFirst.mockResolvedValue(null);
    mockIntents.createMany.mockResolvedValue({ count: 1 });
    mockIntents.count.mockResolvedValue(0);
    mockIntents.updateMany.mockResolvedValue({ count: 1 });
    service = new SyncOperationService(
      mockHelper as unknown as SyncHelperService,
      mockUpsert as unknown as SyncUpsertService,
      mockAuthz as unknown as SyncDeleteAuthzService,
      withOperationDefaults({
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...mockPrisma,
      }),
    );
  });

  it('FR-011: a new intent is claimed under the tenant and committed only after the write', async () => {
    await service.submit(operation(), 'user-1', 'tenant-1', ['teacher']);

    expect(mockIntents.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          tenant_id: 'tenant-1',
          intent_id: INTENT_ID,
          operation_id: 'attendance_records.upsert',
          record_id: RECORD_ID,
          status: 'PENDING',
        }),
      ],
      skipDuplicates: true,
    });
    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
    expect(mockIntents.updateMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', intent_id: INTENT_ID, status: 'PENDING' },
      data: { status: 'COMMITTED' },
    });
  });

  it('FR-011: a replay of a COMMITTED intent answers success without a second effect', async () => {
    mockIntents.findFirst.mockResolvedValue(
      storedIntent({ status: 'COMMITTED' }),
    );

    const result = await service.submit(operation(), 'user-1', 'tenant-1', [
      'teacher',
    ]);

    expect(result).toEqual({ success: true });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
    expect(mockIntents.createMany).not.toHaveBeenCalled();
  });

  it('FR-011: the same intent_id with a different digest is a conflict and never writes', async () => {
    mockIntents.findFirst.mockResolvedValue(
      storedIntent({ semantic_digest: 'a'.repeat(64), status: 'COMMITTED' }),
    );

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    // CTO 09:24: the canonical registered code the shared IdempotencyInterceptor
    // emits for one key/intent reused with a different request body.
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-011: a dependency not yet committed in this tenant refuses the intent before any claim or write', async () => {
    mockIntents.count.mockResolvedValue(0);

    const err = await service
      .submit(
        operation({ dependencies: [DEPENDENCY_ID] }),
        'user-1',
        'tenant-1',
        ['teacher'],
      )
      .catch((e: unknown) => e);

    expect((err as DomainException).code).toBe(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
    );
    expect(mockIntents.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        intent_id: { in: [DEPENDENCY_ID] },
        status: 'COMMITTED',
      },
    });
    expect(mockIntents.createMany).not.toHaveBeenCalled();
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-011: a dependency committed in this tenant allows the intent to proceed', async () => {
    mockIntents.count.mockResolvedValue(1);

    await service.submit(
      operation({ dependencies: [DEPENDENCY_ID] }),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('FR-011: a failed write never marks the intent committed (its claim rolls back in the same transaction; see sync-operation-transaction.spec.ts)', async () => {
    mockUpsert.upsert.mockRejectedValue(new Error('connection reset'));

    await expect(
      service.submit(operation(), 'user-1', 'tenant-1', ['teacher']),
    ).rejects.toThrow('connection reset');

    expect(mockIntents.updateMany).not.toHaveBeenCalled();
  });

  it('FR-011: a retry of a PENDING intent re-applies the write and then commits it', async () => {
    mockIntents.findFirst.mockResolvedValue(
      storedIntent({ status: 'PENDING' }),
    );

    await service.submit(operation(), 'user-1', 'tenant-1', ['teacher']);

    expect(mockIntents.createMany).not.toHaveBeenCalled();
    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
    expect(mockIntents.updateMany).toHaveBeenCalledTimes(1);
  });

  it('FR-011: losing the claim race to a concurrent request refuses rather than double-applying', async () => {
    mockIntents.createMany.mockResolvedValue({ count: 0 });
    // The claim runs at the runner's authorization point, before its write.
    mockUpsert.upsert.mockImplementation(async (...args: unknown[]) => {
      await (args[6] as () => Promise<void>)();
      mockWrite();
      return { success: true, id: RECORD_ID };
    });

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    expect((err as DomainException).code).toBe(ErrorCode.SYNC_INTENT_CONFLICT);
    expect(mockWrite).not.toHaveBeenCalled();
  });
});
