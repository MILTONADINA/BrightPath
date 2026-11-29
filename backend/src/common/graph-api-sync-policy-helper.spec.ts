// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Feature 57 D2 anchors: each case drives the pure policy helper (which
// delegates to the real sync vocabulary) and, where FR-027 asks for boundary
// mutations, shows that a deliberately broken policy is DETECTED by the same
// scenario, so no assertion can pass vacuously.
import {
  API_SYNC_DEVICE_LOSS_RPO,
  API_SYNC_ITEM_STATUSES,
  GENERIC_CONFLICT_RULES,
  OFFLINE_EVIDENCE_DIMENSIONS,
  OFFLINE_REQUIRED_MUTANTS,
  PULL_BINDING_FIELDS,
  UNPROVEN_TRANSPORTS,
  admitOfflineOperation,
  admitPulledRows,
  changedAuthorityGate,
  deriveSyncStatus,
  destructiveResetWarning,
  dispatchOrder,
  evaluateCachedAccess,
  evaluateCachedProjection,
  evaluateConflictRule,
  evaluateCursorBinding,
  evaluateDescriptorActivation,
  evaluateEvidenceMatrix,
  evaluateOfflineApproval,
  evaluateOfflineStore,
  evaluateOperationConflict,
  evaluatePartitionAccess,
  evaluateQueueRequest,
  evaluateResolution,
  evaluateRetainedReport,
  evaluateRosterReplay,
  evaluateServiceWorkerPolicy,
  evaluateTwoDeviceEdits,
  findCredentialPaths,
  findUnprovenTransportClaims,
  intentView,
  labelPreloadDataset,
  localSaveClaims,
  nextDurableCursor,
  nextIntentState,
  onSessionBoundary,
  repairDisclosure,
  requestTransport,
  retainIntent,
  sameIntent,
  shouldReconcile,
  statusForCode,
  typedBatchResults,
  type CachedAccessInput,
  type CursorVerdict,
  type IntentView,
  type PullPageApplication,
  type RetainOutcome,
  type RetainedIntent,
} from './graph-api-sync-policy-helper';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  SYNC_OPERATION_IDS,
  type SyncOperationId,
} from '../sync/sync-operation-catalogue';
import { SYNC_OPERATION_JOURNEYS } from '../sync/sync-operation-journey';
import { semanticDigest } from '../sync/sync-operation-digest.helper';
import { SYNC_OFFLINE_RELEASE_PROFILE } from '../sync/sync-offline-profile';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  SYNC_PULL_SCHEMA_VERSION,
  type SyncPullBinding,
} from '../sync/sync-pull-cursor.service';
import {
  type SyncLeasePartition,
  type SyncLeaseRow,
  leaseState,
  leaseSummary,
  renewedExpiry,
} from '../sync/sync-authorization-lease.policy';
import { nextPullCheckpoint } from '../sync/sync-pull-cursor.helper';
import { describeSyncPreload } from '../sync/sync-dataset-preload.helper';
import type { PreloadDatasetDescriptor } from '../offline/offline-preload.types';
import type { OfflineJourneyDescriptor } from '../offline/offline-journey-descriptor';

// ------------------------------------------------------------------ fixtures

const NOW = new Date('2026-11-12T08:00:00.000Z');
const HOUR = 3_600_000;
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs);
const INTENT = '33333333-3333-4333-8333-333333333333';
const INTENT_2 = '44444444-4444-4444-8444-444444444444';
const RECORD = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ATTENDANCE = {
  id: RECORD,
  class_id: CLASS_ID,
  date: '2026-11-12',
  status: 'present',
};

function record(
  operationId: string = 'attendance_records.upsert',
  payload: Record<string, unknown> = ATTENDANCE,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    operation_id: operationId,
    intent_id: INTENT,
    idempotency_key: 'intent-api-sync-0001',
    semantic_digest: semanticDigest(operationId, RECORD, payload),
    sequence: 1,
    dependencies: [],
    record_id: RECORD,
    base_version: '2026-11-12T07:00:00.000Z',
    payload,
    ...overrides,
  };
}

const binding = (
  overrides: Partial<SyncPullBinding> = {},
): SyncPullBinding => ({
  principal: 'user-1',
  tenant: 'tenant-1',
  school: `school:${SCHOOL_A}`,
  dataset: 'attendance_records,classes',
  schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  ...overrides,
});

const lease = (overrides: Partial<SyncLeaseRow> = {}): SyncLeaseRow => ({
  id: 'lease-1',
  issued_at: at(-HOUR),
  expires_at: at(8 * HOUR),
  revoked_at: null,
  revocation_reason: null,
  expiry_recorded_at: null,
  relationship_version: 'teacher',
  ...overrides,
});

const partition = (
  overrides: Partial<SyncLeasePartition> = {},
): SyncLeasePartition => ({
  principalId: 'user-1',
  tenantId: 'tenant-1',
  schoolId: SCHOOL_A,
  datasetId: 'staff_offline_preload',
  ...overrides,
});

const retained = (
  intentId: string,
  sequence: number,
  dependencies: string[] = [],
  key = `key-${intentId.slice(0, 8)}`,
  operationId: SyncOperationId = 'attendance_records.upsert',
): RetainedIntent => ({
  operationId,
  identity: {
    intent_id: intentId,
    idempotency_key: key,
    semantic_digest: semanticDigest(operationId, RECORD, { seq: sequence }),
    sequence,
    dependencies,
  },
});

const OK_STORE = { keyAvailable: true, writable: true };

const access = (
  overrides: Partial<CachedAccessInput> = {},
): CachedAccessInput => ({
  lease: lease(),
  observation: { serverNow: NOW, monotonicElapsedMs: 0 },
  revocationObserved: false,
  ...overrides,
});

const page = (
  overrides: Partial<PullPageApplication> = {},
): PullPageApplication => ({
  durableCursor: 'cursor-old',
  pageCursor: 'cursor-new',
  activeBinding: binding(),
  pageBinding: binding(),
  itemCount: 10,
  appliedCount: 10,
  localCommitted: true,
  partial: false,
  retentionGap: false,
  ...overrides,
});

const preload = (
  input: Partial<Parameters<typeof describeSyncPreload>[0]> = {},
) =>
  describeSyncPreload({
    observedAt: NOW,
    sourceVersion: 'src-1',
    pageCount: 1,
    morePages: false,
    lease: leaseSummary(lease(), NOW, 'lease-token'),
    ...input,
  });

// ------------------------------------------------------------- the mutants

type CursorPolicy = typeof evaluateCursorBinding;
type ConflictPolicy = typeof evaluateOperationConflict;
type RetainPolicy = typeof retainIntent;
type AccessPolicy = (input: CachedAccessInput) => 'OPEN' | 'LOCKED';
type CheckpointPolicy = (p: PullPageApplication) => string | null;

/** Mutant 1: the pull cursor degrades to a raw updated_at timestamp. */
const timestampCursorMutant: CursorPolicy = (i) =>
  evaluateCursorBinding({ ...i, rawSince: undefined });
/** Mutant 2: the partition columns are dropped from the binding. */
const missingPartitionMutant: CursorPolicy = (i) =>
  evaluateCursorBinding({
    ...i,
    minted: {
      ...i.minted,
      tenant: i.expected.tenant,
      school: i.expected.school,
    },
  });
/** Mutant 3: conflict handling discards the authored version. */
const discardOnConflictMutant: ConflictPolicy = (op, authored, server) => ({
  ...evaluateOperationConflict(op, authored, server),
  authoredVersion: undefined,
});
/** Mutant 4: the unique intent identity is removed (every retry appends). */
const duplicateIdentityMutant: RetainPolicy = (
  queue,
  candidate,
): RetainOutcome => ({
  outcome: 'RETAINED',
  queue: [...queue, candidate],
});
/** Mutant 5: lease expiry reads the client wall clock. */
const clientClockLeaseMutant: AccessPolicy = (i) =>
  i.lease &&
  leaseState(i.lease, i.deviceWallClock ?? i.observation.serverNow) === 'ACTIVE'
    ? 'OPEN'
    : 'LOCKED';
