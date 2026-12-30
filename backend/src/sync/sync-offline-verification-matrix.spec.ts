import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { SyncOperationBatchDto } from './dto/sync-operation-batch.dto';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';
import {
  nextPullCheckpoint,
  resolvePullRequest,
} from './sync-pull-cursor.helper';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullCursorService,
} from './sync-pull-cursor.service';
import { schoolPullPredicate } from './sync-pull.util';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  assertDependenciesCommitted,
  claimOperationIntent,
} from './sync-operation-intent.helper';
import { upsertSecurityRound } from './sync-security-round.runner';
import { versionedConflictError } from './sync-operation-conflict-result';
import { transactionalFixture } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

// FR-027 (BP-OFFLINE-VERIFICATION-001) and US-57.7: the offline evidence matrix.
// Four real boundary mutations (timestamp cursor, missing partition,
// discard-on-conflict, duplicate operation identity) MUST each fail the matrix;
// the controlled two-device and process-kill cases preserve the declared
// recovery; and a missing result is never read as a pass.

const NOW = Date.UTC(2026, 10, 10, 12, 0, 0);
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};
const SIGNING_FIXTURE = 'matrix-signing-fixture-01';

function operation(
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-matrix-0001',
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

/** The four boundaries a mutant may break. Each is a real production seam. */
interface MatrixSubject {
  pullCheckpoint?: (nowMs: number) => string;
  schoolPredicate?: (scope: ActorOrganizationScope) => string;
  conflictResult?: (
    authored: Record<string, unknown>,
    server: Record<string, unknown>,
  ) => Record<string, unknown>;
  claimIntent?: (intentId: string) => Promise<boolean>;
}

function renderSql(fragment: Prisma.Sql): string {
  return fragment.sql;
}

function realSubject(): MatrixSubject {
  const claimed = new Set<string>();
  return {
    pullCheckpoint: (now) => nextPullCheckpoint(now),
    schoolPredicate: (scope) => renderSql(schoolPullPredicate(scope)),
    conflictResult: (authored, server) => {
      const err = versionedConflictError(
        operation(),
        authored,
        {
          serverVersion: server,
          serverUpdatedAt: null,
          serverId: RECORD_ID,
          withdrawn: false,
        },
        { id: 'c1' },
      );
      return err.details ?? {};
    },
    claimIntent: async (intentId) => {
      // The production claim over a store honouring UNIQUE (tenant, intent).
      const db = {
        sync_operation_intents: {
          createMany: ({ data }: { data: Array<{ intent_id: string }> }) => {
            const fresh = data.filter((d) => !claimed.has(d.intent_id));
            fresh.forEach((d) => claimed.add(d.intent_id));
            return Promise.resolve({ count: fresh.length });
          },
        },
      };
      return claimOperationIntent(
        db as never,
        'tenant-1',
        operation({ intent_id: intentId }),
        { principalId: 'user-1', organizationId: null },
      );
    },
  };
}

type RowId =
  | 'TIMESTAMP_CURSOR'
  | 'MISSING_PARTITION'
  | 'DISCARD_ON_CONFLICT'
  | 'DUPLICATE_IDENTITY';

const MATRIX: Record<
  RowId,
  (s: MatrixSubject) => Promise<boolean | undefined>
> = {
  // A row committed 30s before the pull (visible only at COMMIT) must still be
  // newer than the checkpoint the device keeps.
  TIMESTAMP_CURSOR: (s) =>
    Promise.resolve(
      s.pullCheckpoint
        ? new Date(s.pullCheckpoint(NOW)).getTime() < NOW - 30_000
        : undefined,
    ),
  // A school-scoped pull must carry the school predicate in the SQL itself.
  MISSING_PARTITION: (s) =>
    Promise.resolve(
      s.schoolPredicate
        ? /organization_id\s*=\s*ANY/.test(
            s.schoolPredicate({
              tenantWide: false,
              organizationIds: [SCHOOL_A],
            }),
          )
        : undefined,
    ),
  // A conflict must keep BOTH the authored and the server version.
  DISCARD_ON_CONFLICT: (s) => {
    if (!s.conflictResult) return Promise.resolve(undefined);
    const r = s.conflictResult({ note: 'authored' }, { note: 'server' });
    const authored = r.authored_version as { payload?: unknown } | undefined;
    return Promise.resolve(
      JSON.stringify(authored?.payload) ===
        JSON.stringify({ note: 'authored' }) &&
        JSON.stringify(r.server_version) === JSON.stringify({ note: 'server' }),
    );
  },
  // The same intent id claimed twice yields exactly one claim.
  DUPLICATE_IDENTITY: async (s) => {
    if (!s.claimIntent) return undefined;
    const first = await s.claimIntent(INTENT_ID);
    const second = await s.claimIntent(INTENT_ID);
    return first === true && second === false;
  },
};

async function runMatrix(subject: MatrixSubject) {
  const failed: RowId[] = [];
  const missing: RowId[] = [];
  for (const id of Object.keys(MATRIX) as RowId[]) {
    const holds = await MATRIX[id](subject);
    if (holds === undefined) missing.push(id);
    else if (!holds) failed.push(id);
  }
  return {
    failed,
    missing,
    passed: failed.length === 0 && missing.length === 0,
  };
}

describe('FR-027 offline verification matrix: real boundary mutations', () => {
  it('FR-027: the real implementation passes every matrix row', async () => {
    await expect(runMatrix(realSubject())).resolves.toEqual({
      failed: [],
      missing: [],
      passed: true,
    });
  });

  it('FR-027: a timestamp-cursor mutant (no overlap rewind) fails the matrix', async () => {
    const mutant: MatrixSubject = {
      ...realSubject(),
      pullCheckpoint: (now) => new Date(now).toISOString(),
    };
    const result = await runMatrix(mutant);
    expect(result.failed).toEqual(['TIMESTAMP_CURSOR']);
    expect(result.passed).toBe(false);
  });

  it('FR-027: a missing-partition mutant (school predicate dropped) fails the matrix', async () => {
    const mutant: MatrixSubject = {
      ...realSubject(),
      schoolPredicate: () => '',
    };
    expect((await runMatrix(mutant)).failed).toEqual(['MISSING_PARTITION']);
  });

  it('FR-027: a discard-on-conflict mutant (server wins, authored dropped) fails the matrix', async () => {
    const mutant: MatrixSubject = {
      ...realSubject(),
      conflictResult: (_authored, server) => ({ server_version: server }),
    };
    expect((await runMatrix(mutant)).failed).toEqual(['DISCARD_ON_CONFLICT']);
  });

  it('FR-027: a duplicate-operation-identity mutant (claim always succeeds) fails the matrix', async () => {
    const mutant: MatrixSubject = {
      ...realSubject(),
      claimIntent: () => Promise.resolve(true),
    };
    expect((await runMatrix(mutant)).failed).toEqual(['DUPLICATE_IDENTITY']);
  });

  it('FR-027: a missing result is reported MISSING and can never be replaced by a generic pass', async () => {
    const result = await runMatrix({ pullCheckpoint: nextPullCheckpoint });
    expect(result.passed).toBe(false);
    expect(result.missing).toEqual([
      'MISSING_PARTITION',
      'DISCARD_ON_CONFLICT',
      'DUPLICATE_IDENTITY',
    ]);
  });
});

describe('FR-027 matrix rows: cursors, schema, corruption, tenant, capacity', () => {
  const cursors = new SyncPullCursorService({
    get: () => SIGNING_FIXTURE,
  } as unknown as ConfigService);
  const binding = {
    principal: 'user-1',
    tenant: 'tenant-1',
    school: `school:${SCHOOL_A}`,
    dataset: 'classes,students',
    schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  };
  const request = (cursor?: string) => ({
    tables: ['students', 'classes'],
    school_id: SCHOOL_A,
    cursor,
  });
  const resync = (cursor: string, principal = 'user-1', tenant = 'tenant-1') =>
    expect(() =>
      resolvePullRequest(cursors, request(cursor), principal, tenant),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
        details: { resync: 'FULL' },
      }),
    );

  it('FR-027: cursor tombstones and full resync: a cursor past the retention bound demands a bounded full resync', () => {
    const old = cursors.issue(
      binding,
      '2026-10-01T00:00:00.000Z',
      Date.now() - SYNC_PULL_CURSOR_MAX_AGE_MS - 60_000,
    );
    resync(old);
  });

  it('FR-027: schema migration: a cursor minted under another pull schema version demands a full resync', () => {
    resync(
      cursors.issue(
        { ...binding, schemaVersion: SYNC_PULL_SCHEMA_VERSION + 1 },
        '2026-11-10T11:00:00.000Z',
      ),
    );
  });

  it('FR-027: corruption: a cursor with a damaged signature demands a full resync and never resumes', () => {
    const token = cursors.issue(binding, '2026-11-10T11:00:00.000Z');
    resync(`${token.split('.')[0]}.damaged`);
  });

  it('FR-027: tenant switch: a cursor minted for another tenant demands a full resync', () => {
    resync(
      cursors.issue(
        { ...binding, tenant: 'tenant-2' },
        '2026-11-10T11:00:00.000Z',
      ),
    );
  });

  it('FR-027: dependency order and long disconnect: an intent whose dependency is not committed is refused before any effect', async () => {
    const db = {
      sync_operation_intents: { count: jest.fn().mockResolvedValue(0) },
    };
    await expect(
      assertDependenciesCommitted(db as never, 'tenant-1', [INTENT_ID]),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
  });

  it('FR-027: capacity pressure: a batch beyond the admitted bound is refused by validation, not truncated', async () => {
    const items = Array.from({ length: 101 }, () => operation());
    const errors = await validate(
      plainToInstance(SyncOperationBatchDto, { items }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('FR-027 controlled two-device and process-kill cases', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  function serviceOn(outer: ReturnType<typeof transactionalFixture>['outer']) {
    return new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      outer,
    );
  }

  beforeEach(() => jest.clearAllMocks());

  it('FR-027: process kill before the write commits leaves no intent, and the retry applies the effect exactly once', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const service = serviceOn(outer);
    upsert.upsert.mockRejectedValueOnce(new Error('process killed'));

    await expect(
      service.submit(operation(), 'user-1', 'tenant-1', ['admin']),
    ).rejects.toThrow('process killed');
    expect(durable).toEqual([]);

    upsert.upsert.mockResolvedValueOnce({ success: true, id: RECORD_ID });
    await service.submit(operation(), 'user-1', 'tenant-1', ['admin']);
    expect(upsert.upsert).toHaveBeenCalledTimes(2);
    expect(durable).toHaveLength(1);
    expect(durable[0]).toMatchObject({ status: 'COMMITTED' });
  });

  it('FR-027: two devices sending the same intent (distinct transport ids) create one effect; the second is an answered replay', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const service = serviceOn(outer);
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await service.submit(operation(), 'user-1', 'tenant-1', ['admin']);
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      intent_id: INTENT_ID,
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
      semantic_digest: operation().semantic_digest,
      idempotency_key: 'intent-matrix-0001',
      status: 'COMMITTED',
    });
    const second = await service.submit(operation(), 'user-1', 'tenant-1', [
      'admin',
    ]);

    expect(second).toEqual({ success: true });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
    expect(durable).toHaveLength(1);
  });

  it('FR-027: tenant switch, logout and role change: an actor whose role rows are gone is refused 403 before any effect', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
      [],
    );
    const service = serviceOn(outer);

    await expect(
      service.submit(operation(), 'user-1', 'tenant-1', ['teacher']),
    ).rejects.toMatchObject({ status: 403 });
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(durable).toEqual([]);
  });

  it('FR-027: clock skew: a device clock running ahead is refused with a corrected server time, never trusted for ordering', async () => {
    const ahead = new Date(Date.now() + 10 * 60_000).toISOString();

    await expect(
      upsertSecurityRound(
        {} as never,
        { log: jest.fn() } as never,
        { id: RECORD_ID, checkpoint: 'gate', round_time: ahead } as never,
        'user-1',
        'tenant-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'SYNC.ROUND_TIME_AHEAD' },
    });
  });
});
