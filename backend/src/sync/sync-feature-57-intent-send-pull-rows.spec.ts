/**
 * Feature 57 row proofs FR-007..FR-016 (BP-OFFLINE-INTENT-001,
 * BP-OFFLINE-STORAGE-ARCHITECTURE-001, BP-OFFLINE-SEND-001,
 * BP-OFFLINE-FOREGROUND-RECOVERY-001, BP-OFFLINE-PULL-001). Each test title
 * carries the requirement id and the row id. Only Prisma and the domain upsert
 * effect are faked; operation, batch, status, pull-cursor and offline-pull
 * code run for real.
 */
import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as policy from '../common/graph-api-sync-policy-helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncController } from './sync.controller';
import { SyncOfflineController } from './sync-offline.controller';
import * as syncOfflineAdmission from './sync-offline-admission.helper';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import type { SyncHelperService } from './sync-helper.service';
import type { SyncUpsertService } from './sync-upsert.service';
import type { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SYNC_OPERATION_IDS } from './sync-operation-catalogue';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { semanticDigest } from './sync-operation-digest.helper';
import { classifySyncBatchError } from './sync-operation-batch.classify';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullCursorService,
  type SyncPullBinding,
} from './sync-pull-cursor.service';
import { nextPullCheckpoint } from './sync-pull-cursor.helper';
import {
  transactionalFixture,
  withOperationDefaults,
} from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const TENANT = 'tenant-1';
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const INTENT_2 = '66666666-6666-4666-8666-666666666666';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function attendance(
  overrides: Partial<SyncOperationRecordDto> & Record<string, unknown> = {},
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-api-sync-0001',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      ATTENDANCE_PAYLOAD,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    base_version: '2026-11-10T09:00:00.000Z',
    payload: ATTENDANCE_PAYLOAD,
    ...overrides,
  } as SyncOperationRecordDto;
}

const upsert = { upsert: jest.fn() };
const syncHelper = { softDeleteSafe: jest.fn() };
const deleteAuthz = { assertCanDelete: jest.fn() };
type OperationPrisma = ReturnType<typeof withOperationDefaults>;
const serviceOn = (prisma: OperationPrisma) =>
  new SyncOperationService(
    syncHelper as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    deleteAuthz as unknown as SyncDeleteAuthzService,
    prisma,
  );
const batchOn = (prisma: OperationPrisma) =>
  new SyncOperationBatchService(serviceOn(prisma));
const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

function statusServiceWith(intent: Record<string, unknown> | null) {
  return new SyncOperationStatusService(
    withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          sync_operation_intents: {
            findFirst: jest.fn(
              ({ where }: { where: { principal_id: string } }) =>
                Promise.resolve(
                  where.principal_id === 'user-1' ? intent : null,
                ),
            ),
          },
          sync_conflicts: { findFirst: jest.fn().mockResolvedValue(null) },
        },
      },
      ADMIN_ROWS,
    ),
  );
}