const realAccess: AccessPolicy = (i) => evaluateCachedAccess(i).access;
/** Checkpoint mutant: advance on every page regardless of commit. */
const alwaysAdvanceMutant: CheckpointPolicy = (p) => p.pageCursor;
const realCheckpoint: CheckpointPolicy = (p) => nextDurableCursor(p).cursor;

// The matrix scenarios: true = the boundary holds under this policy.
const scenarios = {
  timestampCursor: (policy: CursorPolicy) =>
    policy({
      minted: binding(),
      expected: binding(),
      issuedAtMs: NOW.getTime(),
      serverNowMs: NOW.getTime(),
      rawSince: '2026-11-01T00:00:00.000Z',
    }).outcome === 'DENIED',
  missingPartition: (policy: CursorPolicy) =>
    policy({
      minted: binding({ school: `school:${SCHOOL_B}` }),
      expected: binding(),
      issuedAtMs: NOW.getTime(),
      serverNowMs: NOW.getTime(),
    }).outcome === 'DENIED' &&
    policy({
      minted: binding({ tenant: 'tenant-2' }),
      expected: binding(),
      issuedAtMs: NOW.getTime(),
      serverNowMs: NOW.getTime(),
    }).outcome === 'DENIED',
  discardOnConflict: (policy: ConflictPolicy) => {
    const authored = { status: 'present', base: 1 };
    const server = { status: 'excused', base: 2 };
    const v = policy('attendance_records.upsert', authored, server);
    return (
      JSON.stringify(v.authoredVersion) === JSON.stringify(authored) &&
      JSON.stringify(v.serverVersion) === JSON.stringify(server)
    );
  },
  duplicateIdentity: (policy: RetainPolicy) => {
    const first = policy([], retained(INTENT, 1), OK_STORE);
    const again = policy(
      first.queue,
      { ...retained(INTENT, 1), requestId: 'req-2' },
      OK_STORE,
    );
    return again.queue.length === 1;
  },
  clientClockLease: (policy: AccessPolicy) =>
    policy(
      access({
        lease: lease({ expires_at: at(HOUR) }),
        observation: { serverNow: NOW, monotonicElapsedMs: 2 * HOUR },
        deviceWallClock: at(-24 * HOUR),
      }),
    ) === 'LOCKED',
  checkpointAfterCommit: (policy: CheckpointPolicy) =>
    policy(page({ localCommitted: false })) === 'cursor-old' &&
    policy(page({ appliedCount: 5 })) === 'cursor-old',
};

const denied = (v: CursorVerdict) => v.outcome === 'DENIED';

