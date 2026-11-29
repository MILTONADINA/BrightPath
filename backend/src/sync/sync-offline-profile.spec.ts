import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  SyncOfflineProfile,
} from './sync-offline-profile';
import { SYNC_OPERATION_IDS } from './sync-operation-catalogue';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';

const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function operation(
  operationId: string,
  payload: Record<string, unknown>,
): SyncOperationRecordDto {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-profile-gate-01',
    semantic_digest: semanticDigest(operationId, RECORD_ID, payload),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload,
  } as SyncOperationRecordDto;
}

describe('FR-029: server refuses offline operations the signed release profile does not list', () => {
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

  it('FR-029: the release profile lists exactly the catalogue operations it was reviewed for', () => {
    expect([...SYNC_OFFLINE_RELEASE_PROFILE.operations].sort()).toEqual(
      [...SYNC_OPERATION_IDS].sort(),
    );
  });

  it('FR-029: an operation absent from the profile is refused before any write', async () => {
    const narrowed: SyncOfflineProfile = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: ['grades.upsert'],
    };

    const attempt = service.submit(
      operation('attendance_records.upsert', ATTENDANCE_PAYLOAD),
      'user-1',
      'tenant-1',
      ['teacher'],
      narrowed,
    );

    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: ErrorCode.SYNC_OPERATION_NOT_LISTED,
    });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
    expect(mockHelper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('FR-029: a listed operation still reaches the catalogue dispatch under the same profile', async () => {
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const narrowed: SyncOfflineProfile = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: ['attendance_records.upsert'],
    };

    await service.submit(
      operation('attendance_records.upsert', ATTENDANCE_PAYLOAD),
      'user-1',
      'tenant-1',
      ['teacher'],
      narrowed,
    );

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('FR-029: an empty profile refuses every operation, including delete', async () => {
    const empty: SyncOfflineProfile = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: [],
    };

    await expect(
      service.submit(
        operation('attendance_records.delete', { id: RECORD_ID }),
        'user-1',
        'tenant-1',
        ['admin'],
        empty,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_OPERATION_NOT_LISTED });
    expect(mockAuthz.assertCanDelete).not.toHaveBeenCalled();
    expect(mockHelper.softDeleteSafe).not.toHaveBeenCalled();
  });
});
