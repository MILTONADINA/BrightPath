import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  STORED_CONFLICT_ID,
  withOperationDefaults,
} from '../../test/support/sync-operation-prisma-mock';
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
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-base-version-0001',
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

describe('SyncOperationService base version (FR-007 stale-base refusal)', () => {
  let service: SyncOperationService;
  const mockUpsert = { upsert: jest.fn() };
  // The runner's write, after its authorization point: the upsert calls the
  // `admitted` hook (7th argument: the base-version answer and the claim)
  // before writing, exactly as upsertAttendance does (sync-target-admitted).
  const mockWrite = jest.fn();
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
    mockUpsert.upsert.mockImplementation(async (...args: unknown[]) => {
      await (args[6] as () => Promise<void>)();
      mockWrite();
      return { success: true, id: RECORD_ID };
    });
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

  it('FR-007: refuses an operation whose base is older than the server record, before any write', async () => {
    mockFindFirst.mockResolvedValue({
      updated_at: new Date('2026-11-10T10:00:00.000Z'),
    });

    const err = await service
      .submit(
        operation({ base_version: '2026-11-10T09:00:00.000Z' }),
        'user-1',
        'tenant-1',
        ['teacher'],
      )
      .catch((e: unknown) => e);

    // CTO 09:44: the stale-base refusal answers in the FR-021 shape, retaining
    // both versions and naming the persisted conflict.
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(ErrorCode.SYNC_CONFLICT);
    const details = (err as DomainException).details ?? {};
    expect(details).toMatchObject({
      conflict_version: 'FR-021.v1',
      conflict_id: STORED_CONFLICT_ID,
      resolution: 'explicit_resolution_required',
      authored_version: {
        base_version: '2026-11-10T09:00:00.000Z',
        payload: ATTENDANCE_PAYLOAD,
      },
      server_updated_at: '2026-11-10T10:00:00.000Z',
    });
    expect(details).toHaveProperty('server_version');
    expect(mockWrite).not.toHaveBeenCalled();
  });

  it('FR-007: the stale-base read is predicated on the caller tenant and record id', async () => {
    mockFindFirst.mockResolvedValue(null);

    await service.submit(
      operation({ base_version: '2026-11-10T09:00:00.000Z' }),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(mockFindFirst).toHaveBeenCalledWith({
      where: { id: RECORD_ID, tenant_id: 'tenant-1' },
      select: { updated_at: true },
    });
  });

  it('FR-007: accepts an operation whose base matches the current server record', async () => {
    mockFindFirst.mockResolvedValue({
      updated_at: new Date('2026-11-10T09:00:00.000Z'),
    });

    await service.submit(
      operation({ base_version: '2026-11-10T09:00:00.000Z' }),
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('FR-007: an update of an existing record without base_version is refused with SYNC.BASE_VERSION.REQUIRED before any write', async () => {
    mockFindFirst.mockResolvedValue({
      updated_at: new Date('2026-11-10T10:00:00.000Z'),
    });

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.SYNC_BASE_VERSION_REQUIRED,
    );
    expect(mockWrite).not.toHaveBeenCalled();
    expect(mockPrisma.sync_operation_intents.createMany).not.toHaveBeenCalled();
  });

  it('FR-007: a create (no existing record) without base_version is accepted', async () => {
    mockFindFirst.mockResolvedValue(null);

    await service.submit(operation(), 'user-1', 'tenant-1', ['teacher']);

    expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
  });
});