async function violations(body: Record<string, unknown>) {
  const errors = await validate(plainToInstance(SyncOperationRecordDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors
    .filter((e) => e.constraints?.whitelistValidation)
    .map((e) => e.property)
    .sort();
}

async function caught(work: () => Promise<unknown>): Promise<unknown> {
  try {
    await work();
  } catch (err) {
    return err;
  }
  throw new Error('expected a refusal');
}

function codeOf(err: unknown): unknown {
  if (err instanceof DomainException) return err.code;
  if (err instanceof HttpException) {
    const body = err.getResponse();
    return typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>).code
      : undefined;
  }
  return undefined;
}

const cursorService = () =>
  new SyncPullCursorService({
    get: () => 'feature-57-row-proof-fixture-01',
  } as unknown as ConfigService);
const binding = (o: Partial<SyncPullBinding> = {}): SyncPullBinding => ({
  principal: 'user-1',
  tenant: TENANT,
  school: `school:${SCHOOL_A}`,
  dataset: 'classes',
  schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  ...o,
});
const pullRequest = (sub = 'user-1', tenant = TENANT) =>
  ({ user: { sub, tenant_id: tenant }, userRoles: ['admin'] }) as never;
const admittedEnvelopes = () =>
  ({
    requireAdmitted: jest
      .fn()
      .mockReturnValue({ journey_id: 'legacy.sync.offline_pack' }),
  }) as never;
function pullHelper(overrides: Record<string, jest.Mock> = {}) {
  return {
    resolvePullScope: jest
      .fn()
      .mockResolvedValue({ tenantWide: false, organizationIds: [SCHOOL_A] }),
    queryTableSafe: jest.fn().mockResolvedValue([{ id: 'c1' }]),
    queryTombstonesSafe: jest.fn().mockResolvedValue([]),
    ...overrides,
  };
}
async function pull(
  controller: SyncOfflineController,
  body: Record<string, unknown>,
  request = pullRequest(),
) {
  const admitted = jest
    .spyOn(syncOfflineAdmission, 'assertSyncOfflinePackAdmitted')
    .mockImplementation(() => undefined);
  try {
    return (await controller.getOfflinePack(request, body as never)) as Record<
      string,
      unknown
    >;
  } finally {
    admitted.mockRestore();
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  upsert.upsert.mockReset();
});

describe('feature 57 intent rows', () => {
  it('BP-OFFLINE-INTENT-001 FR-007: the intent is retained atomically with its identity, operation, scope and base version, once, across duplicate gestures', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const op = attendance();
    await serviceOn(outer).submit(op, 'user-1', TENANT, ['admin']);
    expect(durable).toHaveLength(1);
    expect(durable[0]).toMatchObject({
      intent_id: INTENT_ID,
      operation_id: 'attendance_records.upsert',
      status: 'COMMITTED',
      tenant_id: TENANT,
      principal_id: 'user-1',
    });
    expect(durable[0]).toEqual(
      expect.objectContaining({ semantic_digest: op.semantic_digest }),
    );
    // Duplicate gesture and process-death replay: one intent, one effect.
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    await expect(
      serviceOn(outer).submit(op, 'user-1', TENANT, ['admin']),
    ).resolves.toEqual({ success: true });
    expect(durable).toHaveLength(1);
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
    // A transport request_id is never the intent's identity.
    expect(await violations({ ...op, request_id: 'transport-1' })).toEqual([
      'request_id',
    ]);
  });

  it('BP-OFFLINE-INTENT-001 FR-007: storage pressure, a reused identity and an encryption-key failure refuse before anything is called saved', () => {
    const base = {
      operationId: 'attendance_records.upsert' as const,
      identity: {
        intent_id: 'i1',
        idempotency_key: 'k1',
        semantic_digest: 'd1',
        sequence: 1,
        dependencies: [],
      },
    };
    const ok = { keyAvailable: true, writable: true };
    const first = policy.retainIntent([], base, ok);
    expect(first.outcome).toBe('RETAINED');
    expect(
      policy.retainIntent(first.queue, { ...base, requestId: 'req-2' }, ok),
    ).toMatchObject({ outcome: 'DUPLICATE' });
    expect(
      policy.retainIntent(
        first.queue,
        { ...base, identity: { ...base.identity, semantic_digest: 'other' } },
        ok,
      ),
    ).toMatchObject({
      outcome: 'REFUSED_BEFORE_SAVE',
      reason: 'IDENTITY_REUSED',
    });
    expect(
      policy.retainIntent([], base, { keyAvailable: false, writable: true }),
    ).toMatchObject({ reason: 'KEY_FAILURE' });
    expect(
      policy.retainIntent([], base, { keyAvailable: true, writable: false }),
    ).toMatchObject({ reason: 'STORE_FAILURE' });
    const bound = SYNC_OPERATION_JOURNEYS['attendance_records.upsert']
      .queue_bound as number;
    const full = Array.from({ length: bound }, (_, i) => ({
      operationId: base.operationId,
      identity: {
        ...base.identity,
        intent_id: `q${i}`,
        idempotency_key: `kq${i}`,
      },
    }));
    expect(policy.retainIntent(full, base, ok)).toMatchObject({
      reason: 'QUEUE_FULL',
    });
  });

  it('BP-OFFLINE-INTENT-001 FR-008: a table envelope, credential or unsupported payload is refused before any saved UI', async () => {
    const forged = {
      ...attendance(),
      table: 'payments',
      authorization: 'Bearer x',
      tenant_id: 'tenant-2',
    };
    expect(await violations(forged)).toEqual([
      'authorization',
      'table',
      'tenant_id',
    ]);
    expect(policy.evaluateQueueRequest(forged, 'native')).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'TABLE_ENVELOPE',
    });
    expect(
      policy.evaluateQueueRequest(
        { ...attendance(), authorization: 'Bearer abc' },
        'native',
      ),
    ).toMatchObject({ reason: 'CREDENTIAL' });
    expect(
      policy.evaluateQueueRequest(
        { ...attendance(), request_id: 'r' },
        'native',
      ),
    ).toMatchObject({ reason: 'TRANSPORT_IDENTITY' });
    expect(
      policy.evaluateQueueRequest(
        { ...attendance(), operation_id: 'payments.upsert' },
        'native',
      ),
    ).toMatchObject({ saved: false });
    // The generic POST /sync/:table envelope is replaced by per-operation endpoints.
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const err = await caught(() =>
      serviceOn(outer).submit(
        { ...attendance(), operation_id: 'payments.upsert' } as never,
        'user-1',
        TENANT,
        ['admin'],
      ),
    );
    expect(err).toBeInstanceOf(HttpException);
    expect(durable).toEqual([]);
    expect(upsert.upsert).not.toHaveBeenCalled();
    for (const op of SYNC_OPERATION_IDS)
      expect(op).toMatch(/^[a-z_]+\.(upsert|delete)$/);
  });

  it('BP-OFFLINE-INTENT-001 FR-008: a generated command keeps intent, key, digest, sequence and dependencies across restart; a changed digest or key is refused', async () => {
    const op = attendance({
      intent_id: INTENT_2,
      sequence: 4,
      dependencies: [INTENT_ID],
    });
    const restarted = JSON.parse(JSON.stringify(op)) as SyncOperationRecordDto;
    const a = policy.evaluateQueueRequest(op, 'native');
    const b = policy.evaluateQueueRequest(restarted, 'native');
    expect(a.outcome).toBe('RETAIN');
    expect(b.outcome).toBe('RETAIN');
    if (a.outcome === 'RETAIN' && b.outcome === 'RETAIN') {
      expect(policy.sameIntent(a.identity, b.identity)).toBe(true);
      expect(a.identity).toMatchObject({
        sequence: 4,
        dependencies: [INTENT_ID],
        idempotency_key: 'intent-api-sync-0001',
      });
    }
    expect(
      policy.evaluateQueueRequest(
        { ...op, semantic_digest: 'tampered' },
        'native',
      ),
    ).toMatchObject({ reason: 'DIGEST_MISMATCH' });
    expect(
      policy.evaluateQueueRequest(
        { ...op, dependencies: [INTENT_2] },
        'native',
      ),
    ).toMatchObject({ reason: 'SELF_DEPENDENCY' });
    // Server side: the same intent re-sent with a changed key is refused, not re-applied.
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    await serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    const err = await caught(() =>
      serviceOn(outer).submit(
        attendance({ idempotency_key: 'intent-api-sync-9999' }),
        'user-1',
        TENANT,
        ['admin'],
      ),
    );
    expect(err).toBeInstanceOf(HttpException);
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('BP-OFFLINE-INTENT-001 FR-009: a local save claims no delivery, read or server commit; after restart the retained intent stays; a replay yields one append or a visible rejection', async () => {
    const queued = policy.intentView('QUEUED');
    expect(policy.localSaveClaims(queued)).toEqual({
      savedOnDevice: true,
      serverCommitted: false,
      providerDelivered: false,
      authenticatedRead: false,
    });
    const restarted = policy.nextIntentState(queued, { kind: 'restart' });
    expect(restarted).toMatchObject({
      retained: true,
      serverCommitClaimed: false,
      state: 'QUEUED',
    });
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    await serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    await serviceOn(outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
    // A replay with different content under the same intent is a visible rejection, never a second append.
    const other = { ...ATTENDANCE_PAYLOAD, status: 'late' };
    const rejected = await batchOn(outer).submitBatch(
      [
        attendance({
          payload: other,
          semantic_digest: semanticDigest(
            'attendance_records.upsert',
            RECORD_ID,
            other,
          ),
        }),
      ],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(rejected[0].status).not.toBe('COMMITTED');
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
  });
});

describe('feature 57 storage architecture row', () => {
  it('BP-OFFLINE-STORAGE-ARCHITECTURE-001 FR-010: only structured partitioned stores hold intents and projections, the cache holds the public shell only, and the profile is native-only with no generic authenticated cache', () => {
    expect(
      policy.evaluateOfflineStore({
        engine: 'drift_sqlite',
        surface: 'native',
        holds: 'intents',
      }),
    ).toEqual({ admitted: true, survivesRestart: true });
    for (const engine of [
      'shared_preferences',
      'local_storage',
      'cache_storage',
    ] as const) {
      expect(
        policy.evaluateOfflineStore({
          engine,
          surface: 'native',
          holds: 'intents',
        }).admitted,
      ).toBe(false);
    }
    expect(
      policy.evaluateOfflineStore({
        engine: 'indexeddb',
        surface: 'pwa',
        holds: 'projections',
      }).admitted,
    ).toBe(false);
    expect(
      policy.evaluateOfflineStore({
        engine: 'cache_storage',
        surface: 'pwa',
        holds: 'public_shell',
      }).admitted,
    ).toBe(true);
    expect(
      policy.evaluateOfflineStore({
        engine: 'local_storage',
        surface: 'pwa',
        holds: 'public_shell',
      }).admitted,
    ).toBe(false);
    expect(
      policy.evaluateServiceWorkerPolicy([
        {
          url: '/api/sync/intents/x',
          method: 'GET',
          authenticated: true,
          kind: 'response',
        },
      ]).pass,
    ).toBe(false);
    expect(SYNC_OFFLINE_RELEASE_PROFILE.profile_id).toBe(
      'native-offline-operations',
    );
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'pwa').admitted,
    ).toBe(false);
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'native')
        .admitted,
    ).toBe(true);
  });
});

