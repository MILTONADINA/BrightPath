import { deriveTvetCompetency } from './tvet-competency-derivation';
import {
  evaluateTvetAwardEligibility,
  planTvetAwardDecision,
} from './tvet-competency-award';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return 'none';
};

describe('FR-013 an award needs a recorded human decision; corrections supersede', () => {
  const rule = tvetRuleFixture();
  const rows = ['u1', 'u2'].map((unitKey) => ({
    unitKey,
    unitVersionId: `${unitKey}-v1`,
    derivation: deriveTvetCompetency(rule, [
      o('theory', 'C'),
      o('practical', 'C'),
    ]),
  }));
  const elig = evaluateTvetAwardEligibility(rule, rows);
  const input = {
    decision: 'award' as const,
    deciderStaffId: 'auth-1',
    reason: 'meets rule',
    ruleVersionId: 'rule-1',
    baseDecisionId: null,
  };
  const ctx = { latestDecisionId: null, assessorIdsOfRecord: ['a1'] };

  it('BP-BLUEPRINT-0616-001 FR-013: records rule version and evidence set with the decision', () => {
    const plan = planTvetAwardDecision(rule, elig, input, ctx);
    expect(plan).toMatchObject({
      decision: 'award',
      ruleVersionId: 'rule-1',
      supersedes: null,
    });
    expect(plan.evidenceOutcomeIds.length).toBeGreaterThan(0);
  });
  it('BP-BLUEPRINT-0616-001 FR-013: a withdrawal appends a record superseding the prior decision', () => {
    const plan = planTvetAwardDecision(
      rule,
      elig,
      { ...input, decision: 'withdraw', baseDecisionId: 'd1' },
      { ...ctx, latestDecisionId: 'd1' },
    );
    expect(plan.supersedes).toBe('d1');
  });
  it('BP-BLUEPRINT-0616-001 FR-013: a stale base, a stale rule, a non-separate decider and no rule are refused', () => {
    expect(
      code(() =>
        planTvetAwardDecision(rule, elig, input, {
          ...ctx,
          latestDecisionId: 'd1',
        }),
      ),
    ).toBe('COMPETENCY.DECISION_STALE_BASE');
    expect(
      code(() =>
        planTvetAwardDecision(
          rule,
          elig,
          { ...input, ruleVersionId: 'rule-0' },
          ctx,
        ),
      ),
    ).toBe('COMPETENCY.RULE_VERSION_STALE');
    expect(
      code(() =>
        planTvetAwardDecision(
          rule,
          elig,
          { ...input, deciderStaffId: 'a1' },
          ctx,
        ),
      ),
    ).toBe('COMPETENCY.AWARD_DECISION_FORBIDDEN');
    expect(
      code(() =>
        planTvetAwardDecision(null, { result: 'no_rule' }, input, ctx),
      ),
    ).toBe('COMPETENCY.AWARD_NO_RULE');
  });
});
