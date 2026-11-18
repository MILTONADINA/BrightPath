import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { apiReplayRequestPolicy } from '../common/api-replay/api-replay-dispatch.helper';
import { resolveApiReplayBodyPolicy } from '../common/api-replay/api-replay-policy.decorator';
import { request as replayRequest } from '../common/api-replay/api-replay-dispatch.spec-helper';
import {
  SYNC_INTENT_REPLAY_FIELD,
  SYNC_INTENT_REPLAY_OPERATIONS,
} from './sync-intent-replay-policy.helper';

/**
 * FR-001 / FR-009: attendance and grades have no admitted replay class.
 * LB-09 has not assigned catalogue_operation_id plus a typed semantic
 * (CREATE, AGGREGATE_REPLACE, APPEND, STATE_TRANSITION) for these sync
 * operations, and the runners' own SERIALIZABLE transaction cannot be
 * nested under the intent reservation. The path exists and denies.
 */
describe('FR-001 / FR-009 attendance and grades replay stay unadmitted', () => {
  const declared = resolveApiReplayBodyPolicy({
    field: SYNC_INTENT_REPLAY_FIELD,
    operations: { ...SYNC_INTENT_REPLAY_OPERATIONS },
  });

  it.each([
    'attendance_records.upsert',
    'attendance_records.delete',
    'grades.upsert',
    'grades.delete',
  ])('%s is refused before any write', (operation_id) => {
    expect(SYNC_INTENT_REPLAY_OPERATIONS).not.toHaveProperty(operation_id);
    try {
      apiReplayRequestPolicy(
        replayRequest({ method: 'POST', body: { operation_id } } as never),
        declared,
      );
      throw new Error('expected refusal');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainException);
      expect((error as DomainException).code).toBe(
        ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
      );
    }
  });
});