describe('feature 57 send rows', () => {
  it('BP-OFFLINE-SEND-001 FR-011: a crash before send, a lost response and distinct retry request ids create one intent and one effect', async () => {
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    upsert.upsert.mockRejectedValueOnce(new Error('connection reset'));
    const [crashed] = await batchOn(f.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(crashed.status).toBe('INDETERMINATE');
    expect(f.durable).toEqual([]);
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    await batchOn(f.outer).submitBatch([attendance()], 'user-1', TENANT, [
      'admin',
    ]);
    (f.inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...f.durable[0],
      status: 'COMMITTED',
    });
    for (let i = 0; i < 3; i += 1) {
      const [replay] = await batchOn(f.outer).submitBatch(
        [attendance()],
        'user-1',
        TENANT,
        ['admin'],
      );
      expect(replay.status).toBe('COMMITTED');
    }
    expect(f.durable).toHaveLength(1);
    expect(upsert.upsert).toHaveBeenCalledTimes(2);
  });

  it('BP-OFFLINE-SEND-001 FR-011: a dependency failure keeps the dependent pending with no effect, and dispatch order follows dependencies then sequence', async () => {
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    const dep = attendance({
      intent_id: INTENT_2,
      idempotency_key: 'intent-api-sync-0002',
      dependencies: [INTENT_ID],
      sequence: 2,
    });
    const [early] = await batchOn(f.outer).submitBatch(
      [dep],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(early).toMatchObject({
      status: 'PENDING',
      code: ErrorCode.SYNC_DEPENDENCY_MISSING,
    });
    expect(f.durable).toEqual([]);
    expect(upsert.upsert).not.toHaveBeenCalled();
    const q = (id: string, seq: number, deps: string[]) => ({
      operationId: 'attendance_records.upsert' as const,
      identity: {
        intent_id: id,
        idempotency_key: `k-${id}`,
        semantic_digest: 'd',
        sequence: seq,
        dependencies: deps,
      },
    });
    expect(policy.dispatchOrder([q('b', 1, ['a']), q('a', 2, [])])).toEqual({
      order: ['a', 'b'],
      blocked: [],
    });
    expect(policy.dispatchOrder([q('b', 1, ['missing'])])).toEqual({
      order: [],
      blocked: ['b'],
    });
  });

  it('BP-OFFLINE-SEND-001 FR-011: a partial effect failure rolls the whole intent back and is never discarded as success', async () => {
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    upsert.upsert.mockRejectedValueOnce(
      new Error('partial graph write failed'),
    );
    const [r] = await batchOn(f.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(r.status).toBe('INDETERMINATE');
    expect(f.durable.filter((d) => d.status === 'COMMITTED')).toEqual([]);
  });

  it('BP-OFFLINE-SEND-001 FR-012: a batch returns one typed result per item and no provider credential enters a durable payload', async () => {
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const results = await batchOn(f.outer).submitBatch(
      [
        attendance(),
        attendance({ intent_id: INTENT_2, operation_id: 'payments.upsert' }),
      ],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(results.map((r) => r.intent_id)).toEqual([INTENT_ID, INTENT_2]);
    expect(results[0].status).toBe('COMMITTED');
    expect(policy.API_SYNC_ITEM_STATUSES).toEqual(
      expect.arrayContaining([
        'COMMITTED',
        'REJECTED',
        'PENDING',
        'CONFLICTED',
        'INDETERMINATE',
        'UNAUTHORIZED',
        'UNSUPPORTED_VERSION',
      ]),
    );
    for (const r of results)
      expect(policy.API_SYNC_ITEM_STATUSES).toContain(r.status);
    expect(results[1].status).not.toBe('COMMITTED');
    expect(JSON.stringify(f.durable)).not.toMatch(/Bearer|authorization/i);
    expect(
      policy
        .findCredentialPaths({
          payload: { provider_token: 'x', note: 'Bearer abc.def' },
        })
        .sort(),
    ).toEqual(['$.payload.note', '$.payload.provider_token']);
    expect(
      await violations({ ...attendance(), authorization: 'Bearer x' }),
    ).toEqual(['authorization']);
  });

  it('BP-OFFLINE-SEND-001 FR-012: connection loss and a malformed proxy answer stay indeterminate and only authenticated status resolves them for the author', async () => {
    expect(
      classifySyncBatchError(new HttpException('bad gateway', 502)).status,
    ).toBe('INDETERMINATE');
    expect(classifySyncBatchError(new Error('socket hang up')).status).toBe(
      'INDETERMINATE',
    );
    let view = policy.nextIntentState(policy.intentView('QUEUED'), {
      kind: 'transport',
      failure: 'process_death_after_send',
    });
    expect(view.state).toBe('INDETERMINATE');
    view = policy.nextIntentState(view, {
      kind: 'response',
      status: 'COMMITTED',
    });
    expect(view.state).toBe('INDETERMINATE');
    expect(view.serverCommitClaimed).toBe(false);
    view = policy.nextIntentState(view, {
      kind: 'authenticated_status',
      status: 'COMMITTED',
    });
    expect(view.state).toBe('COMMITTED');
    const svc = statusServiceWith({
      status: 'COMMITTED',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    });
    await expect(
      svc.status(INTENT_ID, TENANT, 'user-1'),
    ).resolves.toMatchObject({ status: 'COMMITTED' });
    await expect(svc.status(INTENT_ID, TENANT, 'user-2')).rejects.toMatchObject(
      { status: 404 },
    );
  });

  it('BP-OFFLINE-SEND-001 FR-013: an intent captured before a role, profile or roster change gets a typed outcome with no effect; an unreachable backend stays pending and unavailable', async () => {
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    const stale = {
      school_id: SCHOOL_A,
      roles: ['teacher'],
      profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version + 98,
    };
    const [changed] = await batchOn(f.outer).submitBatch(
      [attendance({ captured_authority: stale })],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(changed.status).toBe('CHANGED_AUTHORITY');
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(f.durable).toEqual([
      expect.objectContaining({
        intent_id: INTENT_ID,
        status: 'CHANGED_AUTHORITY',
      }),
    ]);
    const none = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
      [],
    );
    const [unauth] = await batchOn(none.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['teacher'],
    );
    expect(unauth.status).toBe('UNAUTHORIZED');
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(policy.changedAuthorityGate('ROSTER_UNVERIFIABLE')).toMatchObject({
      status: 'CHANGED_AUTHORITY',
      effectAllowed: false,
    });
    expect(policy.changedAuthorityGate(null)).toEqual({
      status: null,
      effectAllowed: true,
    });
    expect(
      policy.nextIntentState(policy.intentView('QUEUED'), {
        kind: 'transport',
        failure: 'backend_unreachable',
      }),
    ).toMatchObject({
      state: 'PENDING',
      availability: 'UNAVAILABLE',
      retained: true,
      serverCommitClaimed: false,
    });
  });

  it('BP-OFFLINE-SEND-001 FR-014: killing before and after the server commit leaves exactly one intent, and duplicate or out-of-order sync never doubles work evidence', async () => {
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    upsert.upsert.mockRejectedValueOnce(new Error('killed before commit'));
    await batchOn(f.outer).submitBatch([attendance()], 'user-1', TENANT, [
      'admin',
    ]);
    expect(f.durable).toEqual([]);
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    await serviceOn(f.outer).submit(attendance(), 'user-1', TENANT, ['admin']);
    expect(f.durable).toHaveLength(1);
    (f.inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...f.durable[0],
      status: 'COMMITTED',
    });
    await expect(
      serviceOn(f.outer).submit(attendance(), 'user-1', TENANT, ['admin']),
    ).resolves.toEqual({ success: true });
    expect(upsert.upsert).toHaveBeenCalledTimes(2);
    expect(f.durable).toHaveLength(1);
    // Device loss before sync is answered by the measured unsynced-data RPO.
    expect(policy.API_SYNC_DEVICE_LOSS_RPO).toMatchObject({
      basis: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
      recoversLostBytes: false,
    });
    expect(policy.destructiveResetWarning(3)).toMatchObject({ required: true });
    expect(
      SYNC_OPERATION_JOURNEYS['attendance_records.upsert'].queue_bound,
    ).toBeGreaterThan(0);
  });
});

describe('feature 57 foreground recovery row', () => {
  it('BP-OFFLINE-FOREGROUND-RECOVERY-001 FR-015: foreground resume reconciles with background work disabled, using only the authenticated status route', async () => {
    expect(policy.shouldReconcile('foreground_resume', false)).toBe(true);
    expect(policy.shouldReconcile('app_start', false)).toBe(true);
    expect(policy.shouldReconcile('background_task', false)).toBe(false);
    expect(policy.shouldReconcile('background_task', true)).toBe(true);
    const f = transactionalFixture(captureGrantStore(ANY_TEACHER_CAPTURE));
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const [sent] = await batchOn(f.outer).submitBatch(
      [attendance()],
      'user-1',
      TENANT,
      ['admin'],
    );
    expect(sent.status).toBe('COMMITTED');
    const svc = statusServiceWith({
      status: 'PENDING',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
    });
    await expect(
      svc.status(INTENT_ID, TENANT, 'user-1'),
    ).resolves.toMatchObject({ status: 'PENDING' });
    expect(
      classifySyncBatchError(new HttpException('slow down', 429)).status,
    ).toBe('PENDING');
  });
});

describe('feature 57 pull rows', () => {
  it('BP-OFFLINE-PULL-001 FR-016: a pull page is bounded and authorized with a cursor bound to principal, tenant, school, dataset and schema', async () => {
    const cursors = cursorService();
    const helper = pullHelper();
    const controller = new SyncOfflineController(
      helper as never,
      admittedEnvelopes(),
      cursors,
    );
    const full = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    expect(helper.resolvePullScope).toHaveBeenCalled();
    const token = full.cursor as string;
    expect(cursors.verify(token, binding())).not.toBeNull();
    for (const field of policy.PULL_BINDING_FIELDS) {
      const wrong =
        field === 'schemaVersion'
          ? { schemaVersion: SYNC_PULL_SCHEMA_VERSION + 1 }
          : { [field]: 'other' };
      expect(
        cursors.verify(token, binding(wrong as Partial<SyncPullBinding>)),
      ).toBeNull();
    }
  });

  it('BP-OFFLINE-PULL-001 FR-016: tombstones are delivered, a tampered or raw-timestamp cursor and a retention gap demand a full resync, and a tenant switch never resumes', async () => {
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper({
        queryTombstonesSafe: jest.fn().mockResolvedValue(['gone-1']),
      }) as never,
      admittedEnvelopes(),
      cursors,
    );
    const full = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const inc = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
      cursor: full.cursor,
    });
    expect(inc.deletes).toEqual({ classes: ['gone-1'] });
    const token = full.cursor as string;
    const tampered = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    expect(
      codeOf(
        await caught(() =>
          pull(controller, {
            tables: ['classes'],
            school_id: SCHOOL_A,
            cursor: tampered,
          }),
        ),
      ),
    ).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    expect(
      codeOf(
        await caught(() =>
          pull(controller, {
            tables: ['classes'],
            school_id: SCHOOL_A,
            since: '2026-11-01T00:00:00.000Z',
          }),
        ),
      ),
    ).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    const old = cursors.issue(
      binding(),
      new Date(0).toISOString(),
      Date.now() - SYNC_PULL_CURSOR_MAX_AGE_MS - 3_600_000,
    );
    const gap = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_A,
        cursor: old,
      }),
    );
    expect(codeOf(gap)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    expect((gap as DomainException).details).toEqual({ resync: 'FULL' });
    const other = await caught(() =>
      pull(
        controller,
        { tables: ['classes'], school_id: SCHOOL_A, cursor: full.cursor },
        pullRequest('user-1', 'tenant-2'),
      ),
    );
    expect(codeOf(other)).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
  });

  it('BP-OFFLINE-PULL-001 FR-016: a school switch is a partition denial, and the checkpoint advances only after the page is locally committed', async () => {
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper() as never,
      admittedEnvelopes(),
      cursors,
    );
    const a = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const school = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_B,
        cursor: a.cursor,
      }),
    );
    expect(codeOf(school)).toBe(ErrorCode.SYNC_CURSOR_PARTITION);
    const page = {
      activeBinding: binding(),
      pageBinding: binding(),
      itemCount: 2,
      appliedCount: 2,
      partial: false,
      retentionGap: false,
    };
    expect(
      policy.nextDurableCursor({
        ...page,
        durableCursor: 'old',
        pageCursor: 'new',
        localCommitted: true,
      }),
    ).toEqual({ action: 'ADVANCE', cursor: 'new' });
    expect(
      policy.nextDurableCursor({
        ...page,
        durableCursor: 'old',
        pageCursor: 'new',
        localCommitted: false,
      }),
    ).toEqual({ action: 'KEEP', cursor: 'old' });
    expect(
      policy.nextDurableCursor({
        ...page,
        durableCursor: 'old',
        pageCursor: 'new',
        localCommitted: true,
        appliedCount: 1,
      }),
    ).toEqual({ action: 'KEEP', cursor: 'old' });
    expect(
      policy.nextDurableCursor({
        ...page,
        durableCursor: 'old',
        pageCursor: 'new',
        localCommitted: true,
        pageBinding: binding({ school: `school:${SCHOOL_B}` }),
      }),
    ).toMatchObject({ action: 'FENCE_AND_BOOTSTRAP', cursor: null });
    expect(
      policy.nextDurableCursor({
        ...page,
        durableCursor: 'old',
        pageCursor: 'new',
        localCommitted: true,
        retentionGap: true,
      }),
    ).toEqual({ action: 'FULL_RESYNC', cursor: null });
    const rows = [
      { id: 'r1', tenant: TENANT, school: SCHOOL_A, tombstone: false },
      { id: 'r2', tenant: TENANT, school: SCHOOL_B, tombstone: true },
      { id: 'r1', tenant: TENANT, school: SCHOOL_A, tombstone: true },
    ];
    const admitted = policy.admitPulledRows(rows, binding());
    expect(admitted.applied).toEqual([rows[2]]);
    expect(admitted.rejected).toEqual([rows[1]]);
  });

  it('BP-OFFLINE-PULL-001 FR-016: a crash mid-page withholds the cursor and an equal-timestamp row is re-delivered', async () => {
    const cursors = cursorService();
    const crash = jest.fn().mockRejectedValueOnce(new Error('crash mid-page'));
    const controller = new SyncOfflineController(
      pullHelper({ queryTombstonesSafe: crash }) as never,
      admittedEnvelopes(),
      cursors,
    );
    const full = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const crashed = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
      cursor: full.cursor,
    });
    expect(crashed.partial).toBe(true);
    expect(crashed).not.toHaveProperty('cursor');
    expect(crashed).not.toHaveProperty('lastSync');
    expect(cursors.verify(full.cursor as string, binding())).not.toBeNull();
    const now = Date.now();
    expect(new Date(nextPullCheckpoint(now)).getTime()).toBeLessThan(now);
  });
});
