import { OfflineJourneyDescriptor } from '../offline/offline-journey-descriptor';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from './sync-operation-catalogue';
import {
  SYNC_OPERATION_JOURNEYS,
  assertSyncOperationJourneyAdmitted,
} from './sync-operation-journey';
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

function operation(operationId: string): SyncOperationRecordDto {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-journey-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, ATTENDANCE_PAYLOAD),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: ATTENDANCE_PAYLOAD,
  } as SyncOperationRecordDto;
}

describe('FR-006: per-operation journey admission (BP-OFFLINE-JOURNEY-ADMISSION-001)', () => {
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

  it('FR-006: every catalogue operation has its own admitted journey descriptor', () => {
    expect(Array.from(SYNC_OPERATION_IDS).length).toBeGreaterThan(0);
    for (const operationId of SYNC_OPERATION_IDS) {
      const descriptor = SYNC_OPERATION_JOURNEYS[operationId];
      expect(descriptor.journey_id).toBe(operationId);
      expect(() =>
        assertSyncOperationJourneyAdmitted(operationId),
      ).not.toThrow();
    }
  });

  it('FR-006: an operation with no journey descriptor is refused before any write', async () => {
    const journeys: Partial<Record<SyncOperationId, OfflineJourneyDescriptor>> =
      { ...SYNC_OPERATION_JOURNEYS };
    delete journeys['attendance_records.upsert'];

    await expect(
      service.submit(
        operation('attendance_records.upsert'),
        'user-1',
        'tenant-1',
        ['teacher'],
        undefined,
        journeys,
      ),
    ).rejects.toMatchObject({
      response: { code: 'OFFLINE.JOURNEY_NOT_ADMITTED' },
    });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-006: an incomplete descriptor (no queue bound or revocation policy) is refused', async () => {
    const journeys: Partial<Record<SyncOperationId, OfflineJourneyDescriptor>> =
      {
        ...SYNC_OPERATION_JOURNEYS,
        'attendance_records.upsert': {
          ...SYNC_OPERATION_JOURNEYS['attendance_records.upsert'],
          queue_bound: null,
          revocation_policy: null,
        },
      };

    await expect(
      service.submit(
        operation('attendance_records.upsert'),
        'user-1',
        'tenant-1',
        ['teacher'],
        undefined,
        journeys,
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
        missing: ['queue_bound', 'revocation_policy'],
      },
    });
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-006: an admitted operation still dispatches through the real submit path', async () => {
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await service.submit(
      operation('attendance_records.upsert'),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });
});
