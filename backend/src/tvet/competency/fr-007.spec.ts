import {
  assertTvetAssessorAuthorized,
  assertTvetOutcomeNotRecorded,
  assertTvetVocabularyValue,
  tvetSecondAssessorAwaited,
  type TvetAssessorContext,
} from './tvet-competency-assessor';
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

describe('FR-007 qualified, independent assessors and immutable outcomes', () => {
  const rule = tvetRuleFixture();
  const now = new Date('2026-11-10T12:00:00Z');
  const ctx = (
    over: Partial<TvetAssessorContext> = {},
  ): TvetAssessorContext => ({
    staffId: 'a1',
    qualifications: [
      {
        ruleVersionId: 'rule-1',
        unitKey: null,
        validFrom: new Date('2026-01-01'),
        validUntil: new Date('2027-01-01'),
        external: false,
      },
    ],
    trainerOfLearnerForUnit: false,
    declaredConflict: false,
    ...over,
  });
  const target = { unitKey: 'u1', now };

  it('BP-BLUEPRINT-0613-001 FR-007 a currently qualified independent assessor is accepted', () => {
    expect(code(() => assertTvetAssessorAuthorized(rule, ctx(), target))).toBe(
      'none',
    );
  });
  it('BP-BLUEPRINT-0613-001 FR-007 an expired or absent qualification is refused as not qualified', () => {
    const expired = ctx({
      qualifications: [
        {
          ruleVersionId: 'rule-1',
          unitKey: null,
          validFrom: new Date('2025-01-01'),
          validUntil: new Date('2026-01-01'),
          external: false,
        },
      ],
    });
    expect(
      code(() => assertTvetAssessorAuthorized(rule, expired, target)),
    ).toBe('COMPETENCY.ASSESSOR_NOT_QUALIFIED');
    expect(
      code(() =>
        assertTvetAssessorAuthorized(rule, ctx({ qualifications: [] }), target),
      ),
    ).toBe('COMPETENCY.ASSESSOR_NOT_QUALIFIED');
  });
  it('BP-BLUEPRINT-0613-001 FR-007 the trainer of the learner, or a declared conflict, is refused as not independent', () => {
    expect(
      code(() =>
        assertTvetAssessorAuthorized(
          rule,
          ctx({ trainerOfLearnerForUnit: true }),
          target,
        ),
      ),
    ).toBe('COMPETENCY.ASSESSOR_NOT_INDEPENDENT');
    expect(
      code(() =>
        assertTvetAssessorAuthorized(
          rule,
          ctx({ declaredConflict: true }),
          target,
        ),
      ),
    ).toBe('COMPETENCY.ASSESSOR_NOT_INDEPENDENT');
  });
  it('BP-BLUEPRINT-0613-001 FR-007 an outcome is never overwritten by its assessor', () => {
    expect(
      code(() =>
        assertTvetOutcomeNotRecorded(
          [{ componentKey: 'theory', assessorId: 'a1' }],
          'theory',
          'a1',
        ),
      ),
    ).toBe('COMPETENCY.OUTCOME_IMMUTABLE');
  });
  it('BP-BLUEPRINT-0613-001 FR-007 only the exact accreditor vocabulary is accepted', () => {
    expect(code(() => assertTvetVocabularyValue(rule, 'competent'))).toBe(
      'COMPETENCY.RULE_INVALID',
    );
    expect(code(() => assertTvetVocabularyValue(rule, 'C'))).toBe('none');
  });
  it('BP-BLUEPRINT-0613-001 FR-007 a required second assessor keeps a single opinion pending', () => {
    const r = tvetRuleFixture({
      assessorAuthority: {
        requireQualification: true,
        requireIndependence: true,
        requireSecondAssessor: true,
      },
    });
    const one = [o('theory', 'C'), o('practical', 'C')];
    expect(
      deriveTvetCompetency(r, one, tvetSecondAssessorAwaited(r, one)).state,
    ).toBe('pending');
    const two = [
      ...one,
      o('theory', 'C', { assessorId: 'a2' }),
      o('practical', 'C', { assessorId: 'a2' }),
    ];
    expect(
      deriveTvetCompetency(r, two, tvetSecondAssessorAwaited(r, two)),
    ).toMatchObject({
      state: 'assessed',
      result: 'C',
    });
  });
});
