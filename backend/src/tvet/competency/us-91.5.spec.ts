import { evaluateTvetAttemptOpening } from './tvet-competency-attempt-policy';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('US-91.5 every reassessment attempt retained under policy', () => {
  const policy = tvetRuleFixture().attemptPolicy!;
  const now = new Date('2026-02-01T00:00:00Z');
  it('BP-BLUEPRINT-0614-001 US-91.5: Scenario: exhausted policy and a replayed old attempt retain every attempt', () => {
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
  it('BP-BLUEPRINT-0614-001 US-91.5: Scenario: time, cost and safety conditions are enforced from policy', () => {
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
  describe('Scenario: minimum interval, fee and safety each refuse naming the condition', () => {
    const DAY = 24 * 3600 * 1000;
    const strict = {
      ...policy,
      minIntervalDays: 7,
      costRequired: true,
      safetyPreconditions: ['hazard-briefing'],
    };
    const prior = [{ attemptNo: 1, openedAt: now }];
    const refusal = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        const r = (e as { getResponse?: () => unknown }).getResponse?.() as
          { details?: Record<string, unknown> } | undefined;
        return { code: (e as { code?: string }).code, details: r?.details };
      }
      return { code: 'none', details: undefined };
    };
    const offer = {
      appealRoute: 'appeals-office',
      remedialSupport: 'tutor',
    };
    it('BP-BLUEPRINT-0614-001 US-91.5: before the interval: refused naming min_interval with the earliest time', () => {
      const r = refusal(() =>
        evaluateTvetAttemptOpening(
          strict,
          prior,
          new Date(now.getTime() + 6 * DAY),
          { costSettlementRef: 'fee-1', safetyConfirmed: ['hazard-briefing'] },
        ),
      );
      expect(r.code).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
      expect(r.details).toMatchObject({
        missing: 'min_interval',
        earliestPermittedAt: '2026-02-08T00:00:00.000Z',
        ...offer,
      });
    });
    it('BP-BLUEPRINT-0614-001 US-91.5: without the fee: refused naming cost_settlement with support and appeal', () => {
      const r = refusal(() =>
        evaluateTvetAttemptOpening(
          strict,
          prior,
          new Date(now.getTime() + 7 * DAY),
          { costSettlementRef: null, safetyConfirmed: ['hazard-briefing'] },
        ),
      );
      expect(r.details).toMatchObject({ missing: 'cost_settlement', ...offer });
    });
    it('BP-BLUEPRINT-0614-001 US-91.5: without the safety record: refused naming the precondition with support and appeal', () => {
      const r = refusal(() =>
        evaluateTvetAttemptOpening(
          strict,
          prior,
          new Date(now.getTime() + 7 * DAY),
          { costSettlementRef: 'fee-1', safetyConfirmed: [] },
        ),
      );
      expect(r.code).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
      expect(r.details).toMatchObject({
        missing: ['hazard-briefing'],
        ...offer,
      });
    });
    it('BP-BLUEPRINT-0614-001 US-91.5: once every condition is met a new attempt number is created and earlier attempts are unchanged', () => {
      const before = prior.map((a) => ({
        ...a,
        openedAt: new Date(a.openedAt),
      }));
      const opened = evaluateTvetAttemptOpening(
        strict,
        prior,
        new Date(now.getTime() + 7 * DAY),
        { costSettlementRef: 'fee-1', safetyConfirmed: ['hazard-briefing'] },
      );
      expect(opened.attemptNo).toBe(2);
      expect(opened.snapshot.minIntervalDays).toBe(7);
      expect(prior).toEqual(before);
    });
  });
});
