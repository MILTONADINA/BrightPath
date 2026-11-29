import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { SYNC_CONFLICT_RESULT_VERSION } from './sync-operation-conflict-result';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

// FR-021 (BP-OFFLINE-CONFLICT-001): conflicts retain both versions in one
// versioned result; a replayed intent after revocation is refused explicitly.

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const BASE = '2026-11-10T09:00:00.000Z';
const SERVER_UPDATED = '2026-11-10T10:00:00.000Z';
const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function operation(): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-fr021-attendance-01',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      ATTENDANCE_PAYLOAD,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    base_version: BASE,
    payload: ATTENDANCE_PAYLOAD,
  } as SyncOperationRecordDto;
}

describe('FR-021 versioned conflict result and revocation replay', () => {
  const mockHelper = { softDeleteSafe: jest.fn() };
  const mockAuthz = { assertCanDelete: jest.fn() };
  const mockAudit = { log: jest.fn() };

  function prismaWith(stored: Record<string, unknown> | null) {
    return {
      sync_operation_intents: {
        findFirst: jest.fn().mockResolvedValue(stored),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      attendance_records: { findFirst: jest.fn(), upsert: jest.fn() },
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FR-021: a conflicting operation answers one versioned result with the authored and server versions', async () => {
    const prisma = prismaWith(null);
    const upsert = {
      upsert: jest.fn().mockRejectedValue(
        new DomainException(ErrorCode.SYNC_CONFLICT, 'Record was modified', {
          server_id: RECORD_ID,
          server_updated_at: SERVER_UPDATED,
          server_record: { id: RECORD_ID, status: 'excused' },
        }),
      ),
    };
    const service = new SyncOperationService(
      mockHelper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      mockAuthz as unknown as SyncDeleteAuthzService,
      withOperationDefaults({
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...prisma,
      }),
    );

    const error = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    const details = (error as DomainException).details ?? {};
    expect(details.conflict_version).toBe(SYNC_CONFLICT_RESULT_VERSION);
    expect(SYNC_CONFLICT_RESULT_VERSION).toBe('FR-021.v1');
    expect((error as DomainException).code).toBe(ErrorCode.SYNC_CONFLICT);
    expect(details.authored_version).toEqual({
      base_version: BASE,
      payload: ATTENDANCE_PAYLOAD,
    });
    expect(details.server_version).toEqual({
      id: RECORD_ID,
      status: 'excused',
    });
    expect(details.resolution).toBe('explicit_resolution_required');
    // The intent stays PENDING: a conflict is never marked committed.
    expect(prisma.sync_operation_intents.updateMany).not.toHaveBeenCalled();
  });

  it('FR-021: a PENDING intent replayed after the role is revoked is refused with no write and stays PENDING', async () => {
    const stored = {
      intent_id: INTENT_ID,
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
      semantic_digest: operation().semantic_digest,
      idempotency_key: 'intent-fr021-attendance-01',
      status: 'PENDING',
    };
    const prisma = prismaWith(stored);
    const upsertService = new SyncUpsertService(
      prisma as never,
      mockAudit as never,
    );
    const service = new SyncOperationService(
      mockHelper as unknown as SyncHelperService,
      upsertService,
      mockAuthz as unknown as SyncDeleteAuthzService,
      withOperationDefaults({
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...prisma,
      }),
    );

    // The teacher role was revoked; the replay carries the current roles only.
    await expect(
      service.submit(operation(), 'user-1', 'tenant-1', ['parent']),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.attendance_records.findFirst).not.toHaveBeenCalled();
    expect(prisma.attendance_records.upsert).not.toHaveBeenCalled();
    expect(prisma.sync_operation_intents.updateMany).not.toHaveBeenCalled();
  });
});
