import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

// FR-007 / CTO 09:18 ordering rule: authorization and the school predicate run
// BEFORE any base-version check. A record in another school answers the
// identical 404 as a missing record (no 409 oracle).

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYLOAD = {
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
    idempotency_key: 'intent-school-scope-01',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      PAYLOAD,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: PAYLOAD,
    ...overrides,
  } as SyncOperationRecordDto;
}

describe('FR-007 school scope runs before the base-version check', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  /** The attendance record lives in `recordSchool`; the actor is a teacher in SCHOOL_A. */
  function build(
    recordSchool: string | null,
    roleRows = [{ role: 'teacher', organization_id: SCHOOL_A }],
  ) {
    const attendanceFindFirst = jest.fn(
      (args: { select?: Record<string, unknown> }) => {
        if (recordSchool === null) return Promise.resolve(null);
        if (args.select && 'classes' in args.select) {
          return Promise.resolve({
            classes: { organization_id: recordSchool },
          });
        }
        return Promise.resolve({
          updated_at: new Date('2026-11-10T10:00:00.000Z'),
        });
      },
    );
    const prisma = withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{ attendance_records: { findFirst: attendanceFindFirst } },
      },
      roleRows,
    );
    const service = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      prisma,
    );
    return { service, prisma, attendanceFindFirst };
  }

  const baseReads = (fn: jest.Mock) =>
    fn.mock.calls.filter(
      ([args]) =>
        JSON.stringify((args as { select?: unknown }).select) ===
        JSON.stringify({ updated_at: true }),
    );

  beforeEach(() => {
    jest.clearAllMocks();
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
  });

  it('FR-007: a sibling-school record answers 404 even when base_version is missing, with no base read, claim or write', async () => {
    const { service, prisma, attendanceFindFirst } = build(SCHOOL_B);

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as NotFoundException).message).toBe('Record not found');
    expect(baseReads(attendanceFindFirst)).toHaveLength(0);
    expect(prisma.sync_operation_intents.createMany).not.toHaveBeenCalled();
    expect(upsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-007: a sibling-school record answers 404 (not STALE) for a stale base_version too', async () => {
    const { service, attendanceFindFirst } = build(SCHOOL_B);

    const err = await service
      .submit(
        operation({ base_version: '2026-11-10T09:00:00.000Z' }),
        'user-1',
        'tenant-1',
        ['teacher'],
      )
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(NotFoundException);
    expect(baseReads(attendanceFindFirst)).toHaveLength(0);
  });

  it('FR-007: the same missing base is REQUIRED for a record in the actor school (the ordering only hides other schools)', async () => {
    const { service } = build(SCHOOL_A);

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.SYNC_BASE_VERSION_REQUIRED,
    );
  });

  it('FR-007: a tenant-wide actor is not narrowed to one school', async () => {
    const { service } = build(SCHOOL_B, [
      { role: 'admin', organization_id: null },
    ]);

    await expect(
      service.submit(
        operation({ base_version: '2026-11-10T10:00:00.000Z' }),
        'user-1',
        'tenant-1',
        ['admin'],
      ),
    ).resolves.toEqual({ success: true, id: RECORD_ID });
  });

  it('FR-007: an actor with no authorizing role row is refused 403 before any record is read', async () => {
    const { service, attendanceFindFirst } = build(SCHOOL_A, [
      { role: 'student', organization_id: SCHOOL_A },
    ]);

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['teacher'])
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ForbiddenException);
    expect(attendanceFindFirst).not.toHaveBeenCalled();
  });

  it('FR-007: a new record created against a class in another school is refused with the identical 404', async () => {
    const prisma = withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          attendance_records: { findFirst: jest.fn().mockResolvedValue(null) },
          classes: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ organization_id: SCHOOL_B }),
          },
        },
      },
      [{ role: 'teacher', organization_id: SCHOOL_A }],
    );
    const service = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      prisma,
    );

    await expect(
      service.submit(operation(), 'user-1', 'tenant-1', ['teacher']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(upsert.upsert).not.toHaveBeenCalled();
  });
});
