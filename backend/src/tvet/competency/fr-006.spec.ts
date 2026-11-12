import {
  assertTvetAccommodationDefined,
  assertTvetEvidenceUse,
  requireTvetEffectiveRule,
  type TvetAccommodationRecord,
} from './tvet-competency-accommodation';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('FR-006 accommodations need approval and preserve evidence and authority', () => {
  const rule = tvetRuleFixture({
    components: [
      { key: 'theory', evidenceForms: ['written'] },
      { key: 'practical', evidenceForms: ['practical'] },
    ],
  });
  const binding = { studentId: 's1', unitVersionId: 'uv1' };
  const approved: TvetAccommodationRecord = {
    id: 'acc1',
    accommodationKey: 'oral-alt',
    studentId: 's1',
    unitVersionId: 'uv1',
    ruleVersionId: 'rule-1',
    approvedBy: 'officer',
    approvalReference: 'APP-7',
    withdrawn: false,
  };
  const code = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      return (e as { code?: string }).code;
    }
    return 'none';
  };

  it('an accessible alternative without an approval record is refused, naming the approval', () => {
    expect(
      code(() =>
        assertTvetEvidenceUse(
          rule,
          {
            componentKey: 'theory',
            evidenceForm: 'oral',
            accommodationId: null,
          },
          binding,
          [],
        ),
      ),
    ).toBe('COMPETENCY.ACCOMMODATION_UNAPPROVED');
  });
  it('an approved alternative is accepted for the same component only', () => {
    expect(
      assertTvetEvidenceUse(
        rule,
        {
          componentKey: 'theory',
          evidenceForm: 'oral',
          accommodationId: 'acc1',
        },
        binding,
        [approved],
      ),
    ).toBe(approved);
    expect(
      code(() =>
        assertTvetEvidenceUse(
          rule,
          {
            componentKey: 'practical',
            evidenceForm: 'oral',
            accommodationId: 'acc1',
          },
          binding,
          [approved],
        ),
      ),
    ).toBe('COMPETENCY.ACCOMMODATION_UNAPPROVED');
  });
  it('an approval for another learner or a withdrawn approval is refused', () => {
    for (const rec of [
      { ...approved, studentId: 's2' },
      { ...approved, withdrawn: true },
    ]) {
      expect(
        code(() =>
          assertTvetEvidenceUse(
            rule,
            {
              componentKey: 'theory',
              evidenceForm: 'oral',
              accommodationId: 'acc1',
            },
            binding,
            [rec],
          ),
        ),
      ).toBe('COMPETENCY.ACCOMMODATION_UNAPPROVED');
    }
  });
  it('an accommodation the rule does not define cannot be approved', () => {
    expect(
      code(() => assertTvetAccommodationDefined(rule, 'skip-practical')),
    ).toBe('COMPETENCY.ACCOMMODATION_UNAPPROVED');
  });
  it('no rule in force refuses rather than assuming both-competent', () => {
    expect(code(() => requireTvetEffectiveRule(null))).toBe(
      'COMPETENCY.RULE_INVALID',
    );
  });
});
