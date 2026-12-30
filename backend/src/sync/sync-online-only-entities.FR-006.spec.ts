import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OPERATION_CATALOGUE,
  SYNC_OPERATION_IDS,
} from './sync-operation-catalogue';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import { SYNC_OPERATION_CONFLICT_CONTRACTS } from './sync-operation-conflict-contract';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { validateOperation } from './sync-operation-validate.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

/**
 * Students and cohorts are online-only, so no sync intent may write them.
 *
 *   features/feature-22-learner-membership.md:98 (FR-006): "This feature is
 *   online-only in every admitted profile until a release profile names an
 *   offline-capable portion with allowlisted generated operation records".
 *   features/feature-31-record-boundaries.md:284 (Offline-capable portion):
 *   "FIRST_SCHOOL_PORTAL_V1: none ... For a later native profile: only
 *   attendance capture/commit as allowlisted generated operation records".
 *
 * students.delete and classes.delete therefore left SYNC_OPERATION_CATALOGUE
 * (and its journey and conflict registries). An intent naming either is an
 * unknown operation: refused by the DTO allowlist at the HTTP boundary and,
 * if a wider runtime value ever reached the service, by the catalogue lookup
 * (SYNC.ENVELOPE.REFUSED, batch UNSUPPORTED_VERSION) before any read. The
 * catalogue stays a closed allowlist; the direct routes are unchanged.
 */
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const ONLINE_ONLY_TABLES = ['students', 'classes'];
const REMOVED = ['students.delete', 'classes.delete'];
const NEVER_ADDED = ['students.upsert', 'classes.upsert'];

let seq = 0;
function intent(operationId: string): SyncOperationRecordDto {
  seq += 1;
  return {
    operation_id: operationId,
    intent_id: `70000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: ['intent', 'online', String(seq)].join('-'),
    semantic_digest: semanticDigest(operationId, RECORD_ID, {}),
    sequence: seq,
    dependencies: [],
    record_id: RECORD_ID,
  } as never;
}

function world() {
  const reads = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: RECORD_ID }) },
    classes: { findFirst: jest.fn().mockResolvedValue({ id: RECORD_ID }) },
    sync_operation_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(1),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = withOperationDefaults(reads);
  const helper = { softDeleteSafe: jest.fn() };
  const upsert = { upsert: jest.fn() };
  const deleteAuthz = { assertCanDelete: jest.fn() };
  const service = new SyncOperationService(
    helper as never,
    upsert as never,
    deleteAuthz as never,
    prisma,
  );
  return {
    reads,
    prisma,
    helper,
    deleteAuthz,
    service,
    batch: new SyncOperationBatchService(service),
  };
}

describe('FR-006 (feature 22) / feature 31: students and cohorts are online-only for sync', () => {
  it('the closed catalogue names no student or cohort operation, nor do its registries', () => {
    for (const id of SYNC_OPERATION_IDS) {
      expect(ONLINE_ONLY_TABLES).not.toContain(
        SYNC_OPERATION_CATALOGUE[id].table,
      );
    }
    for (const id of [...REMOVED, ...NEVER_ADDED]) {
      expect(SYNC_OPERATION_IDS as readonly string[]).not.toContain(id);
      expect(Object.keys(SYNC_OPERATION_CATALOGUE)).not.toContain(id);
      expect(Object.keys(SYNC_OPERATION_JOURNEYS)).not.toContain(id);
      expect(Object.keys(SYNC_OPERATION_CONFLICT_CONTRACTS)).not.toContain(id);
      expect(
        SYNC_OFFLINE_RELEASE_PROFILE.operations as readonly string[],
      ).not.toContain(id);
    }
  });

  it.each([...REMOVED, ...NEVER_ADDED])(
    'the request DTO refuses %s as an unknown operation_id',
    async (operationId) => {
      const dto = plainToInstance(SyncOperationRecordDto, intent(operationId));
      const errors = await validate(dto);
      const field = errors.find((e) => e.property === 'operation_id');
      expect(field?.constraints).toHaveProperty('isIn');
    },
  );

  it.each([...REMOVED, ...NEVER_ADDED])(
    'the catalogue lookup refuses %s before any profile or journey decision',
    (operationId) => {
      let caught: unknown;
      try {
        validateOperation(
          intent(operationId),
          SYNC_OFFLINE_RELEASE_PROFILE,
          SYNC_OPERATION_JOURNEYS,
        );
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        ErrorCode.SYNC_ENVELOPE_REFUSED,
      );
    },
  );

  it.each(REMOVED)(
    'POST /sync/intents: an admin %s intent is an unknown operation with no read, intent or effect',
    async (operationId) => {
      const { service, reads, helper, deleteAuthz, prisma } = world();
      await expect(
        service.submit(intent(operationId), 'u-admin', 'tenant-A', ['admin']),
      ).rejects.toMatchObject({ code: ErrorCode.SYNC_ENVELOPE_REFUSED });
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(reads.students.findFirst).not.toHaveBeenCalled();
      expect(reads.classes.findFirst).not.toHaveBeenCalled();
      expect(reads.sync_operation_intents.createMany).not.toHaveBeenCalled();
      expect(deleteAuthz.assertCanDelete).not.toHaveBeenCalled();
      expect(helper.softDeleteSafe).not.toHaveBeenCalled();
    },
  );

  it('POST /sync/intents/batch: each student or cohort item is UNSUPPORTED_VERSION alone; a catalogue item beside them is still processed', async () => {
    const { batch, helper, deleteAuthz } = world();
    const items = [
      intent('students.delete'),
      intent('classes.delete'),
      intent('grades.delete'),
    ];
    deleteAuthz.assertCanDelete.mockRejectedValueOnce(
      new DomainException(ErrorCode.OPERATION_NOT_PERMITTED, 'refused'),
    );
    const out = await batch.submitBatch(items, 'u-admin', 'tenant-A', [
      'admin',
    ]);
    expect(out.map((r) => [r.status, r.code])).toEqual([
      ['UNSUPPORTED_VERSION', ErrorCode.SYNC_ENVELOPE_REFUSED],
      ['UNSUPPORTED_VERSION', ErrorCode.SYNC_ENVELOPE_REFUSED],
      ['UNAUTHORIZED', ErrorCode.OPERATION_NOT_PERMITTED],
    ]);
    expect(deleteAuthz.assertCanDelete).toHaveBeenCalledTimes(1);
    expect(deleteAuthz.assertCanDelete).toHaveBeenCalledWith(
      'grades',
      RECORD_ID,
      'tenant-A',
      'u-admin',
      ['admin'],
    );
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });
});
