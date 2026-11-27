import { assertTvetAssessorAuthorized } from './tvet-competency-assessor';
import { deriveTvetCompetency } from './tvet-competency-derivation';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('US-91.4 independent assessor outcomes and rule-versioned derivation', () => {
  it('BP-BLUEPRINT-0613-001 US-91.4: Scenario: an accreditor rule unlike the example AND derives the exact result', () => {
    const anyRule = tvetRuleFixture({
      id: 'rule-any',
      vocabulary: { competent: ['Pass'], notYetCompetent: ['Refer'] },
      composition: { kind: 'any', components: ['theory', 'practical'] },
    });
    const d = deriveTvetCompetency(anyRule, [
      o('theory', 'Refer', { ruleVersionId: 'rule-any' }),
      o('practical', 'Pass', { ruleVersionId: 'rule-any' }),
    ]);
    expect(d).toMatchObject({
      state: 'assessed',
      result: 'Pass',
      ruleVersionId: 'rule-any',
    });
  });
  it('BP-BLUEPRINT-0613-001 US-91.4: Scenario: a non-independent assessor is detected and refused', () => {
    let code = 'none';
    try {
      assertTvetAssessorAuthorized(
        tvetRuleFixture(),
        {
          staffId: 't1',
          qualifications: [
            {
              ruleVersionId: 'rule-1',
              unitKey: null,
              validFrom: new Date(0),
              validUntil: null,
              external: false,
            },
          ],
          trainerOfLearnerForUnit: true,
          declaredConflict: false,
        },
        { unitKey: 'u', now: new Date() },
      );
    } catch (e) {
      code = (e as { code: string }).code;
    }
    expect(code).toBe('COMPETENCY.ASSESSOR_NOT_INDEPENDENT');
  });
  it('BP-BLUEPRINT-0613-001 US-91.4: outcomes recorded under another rule version are not silently re-derived', () => {
    let code = 'none';
    try {
      deriveTvetCompetency(tvetRuleFixture(), [
        o('theory', 'C', { ruleVersionId: 'rule-0' }),
      ]);
    } catch (e) {
      code = (e as { code: string }).code;
    }
    expect(code).toBe('COMPETENCY.UNIT_VERSION_CONFLICT');
  });
});
