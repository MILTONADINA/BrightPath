import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncConflictResolutionDto } from './dto/sync-conflict-resolution.dto';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

// FR-021 (spec API table lines 213-214): GET /sync/conflicts/:conflictId and
// POST /sync/conflicts/:conflictId/resolution.

const CONFLICT_ID = '99999999-9999-4999-8999-999999999999';
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const RESOLUTION_INTENT = '55555555-5555-4555-8555-555555555555';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const AUTHORED = {
  base_version: '2026-11-10T09:00:00.000Z',
  payload: {
    id: RECORD_ID,
    class_id: 'c1',
    date: '2026-08-15',
    status: 'submitted',
  },
};
const SERVER = { id: RECORD_ID, status: 'excused' };

function conflictRow(overrides: Record<string, unknown> = {}) {
  return {
    id: CONFLICT_ID,
    tenant_id: 'tenant-1',
    organization_id: SCHOOL_A,
    principal_id: 'author-1',
    intent_id: '33333333-3333-4333-8333-333333333333',
    operation_id: 'attendance_records.upsert',
    record_id: RECORD_ID,
    conflict_class: 'ATTENDANCE_REGISTER',
    authored_version: AUTHORED,
    server_version: SERVER,
    server_updated_at: new Date('2026-11-10T10:00:00.000Z'),
    created_at: new Date('2026-11-10T10:00:01.000Z'),
    ...overrides,
  };
}

function resolution(
  overrides: Record<string, unknown> = {},
): SyncConflictResolutionDto {
  return {
    resolution_version: 1,
    intent_id: RESOLUTION_INTENT,
    idempotency_key: 'intent-resolution-01',
    action: 'KEEP_SERVER',
    ...overrides,
  } as SyncConflictResolutionDto;
}

