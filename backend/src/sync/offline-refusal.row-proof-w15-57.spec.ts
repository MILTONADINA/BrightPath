import { HttpException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as policy from '../common/graph-api-sync-policy-helper';
import { assertOfflinePreloadBundleListed } from '../offline/offline-preload-profile-gate.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncOperationService } from './sync-operation.service';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import { SYNC_PULL_CURSOR_MAX_AGE_MS } from './sync-pull-cursor.service';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  type SyncOfflineProfile,
} from './sync-offline-profile';
import { validateOperation } from './sync-operation-validate.helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const TENANT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: 'class-1',
  date: '2026-11-12',
  status: 'submitted',
};
const NOT_LISTED: SyncOfflineProfile = {
  ...SYNC_OFFLINE_RELEASE_PROFILE,
  operations: [],
};
const NO_DATASETS: SyncOfflineProfile = {
  ...SYNC_OFFLINE_RELEASE_PROFILE,
  datasets: [],
};

const queued = (operationId = 'attendance_records.upsert') => ({
  operation_id: operationId,
  intent_id: INTENT_ID,
  idempotency_key: 'intent-fr029-0001',
  semantic_digest: semanticDigest(operationId, RECORD_ID, PAYLOAD),
  sequence: 1,
  dependencies: [],
  record_id: RECORD_ID,
  payload: PAYLOAD,
});

function codeOf(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as DomainException).code;
  }
  throw new Error('expected a refusal');
}

/** The registered code of an HttpException body (journey refusals). */
function responseCodeOf(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return ((error as HttpException).getResponse() as { code?: unknown }).code;
  }
  throw new Error('expected a refusal');
}

const NATIVE_RECORD = queued();
const ATTENDANCE_JOURNEY = SYNC_OPERATION_JOURNEYS['attendance_records.upsert'];

/**
 * Feature 57 FR-029: the portal is online-only in FIRST_SCHOOL_PORTAL_V1. The
 * generic portal offline queue/replay and the stale service worker are removed
 * at the source, every BP-OFFLINE-* behaviour stays disabled on the portal
 * surface, and the server refuses an operation the release profile does not
 * list before it reads or writes anything.
 *
 * The row's other halves are proven where they run: the start-up purge of
 * the legacy queue, every worker and every cache in
 * apps/portal/src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts,
 * and the signed-profile refusal through the real ADR-007 gate in
 * offline-signed-profile-refusal.row-proof-57.spec.ts. Each assertion below
 * was mutation-checked against the policy, validation and service code it
 * names (docs/evidence/rowclose-57-offline-portal-20261128.md).
 */
