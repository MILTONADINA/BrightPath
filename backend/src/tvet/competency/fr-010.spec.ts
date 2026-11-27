import { evaluateTvetAttemptOpening } from './tvet-competency-attempt-policy';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (
      ((e as { getResponse?: () => { code?: string } }).getResponse?.() ?? {})
        .code ?? (e as { code?: string }).code
    );
  }
  return 'none';
};

describe('FR-010 replay returns the same attempt; cost and safety from policy', () => {
  const now = new Date('2026-03-01T00:00:00Z');
  it('BP-BLUEPRINT-0614-001 FR-010 replaying an old attempt intent returns that attempt with its history intact', () => {
    const body = { intent_id: 'i-1', safety_confirmations: ['ppe'] };
    const digest = tvetCompetencyRequestDigest(
      'attempt.open',
      { student: 's1', unit: 'u1' },
      body,
    );
    const stored = {
      id: 'att-1',
      request_digest: digest,
      outcomes: [{ id: 'o1', assessor: 'a1' }],
    };
    expect(resolveTvetCompetencyReplay(stored, digest)).toBe(stored);
    const same = tvetCompetencyRequestDigest(
      'attempt.open',
      { student: 's1', unit: 'u1' },
      { safety_confirmations: ['ppe'], intent_id: 'i-1' },
    );
    expect(same).toBe(digest);
  });
  it('BP-BLUEPRINT-0614-001 FR-010 the same intent with a different request is refused', () => {
    const digest = tvetCompetencyRequestDigest(
      'attempt.open',
      { student: 's1', unit: 'u1' },
      {},
    );
    expect(
      code(() =>
        resolveTvetCompetencyReplay({ request_digest: 'other' }, digest),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
  });
  it('BP-BLUEPRINT-0614-001 FR-010 a fee and a hazard precondition are evaluated from policy, never assumed', () => {
    const policy = {
      ...tvetRuleFixture().attemptPolicy!,
      costRequired: true,
      safetyPreconditions: ['ppe-briefing'],
    };
    const prior = [{ attemptNo: 1, openedAt: now }];
    expect(
      code(() =>
        evaluateTvetAttemptOpening(policy, prior, now, {
          costSettlementRef: null,
          safetyConfirmed: ['ppe-briefing'],
        }),
      ),
    ).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
    expect(
      code(() =>
        evaluateTvetAttemptOpening(policy, prior, now, {
          costSettlementRef: 'rcpt-1',
          safetyConfirmed: [],
        }),
      ),
    ).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
    const opened = evaluateTvetAttemptOpening(policy, prior, now, {
      costSettlementRef: 'rcpt-1',
      safetyConfirmed: ['ppe-briefing'],
    });
    expect(opened.snapshot).toMatchObject({
      costRequired: true,
      costSettlementRef: 'rcpt-1',
      safetyConfirmed: ['ppe-briefing'],
    });
  });
});
