import { REPLAY_SEMANTICS } from '../graph-api-replay-policy-helper';
import {
  baseVersionsSatisfied,
  REPLAY_SEMANTIC_POLICIES,
  replayActionFor,
} from './api-replay-semantics.helper';
import { Reflector } from '@nestjs/core';
import { CLIENT_REPLAY_POLICIES } from '../graph-api-replay-policy-helper';
import { apiReplayRequestPolicy } from './api-replay-dispatch.helper';
import { API_REPLAY_PARAM_POLICY_KEY } from './api-replay-policy.decorator';
import { request as replayRequest } from './api-replay-dispatch.spec-helper';
import { SyncController } from '../../sync/sync.controller';
import { SYNC_PUSH_REPLAY_OPERATIONS } from '../../sync/sync-push-replay-policy.helper';

describe('FR-009 every operation declares a typed replay semantic', () => {
  it('declares a policy for exactly the six semantics', () => {
    expect(Object.keys(REPLAY_SEMANTIC_POLICIES).sort()).toEqual(
      [...REPLAY_SEMANTICS].sort(),
    );
  });

  it('the decision takes the semantic and stored state only, never an HTTP method', () => {
    expect(replayActionFor.length).toBe(2);
    expect(
      replayActionFor('CREATE', { state: 'COMPLETED', digestMatches: true }),
    ).toBe('RETURN_STORED');
    expect(
      replayActionFor('PROVIDER_EFFECT', {
        state: 'COMPLETED',
        digestMatches: true,
      }),
    ).toBe('RECONCILE');
  });

  it('a different digest is a conflict and an indeterminate row is reconciled for every semantic', () => {
    for (const s of REPLAY_SEMANTICS) {
      expect(
        replayActionFor(s, { state: 'COMPLETED', digestMatches: false }),
      ).toBe('CONFLICT');
      expect(
        replayActionFor(s, { state: 'INDETERMINATE', digestMatches: true }),
      ).toBe('RECONCILE');
      expect(
        replayActionFor(s, { state: 'PENDING', digestMatches: true }),
      ).toBe('IN_PROGRESS');
    }
  });

  it('replace and transition classes require base versions', () => {
    expect(baseVersionsSatisfied('AGGREGATE_REPLACE', {})).toBe(false);
    expect(baseVersionsSatisfied('STATE_TRANSITION', { status: 3 })).toBe(true);
    expect(baseVersionsSatisfied('CREATE', undefined)).toBe(true);
  });
});

describe('FR-009 the sync push operations declare typed semantics, never selected by method', () => {
  const declared = new Reflector().get(
    API_REPLAY_PARAM_POLICY_KEY,
    SyncController.prototype.syncTable,
  );

  it('every declared sync operation names a typed semantic and client policy', () => {
    for (const op of Object.values(SYNC_PUSH_REPLAY_OPERATIONS)) {
      expect(REPLAY_SEMANTICS).toContain(op.semantic);
      expect(CLIENT_REPLAY_POLICIES).toContain(op.clientPolicy);
    }
    expect(Object.keys(declared.operations).sort()).toEqual(
      Object.keys(SYNC_PUSH_REPLAY_OPERATIONS).sort(),
    );
  });

  it('the path parameter selects the operation; the transport method never does', () => {
    for (const table of Object.keys(SYNC_PUSH_REPLAY_OPERATIONS)) {
      const viaPost = apiReplayRequestPolicy(
        replayRequest({ method: 'POST', params: { table } } as never),
        declared,
      );
      const viaPut = apiReplayRequestPolicy(
        replayRequest({ method: 'PUT', params: { table } } as never),
        declared,
      );
      expect(viaPut).toBe(viaPost);
      expect(viaPost.semantic).toBe(
        SYNC_PUSH_REPLAY_OPERATIONS[
          table as keyof typeof SYNC_PUSH_REPLAY_OPERATIONS
        ].semantic,
      );
    }
  });
});
