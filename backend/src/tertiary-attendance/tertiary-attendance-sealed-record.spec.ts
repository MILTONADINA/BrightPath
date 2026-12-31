import { ErrorCode } from '../common/errors/error-codes';
import {
  evaluateRecord,
  type AggregateState,
  type RecordSubmission,
} from './tertiary-attendance-signal-decision.helper';

const aggregate: AggregateState = {
  sessionId: 'session-1',
  rosterVersion: 1,
  policyVersion: 1,
  baseVersion: 1,
  decisions: { 'learner-1': 'present' },
  committedIntentIds: ['intent-1'],
};
const submission: RecordSubmission = {
  sessionId: 'session-1',
  rosterVersion: 1,
  policyVersion: 1,
  baseVersion: 1,
  learnerId: 'learner-1',
  state: 'absent',
  intentId: 'intent-2',
  clientCapturedAtIso: '2026-12-22T00:00:00.000Z',
};

describe('sealed course attendance decisions', () => {
  it.each(['present', 'absent', 'late', 'excused', 'unmarked'] as const)(
    'ordinary commit cannot replace a sealed %s decision, even with the same state',
    (state) => {
      const original = { ...aggregate, decisions: { 'learner-1': state } };
      for (const requested of ['present', state] as const) {
        const result = evaluateRecord(original, ['learner-1'], {
          ...submission,
          state: requested,
        });
        expect(result).toEqual({
          accepted: false,
          code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
          reason: 'sealed_record_requires_correction',
          next: original,
        });
        expect(result.next).toBe(original);
        expect(original.decisions).toEqual({ 'learner-1': state });
        expect(original.committedIntentIds).toEqual(['intent-1']);
      }
    },
  );

  it('permits an initial deliberate decision without changing other learners', () => {
    const result = evaluateRecord(aggregate, ['learner-2'], {
      ...submission,
      learnerId: 'learner-2',
    });
    expect(result).toEqual({
      accepted: true,
      next: {
        ...aggregate,
        baseVersion: 2,
        decisions: { 'learner-1': 'present', 'learner-2': 'absent' },
        committedIntentIds: ['intent-1', 'intent-2'],
      },
    });
    expect(aggregate.decisions).toEqual({ 'learner-1': 'present' });
  });
});
