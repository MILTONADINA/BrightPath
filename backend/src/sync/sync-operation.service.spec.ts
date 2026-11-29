import { BadRequestException } from '@nestjs/common';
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

function operation(
  operationId: string,
  payload: Record<string, unknown> | undefined,
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  const digestPayload = payload ?? {};
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-attendance-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, digestPayload),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload,
    ...overrides,
  } as SyncOperationRecordDto;
}

const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

describe('SyncOperationService (FR-008 closed-catalogue dispatch)', () => {
  let service: SyncOperationService;
  const mockUpsert = { upsert: jest.fn() };
  const mockHelper = { softDeleteSafe: jest.fn() };
  const mockAuthz = { assertCanDelete: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SyncOperationService(
      mockHelper as unknown as SyncHelperService,
      mockUpsert as unknown as SyncUpsertService,
      mockAuthz as unknown as SyncDeleteAuthzService,
      withOperationDefaults({
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          attendance_records: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
          grades: { findFirst: jest.fn().mockResolvedValue(null) },
          students: { findFirst: jest.fn().mockResolvedValue(null) },
          sync_operation_intents: {
            findFirst: jest.fn().mockResolvedValue(null),
            createMany: jest.fn().mockResolvedValue({ count: 1 }),
            count: jest.fn().mockResolvedValue(1),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
        },
      }),
    );
  });

  it('FR-008: dispatches a generated upsert with the table from the catalogue and server-derived scope', async () => {
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await service.submit(
      operation('attendance_records.upsert', ATTENDANCE_PAYLOAD),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(mockUpsert.upsert).toHaveBeenCalledWith(
      'attendance_records',
      ATTENDANCE_PAYLOAD,
      'user-1',
      'tenant-1',
      ['teacher'],
      expect.anything(),
      // The base-version answer, called at the runner's authorization point.
      expect.any(Function),
    );
  });

  it('FR-008: refuses an operation id outside the closed catalogue before any write', async () => {
    const forged = operation('payments.upsert', ATTENDANCE_PAYLOAD);

    await expect(
      service.submit(forged, 'user-1', 'tenant-1'),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_ENVELOPE_REFUSED });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
    expect(mockHelper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('FR-008: refuses a tampered payload whose semantic digest no longer matches', async () => {
    const tampered = {
      ...operation('attendance_records.upsert', ATTENDANCE_PAYLOAD),
      payload: { ...ATTENDANCE_PAYLOAD, status: 'excused' },
    } as SyncOperationRecordDto;

    await expect(
      service.submit(tampered, 'user-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      service.submit(tampered, 'user-1', 'tenant-1'),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_OPERATION_DIGEST_MISMATCH });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-008: refuses a payload id that differs from the operation record id', async () => {
    const mismatched = operation('attendance_records.upsert', {
      ...ATTENDANCE_PAYLOAD,
      id: '55555555-5555-4555-8555-555555555555',
    });

    await expect(
      service.submit(mismatched, 'user-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-008: refuses an intent that depends on itself', async () => {
    const selfDependent = operation(
      'attendance_records.upsert',
      ATTENDANCE_PAYLOAD,
      {
        dependencies: [INTENT_ID],
      },
    );

    await expect(
      service.submit(selfDependent, 'user-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-008: accepts declared dependencies on other intents (ordering metadata)', async () => {
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await service.submit(
      operation('attendance_records.upsert', ATTENDANCE_PAYLOAD, {
        dependencies: [DEPENDENCY_ID],
      }),
      'user-1',
      'tenant-1',
    );

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('FR-008: a delete operation runs the per-record authz gate before the soft delete', async () => {
    mockAuthz.assertCanDelete.mockResolvedValue(undefined);
    mockHelper.softDeleteSafe.mockResolvedValue(undefined);

    const result = await service.submit(
      operation('grades.delete', {}),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(result).toEqual({ success: true });
    expect(mockAuthz.assertCanDelete).toHaveBeenCalledWith(
      'grades',
      RECORD_ID,
      'tenant-1',
      'user-1',
      ['teacher'],
    );
    expect(mockHelper.softDeleteSafe).toHaveBeenCalledWith(
      'grades',
      RECORD_ID,
      'tenant-1',
      'user-1',
      expect.anything(),
    );
  });

  it('FR-008: a rejected delete authz never reaches the soft delete', async () => {
    mockAuthz.assertCanDelete.mockRejectedValueOnce(new Error('denied'));

    await expect(
      service.submit(
        operation('attendance_records.delete', {}),
        'user-1',
        'tenant-1',
      ),
    ).rejects.toThrow('denied');
    expect(mockHelper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('FR-019: a replayed envelope is scoped to the caller tenant, never another tenant', async () => {
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const replay = operation('attendance_records.upsert', ATTENDANCE_PAYLOAD);

    await service.submit(replay, 'user-2', 'tenant-b');

    expect(mockUpsert.upsert).toHaveBeenCalledWith(
      'attendance_records',
      ATTENDANCE_PAYLOAD,
      'user-2',
      'tenant-b',
      undefined,
      expect.anything(),
      expect.any(Function),
    );
  });

  it('sync-operation-digest.helper:canonicalJson: key order does not change the digest accepted on the write path', async () => {
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const reordered = {
      status: 'submitted',
      date: '2026-08-15',
      class_id: CLASS_ID,
      id: RECORD_ID,
    };
    // The digest is computed over the canonical form of ATTENDANCE_PAYLOAD; the
    // reordered body must canonicalise to the same bytes and be accepted.
    const op = operation('attendance_records.upsert', reordered, {
      semantic_digest: semanticDigest(
        'attendance_records.upsert',
        RECORD_ID,
        ATTENDANCE_PAYLOAD,
      ),
    });

    await service.submit(op, 'user-1', 'tenant-1');

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });
});
