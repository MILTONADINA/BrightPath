import { apiReplayRequestPolicy } from '../common/api-replay/api-replay-dispatch.helper';
import { resolveApiReplayBodyPolicy } from '../common/api-replay/api-replay-policy.decorator';
import { request as replayRequest } from '../common/api-replay/api-replay-dispatch.spec-helper';
import {
  SYNC_INTENT_REPLAY_FIELD,
  SYNC_INTENT_REPLAY_OPERATIONS,
} from './sync-intent-replay-policy.helper';

/**
 * FR-001 / FR-009: attendance and grades replay by one declared class each
 * (PROVISIONAL, b1231 default 14): an upsert replaces the record, a delete is
 * a transition, both under `base_version`.
 */
describe('FR-001 / FR-009 attendance and grades replay by their declared class', () => {
  const declared = resolveApiReplayBodyPolicy({
    field: SYNC_INTENT_REPLAY_FIELD,
    operations: { ...SYNC_INTENT_REPLAY_OPERATIONS },
  });

  it.each([
    ['attendance_records.upsert', 'AGGREGATE_REPLACE'],
    ['attendance_records.delete', 'STATE_TRANSITION'],
    ['grades.upsert', 'AGGREGATE_REPLACE'],
    ['grades.delete', 'STATE_TRANSITION'],
  ])('%s replays as %s', (operation_id, semantic) => {
    const policy = apiReplayRequestPolicy(
      replayRequest({ method: 'POST', body: { operation_id } } as never),
      declared,
    );
    expect(policy).toMatchObject({
      semantic,
      baseVersionFields: ['base_version'],
      schoolScoped: false,
    });
  });
});
