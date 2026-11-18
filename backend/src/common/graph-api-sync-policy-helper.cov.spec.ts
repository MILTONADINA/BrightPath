import { semanticDigest } from '../sync/sync-operation-digest.helper';
import {
  admitOfflineOperation,
  evaluateOfflineApproval,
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
    expect(verdict).toMatchObject({ outcome: 'REFUSED', reason: 'SELF_DEPENDENCY' });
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
