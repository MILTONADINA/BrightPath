import { deriveTvetCompetency } from './tvet-competency-derivation';
import { evaluateTvetAwardEligibility } from './tvet-competency-award';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('FR-012 award eligibility from the exact rule version, "no rule" otherwise', () => {
  const rule = tvetRuleFixture();
  const done = (unitKey: string) => ({
    unitKey,
    unitVersionId: `${unitKey}-v1`,
    derivation: deriveTvetCompetency(rule, [
      o('theory', 'C'),
      o('practical', 'C'),
    ]),
  });
  it('BP-BLUEPRINT-0616-001 FR-012 a completed competency list with no award rule answers no_rule', () => {
    expect(
      evaluateTvetAwardEligibility(tvetRuleFixture({ awardRule: null }), [
        done('u1'),
        done('u2'),
      ]),
    ).toEqual({
      result: 'no_rule',
    });
    expect(evaluateTvetAwardEligibility(null, [done('u1')])).toEqual({
      result: 'no_rule',
    });
  });
  it('BP-BLUEPRINT-0616-001 FR-012 all named competencies required by the rule must be assessed competent', () => {
    const partial = evaluateTvetAwardEligibility(rule, [done('u1')]);
    expect(partial).toMatchObject({
      result: 'not_eligible',
      unmetUnitKeys: ['u2'],
      ruleVersionId: 'rule-1',
    });
    const full = evaluateTvetAwardEligibility(rule, [done('u1'), done('u2')]);
    expect(full.result).toBe('eligible');
  });
  it('BP-BLUEPRINT-0616-001 FR-012 evaluation returns data only: there is no issued award or certificate field', () => {
    const full = evaluateTvetAwardEligibility(rule, [done('u1'), done('u2')]);
    expect(Object.keys(full).sort()).toEqual(
      [
        'evidenceOutcomeIds',
        'requiredUnitKeys',
        'result',
        'ruleVersionId',
        'unmetUnitKeys',
      ].sort(),
    );
  });
});
