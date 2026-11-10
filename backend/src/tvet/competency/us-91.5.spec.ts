import { evaluateTvetAttemptOpening } from './tvet-competency-attempt-policy';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('US-91.5 every reassessment attempt retained under policy', () => {
  const policy = tvetRuleFixture().attemptPolicy!;
  const now = new Date('2026-02-01T00:00:00Z');
  it('Scenario: exhausted policy and a replayed old attempt retain every attempt', () => {
    const attempts = [1, 2, 3].map((n) => ({ attemptNo: n, openedAt: now }));
    let code = 'none';
    try {
      evaluateTvetAttemptOpening(policy, attempts, now, {
        costSettlementRef: null,
        safetyConfirmed: [],
      });
    } catch (e) {
      code = (e as { code: string }).code;
    }
    expect(code).toBe('COMPETENCY.ATTEMPTS_EXHAUSTED');
    expect(attempts).toHaveLength(3);
    const digest = tvetCompetencyRequestDigest(
      'attempt.open',
      { student_id: 's', unit_key: 'u' },
      { intent_id: 'i' },
    );
    const old = {
      id: 'att-1',
      attempt_no: 1,
      request_digest: digest,
      outcomes: [{ id: 'o1' }],
    };
    expect(resolveTvetCompetencyReplay(old, digest)).toEqual(old);
  });
  it('Scenario: time, cost and safety conditions are enforced from policy', () => {
    const strict = {
      ...policy,
      costRequired: true,
      safetyPreconditions: ['hazard-briefing'],
    };
    const prior = [{ attemptNo: 1, openedAt: now }];
    let code = 'none';
    try {
      evaluateTvetAttemptOpening(strict, prior, now, {
        costSettlementRef: null,
        safetyConfirmed: [],
      });
    } catch (e) {
      code = (e as { code: string }).code;
    }
    expect(code).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
    const free = { ...policy, costRequired: false, safetyPreconditions: [] };
    expect(
      evaluateTvetAttemptOpening(free, prior, now, {
        costSettlementRef: null,
        safetyConfirmed: [],
      }).attemptNo,
    ).toBe(2);
  });
});