describe('graph api-sync policy', () => {
  // ------------------------------------------------------------ US-57.1

  it('BP-OFFLINE-PRELOAD-AC-001: Unavailable and stale datasets are labelled, never complete', () => {
    // First-run offline: no descriptor was ever observed.
    expect(labelPreloadDataset(null)).toEqual({
      label: 'UNAVAILABLE',
      complete: false,
      reasons: [],
    });
    const cases: Array<[PreloadDatasetDescriptor, 'UNAVAILABLE' | 'STALE']> = [
      [preload({ observed: ['SCOPE_REVOKED'] }), 'STALE'],
      [preload({ observed: ['SCOPE_NARROWED'] }), 'STALE'],
      [preload({ morePages: true }), 'UNAVAILABLE'],
      [preload({ observed: ['CURSOR_GAP'] }), 'STALE'],
      [
        preload({
          lease: leaseSummary(lease({ expires_at: at(-1) }), NOW, null),
        }),
        'STALE',
      ],
      [preload({ truncated: ['students'] }), 'UNAVAILABLE'],
      [preload({ lease: leaseSummary(null, NOW, null) }), 'UNAVAILABLE'],
    ];
    for (const [descriptor, expected] of cases) {
      const label = labelPreloadDataset(descriptor);
      expect(label.label).toBe(expected);
      expect(label.complete).toBe(false);
      expect(descriptor.completeness).not.toBe('COMPLETE');
    }
    // Only a descriptor with no reason at all is CURRENT (the gate is not vacuous).
    const clean: PreloadDatasetDescriptor = {
      ...preload(),
      status: 'AVAILABLE',
      completeness: 'COMPLETE',
      reasons: [],
    };
    expect(labelPreloadDataset(clean)).toMatchObject({
      label: 'CURRENT',
      complete: true,
    });
    // Mutant: completeness read without the reasons mislabels a partial page.
    const partial = preload({ morePages: true });
    const ignoreReasons = (d: PreloadDatasetDescriptor) =>
      d.completeness !== 'NONE';
    expect(ignoreReasons(partial)).toBe(true);
    expect(labelPreloadDataset(partial).complete).toBe(false);
  });

  it('BP-BLUEPRINT-0303-R01-AC-001: An installable surface without an admitted journey queues nothing', () => {
    expect(evaluateQueueRequest(record(), 'pwa')).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'SURFACE_NOT_ADMITTED',
    });
    expect(evaluateQueueRequest(record(), 'native')).toMatchObject({
      outcome: 'RETAIN',
      saved: true,
      operationId: 'attendance_records.upsert',
    });
  });

  it('BP-BLUEPRINT-0303-R02-AC-001: An installable surface without an admitted journey queues nothing', () => {
    // The portal surface is online-only (FR-029): every catalogue operation is refused there.
    for (const op of SYNC_OPERATION_IDS) {
      expect(admitOfflineOperation(op, 'portal')).toEqual({
        admitted: false,
        reason: 'SURFACE_NOT_ADMITTED',
        missing: [],
      });
    }
    // A business mutation with no contract is refused even on native.
    expect(
      admitOfflineOperation('fees.payment.create', 'native'),
    ).toMatchObject({
      admitted: false,
      reason: 'NOT_IN_CATALOGUE',
    });
  });

  it('BP-BLUEPRINT-0303-R03-AC-001: An installable surface without an admitted journey queues nothing', () => {
    // The declared attendance intent may stay local; it never claims settlement.
    const verdict = evaluateQueueRequest(record(), 'native');
    expect(verdict.outcome).toBe('RETAIN');
    const view = intentView('QUEUED');
    expect(localSaveClaims(view)).toEqual({
      savedOnDevice: true,
      serverCommitted: false,
      providerDelivered: false,
      authenticatedRead: false,
    });
    // Mutant: a surface allowlist that admits the PWA would queue there.
    const widened = (surface: string) => ['native', 'pwa'].includes(surface);
    expect(widened('pwa')).toBe(true);
    expect(
      admitOfflineOperation('attendance_records.upsert', 'pwa').admitted,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0308-R01-AC-001: An incomplete descriptor blocks preload and queue activation', () => {
    const complete = SYNC_OPERATION_JOURNEYS['attendance_records.upsert'];
    for (const field of [
      'schema_version',
      'queue_bound',
      'revocation_policy',
      'reset_behaviour',
    ] as const) {
      const broken = { ...complete, [field]: null } as OfflineJourneyDescriptor;
      expect(evaluateDescriptorActivation(broken)).toEqual({
        activated: false,
        missing: [field],
      });
      expect(
        admitOfflineOperation('attendance_records.upsert', 'native', {
          journeys: {
            ...SYNC_OPERATION_JOURNEYS,
            'attendance_records.upsert': broken,
          },
        }),
      ).toMatchObject({
        admitted: false,
        reason: 'DESCRIPTOR_INCOMPLETE',
        missing: [field],
      });
    }
    expect(evaluateDescriptorActivation(undefined)).toMatchObject({
      activated: false,
    });
  });

  it('BP-BLUEPRINT-0308-R02-AC-001: An incomplete descriptor blocks preload and queue activation', () => {
    const descriptor = preload();
    const verdict = evaluateDescriptorActivation(
      SYNC_OPERATION_JOURNEYS['grades.upsert'],
      descriptor,
    );
    expect(verdict).toEqual({
      activated: true,
      freshness: {
        observedAt: NOW,
        expiresAt: descriptor.expires_at,
        status: descriptor.status,
      },
      deviceLossBoundary: API_SYNC_DEVICE_LOSS_RPO,
    });
    // A zero queue bound is not a bound.
    expect(
      evaluateDescriptorActivation({
        ...SYNC_OPERATION_JOURNEYS['grades.upsert'],
        queue_bound: 0,
      }),
    ).toEqual({ activated: false, missing: ['queue_bound'] });
  });

  it('BP-BLUEPRINT-0310-R01-AC-001: Profile switches never reveal a prior principal and key loss is declared', () => {
    const a = partition();
    expect(evaluatePartitionAccess(a, partition())).toEqual({
      reveal: true,
      action: 'OPEN',
    });
    for (const b of [
      partition({ principalId: 'user-2' }),
      partition({ tenantId: 'tenant-2' }),
      partition({ schoolId: SCHOOL_B }),
      partition({ datasetId: 'other' }),
      null,
    ]) {
      expect(evaluatePartitionAccess(a, b)).toEqual({
        reveal: false,
        action: 'LOCK',
      });
    }
    for (const event of [
      'logout',
      'tenant_switch',
      'school_switch',
      'profile_switch',
      'principal_switch',
    ] as const) {
      expect(onSessionBoundary(event).projections).toBe('LOCK_OR_PURGE');
    }
  });

  it('BP-BLUEPRINT-0310-R02-AC-001: Profile switches never reveal a prior principal and key loss is declared', () => {
    const disclosure = repairDisclosure({
      trigger: 'key_lost',
      unsyncedIntentCount: 3,
      storeOwner: partition(),
      activePartition: partition(),
      exportPermitted: true,
    });
    expect(disclosure).toMatchObject({
      rpo: API_SYNC_DEVICE_LOSS_RPO,
      unsyncedAtRisk: 3,
      recoversLostBytes: false,
      assertsCurrentRole: false,
      assertsCurrentBalance: false,
    });
    expect(disclosure.actions).not.toContain('EXPORT');
    expect(API_SYNC_DEVICE_LOSS_RPO.measuredSeconds).toBeNull();
  });

  it('BP-BLUEPRINT-0673-R01-AC-001: Revocation or lease expiry locks cached content immediately', () => {
    expect(evaluateCachedAccess(access()).access).toBe('OPEN');
    expect(evaluateCachedAccess(access({ revocationObserved: true }))).toEqual({
      access: 'LOCKED',
      reason: 'RELATIONSHIP_REVOKED',
    });
    expect(
      evaluateCachedAccess(access({ lease: lease({ revoked_at: at(-1) }) })),
    ).toEqual({ access: 'LOCKED', reason: 'REVOKED' });
    expect(
      evaluateCachedAccess(
        access({
          observation: { serverNow: NOW, monotonicElapsedMs: 9 * HOUR },
        }),
      ),
    ).toEqual({ access: 'LOCKED', reason: 'EXPIRED' });
    expect(evaluateCachedAccess(access({ lease: null }))).toEqual({
      access: 'LOCKED',
      reason: 'NO_LEASE',
    });
  });

  it('BP-BLUEPRINT-0673-R02-AC-001: Revocation or lease expiry locks cached content immediately', () => {
    // A restart loses monotonic continuity: re-observe, never trust the wall clock.
    expect(
      evaluateCachedAccess(
        access({
          observation: { serverNow: NOW, monotonicElapsedMs: null },
          deviceWallClock: at(-24 * HOUR),
        }),
      ),
    ).toEqual({ access: 'LOCKED', reason: 'REOBSERVE_REQUIRED' });
    expect(scenarios.clientClockLease(realAccess)).toBe(true);
    // Mutant 5: the client clock prolongs the lease and is detected.
    expect(scenarios.clientClockLease(clientClockLeaseMutant)).toBe(false);
    // Renewal is monotonic and refused for an expired lease.
    const expired = lease({ expires_at: at(-1) });
    expect(renewedExpiry(expired, NOW, 8)).toBeNull();
    const renewed = renewedExpiry(lease({ expires_at: at(20 * HOUR) }), NOW, 8);
    expect(renewed?.getTime()).toBe(at(20 * HOUR).getTime());
  });

  it('BP-BLUEPRINT-0674-AC-001: A service worker never caches signed private URLs or generic mutations', () => {
    const shell = [
      {
        url: '/index.html',
        method: 'GET',
        authenticated: false,
        kind: 'public_shell' as const,
      },
    ];
    expect(evaluateServiceWorkerPolicy(shell)).toEqual({
      pass: true,
      violations: [],
    });
    const bad = evaluateServiceWorkerPolicy([
      ...shell,
      {
        url: 'https://files.example/report.pdf?X-Amz-Signature=abc&X-Amz-Expires=60',
        method: 'GET',
        authenticated: false,
        kind: 'response',
      },
      {
        url: '/api/sync/intents',
        method: 'POST',
        authenticated: true,
        kind: 'mutation_queue',
      },
    ]);
    expect(bad.pass).toBe(false);
    expect(bad.violations.map((v) => v.rule).sort()).toEqual([
      'AUTHENTICATED_RESPONSE',
      'GENERIC_MUTATION',
      'SIGNED_PRIVATE_URL',
    ]);
    expect(onSessionBoundary('logout')).toEqual({
      projections: 'LOCK_OR_PURGE',
      event: 'logout',
    });
    expect(onSessionBoundary('tenant_switch').projections).toBe(
      'LOCK_OR_PURGE',
    );
  });

  it('BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: A retained encrypted report shows its as-of identity and expires', () => {
    const base = {
      reportIdentity: 'report-term-1',
      asOf: at(-2 * HOUR),
      expiresAt: at(4 * HOUR),
      revokedAt: null,
      observation: { serverNow: NOW, monotonicElapsedMs: HOUR },
    };
    const open = evaluateRetainedReport(base);
    expect(open).toMatchObject({
      access: 'OPEN',
      display: {
        reportIdentity: 'report-term-1',
        asOf: at(-2 * HOUR),
        label: 'AS_OF',
      },
      renewsReadAuthority: false,
      impliesCurrent: false,
    });
    expect(
      evaluateRetainedReport({
        ...base,
        observation: { serverNow: NOW, monotonicElapsedMs: 5 * HOUR },
      }).access,
    ).toBe('LOCKED');
    expect(evaluateRetainedReport({ ...base, revokedAt: at(-1) }).access).toBe(
      'PURGE',
    );
    // No defined expiry is deny-by-default, not "never expires".
    expect(evaluateRetainedReport({ ...base, expiresAt: null }).access).toBe(
      'LOCKED',
    );
  });

  it('BP-OFFLINE-JOURNEY-ADMISSION-AC-001: A new route or command without a descriptor cannot enable offline', () => {
    const journeys = { ...SYNC_OPERATION_JOURNEYS };
    delete (journeys as Partial<typeof journeys>)['attendance_records.delete'];
    expect(
      admitOfflineOperation('attendance_records.delete', 'native', {
        journeys,
      }),
    ).toMatchObject({ admitted: false, reason: 'DESCRIPTOR_MISSING' });
    expect(admitOfflineOperation('timetable.swap', 'native')).toMatchObject({
      admitted: false,
      reason: 'NOT_IN_CATALOGUE',
    });
    // Every catalogue operation has its own complete descriptor today.
    for (const op of SYNC_OPERATION_IDS) {
      expect(admitOfflineOperation(op, 'native').admitted).toBe(true);
    }
    // A native-only admitted operation may stay unsupported on the PWA.
    expect(admitOfflineOperation('grades.upsert', 'pwa').admitted).toBe(false);
  });

  // ------------------------------------------------------------ US-57.2

  it('BP-OFFLINE-INTENT-AC-001: One visible intent survives process death and duplicate gestures', () => {
    const first = retainIntent([], retained(INTENT, 1), OK_STORE);
    expect(first.outcome).toBe('RETAINED');
    // Double tap / replay after process death with a new transport request id.
    const again = retainIntent(
      first.queue,
      { ...retained(INTENT, 1), requestId: 'req-2' },
      OK_STORE,
    );
    expect(again).toEqual({ outcome: 'DUPLICATE', queue: first.queue });
    // Key failure and store failure refuse before anything is called saved.
    expect(
      retainIntent([], retained(INTENT, 1), {
        keyAvailable: false,
        writable: true,
      }),
    ).toMatchObject({
      outcome: 'REFUSED_BEFORE_SAVE',
      reason: 'KEY_FAILURE',
      queue: [],
    });
    expect(
      retainIntent([], retained(INTENT, 1), {
        keyAvailable: true,
        writable: false,
      }),
    ).toMatchObject({
      outcome: 'REFUSED_BEFORE_SAVE',
      reason: 'STORE_FAILURE',
    });
    // request_id is never part of identity.
    expect(
      evaluateQueueRequest(
        record('attendance_records.upsert', ATTENDANCE, { request_id: 'r-1' }),
        'native',
      ),
    ).toMatchObject({
      outcome: 'REFUSED',
      reason: 'TRANSPORT_IDENTITY',
    });
    // Mutant 4 (duplicate operation identity) is detected.
    expect(scenarios.duplicateIdentity(retainIntent)).toBe(true);
    expect(scenarios.duplicateIdentity(duplicateIdentityMutant)).toBe(false);
  });

  it('BP-BLUEPRINT-0018-R01-AC-001: An unreachable backend keeps the intent pending until foreground recovery', () => {
    const view = nextIntentState(intentView('QUEUED'), {
      kind: 'transport',
      failure: 'backend_unreachable',
    });
    expect(view).toMatchObject({
      state: 'PENDING',
      retained: true,
      availability: 'UNAVAILABLE',
      serverCommitClaimed: false,
    });
    expect(nextIntentState(view, { kind: 'restart' }).state).toBe('PENDING');
  });

  it('BP-BLUEPRINT-0018-R02-AC-001: An unreachable backend keeps the intent pending until foreground recovery', () => {
    expect(shouldReconcile('foreground_resume', false)).toBe(true);
    expect(shouldReconcile('background_task', false)).toBe(false);
    const pending = intentView('PENDING', { availability: 'UNAVAILABLE' });
    const sent = nextIntentState(pending, {
      kind: 'response',
      status: 'COMMITTED',
    });
    expect(sent).toMatchObject({
      state: 'COMMITTED',
      retained: false,
      serverCommitClaimed: true,
    });
    // No early commit: the pending view never claims it.
    expect(localSaveClaims(pending).serverCommitted).toBe(false);
  });

  it('BP-BLUEPRINT-0070-R01-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving', () => {
    expect(
      evaluateQueueRequest(
        { table: 'payments', entityId: RECORD, data: {} },
        'native',
      ),
    ).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'TABLE_ENVELOPE',
    });
    expect(
      evaluateQueueRequest(
        record('attendance_records.upsert', ATTENDANCE, {
          authorization: 'Bearer abc',
        }),
        'native',
      ),
    ).toMatchObject({ reason: 'CREDENTIAL', detail: ['$.authorization'] });
    expect(
      evaluateQueueRequest(
        record('attendance_records.upsert', ATTENDANCE, { sequence: -1 }),
        'native',
      ),
    ).toMatchObject({ reason: 'UNSUPPORTED_PAYLOAD' });
    expect(evaluateQueueRequest('not-an-object', 'native')).toMatchObject({
      reason: 'UNSUPPORTED_PAYLOAD',
    });
    expect(
      evaluateQueueRequest(
        record('attendance_records.upsert', ATTENDANCE, {
          tenant_id: 'tenant-2',
        }),
        'native',
      ),
    ).toMatchObject({ reason: 'UNSUPPORTED_FIELD', detail: ['tenant_id'] });
  });

  it('BP-BLUEPRINT-0070-R02-AC-001: Arbitrary table names, credentials and unsupported payloads are refused before saving', () => {
    const deps = [INTENT_2];
    const v = evaluateQueueRequest(
      record('attendance_records.upsert', ATTENDANCE, { dependencies: deps }),
      'native',
    );
    expect(v).toMatchObject({
      outcome: 'RETAIN',
      baseVersion: '2026-11-12T07:00:00.000Z',
      identity: { intent_id: INTENT, dependencies: deps },
    });
    // Restart: re-evaluating the persisted record yields the identical identity.
    const restarted = evaluateQueueRequest(
      JSON.parse(
        JSON.stringify(
          record('attendance_records.upsert', ATTENDANCE, {
            dependencies: deps,
          }),
        ),
      ),
      'native',
    );
    expect(
      v.outcome === 'RETAIN' &&
        restarted.outcome === 'RETAIN' &&
        sameIntent(v.identity, restarted.identity),
    ).toBe(true);
    // A tampered payload no longer matches its digest.
    expect(
      evaluateQueueRequest(
        { ...record(), payload: { ...ATTENDANCE, status: 'absent' } },
        'native',
      ),
    ).toMatchObject({ reason: 'DIGEST_MISMATCH' });
  });

  it('BP-BLUEPRINT-0185-R02-AC-001: A drafted grade conflicts with a changed server assignment and never publishes', () => {
    const authored = { marks_obtained: 7, assignment_version: 1 };
    const server = { marks_obtained: 5, assignment_version: 2 };
    const v = evaluateOperationConflict('grades.upsert', authored, server);
    expect(v).toMatchObject({
      resolution: 'explicit_resolution_required',
      status: 'CONFLICTED',
      authoredVersion: authored,
      serverVersion: server,
      publishes: false,
      erasesEvidence: false,
    });
  });

  it('BP-BLUEPRINT-0185-R03-AC-001: A drafted grade conflicts with a changed server assignment and never publishes', () => {
    const v = evaluateOperationConflict(
      'grades.upsert',
      { policy_version: 1 },
      { policy_version: 2 },
    );
    expect(v.publishes).toBe(false);
    expect(v.contract.retainsBothVersions).toBe(true);
    // Mutant 3 (discard-on-conflict) loses the authored draft and is detected.
    expect(scenarios.discardOnConflict(evaluateOperationConflict)).toBe(true);
    expect(scenarios.discardOnConflict(discardOnConflictMutant)).toBe(false);
  });

  it('BP-BLUEPRINT-0312-R01-AC-001: A generated command keeps identity across restart', () => {
    expect(
      evaluateQueueRequest(
        { table: 'grades', action: 'upsert', data: {} },
        'native',
      ),
    ).toMatchObject({
      reason: 'TABLE_ENVELOPE',
    });
    expect(
      evaluateQueueRequest(
        record('grades.upsert', { id: RECORD, access_token: 'x' }),
        'native',
      ),
    ).toMatchObject({
      reason: 'CREDENTIAL',
      detail: ['$.payload.access_token'],
    });
    const cmd = record('attendance_records.upsert', ATTENDANCE, {
      sequence: 7,
      dependencies: [INTENT_2],
    });
    const before = evaluateQueueRequest(cmd, 'native');
    const after = evaluateQueueRequest(
      JSON.parse(JSON.stringify(cmd)),
      'native',
    );
    if (before.outcome !== 'RETAIN' || after.outcome !== 'RETAIN')
      throw new Error('not retained');
    expect(after.identity).toEqual({
      intent_id: INTENT,
      idempotency_key: 'intent-api-sync-0001',
      semantic_digest: semanticDigest(
        'attendance_records.upsert',
        RECORD,
        ATTENDANCE,
      ),
      sequence: 7,
      dependencies: [INTENT_2],
    });
    expect(sameIntent(before.identity, after.identity)).toBe(true);
    // Any drift of sequence or dependencies is a different intent.
    expect(
      sameIntent(before.identity, { ...after.identity, sequence: 8 }),
    ).toBe(false);
    expect(
      sameIntent(before.identity, { ...after.identity, dependencies: [] }),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0318-R02-AC-001: A replayed local message yields one append or a visible rejection', () => {
    // Messaging has no admitted offline operation: a visible, typed rejection.
    expect(
      evaluateQueueRequest(record('messages.append'), 'native'),
    ).toMatchObject({
      outcome: 'REFUSED',
      reason: 'NOT_IN_CATALOGUE',
    });
    expect(statusForCode(ErrorCode.SYNC_ENVELOPE_REFUSED)).toBe(
      'UNSUPPORTED_VERSION',
    );
    // An admitted append replayed after restart is one intent.
    const q = retainIntent([], retained(INTENT, 1), OK_STORE).queue;
    expect(retainIntent(q, retained(INTENT, 1), OK_STORE).queue).toHaveLength(
      1,
    );
    const claims = localSaveClaims(intentView('QUEUED'));
    expect(claims.providerDelivered).toBe(false);
    expect(claims.authenticatedRead).toBe(false);
  });

  it('BP-BLUEPRINT-0407-R01-AC-001: A mixed batch gets a typed result per item and no credential in the payload', () => {
    const results = typedBatchResults([
      { intent_id: 'i-1', ok: true },
      {
        intent_id: 'i-2',
        ok: false,
        error: new DomainException(ErrorCode.SYNC_CONFLICT, 'c'),
      },
      {
        intent_id: 'i-3',
        ok: false,
        error: new DomainException(ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH, 'u'),
      },
      {
        intent_id: 'i-4',
        ok: false,
        error: new DomainException(ErrorCode.SYNC_OPERATION_NOT_LISTED, 'v'),
      },
      { intent_id: 'i-5', ok: false, error: new Error('socket hang up') },
    ]);
    expect(results.map((r) => [r.intent_id, r.status])).toEqual([
      ['i-1', 'COMMITTED'],
      ['i-2', 'CONFLICTED'],
      ['i-3', 'UNAUTHORIZED'],
      ['i-4', 'UNSUPPORTED_VERSION'],
      ['i-5', 'INDETERMINATE'],
    ]);
    for (const r of results) expect(API_SYNC_ITEM_STATUSES).toContain(r.status);
  });

  it('BP-BLUEPRINT-0407-R02-AC-001: A mixed batch gets a typed result per item and no credential in the payload', () => {
    expect(findCredentialPaths(ATTENDANCE)).toEqual([]);
    expect(
      findCredentialPaths({ notes: 'ok', provider: { api_key: 'k' } }),
    ).toEqual(['$.provider.api_key']);
    expect(
      findCredentialPaths({ remarks: 'Bearer eyJhbGciOi.payload.sig' }),
    ).toEqual(['$.remarks']);
    expect(findCredentialPaths({ list: [{ refresh_token: 'r' }] })).toEqual([
      '$.list[0].refresh_token',
    ]);
    // Results carry codes only, never messages that might name protected data.
    const [r] = typedBatchResults([
      {
        intent_id: 'i-1',
        ok: false,
        error: new DomainException(ErrorCode.SYNC_CONFLICT, 'student Jane'),
      },
    ]);
    expect(JSON.stringify(r)).not.toContain('Jane');
  });

  it('BP-BLUEPRINT-0483-R01-AC-001: A custody change after local save shows the retained intent or an explicit recovery', () => {
    const owner = partition();
    expect(evaluatePartitionAccess(owner, partition()).reveal).toBe(true);
    expect(
      evaluatePartitionAccess(owner, partition({ principalId: 'user-9' })),
    ).toEqual({
      reveal: false,
      action: 'LOCK',
    });
  });

  it('BP-BLUEPRINT-0483-R02-AC-001: A custody change after local save shows the retained intent or an explicit recovery', () => {
    const d = repairDisclosure({
      trigger: 'custody_change',
      unsyncedIntentCount: 2,
      storeOwner: partition(),
      activePartition: partition({ principalId: 'user-9' }),
      exportPermitted: true,
    });
    expect(d).toMatchObject({
      foreignPartition: 'LOCKED_UNTOUCHED',
      silentPurge: false,
      silentSend: false,
      actions: ['LOCK'],
    });
  });

  it('BP-BLUEPRINT-0483-R03-AC-001: A custody change after local save shows the retained intent or an explicit recovery', () => {
    // After restart the retained intent never claims server commitment.
    const restarted = nextIntentState(intentView('QUEUED'), {
      kind: 'restart',
    });
    expect(restarted.serverCommitClaimed).toBe(false);
    expect(localSaveClaims(restarted).serverCommitted).toBe(false);
    // Only an authenticated COMMITTED status may claim it.
    expect(
      nextIntentState(restarted, {
        kind: 'authenticated_status',
        status: 'COMMITTED',
      }).serverCommitClaimed,
    ).toBe(true);
  });

  it('BP-OFFLINE-STORAGE-ARCHITECTURE-AC-001: Structured stores survive restart and the service worker never serves private responses', () => {
    expect(
      evaluateOfflineStore({
        engine: 'drift_sqlite',
        surface: 'native',
        holds: 'intents',
      }),
    ).toEqual({
      admitted: true,
      survivesRestart: true,
    });
    expect(
      evaluateOfflineStore({
        engine: 'shared_preferences',
        surface: 'native',
        holds: 'intents',
      }).admitted,
    ).toBe(false);
    expect(
      evaluateOfflineStore({
        engine: 'local_storage',
        surface: 'pwa',
        holds: 'projections',
      }).admitted,
    ).toBe(false);
    // IndexedDB is structured but the profile admits no PWA journey.
    expect(
      evaluateOfflineStore({
        engine: 'indexeddb',
        surface: 'pwa',
        holds: 'intents',
      }),
    ).toEqual({
      admitted: false,
      survivesRestart: true,
    });
    expect(
      evaluateOfflineStore({
        engine: 'cache_storage',
        surface: 'pwa',
        holds: 'public_shell',
      }).admitted,
    ).toBe(true);
    expect(
      evaluateServiceWorkerPolicy([
        {
          url: '/api/students',
          method: 'GET',
          authenticated: true,
          kind: 'response',
        },
      ]).pass,
    ).toBe(false);
  });

  // ------------------------------------------------------------ US-57.3

  it('BP-OFFLINE-SEND-AC-001: Crash, lost response and authorization change never create a second effect', () => {
    let view = nextIntentState(intentView('QUEUED'), {
      kind: 'transport',
      failure: 'process_death_after_send',
    });
    expect(view.state).toBe('INDETERMINATE');
    // Distinct retry request ids and a later response do not resolve it.
    view = nextIntentState(view, { kind: 'response', status: 'COMMITTED' });
    expect(view).toMatchObject({
      state: 'INDETERMINATE',
      retained: true,
      serverCommitClaimed: false,
    });
    view = nextIntentState(view, { kind: 'restart' });
    expect(view.state).toBe('INDETERMINATE');
    // Retry with a new request id is the same intent, not a new one.
    const q = retainIntent([], retained(INTENT, 1), OK_STORE).queue;
    expect(
      retainIntent(
        q,
        { ...retained(INTENT, 1), requestId: 'retry-9' },
        OK_STORE,
      ).outcome,
    ).toBe('DUPLICATE');
    // An authorization change is typed before any effect.
    expect(changedAuthorityGate('ROLES')).toEqual({
      status: 'CHANGED_AUTHORITY',
      effectAllowed: false,
      reason: 'ROLES',
    });
    // Mutant 4 detected again on the send side.
    expect(scenarios.duplicateIdentity(duplicateIdentityMutant)).toBe(false);
  });

  it('BP-BLUEPRINT-0313-R01-AC-001: A changed role or roster yields a typed outcome before any effect', () => {
    for (const reason of [
      'SCHOOL',
      'ROLES',
      'PROFILE',
      'ROSTER_UNVERIFIABLE',
    ] as const) {
      const gate = changedAuthorityGate(reason);
      expect(gate.effectAllowed).toBe(false);
      expect(gate.status).toBe('CHANGED_AUTHORITY');
    }
    expect(changedAuthorityGate(null)).toEqual({
      status: null,
      effectAllowed: true,
    });
  });

  it('BP-BLUEPRINT-0313-R02-AC-001: A changed role or roster yields a typed outcome before any effect', () => {
    const committed = intentView('COMMITTED');
    const rejected = intentView('REJECTED');
    const indeterminate = intentView('INDETERMINATE');
    const changed = intentView('CHANGED_AUTHORITY');
    const actions = new Set(
      [committed, rejected, indeterminate, changed].map((v) => v.nextAction),
    );
    expect(actions.size).toBe(4);
    expect(changed).toMatchObject({
      retained: true,
      attention: true,
      nextAction: 'review_authority',
    });
  });

  it('BP-BLUEPRINT-0320-R01-AC-001: An uncertain effect stays indeterminate until authenticated status resolves it', () => {
    for (const failure of [
      'connection_lost',
      'malformed_proxy',
      'process_death_after_send',
      'timeout',
    ] as const) {
      let v = nextIntentState(intentView('QUEUED'), {
        kind: 'transport',
        failure,
      });
      expect(v.state).toBe('INDETERMINATE');
      v = nextIntentState(v, { kind: 'restart' });
      v = nextIntentState(v, { kind: 'transport', failure: 'connection_lost' });
      v = nextIntentState(v, { kind: 'retry_exhausted' });
      expect(v).toMatchObject({
        state: 'INDETERMINATE',
        retained: true,
        nextAction: 'check_status',
      });
      expect(
        nextIntentState(v, { kind: 'authenticated_status', status: 'REJECTED' })
          .state,
      ).toBe('REJECTED');
    }
  });

  it('BP-BLUEPRINT-0623-FRESH021-AC-001: A log authored under limits yields one intent and duplicate sync adds no work evidence', () => {
    const bound =
      SYNC_OPERATION_JOURNEYS['security_rounds.upsert'].queue_bound ?? 0;
    expect(bound).toBeGreaterThan(0);
    const full = Array.from({ length: bound }, (_, i) =>
      retained(
        `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`,
        i,
        [],
        `k-${i}`,
        'security_rounds.upsert',
      ),
    );
    expect(
      retainIntent(
        full,
        retained(INTENT, bound + 1, [], 'k-new', 'security_rounds.upsert'),
        OK_STORE,
      ),
    ).toMatchObject({
      outcome: 'REFUSED_BEFORE_SAVE',
      reason: 'QUEUE_FULL',
    });
    const one = retainIntent(
      [],
      retained(INTENT, 1, [], 'k-1', 'security_rounds.upsert'),
      OK_STORE,
    );
    expect(
      retainIntent(
        one.queue,
        retained(INTENT, 1, [], 'k-1', 'security_rounds.upsert'),
        OK_STORE,
      ).queue,
    ).toHaveLength(1);
    // Same intent id with other content is refused, never a second log.
    expect(
      retainIntent(
        one.queue,
        retained(INTENT, 2, [], 'k-1', 'security_rounds.upsert'),
        OK_STORE,
      ),
    ).toMatchObject({
      outcome: 'REFUSED_BEFORE_SAVE',
      reason: 'IDENTITY_REUSED',
    });
  });

  it('BP-OFFLINE-FOREGROUND-RECOVERY-AC-001: Foreground resume reconciles when background work is disabled', () => {
    expect(shouldReconcile('foreground_resume', false)).toBe(true);
    expect(shouldReconcile('app_start', false)).toBe(true);
    expect(shouldReconcile('background_task', false)).toBe(false);
    expect(shouldReconcile('background_task', true)).toBe(true);
    // Dependency order is kept on the foreground pass.
    const q = [retained(INTENT_2, 2, [INTENT]), retained(INTENT, 1)];
    expect(dispatchOrder(q)).toEqual({
      order: [INTENT, INTENT_2],
      blocked: [],
    });
  });

  // ------------------------------------------------------------ US-57.4

  it('BP-OFFLINE-PULL-AC-001: Tombstone, order, crash, tamper, gap and revocation cannot skip or cross partitions', () => {
    expect(nextDurableCursor(page())).toEqual({
      action: 'ADVANCE',
      cursor: 'cursor-new',
    });
    expect(nextDurableCursor(page({ localCommitted: false }))).toEqual({
      action: 'KEEP',
      cursor: 'cursor-old',
    });
    expect(nextDurableCursor(page({ partial: true }))).toEqual({
      action: 'KEEP',
      cursor: 'cursor-old',
    });
    expect(nextDurableCursor(page({ retentionGap: true }))).toEqual({
      action: 'FULL_RESYNC',
      cursor: null,
    });
    expect(
      nextDurableCursor(
        page({ activeBinding: binding({ tenant: 'tenant-2' }) }),
      ).action,
    ).toBe('FENCE_AND_BOOTSTRAP');
    // Mutants 1 and 2 plus always-advance are detected by the same scenarios.
    expect(scenarios.checkpointAfterCommit(realCheckpoint)).toBe(true);
    expect(scenarios.checkpointAfterCommit(alwaysAdvanceMutant)).toBe(false);
    expect(scenarios.timestampCursor(evaluateCursorBinding)).toBe(true);
    expect(scenarios.timestampCursor(timestampCursorMutant)).toBe(false);
    expect(scenarios.missingPartition(evaluateCursorBinding)).toBe(true);
    expect(scenarios.missingPartition(missingPartitionMutant)).toBe(false);
  });

  it('BP-BLUEPRINT-0069-R01-AC-001: A principal or school switch mid-pull fences the old partition', () => {
    for (const active of [
      binding({ principal: 'user-2' }),
      binding({ school: `school:${SCHOOL_B}` }),
    ]) {
      const v = nextDurableCursor(page({ activeBinding: active }));
      expect(v).toEqual({
        action: 'FENCE_AND_BOOTSTRAP',
        cursor: null,
        fenced: binding(),
      });
    }
    // Replaying the old cursor under the new school is denied.
    expect(
      denied(
        evaluateCursorBinding({
          minted: binding(),
          expected: binding({ school: `school:${SCHOOL_B}` }),
          issuedAtMs: NOW.getTime(),
          serverNowMs: NOW.getTime(),
        }),
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0311-R01-AC-001: A crash mid-tombstone page keeps the old cursor', () => {
    expect(
      nextDurableCursor(page({ appliedCount: 4, localCommitted: false })),
    ).toEqual({
      action: 'KEEP',
      cursor: 'cursor-old',
    });
    // Equal timestamps: the checkpoint is rewound so late commits re-deliver.
    const now = NOW.getTime();
    expect(new Date(nextPullCheckpoint(now)).getTime()).toBeLessThan(now);
    // Duplicate copies of a tombstone apply once; a foreign tombstone never applies.
    const { applied, rejected } = admitPulledRows(
      [
        { id: 'r1', tenant: 'tenant-1', school: SCHOOL_A, tombstone: true },
        { id: 'r1', tenant: 'tenant-1', school: SCHOOL_A, tombstone: true },
        { id: 'r2', tenant: 'tenant-1', school: SCHOOL_B, tombstone: true },
      ],
      binding(),
    );
    expect(applied.map((r) => r.id)).toEqual(['r1']);
    expect(rejected.map((r) => r.id)).toEqual(['r2']);
  });

  it('BP-BLUEPRINT-0322-R02-AC-001: A cached timetable shows its observation time and locks on revocation', () => {
    const observedAt = at(-3 * HOUR);
    const open = evaluateCachedProjection({
      ...access(),
      observedAt,
      cursorGap: false,
    });
    expect(open).toMatchObject({
      observedAtShown: observedAt,
      access: { access: 'OPEN' },
      claimsInstantRemoteRevocation: false,
      resync: null,
    });
    expect(
      evaluateCachedProjection({
        ...access({ revocationObserved: true }),
        observedAt,
        cursorGap: false,
      }).access,
    ).toEqual({ access: 'LOCKED', reason: 'RELATIONSHIP_REVOKED' });
    expect(
      evaluateCachedProjection({ ...access(), observedAt, cursorGap: true })
        .resync,
    ).toBe('FULL');
  });

  it("BP-BLUEPRINT-0406-AC-001: Another school's cursor is denied and a gap demands a bounded full resync", () => {
    expect(
      evaluateCursorBinding({
        minted: binding({ school: `school:${SCHOOL_B}` }),
        expected: binding(),
        issuedAtMs: NOW.getTime(),
        serverNowMs: NOW.getTime(),
      }),
    ).toEqual({
      outcome: 'DENIED',
      code: ErrorCode.SYNC_CURSOR_PARTITION,
      denial: 'PARTITION',
      mismatched: ['school'],
      resync: 'FULL',
    });
    expect(
      evaluateCursorBinding({
        minted: binding(),
        expected: binding(),
        issuedAtMs: NOW.getTime() - SYNC_PULL_CURSOR_MAX_AGE_MS - 1,
        serverNowMs: NOW.getTime(),
      }),
    ).toMatchObject({
      outcome: 'DENIED',
      denial: 'RESYNC_REQUIRED',
      resync: 'FULL',
    });
    expect(
      evaluateCursorBinding({
        minted: binding(),
        expected: binding(),
        issuedAtMs: NOW.getTime() - SYNC_PULL_CURSOR_MAX_AGE_MS + 1,
        serverNowMs: NOW.getTime(),
      }),
    ).toEqual({ outcome: 'RESUME' });
  });

  it('BP-BLUEPRINT-0484-R01-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit', () => {
    expect(
      evaluateQueueRequest(
        { table: 'students', action: 'delete', entityId: RECORD },
        'native',
      ).saved,
    ).toBe(false);
    const foreign = evaluateCursorBinding({
      minted: binding({ tenant: 'tenant-2' }),
      expected: binding(),
      issuedAtMs: NOW.getTime(),
      serverNowMs: NOW.getTime(),
    });
    expect(foreign).toMatchObject({
      outcome: 'DENIED',
      mismatched: ['tenant'],
    });
  });

  it('BP-BLUEPRINT-0484-R02-AC-001: Generic table mutation and foreign cursor are denied and the loss RPO stays explicit', () => {
    const d = repairDisclosure({
      trigger: 'device_lost',
      unsyncedIntentCount: 4,
      storeOwner: partition(),
      activePartition: partition(),
      exportPermitted: true,
    });
    expect(d).toMatchObject({
      rpo: API_SYNC_DEVICE_LOSS_RPO,
      unsyncedAtRisk: 4,
      recoversLostBytes: false,
      actions: ['LOCK'],
    });
    expect(scenarios.missingPartition(missingPartitionMutant)).toBe(false);
  });

  // ------------------------------------------------------------ US-57.5

  it('BP-OFFLINE-CONFLICT-AC-001: No generic win erases evidence and resolution is versioned', () => {
    for (const rule of GENERIC_CONFLICT_RULES) {
      expect(evaluateConflictRule(rule)).toEqual({
        admitted: false,
        reason: 'GENERIC_RULE_REFUSED',
      });
    }
    const both = { authored: { s: 'present' }, server: { s: 'excused' } };
    expect(
      evaluateResolution({
        appended: 0,
        submittedVersion: 1,
        resolverAuthorityCurrent: true,
        ...both,
      }),
    ).toEqual({
      outcome: 'RESOLVED',
      nextVersion: 2,
      retained: both,
    });
    // Concurrent resolver submitting the same version after the first won.
    expect(
      evaluateResolution({
        appended: 1,
        submittedVersion: 1,
        resolverAuthorityCurrent: true,
        ...both,
      }),
    ).toMatchObject({
      outcome: 'REFUSED',
      reason: 'STALE_RESOLUTION_VERSION',
      expectedVersion: 2,
    });
    expect(
      evaluateResolution({
        appended: 0,
        submittedVersion: 1,
        resolverAuthorityCurrent: false,
        ...both,
      }),
    ).toMatchObject({
      reason: 'STALE_RESOLVER_AUTHORITY',
    });
    // A correction appends a new version and still retains both.
    expect(
      evaluateResolution({
        appended: 1,
        submittedVersion: 2,
        resolverAuthorityCurrent: true,
        ...both,
      }),
    ).toMatchObject({
      outcome: 'RESOLVED',
      nextVersion: 3,
      retained: both,
    });
    expect(scenarios.discardOnConflict(discardOnConflictMutant)).toBe(false);
  });

  it('BP-BLUEPRINT-0315-R01-AC-001: Noncommutative edits on two devices keep both intents', () => {
    for (const op of SYNC_OPERATION_IDS) {
      const v = evaluateTwoDeviceEdits(op, { device: 'a' }, { device: 'b' });
      expect(v).toEqual({
        kept: [{ device: 'a' }, { device: 'b' }],
        conflict: true,
        merged: false,
      });
    }
    // A "last write wins" mutant keeps one and is detected.
    const lww = <T>(_: SyncOperationId, _a: T, b: T) => ({
      kept: [b],
      conflict: false,
      merged: true,
    });
    expect(lww('grades.upsert', 1, 2).kept).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0408-R01-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly', () => {
    expect(
      evaluateRosterReplay({
        changedAuthority: 'ROSTER_UNVERIFIABLE',
        capturedSchemaVersion: 1,
        currentSchemaVersion: 1,
        dependenciesCommitted: true,
      }),
    ).toEqual({
      status: 'CHANGED_AUTHORITY',
      preserved: true,
      effectAllowed: false,
    });
    expect(
      evaluateRosterReplay({
        changedAuthority: null,
        capturedSchemaVersion: 1,
        currentSchemaVersion: 2,
        dependenciesCommitted: true,
      }),
    ).toEqual({
      status: 'UNSUPPORTED_VERSION',
      preserved: true,
      effectAllowed: false,
    });
  });

  it('BP-BLUEPRINT-0408-R02-AC-001: A roster intent replayed after revocation, migration and reordering conflicts explicitly', () => {
    expect(
      evaluateRosterReplay({
        changedAuthority: null,
        capturedSchemaVersion: 1,
        currentSchemaVersion: 1,
        dependenciesCommitted: false,
      }),
    ).toEqual({ status: 'PENDING', preserved: true, effectAllowed: false });
    // Reordered dependencies: the dependent waits behind its unacknowledged parent.
    const q = [retained(INTENT_2, 1, [INTENT]), retained(INTENT, 2)];
    expect(dispatchOrder(q).order).toEqual([INTENT, INTENT_2]);
    expect(dispatchOrder([retained(INTENT_2, 1, [INTENT])])).toEqual({
      order: [],
      blocked: [INTENT_2],
    });
  });

  it('BP-OFFLINE-APPROVAL-DRAFT-AC-001: An offline approval proposal never auto-commits on reconnect', () => {
    expect(
      evaluateOfflineApproval({
        operationId: 'leave.approve',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }),
    ).toEqual({
      outcome: 'DRAFT_ONLY',
      autoCommit: false,
      reason: 'NO_ADMITTED_APPROVAL_OPERATION',
    });
    expect(
      evaluateOfflineApproval({
        operationId: 'grades.upsert',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }).reason,
    ).toBe('POLICY_CHANGED');
    expect(
      evaluateOfflineApproval({
        operationId: 'grades.upsert',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 1,
      }),
    ).toMatchObject({
      autoCommit: false,
      reason: 'FRESH_REVIEW_REQUIRED',
    });
    expect(SYNC_OPERATION_IDS.some((id) => /approv/i.test(id))).toBe(false);
  });

  // ------------------------------------------------------------ US-57.6

  it('BP-OFFLINE-REPAIR-AC-001: Corruption, key loss and custody changes disclose the RPO and purge nothing foreign', () => {
    for (const trigger of [
      'corruption',
      'migration_failure',
      'key_lost',
      'unsynced_intent',
      'logout',
      'custody_change',
    ] as const) {
      const foreign = repairDisclosure({
        trigger,
        unsyncedIntentCount: 1,
        storeOwner: partition({ principalId: 'user-2' }),
        activePartition: partition(),
        exportPermitted: true,
      });
      expect(foreign).toMatchObject({
        rpo: API_SYNC_DEVICE_LOSS_RPO,
        warning: 'UNSYNCED_DATA_LOSS',
        foreignPartition: 'LOCKED_UNTOUCHED',
        silentPurge: false,
        silentSend: false,
        actions: ['LOCK'],
      });
    }
    const own = repairDisclosure({
      trigger: 'corruption',
      unsyncedIntentCount: 0,
      storeOwner: partition(),
      activePartition: partition(),
      exportPermitted: true,
    });
    expect(own.actions).toEqual(['LOCK', 'QUARANTINE', 'REPAIR', 'EXPORT']);
    expect(own.warning).toBeNull();
  });

  it('BP-BLUEPRINT-0314-R01-AC-001: 409, 401, timeout and exhausted retries keep the intent visible', () => {
    const conflict = nextIntentState(intentView('QUEUED'), {
      kind: 'response',
      status: 'CONFLICTED',
    });
    const unauth = nextIntentState(intentView('QUEUED'), {
      kind: 'response',
      status: 'UNAUTHORIZED',
    });
    const timeout = nextIntentState(intentView('QUEUED'), {
      kind: 'transport',
      failure: 'timeout',
    });
    const exhausted = nextIntentState(intentView('PENDING'), {
      kind: 'retry_exhausted',
    });
    const views: IntentView[] = [conflict, unauth, timeout, exhausted];
    for (const v of views) {
      expect(v.retained).toBe(true);
      expect(v.attention).toBe(true);
      expect(v.nextAction).not.toBe('none');
    }
    expect([
      conflict.nextAction,
      unauth.nextAction,
      timeout.nextAction,
    ]).toEqual(['review_conflict', 'reauthenticate', 'check_status']);
    expect(statusForCode(ErrorCode.SYNC_CONFLICT)).toBe('CONFLICTED');
  });

  it('BP-BLUEPRINT-0623-FRESH021-AC-003: A lost device or corrupted key states the RPO and a repair path', () => {
    const lost = repairDisclosure({
      trigger: 'device_lost',
      unsyncedIntentCount: 5,
      storeOwner: partition(),
      activePartition: null,
      exportPermitted: true,
    });
    // A new install has no active partition: the old one is never exposed.
    expect(lost).toMatchObject({
      unsyncedAtRisk: 5,
      recoversLostBytes: false,
      foreignPartition: 'LOCKED_UNTOUCHED',
    });
    const key = repairDisclosure({
      trigger: 'key_lost',
      unsyncedIntentCount: 1,
      storeOwner: partition(),
      activePartition: partition(),
      exportPermitted: true,
    });
    expect(key.actions).toEqual(['LOCK', 'QUARANTINE', 'REPAIR']);
    expect(key.rpo.basis).toBe('UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT');
  });

  it('BP-OFFLINE-STATUS-UX-AC-001: Reachable Wi-Fi with an unreachable server is never "synchronized"', () => {
    const empty = {
      queued: 0,
      pending: 0,
      indeterminate: 0,
      conflicted: 0,
      attention: 0,
    };
    expect(
      deriveSyncStatus({
        networkInterfaceUp: true,
        backendReachable: false,
        ...empty,
      }),
    ).toEqual({
      label: 'UNAVAILABLE',
      allChangesSynced: false,
    });
    expect(
      deriveSyncStatus({
        networkInterfaceUp: true,
        backendReachable: true,
        ...empty,
        conflicted: 1,
      }),
    ).toEqual({
      label: 'ATTENTION',
      allChangesSynced: false,
    });
    expect(
      deriveSyncStatus({
        networkInterfaceUp: true,
        backendReachable: true,
        ...empty,
      }),
    ).toEqual({
      label: 'SYNCHRONIZED',
      allChangesSynced: true,
    });
    const warning = destructiveResetWarning(2);
    expect(warning).toMatchObject({ required: true, role: 'alertdialog' });
    expect(warning.message).toMatch(/2 change\(s\).*will be lost/);
    expect(destructiveResetWarning(0).required).toBe(false);
  });

  // ------------------------------------------------------------ US-57.7

  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001: Installability and caching expose no unproven transports', () => {
    for (const t of UNPROVEN_TRANSPORTS) {
      expect(requestTransport(t)).toEqual({ exposed: false, promised: false });
    }
    expect(
      findUnprovenTransportClaims(
        'Share records peer-to-peer with nearby teachers',
      ),
    ).toEqual(['peer_to_peer_sync']);
    expect(
      findUnprovenTransportClaims('We predictively cache private reports'),
    ).toEqual(['predictive_private_caching']);
    expect(
      findUnprovenTransportClaims('Guaranteed delivery in the background'),
    ).toEqual(['guaranteed_background_delivery']);
    expect(
      findUnprovenTransportClaims('We can recover your lost device data'),
    ).toEqual(['lost_byte_recovery']);
    expect(
      findUnprovenTransportClaims(
        'Saved on this device. Will send when the server is reachable.',
      ),
    ).toEqual([]);
  });

  it('BP-OFFLINE-VERIFICATION-AC-001: Real mutants and two-device cases prove the offline boundaries', () => {
    const kill = (real: boolean, mutant: boolean) =>
      real && !mutant ? 'KILLED' : 'SURVIVED';
    const mutants = {
      timestamp_cursor: kill(
        scenarios.timestampCursor(evaluateCursorBinding),
        scenarios.timestampCursor(timestampCursorMutant),
      ),
      missing_partition: kill(
        scenarios.missingPartition(evaluateCursorBinding),
        scenarios.missingPartition(missingPartitionMutant),
      ),
      discard_on_conflict: kill(
        scenarios.discardOnConflict(evaluateOperationConflict),
        scenarios.discardOnConflict(discardOnConflictMutant),
      ),
      duplicate_operation_identity: kill(
        scenarios.duplicateIdentity(retainIntent),
        scenarios.duplicateIdentity(duplicateIdentityMutant),
      ),
      client_clock_lease: kill(
        scenarios.clientClockLease(realAccess),
        scenarios.clientClockLease(clientClockLeaseMutant),
      ),
    } as const;
    for (const m of OFFLINE_REQUIRED_MUTANTS) expect(mutants[m]).toBe('KILLED');

    const allDims = Object.fromEntries(
      OFFLINE_EVIDENCE_DIMENSIONS.map((d) => [d, 'PASS' as const]),
    );
    const controlled = {
      two_device: 'PASS' as const,
      process_kill: 'PASS' as const,
    };
    expect(
      evaluateEvidenceMatrix({ dimensions: allDims, mutants, controlled }),
    ).toEqual({
      complete: true,
      missing: [],
      failed: [],
      survived: [],
    });
    // A missing dimension cannot be replaced by a generic two-device PASS.
    const { clock_skew: _drop, ...withoutSkew } = allDims;
    const generic = evaluateEvidenceMatrix({
      dimensions: { ...withoutSkew, generic_two_device: 'PASS' },
      mutants,
      controlled,
    });
    expect(generic).toMatchObject({ complete: false, missing: ['clock_skew'] });
    // A surviving mutant fails the matrix.
    expect(
      evaluateEvidenceMatrix({
        dimensions: allDims,
        mutants: { ...mutants, discard_on_conflict: 'SURVIVED' },
        controlled,
      }),
    ).toMatchObject({ complete: false, survived: ['discard_on_conflict'] });
    // A missing controlled process-kill case fails it too.
    expect(
      evaluateEvidenceMatrix({
        dimensions: allDims,
        mutants,
        controlled: { two_device: 'PASS' },
      }).missing,
    ).toEqual(['process_kill']);
    // The binding covers every partition column.
    expect([...PULL_BINDING_FIELDS]).toEqual([
      'principal',
      'tenant',
      'school',
      'dataset',
      'schemaVersion',
    ]);
    expect(SYNC_OFFLINE_RELEASE_PROFILE.profile_id).toBe(
      'native-offline-operations',
    );
  });
});
