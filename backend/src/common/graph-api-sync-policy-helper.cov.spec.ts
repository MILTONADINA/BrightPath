import * as conflictContract from '../sync/sync-operation-conflict-contract';
import { semanticDigest } from '../sync/sync-operation-digest.helper';
import {
  admitOfflineOperation,
  deriveSyncStatus,
  evaluateEvidenceMatrix,
  evaluateOperationConflict,
  evaluateOfflineApproval,
  findCredentialPaths,
  nextIntentState,
  OFFLINE_CONTROLLED_CASES,
  OFFLINE_EVIDENCE_DIMENSIONS,
  type IntentView,
  evaluateQueueRequest,
  evaluateRosterReplay,
  retainIntent,
  shouldReconcile,
  type IntentIdentity,
} from './graph-api-sync-policy-helper';

describe('api sync policy uncovered branches', () => {
  it('refuses an operation that is not in the closed catalogue', () => {
    expect(admitOfflineOperation('not-a-catalogue-op', 'native')).toEqual({
      admitted: false,
      reason: 'NOT_IN_CATALOGUE',
      missing: [],
    });
    expect(
      admitOfflineOperation('grades.upsert', 'native', {
        profile: {
          profile_id: 'empty',
          profile_version: 1,
          operations: [],
          datasets: [],
        },
      }),
    ).toMatchObject({ admitted: false, reason: 'NOT_LISTED' });
  });

  it('refuses a queue request whose dependency is itself', () => {
    const operationId = 'grades.upsert';
    const recordId = 'rec-1';
    const digest = semanticDigest(operationId, recordId, {});
    const verdict = evaluateQueueRequest(
      {
        operation_id: operationId,
        intent_id: 'intent-1',
        idempotency_key: 'idem-test-1',
        semantic_digest: digest,
        sequence: 0,
        dependencies: ['intent-1'],
        record_id: recordId,
        payload: {},
      },
      'native',
    );
    expect(verdict).toMatchObject({
      outcome: 'REFUSED',
      reason: 'SELF_DEPENDENCY',
    });
  });

  it('refuses a reused idempotency key on a different intent', () => {
    const identity = (intentId: string): IntentIdentity => ({
      intent_id: intentId,
      idempotency_key: 'idem-test-1',
      semantic_digest: 'digest-a',
      sequence: 1,
      dependencies: [],
    });
    const verdict = retainIntent(
      [{ operationId: 'grades.upsert', identity: identity('intent-a') }],
      { operationId: 'grades.upsert', identity: identity('intent-b') },
      { keyAvailable: true, writable: true },
    );
    expect(verdict).toMatchObject({
      outcome: 'REFUSED_BEFORE_SAVE',
      reason: 'IDENTITY_REUSED',
    });
  });

  it('reconciles on a connectivity change', () => {
    expect(shouldReconcile('connectivity_change', false)).toBe(true);
  });

  it('keeps an offline approval as a draft when the operation is catalogued', () => {
    expect(
      evaluateOfflineApproval({
        operationId: 'grades.upsert',
        policyVersionAtDraft: 1,
        currentPolicyVersion: 1,
      }).outcome,
    ).toBe('DRAFT_ONLY');
  });

  it('allows a roster replay when authority, schema and dependencies still match', () => {
    expect(
      evaluateRosterReplay({
        changedAuthority: null,
        capturedSchemaVersion: 2,
        currentSchemaVersion: 2,
        dependenciesCommitted: true,
      }),
    ).toEqual({ status: null, preserved: true, effectAllowed: true });
  });
});

describe('api sync policy remaining branches', () => {
  it('flags the path of a structure nested deeper than the bound', () => {
    let nested: unknown = 'plain';
    for (let i = 0; i < 10; i += 1) nested = { a: nested };
    expect(findCredentialPaths(nested)).toHaveLength(1);
    expect(findCredentialPaths({ a: { b: 'plain' } })).toEqual([]);
  });

  it('leaves a committed intent untouched by any later event', () => {
    const committed: IntentView = {
      state: 'COMMITTED',
      retained: false,
      attention: false,
      nextAction: 'none',
      serverCommitClaimed: true,
      availability: 'AVAILABLE',
    };
    const next = nextIntentState(committed, { kind: 'timeout' } as never);
    expect(next).toBe(committed);
  });

  it('returns a commutative merge when the contract proves commutativity', () => {
    const spy = jest
      .spyOn(conflictContract, 'conflictContractFor')
      .mockReturnValue({
        kind: 'commutative_merge',
        retainsBothVersions: true,
      });
    try {
      expect(evaluateOperationConflict('grades.upsert', 1, 2)).toMatchObject({
        resolution: 'commutative_merge',
        authoredVersion: 1,
        serverVersion: 2,
        publishes: false,
        erasesEvidence: false,
      });
    } finally {
      spy.mockRestore();
    }
  });

  it('labels offline and pending sync states', () => {
    const base = {
      networkInterfaceUp: true,
      backendReachable: true,
      queued: 0,
      pending: 0,
      indeterminate: 0,
      conflicted: 0,
      attention: 0,
    };
    expect(deriveSyncStatus({ ...base, networkInterfaceUp: false })).toEqual({
      label: 'OFFLINE',
      allChangesSynced: false,
    });
    expect(deriveSyncStatus({ ...base, queued: 2 })).toEqual({
      label: 'PENDING',
      allChangesSynced: false,
    });
    expect(deriveSyncStatus(base)).toEqual({
      label: 'SYNCHRONIZED',
      allChangesSynced: true,
    });
  });

  it('reports a non-passing dimension and controlled case as failed', () => {
    const dimensions = Object.fromEntries(
      OFFLINE_EVIDENCE_DIMENSIONS.map((d) => [d, 'PASS' as const]),
    );
    const controlled = Object.fromEntries(
      OFFLINE_CONTROLLED_CASES.map((c) => [c, 'PASS' as const]),
    );
    const verdict = evaluateEvidenceMatrix({
      dimensions: { ...dimensions, [OFFLINE_EVIDENCE_DIMENSIONS[0]]: 'FAIL' },
      controlled: { ...controlled, [OFFLINE_CONTROLLED_CASES[1]]: 'FAIL' },
      mutants: {},
    });
    expect(verdict.complete).toBe(false);
    expect(verdict.failed).toEqual([
      OFFLINE_EVIDENCE_DIMENSIONS[0],
      OFFLINE_CONTROLLED_CASES[1],
    ]);
  });
});