describe('FR-021 conflict read and versioned resolution', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  function build(
    models: Record<string, unknown> = {},
    roleRows = [{ role: 'teacher', organization_id: SCHOOL_A }],
  ) {
    const prisma = withOperationDefaults(
      {
        sync_conflicts: {
          findFirst: jest.fn().mockResolvedValue(conflictRow()),
        },
        sync_conflict_resolutions: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn((args: { data: Record<string, unknown> }) =>
            Promise.resolve({
              ...args.data,
              created_at: new Date('2026-11-10T11:00:00.000Z'),
            }),
          ),
        },
        ...models,
      },
      roleRows,
    );
    const service = new SyncConflictResolutionService(
      prisma,
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
    );
    return { service, prisma };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
  });

  it('FR-021: GET returns the authored and server versions side by side', async () => {
    const { service } = build();

    const view = await service.get(CONFLICT_ID, 'tenant-1', 'resolver-1');

    expect(view).toMatchObject({
      conflict_id: CONFLICT_ID,
      conflict_class: 'ATTENDANCE_REGISTER',
      authored_version: AUTHORED,
      server_version: SERVER,
      state: 'OPEN',
      resolution_version: 1,
    });
  });

  it('FR-021: GET answers the identical 404 for a missing conflict and for one in another school', async () => {
    const missing = build({
      sync_conflicts: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    const sibling = build({
      sync_conflicts: {
        findFirst: jest
          .fn()
          .mockResolvedValue(conflictRow({ organization_id: SCHOOL_B })),
      },
    });

    const a = await missing.service
      .get(CONFLICT_ID, 'tenant-1', 'resolver-1')
      .catch((e: unknown) => e);
    const b = await sibling.service
      .get(CONFLICT_ID, 'tenant-1', 'resolver-1')
      .catch((e: unknown) => e);

    expect(a).toBeInstanceOf(NotFoundException);
    expect(b).toBeInstanceOf(NotFoundException);
    expect((a as NotFoundException).getResponse()).toEqual(
      (b as NotFoundException).getResponse(),
    );
  });

  it('FR-021: the conflict is looked up under the caller tenant', async () => {
    const { service, prisma } = build();

    await service.get(CONFLICT_ID, 'tenant-1', 'resolver-1');

    expect(prisma.sync_conflicts.findFirst).toHaveBeenCalledWith({
      where: { id: CONFLICT_ID, tenant_id: 'tenant-1' },
    });
  });

  it('FR-021: a stale resolver (no longer holding the operation role in that school) is denied 403 and nothing is appended', async () => {
    // The resolver still holds a role in SCHOOL_A, but not one that authorizes attendance writes.
    const { service, prisma } = build({}, [
      { role: 'student', organization_id: SCHOOL_A },
    ]);

    await expect(
      service.resolve(CONFLICT_ID, resolution(), 'resolver-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.sync_conflict_resolutions.create).not.toHaveBeenCalled();
    expect(upsert.upsert).not.toHaveBeenCalled();
  });

  it('FR-021: KEEP_SERVER appends one versioned record retaining both versions and writes no domain row', async () => {
    const { service, prisma } = build();

    const result = await service.resolve(
      CONFLICT_ID,
      resolution(),
      'resolver-1',
      'tenant-1',
      ['teacher'],
    );

    expect(prisma.sync_conflict_resolutions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          conflict_id: CONFLICT_ID,
          conflict_version: 1,
          resolver_id: 'resolver-1',
          action: 'KEEP_SERVER',
          authored_version: AUTHORED,
          server_version: SERVER,
        }),
      }),
    );
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      resolution_version: 1,
      next_resolution_version: 2,
      authored_version: AUTHORED,
      server_version: SERVER,
      published: false,
    });
  });

  it('FR-021: APPLY_AUTHORED re-applies the authored payload on the RETAINED server version under the resolver authority, in the same transaction', async () => {
    const { service, prisma } = build({
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue({
          updated_at: new Date('2026-11-10T10:30:00.000Z'),
        }),
      },
    });

    await service.resolve(
      CONFLICT_ID,
      resolution({ action: 'APPLY_AUTHORED' }),
      'resolver-1',
      'tenant-1',
      ['teacher'],
    );

    expect(upsert.upsert).toHaveBeenCalledWith(
      'attendance_records',
      expect.objectContaining({
        ...AUTHORED.payload,
        id: RECORD_ID,
        _base_updated_at: '2026-11-10T10:00:00.000Z',
      }),
      'resolver-1',
      'tenant-1',
      ['teacher'],
      expect.anything(),
    );
    expect(prisma.sync_conflict_resolutions.create).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('FR-021: a resolution can never publish a grade, so a draft grade stays a draft', async () => {
    const { service, prisma } = build(
      {
        sync_conflicts: {
          findFirst: jest.fn().mockResolvedValue(
            conflictRow({
              operation_id: 'grades.upsert',
              authored_version: {
                base_version: null,
                payload: {
                  id: RECORD_ID,
                  marks_obtained: 7,
                  verified_at: '2026-11-10T09:00:00.000Z',
                },
              },
            }),
          ),
        },
      },
      [{ role: 'admin', organization_id: null }],
    );

    await expect(
      service.resolve(
        CONFLICT_ID,
        resolution({ action: 'APPLY_AUTHORED' }),
        'resolver-1',
        'tenant-1',
        ['admin'],
      ),
    ).rejects.toThrow('A conflict resolution can never publish a grade');
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(prisma.sync_conflict_resolutions.create).not.toHaveBeenCalled();
  });

  it('FR-021: a resolver naming a stale conflict version is refused 409 with the current version', async () => {
    const { service, prisma } = build({
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn(),
      },
    });

    const err = await service
      .resolve(
        CONFLICT_ID,
        resolution({ resolution_version: 1 }),
        'resolver-1',
        'tenant-1',
      )
      .catch((e: unknown) => e);

    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(ErrorCode.SYNC_CONFLICT);
    expect((err as DomainException).details).toEqual({ resolution_version: 2 });
    expect(prisma.sync_conflict_resolutions.create).not.toHaveBeenCalled();
  });

  it('FR-021: of two concurrent resolutions exactly one wins; the loser of the unique (conflict, version) race gets 409', async () => {
    let appended = 0;
    const create = jest.fn((args: { data: Record<string, unknown> }) => {
      if (appended >= 1) {
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        );
      }
      appended += 1;
      return Promise.resolve({
        ...args.data,
        created_at: new Date('2026-11-10T11:00:00.000Z'),
      });
    });
    const { service } = build({
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        // Both resolvers read version 1 before either commits.
        count: jest.fn().mockResolvedValue(0),
        create,
      },
    });

    const outcomes = await Promise.allSettled([
      service.resolve(
        CONFLICT_ID,
        resolution({ intent_id: '55555555-5555-4555-8555-55555555551a' }),
        'resolver-1',
        'tenant-1',
      ),
      service.resolve(
        CONFLICT_ID,
        resolution({ intent_id: '55555555-5555-4555-8555-55555555551b' }),
        'resolver-2',
        'tenant-1',
      ),
    ]);

    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    const lost = outcomes.find((o) => o.status === 'rejected');
    expect((lost as PromiseRejectedResult).reason).toBeInstanceOf(
      DomainException,
    );
    expect(
      ((lost as PromiseRejectedResult).reason as DomainException).code,
    ).toBe(ErrorCode.SYNC_CONFLICT);
  });

  it('FR-021: the resolution and its audit row are written on the one transaction client', async () => {
    const { service, prisma } = build();

    await service.resolve(CONFLICT_ID, resolution(), 'resolver-1', 'tenant-1');

    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'resolver-1',
        action: 'sync.conflict.resolve',
        resource_id: CONFLICT_ID,
        school_id: SCHOOL_A,
      }),
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('FR-021: replaying the same resolution intent answers the first result and appends nothing; a different body is the canonical refusal', async () => {
    const stored = {
      conflict_version: 1,
      resolver_id: 'resolver-1',
      action: 'KEEP_SERVER',
      intent_id: RESOLUTION_INTENT,
      idempotency_key: 'intent-resolution-01',
      authored_version: AUTHORED,
      server_version: SERVER,
      created_at: new Date('2026-11-10T11:00:00.000Z'),
    };
    const { service, prisma } = build({
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(stored),
        count: jest.fn(),
        create: jest.fn(),
      },
    });

    const replay = await service.resolve(
      CONFLICT_ID,
      resolution(),
      'resolver-1',
      'tenant-1',
    );
    const different = await service
      .resolve(
        CONFLICT_ID,
        resolution({ action: 'APPLY_AUTHORED' }),
        'resolver-1',
        'tenant-1',
      )
      .catch((e: unknown) => e);

    expect(replay).toMatchObject({
      resolution_version: 1,
      action: 'KEEP_SERVER',
    });
    expect(prisma.sync_conflict_resolutions.create).not.toHaveBeenCalled();
    expect(
      (different as { getResponse(): unknown }).getResponse(),
    ).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });
});
