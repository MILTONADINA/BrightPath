import { ErrorCode } from '../common/errors/error-codes';
import {
  AggregateState,
  RecordSubmission,
  decisionFor,
  evaluateRecord,
  remarkVisible,
  signalMayBecomeDecision,
} from './tertiary-attendance-signal-decision.helper';

const agg: AggregateState = {
  sessionId: 'sess-1',
  rosterVersion: 2,
  policyVersion: 4,
  baseVersion: 10,
  decisions: {},
  committedIntentIds: ['old-intent'],
};
const sub: RecordSubmission = {
  sessionId: 'sess-1',
  intentId: 'i-1',
  rosterVersion: 2,
  policyVersion: 4,
  baseVersion: 10,
  learnerId: 'l1',
  state: 'present',
  clientCapturedAtIso: '2026-11-10T08:00:00Z',
};
const roster = ['l1', 'l2'];

describe('FR-006 decisions are separate from capture signals', () => {
  it('a signal never becomes a decision and learners stay unmarked', () => {
    expect(
      signalMayBecomeDecision({
        method: 'qr',
        learnerId: 'l1',
        sessionId: 'sess-1',
      }),
    ).toBe(false);
    expect(decisionFor(agg, 'l1')).toBe('unmarked');
  });

  it('a consistent deliberate record commits and advances the base version', () => {
    const v = evaluateRecord(agg, roster, sub);
    expect(v.accepted).toBe(true);
    expect(decisionFor(v.next, 'l1')).toBe('present');
    expect(v.next.baseVersion).toBe(11);
  });

  it.each([
    [
      'roster',
      { rosterVersion: 1 },
      ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE,
    ],
    [
      'learner off roster',
      { learnerId: 'lx' },
      ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE,
    ],
    [
      'policy',
      { policyVersion: 3 },
      ErrorCode.TERTIARY_ATTENDANCE_POLICY_STALE,
    ],
    [
      'base',
      { baseVersion: 9 },
      ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    ],
    [
      'operation identity',
      { intentId: 'old-intent' },
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
    ],
    [
      'client receipt time',
      { receivedAtIso: '2026-11-10T08:00:00Z' },
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
    ],
  ])('rejects wrong %s without changing the aggregate', (_n, patch, code) => {
    const v = evaluateRecord(agg, roster, {
      ...sub,
      ...patch,
    } as RecordSubmission);
    expect(v.accepted).toBe(false);
    if (!v.accepted) expect(v.code).toBe(code);
    expect(v.next).toBe(agg);
  });

  it('clinical remarks need the sensitive-field authorisation', () => {
    expect(remarkVisible('clinical', false)).toBe(false);
    expect(remarkVisible('clinical', true)).toBe(true);
    expect(remarkVisible('lateness_reason', false)).toBe(true);
  });
});
