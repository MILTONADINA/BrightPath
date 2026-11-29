import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OPERATION_CONFLICT_CONTRACTS,
  conflictContractFor,
  undeclaredConflictContracts,
} from './sync-operation-conflict-contract';
import { SYNC_OPERATION_IDS } from './sync-operation-catalogue';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const CONFLICT_CONTRACT_INTENT = 'intent-conflict-contract-01';
const BASE = '2026-11-10T09:00:00.000Z';
const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function operation(
  overrides: Partial<SyncOperationRecordDto> = {},
  payload: Record<string, unknown> = ATTENDANCE_PAYLOAD,
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: CONFLICT_CONTRACT_INTENT,
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      payload,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload,
    ...overrides,
  } as SyncOperationRecordDto;
}

describe('FR-020 per-operation conflict contracts', () => {
  let service: SyncOperationService;
  const mockUpsert = { upsert: jest.fn() };
  const mockHelper = { softDeleteSafe: jest.fn() };
  const mockAuthz = { assertCanDelete: jest.fn() };
  const mockFindFirst = jest.fn();
  const mockPrisma = {
    attendance_records: { findFirst: mockFindFirst },
    sync_operation_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockFindFirst.mockResolvedValue(null);
    mockUpsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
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

  it('FR-020: every catalogue operation declares an explicit conflict contract that retains both versions', () => {
    expect(undeclaredConflictContracts()).toEqual([]);
    for (const id of SYNC_OPERATION_IDS) {
      expect(conflictContractFor(id)).toEqual({
        kind: 'explicit_conflict',
        retainsBothVersions: true,
      });
    }
  });

  it('FR-020: no operation merges by a commutative rule, since none is proven', () => {
    const kinds = Object.values(SYNC_OPERATION_CONFLICT_CONTRACTS).map(
      (c) => c.kind,
    );
    expect(kinds).not.toContain('commutative_merge');
  });

  it('FR-020: a payload-supplied _base_updated_at never drives the timestamp rule', async () => {
    await service.submit(
      operation(
        {},
        { ...ATTENDANCE_PAYLOAD, _base_updated_at: '2020-01-01T00:00:00.000Z' },
      ),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
    const [, sentPayload] = mockUpsert.upsert.mock.calls[0];
    expect(sentPayload._base_updated_at).toBeUndefined();
  });

  it('FR-020: the operation base_version is the only base handed to the upsert contract', async () => {
    mockFindFirst.mockResolvedValue({
      updated_at: new Date(BASE),
    });

    await service.submit(
      operation({ base_version: BASE }),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    const [, sentPayload] = mockUpsert.upsert.mock.calls[0];
    expect(sentPayload._base_updated_at).toBe(BASE);
  });
});
