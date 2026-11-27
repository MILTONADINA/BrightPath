import { evaluateTvetAttemptOpening } from './tvet-competency-attempt-policy';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import { assertTvetCompetencyRuleValid } from './tvet-competency-rule';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';

const err = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    const r = (e as { getResponse?: () => unknown }).getResponse?.() as
      { code?: string; details?: Record<string, unknown> } | undefined;
    return { code: (e as { code?: string }).code, details: r?.details };
  }
  return { code: 'none', details: undefined };
};

describe('FR-009 reassessment governed by policy, attempts never unlimited', () => {
  const policy = tvetRuleFixture().attemptPolicy!;
  const now = new Date('2026-03-01T00:00:00Z');
  const ok = { costSettlementRef: null, safetyConfirmed: [] };
  it('BP-BLUEPRINT-0614-001 FR-009 each opening gets the next stable attempt number and remedial support on a retry', () => {
    const first = evaluateTvetAttemptOpening(policy, [], now, ok);
    expect(first.attemptNo).toBe(1);
    expect(first.supportOffered).toBeNull();
    const second = evaluateTvetAttemptOpening(
      policy,
      [{ attemptNo: 1, openedAt: now }],
      now,
      ok,
    );
    expect(second.attemptNo).toBe(2);
    expect(second.supportOffered).toBe('tutor');
    expect(second.snapshot.appealRoute).toBe('appeals-office');
  });
  it('BP-BLUEPRINT-0614-001 FR-009 an exhausted limit refuses with the appeal route and creates nothing', () => {
    const prior = [1, 2, 3].map((n) => ({ attemptNo: n, openedAt: now }));
    const r = err(() => evaluateTvetAttemptOpening(policy, prior, now, ok));
    expect(r.code).toBe('COMPETENCY.ATTEMPTS_EXHAUSTED');
    expect(r.details).toMatchObject({
      appealRoute: 'appeals-office',
      remedialSupport: 'tutor',
    });
  });
  it('BP-BLUEPRINT-0614-001 FR-009 the window closes on the last allowed day boundary', () => {
    const first = new Date('2026-01-01T00:00:00Z');
    const after = new Date(first.getTime() + 90 * 24 * 3600 * 1000);
    expect(
      err(() =>
        evaluateTvetAttemptOpening(
          policy,
          [{ attemptNo: 1, openedAt: first }],
          after,
          ok,
        ),
      ).code,
    ).toBe('COMPETENCY.ATTEMPTS_EXHAUSTED');
  });
  it('BP-BLUEPRINT-0614-001 FR-009 a reassessment without any approved policy is refused', () => {
    expect(
      err(() =>
        evaluateTvetAttemptOpening(
          null,
          [{ attemptNo: 1, openedAt: now }],
          now,
          ok,
        ),
      ).code,
    ).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
  });
  it('BP-BLUEPRINT-0614-001 FR-009 the minimum interval is measured from the latest attempt on the server clock', () => {
    const DAY = 24 * 3600 * 1000;
    const spaced = { ...policy, minIntervalDays: 3 };
    const prior = [
      { attemptNo: 1, openedAt: new Date(now.getTime() - 10 * DAY) },
      { attemptNo: 2, openedAt: now },
    ];
    const r = err(() =>
      evaluateTvetAttemptOpening(
        spaced,
        prior,
        new Date(now.getTime() + 2 * DAY),
        ok,
      ),
    );
    expect(r.code).toBe('COMPETENCY.POLICY_PRECONDITION_FAILED');
    expect(r.details).toMatchObject({
      missing: 'min_interval',
      earliestPermittedAt: '2026-03-04T00:00:00.000Z',
      appealRoute: 'appeals-office',
      remedialSupport: 'tutor',
    });
    const third = evaluateTvetAttemptOpening(
      spaced,
      prior,
      new Date(now.getTime() + 3 * DAY),
      ok,
    );
    expect(third.attemptNo).toBe(3);
  });
  it('BP-BLUEPRINT-0614-001 FR-009 exhaustion is decided before the interval', () => {
    const spaced = { ...policy, minIntervalDays: 30 };
    const prior = [1, 2, 3].map((n) => ({ attemptNo: n, openedAt: now }));
    expect(
      err(() => evaluateTvetAttemptOpening(spaced, prior, now, ok)).code,
    ).toBe('COMPETENCY.ATTEMPTS_EXHAUSTED');
  });
  it('BP-BLUEPRINT-0614-001 FR-009 the no-policy refusal carries only the missing policy', () => {
    const r = err(() =>
      evaluateTvetAttemptOpening(
        null,
        [{ attemptNo: 1, openedAt: now }],
        now,
        ok,
      ),
    );
    expect(r.details).toEqual({ missing: 'reassessment_policy' });
  });
  it('BP-BLUEPRINT-0614-001 FR-009 an invalid minIntervalDays rule is refused and a missing key means no interval', () => {
    const definition = (minIntervalDays?: unknown) => {
      const r = tvetRuleFixture();
      const ap: Record<string, unknown> = { ...r.attemptPolicy! };
      if (minIntervalDays === undefined) delete ap.minIntervalDays;
      else ap.minIntervalDays = minIntervalDays;
      return { ...r, attemptPolicy: ap };
    };
    for (const v of [-1, 1.5, '7', true]) {
      expect(
        err(() => parseTvetCompetencyRule('r', 1, definition(v))).code,
      ).toBe('COMPETENCY.RULE_INVALID');
    }
    expect(
      parseTvetCompetencyRule('r', 1, definition()).attemptPolicy!
        .minIntervalDays,
    ).toBeNull();
    expect(
      parseTvetCompetencyRule('r', 1, definition(null)).attemptPolicy!
        .minIntervalDays,
    ).toBeNull();
    expect(
      parseTvetCompetencyRule('r', 1, definition(14)).attemptPolicy!
        .minIntervalDays,
    ).toBe(14);
    expect(() =>
      assertTvetCompetencyRuleValid(
        tvetRuleFixture({
          attemptPolicy: { ...policy, minIntervalDays: -2 },
        }),
      ),
    ).toThrow();
  });
});