describe('feature 57 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts) the portal is online-only', () => {
  it('BP-OFFLINE-APPROVAL-DRAFT-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): an offline approval is never admitted on the portal and only ever a draft', () => {
    expect(policy.admitOfflineOperation('approvals.approve', 'portal')).toEqual(
      {
        admitted: false,
        reason: 'SURFACE_NOT_ADMITTED',
        missing: [],
      },
    );
    expect(
      policy.evaluateOfflineApproval({
        operationId: 'approvals.approve',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }),
    ).toEqual({
      outcome: 'DRAFT_ONLY',
      autoCommit: false,
      reason: 'NO_ADMITTED_APPROVAL_OPERATION',
    });
    // Even a catalogued operation drafted offline never auto-commits: a policy
    // change since the draft is named, and an unchanged one still needs review.
    expect([
      policy.evaluateOfflineApproval({
        operationId: 'attendance_records.upsert',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 2,
      }),
      policy.evaluateOfflineApproval({
        operationId: 'attendance_records.upsert',
        policyVersionAtDraft: 2,
        currentPolicyVersion: 2,
      }),
    ]).toEqual([
      { outcome: 'DRAFT_ONLY', autoCommit: false, reason: 'POLICY_CHANGED' },
      {
        outcome: 'DRAFT_ONLY',
        autoCommit: false,
        reason: 'FRESH_REVIEW_REQUIRED',
      },
    ]);
  });

  it('BP-OFFLINE-CONFLICT-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a portal conflict never queues, and the unlisted operation is refused before any read', async () => {
    expect(policy.evaluateQueueRequest(queued(), 'portal')).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'SURFACE_NOT_ADMITTED',
    });
    expect(policy.evaluateConflictRule('server_wins')).toEqual({
      admitted: false,
      reason: 'GENERIC_RULE_REFUSED',
    });
    const calls: string[] = [];
    const prisma = new Proxy(
      {},
      {
        get: (_target, property) => {
          calls.push(String(property));
          return () => Promise.reject(new Error('Prisma must not be reached'));
        },
      },
    );
    const service = new SyncOperationService(
      {} as never,
      {} as never,
      {} as never,
      prisma as never,
    );
    const refusal = await service
      .submit(
        queued() as never as SyncOperationRecordDto,
        USER,
        TENANT,
        ['teacher'],
        NOT_LISTED,
      )
      .catch((error: unknown) => error);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.SYNC_OPERATION_NOT_LISTED,
    );
    expect(calls).toEqual([]);
  });

  it('BP-OFFLINE-DOCUMENT-CUSTODY-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): the legacy preload bundle is unlisted and a retained report never renews authority', () => {
    expect(() => assertOfflinePreloadBundleListed()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(SYNC_OFFLINE_RELEASE_PROFILE.datasets).not.toContain(
      'legacy_offline_preload_bundle',
    );
    const asOf = new Date('2026-11-20T08:00:00Z');
    const base = {
      reportIdentity: 'report-1',
      asOf,
      expiresAt: new Date('2026-11-20T10:00:00Z'),
      revokedAt: null,
    };
    expect(
      policy.evaluateRetainedReport({
        ...base,
        observation: { serverNow: asOf, monotonicElapsedMs: 1000 },
      }),
    ).toMatchObject({
      access: 'OPEN',
      renewsReadAuthority: false,
      impliesCurrent: false,
    });
    expect(
      policy.evaluateRetainedReport({
        ...base,
        observation: { serverNow: asOf, monotonicElapsedMs: 3 * 3600 * 1000 },
      }).access,
    ).toBe('LOCKED');
    expect(
      policy.evaluateRetainedReport({
        ...base,
        revokedAt: asOf,
        observation: { serverNow: asOf, monotonicElapsedMs: 1000 },
      }).access,
    ).toBe('PURGE');
  });

  it('BP-OFFLINE-FOREGROUND-RECOVERY-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a foreground resume of a now-unlisted intent is refused, not replayed', () => {
    expect(policy.shouldReconcile('foreground_resume', false)).toBe(true);
    expect(policy.shouldReconcile('background_task', false)).toBe(false);
    expect(
      policy.evaluateQueueRequest(queued('grades.upsert'), 'portal'),
    ).toMatchObject({ outcome: 'REFUSED', reason: 'SURFACE_NOT_ADMITTED' });
    const shrunk: SyncOfflineProfile = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: SYNC_OFFLINE_RELEASE_PROFILE.operations.filter(
        (operation) => operation !== 'grades.upsert',
      ),
    };
    expect(
      codeOf(() =>
        validateOperation(
          queued('grades.upsert') as never,
          shrunk,
          SYNC_OPERATION_JOURNEYS,
        ),
      ),
    ).toBe(ErrorCode.SYNC_OPERATION_NOT_LISTED);
    // A resumed intent whose journey descriptor was withdrawn is refused too,
    // although the profile still lists the operation.
    expect(
      responseCodeOf(() =>
        validateOperation(
          NATIVE_RECORD as never,
          SYNC_OFFLINE_RELEASE_PROFILE,
          {},
        ),
      ),
    ).toBe('OFFLINE.JOURNEY_NOT_ADMITTED');
  });

  it('BP-OFFLINE-INTENT-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a portal intent is never saved and a generic table envelope is refused', () => {
    expect(policy.evaluateQueueRequest(queued(), 'portal')).toMatchObject({
      outcome: 'REFUSED',
      saved: false,
      reason: 'SURFACE_NOT_ADMITTED',
    });
    expect(
      policy.evaluateQueueRequest(
        { table: 'grades', action: 'upsert', data: {} },
        'portal',
      ),
    ).toMatchObject({ outcome: 'REFUSED', reason: 'TABLE_ENVELOPE' });
    expect(policy.OFFLINE_ADMITTED_SURFACES).toEqual(['native']);
    // Only a generated record is retained, and only on the native surface: a
    // credential, a transport request_id, a self-dependency or a digest that
    // does not match the payload is refused before any "saved" claim.
    const tamperedDigest = { ...NATIVE_RECORD, semantic_digest: 'sem.v0:x' };
    expect(
      [
        policy.evaluateQueueRequest(
          { ...NATIVE_RECORD, payload: { ...PAYLOAD, access_token: 'x' } },
          'portal',
        ),
        policy.evaluateQueueRequest(
          { ...NATIVE_RECORD, request_id: 'r-1' },
          'portal',
        ),
        policy.evaluateQueueRequest(
          { ...NATIVE_RECORD, dependencies: [INTENT_ID] },
          'native',
        ),
        policy.evaluateQueueRequest(tamperedDigest, 'native'),
        policy.evaluateQueueRequest(NATIVE_RECORD, 'native'),
      ].map((verdict) => [
        verdict.outcome,
        verdict.saved,
        'reason' in verdict ? verdict.reason : undefined,
      ]),
    ).toEqual([
      ['REFUSED', false, 'CREDENTIAL'],
      ['REFUSED', false, 'TRANSPORT_IDENTITY'],
      ['REFUSED', false, 'SELF_DEPENDENCY'],
      ['REFUSED', false, 'DIGEST_MISMATCH'],
      ['RETAIN', true, undefined],
    ]);
    // The server refuses the same tampered digest before any write.
    expect(
      codeOf(() =>
        validateOperation(
          tamperedDigest as never,
          SYNC_OFFLINE_RELEASE_PROFILE,
          SYNC_OPERATION_JOURNEYS,
        ),
      ),
    ).toBe(ErrorCode.SYNC_OPERATION_DIGEST_MISMATCH);
  });

  it('BP-OFFLINE-JOURNEY-ADMISSION-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): only the native surface is admitted and an unlisted operation enables nothing', () => {
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'portal'),
    ).toMatchObject({ admitted: false, reason: 'SURFACE_NOT_ADMITTED' });
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'native', {
        profile: NOT_LISTED,
      }),
    ).toMatchObject({ admitted: false, reason: 'NOT_LISTED' });
    expect(() =>
      validateOperation(
        queued() as never,
        SYNC_OFFLINE_RELEASE_PROFILE,
        SYNC_OPERATION_JOURNEYS,
      ),
    ).not.toThrow();
    // Even on the native surface: an uncatalogued operation, a listed one
    // without a journey descriptor, and one whose descriptor is incomplete
    // enable nothing; only the complete descriptor admits.
    expect(
      [
        policy.admitOfflineOperation('approvals.approve', 'native'),
        policy.admitOfflineOperation('attendance_records.upsert', 'native', {
          journeys: {},
        }),
        policy.admitOfflineOperation('attendance_records.upsert', 'native', {
          journeys: {
            'attendance_records.upsert': {
              ...ATTENDANCE_JOURNEY,
              queue_bound: null,
            },
          },
        }),
        policy.admitOfflineOperation('attendance_records.upsert', 'native'),
      ].map((verdict) =>
        verdict.admitted ? 'ADMITTED' : `${verdict.reason}:${verdict.missing}`,
      ),
    ).toEqual([
      'NOT_IN_CATALOGUE:',
      'DESCRIPTOR_MISSING:schema_version,queue_bound,revocation_policy,reset_behaviour',
      'DESCRIPTOR_INCOMPLETE:queue_bound',
      'ADMITTED',
    ]);
  });

  it('BP-OFFLINE-PRELOAD-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a dataset absent from the release profile is refused before any read', () => {
    expect(
      policy.evaluateQueueRequest(queued(), 'portal', { profile: NO_DATASETS }),
    ).toMatchObject({ outcome: 'REFUSED', reason: 'SURFACE_NOT_ADMITTED' });
    expect(assertOfflinePreloadBundleListed).toBeDefined();
    expect(() => assertOfflinePreloadBundleListed(NO_DATASETS)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(
      policy.admitOfflineOperation('attendance_records.upsert', 'pwa'),
    ).toMatchObject({ admitted: false, reason: 'SURFACE_NOT_ADMITTED' });
  });

  it('BP-OFFLINE-PULL-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a portal pull page is never applied across a school partition', () => {
    const binding = {
      principal: 'p1',
      tenant: TENANT,
      school: 'school:a',
      dataset: 'attendance',
      schemaVersion: 1,
    };
    expect(
      policy.nextDurableCursor({
        durableCursor: null,
        pageCursor: 'page-2',
        activeBinding: binding,
        pageBinding: binding,
        itemCount: 2,
        appliedCount: 2,
        localCommitted: false,
        partial: false,
        retentionGap: false,
      }),
    ).toEqual({ action: 'KEEP', cursor: null });
    expect(
      policy.evaluateCursorBinding({
        minted: { ...binding, school: 'school:b' },
        expected: binding,
        issuedAtMs: 0,
        serverNowMs: 1,
      }),
    ).toMatchObject({ outcome: 'DENIED', denial: 'PARTITION' });
    expect(
      policy.admitPulledRows(
        [
          { id: 'a', tenant: TENANT, school: 'a', tombstone: false },
          { id: 'b', tenant: TENANT, school: 'b', tombstone: false },
        ],
        binding,
      ).rejected,
    ).toHaveLength(1);
    // A page minted for another school fences the old partition, and an
    // expired cursor demands a full resync instead of resuming.
    expect([
      policy.nextDurableCursor({
        durableCursor: 'page-1',
        pageCursor: 'page-2',
        activeBinding: binding,
        pageBinding: { ...binding, school: 'school:b' },
        itemCount: 1,
        appliedCount: 1,
        localCommitted: true,
        partial: false,
        retentionGap: false,
      }).action,
      policy.evaluateCursorBinding({
        minted: binding,
        expected: binding,
        issuedAtMs: 0,
        serverNowMs: SYNC_PULL_CURSOR_MAX_AGE_MS + 1,
      }),
    ]).toEqual([
      'FENCE_AND_BOOTSTRAP',
      expect.objectContaining({
        outcome: 'DENIED',
        denial: 'RESYNC_REQUIRED',
      }),
    ]);
  });

  it('BP-OFFLINE-REPAIR-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): repair of a foreign partition only locks, never purges or sends', () => {
    const owner = {
      principalId: 'p1',
      tenantId: TENANT,
      schoolId: 'school:a',
      datasetId: 'attendance',
    };
    expect(
      policy.repairDisclosure({
        trigger: 'corruption',
        unsyncedIntentCount: 2,
        storeOwner: owner,
        activePartition: { ...owner, schoolId: 'school:b' },
        exportPermitted: true,
      }),
    ).toMatchObject({
      warning: 'UNSYNCED_DATA_LOSS',
      recoversLostBytes: false,
      foreignPartition: 'LOCKED_UNTOUCHED',
      silentPurge: false,
      silentSend: false,
      actions: ['LOCK'],
    });
  });

  it('BP-OFFLINE-SEND-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a portal send never claims a server commit and a lost response is indeterminate', () => {
    const saved = policy.intentView('QUEUED');
    expect(saved).toMatchObject({ serverCommitClaimed: false, retained: true });
    expect(
      policy.nextIntentState(saved, {
        kind: 'transport',
        failure: 'connection_lost',
      }),
    ).toMatchObject({
      state: 'INDETERMINATE',
      serverCommitClaimed: false,
      retained: true,
    });
    expect(policy.localSaveClaims(policy.intentView('QUEUED'))).toEqual({
      savedOnDevice: true,
      serverCommitted: false,
      providerDelivered: false,
      authenticatedRead: false,
    });
  });

  it('BP-OFFLINE-STATUS-UX-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): a portal is not synchronized without a reachable backend', () => {
    expect(
      policy.deriveSyncStatus({
        networkInterfaceUp: false,
        backendReachable: false,
        queued: 0,
        pending: 0,
        indeterminate: 0,
        conflicted: 0,
        attention: 0,
      }),
    ).toEqual({ label: 'OFFLINE', allChangesSynced: false });
    expect(
      policy.deriveSyncStatus({
        networkInterfaceUp: true,
        backendReachable: false,
        queued: 0,
        pending: 0,
        indeterminate: 0,
        conflicted: 0,
        attention: 0,
      }),
    ).toEqual({ label: 'UNAVAILABLE', allChangesSynced: false });
    const reachable = {
      networkInterfaceUp: true,
      backendReachable: true,
      queued: 0,
      pending: 0,
      indeterminate: 0,
      conflicted: 0,
      attention: 0,
    };
    // One open conflict keeps "all changes synced" false; only an empty,
    // reachable state is synchronized.
    expect([
      policy.deriveSyncStatus({ ...reachable, conflicted: 1 }),
      policy.deriveSyncStatus(reachable),
    ]).toEqual([
      { label: 'ATTENTION', allChangesSynced: false },
      { label: 'SYNCHRONIZED', allChangesSynced: true },
    ]);
  });

  it('BP-OFFLINE-STORAGE-ARCHITECTURE-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): the portal store and its queue do not exist', () => {
    expect(
      policy.evaluateOfflineStore({
        engine: 'indexeddb',
        surface: 'portal',
        holds: 'intents',
      }),
    ).toEqual({ admitted: false, survivesRestart: true });
    // The portal half of this row (no queue, replay or stale service worker in
    // apps/portal) is asserted by
    // offline-refusal.row-proof-w15-57.repo-contract.test.ts at gate [84]:
    // apps/portal is outside the canonical mount (INV-VERIFY-097).
    expect(
      policy.evaluateServiceWorkerPolicy([
        {
          url: '/api/v1/students',
          method: 'GET',
          authenticated: true,
          kind: 'response',
        },
      ]).pass,
    ).toBe(false);
    // Only the native structured store is admitted: a PWA IndexedDB store is
    // refused because no PWA journey is admitted.
    expect(
      [
        policy.evaluateOfflineStore({
          engine: 'indexeddb',
          surface: 'pwa',
          holds: 'intents',
        }),
        policy.evaluateOfflineStore({
          engine: 'drift_sqlite',
          surface: 'native',
          holds: 'intents',
        }),
      ].map((verdict) => verdict.admitted),
    ).toEqual([false, true]);
    // A worker may hold only the public shell: a signed private URL or a
    // queued mutation fails the policy.
    expect(
      policy
        .evaluateServiceWorkerPolicy([
          {
            url: '/storage/report.pdf?X-Amz-Signature=abc',
            method: 'GET',
            authenticated: false,
            kind: 'public_shell',
          },
          {
            url: '/api/v1/sync/intents',
            method: 'POST',
            authenticated: false,
            kind: 'mutation_queue',
          },
          {
            url: '/assets/app.js',
            method: 'GET',
            authenticated: false,
            kind: 'public_shell',
          },
        ])
        .violations.map((v) => v.rule),
    ).toEqual(['SIGNED_PRIVATE_URL', 'GENERIC_MUTATION']);
  });

  it('BP-OFFLINE-UNSUPPORTED-TRANSPORT-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): an unproven transport is never exposed or promised', () => {
    expect(policy.requestTransport('peer_to_peer_sync')).toEqual({
      exposed: false,
      promised: false,
    });
    expect(
      policy.findUnprovenTransportClaims('Guaranteed background delivery.'),
    ).toEqual(['guaranteed_background_delivery']);
  });

  it('BP-OFFLINE-VERIFICATION-001 FR-029 NOT_PROVEN (backend facet only: the apps/portal queue and service-worker purge half is not asserted here; see sync-fr029-unlisted-offline-rows.spec.ts): offline evidence is incomplete until every dimension and mutant is exercised', () => {
    expect(
      policy.evaluateEvidenceMatrix({
        dimensions: {},
        mutants: {},
        controlled: {},
      }).complete,
    ).toBe(false);
    const complete = policy.evaluateEvidenceMatrix({
      dimensions: Object.fromEntries(
        policy.OFFLINE_EVIDENCE_DIMENSIONS.map((d) => [d, 'PASS' as const]),
      ),
      mutants: Object.fromEntries(
        policy.OFFLINE_REQUIRED_MUTANTS.map((m) => [m, 'KILLED' as const]),
      ),
      controlled: Object.fromEntries(
        policy.OFFLINE_CONTROLLED_CASES.map((c) => [c, 'PASS' as const]),
      ),
    });
    expect(complete).toEqual({
      complete: true,
      missing: [],
      failed: [],
      survived: [],
    });
    // A surviving mutant or a failed dimension keeps the matrix incomplete.
    const dimensions = Object.fromEntries(
      policy.OFFLINE_EVIDENCE_DIMENSIONS.map((d) => [d, 'PASS' as const]),
    );
    const mutants = Object.fromEntries(
      policy.OFFLINE_REQUIRED_MUTANTS.map((m) => [m, 'KILLED' as const]),
    );
    const controlled = Object.fromEntries(
      policy.OFFLINE_CONTROLLED_CASES.map((c) => [c, 'PASS' as const]),
    );
    expect([
      policy.evaluateEvidenceMatrix({
        dimensions,
        controlled,
        mutants: { ...mutants, timestamp_cursor: 'SURVIVED' },
      }),
      policy.evaluateEvidenceMatrix({
        mutants,
        controlled,
        dimensions: { ...dimensions, logout: 'FAIL' },
      }),
    ]).toEqual([
      {
        complete: false,
        missing: [],
        failed: [],
        survived: ['timestamp_cursor'],
      },
      { complete: false, missing: [], failed: ['logout'], survived: [] },
    ]);
  });
});
