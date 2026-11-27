import {
  assertTvetEvidenceUse,
  requireTvetEffectiveRule,
} from './tvet-competency-accommodation';
import { assertTvetAssessorAuthorized } from './tvet-competency-assessor';
import { deriveTvetCompetency } from './tvet-competency-derivation';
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

describe('US-91.3 composition under the accreditor rule and accommodations', () => {
  const practicalOnly = tvetRuleFixture({
    id: 'rule-p',
    components: [{ key: 'practical', evidenceForms: ['practical'] }],
    composition: { kind: 'all', components: ['practical'] },
    accommodations: [
      { key: 'sim', componentKey: 'practical', evidenceForm: 'simulation' },
    ],
  });
  it('BP-BLUEPRINT-0612-001 US-91.3: Scenario: a practical-only rule is assessable and a both-competent assumption is refused', () => {
    expect(
      deriveTvetCompetency(practicalOnly, [
        o('practical', 'C', { ruleVersionId: 'rule-p' }),
      ]).resultClass,
    ).toBe('competent');
    expect(code(() => requireTvetEffectiveRule(null))).toBe(
      'COMPETENCY.RULE_INVALID',
    );
    expect(
      code(() =>
        deriveTvetCompetency(practicalOnly, [
          o('theory', 'C', { ruleVersionId: 'rule-p' }),
        ]),
      ),
    ).toBe('COMPETENCY.COMPONENT_NOT_IN_RULE');
  });
  it('BP-BLUEPRINT-0612-001 US-91.3: Scenario: accessible alternatives preserve evidence and assessor authority', () => {
    const approval = {
      id: 'acc',
      accommodationKey: 'sim',
      studentId: 's',
      unitVersionId: 'uv',
      ruleVersionId: 'rule-p',
      approvedBy: 'officer',
      approvalReference: 'A-1',
      withdrawn: false,
    };
    const use = {
      componentKey: 'practical',
      evidenceForm: 'simulation',
      accommodationId: 'acc',
    };
    expect(
      assertTvetEvidenceUse(
        practicalOnly,
        use,
        { studentId: 's', unitVersionId: 'uv' },
        [approval],
      ),
    ).toBe(approval);
    expect(
      code(() =>
        assertTvetEvidenceUse(
          practicalOnly,
          { ...use, accommodationId: null },
          { studentId: 's', unitVersionId: 'uv' },
          [],
        ),
      ),
    ).toBe('COMPETENCY.ACCOMMODATION_UNAPPROVED');
    // The accommodation never relaxes who may assess.
    expect(
      code(() =>
        assertTvetAssessorAuthorized(
          practicalOnly,
          {
            staffId: 'x',
            qualifications: [],
            trainerOfLearnerForUnit: false,
            declaredConflict: false,
          },
          { unitKey: 'u', now: new Date() },
        ),
      ),
    ).toBe('COMPETENCY.ASSESSOR_NOT_QUALIFIED');
  });
});
