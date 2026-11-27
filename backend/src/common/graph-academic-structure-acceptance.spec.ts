// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  CORE_SCHOOL_OUTCOMES,
  evaluateCoreSchoolOutcome,
  stripClientOutputs,
  validateMaximum,
  validateWeight,
  computeContribution,
  parseExactDecimal,
  type Verdict,
} from '../common/graph-academic-structure-policy-helper';
import {
  publishOrSupersedePolicy,
  type PolicyVersion,
} from '../academic/assessment-policy-versions.helper';
import {
  defineAssessment,
  supersedeAssessment,
  type DefinitionDraft,
} from '../academic/assessment-definition-binding.helper';
import { evaluateScore } from '../common/graph-academic-structure-policy-helper';

function must<T>(verdict: Verdict<T>): T {
  if (!verdict.ok) throw new Error(`fixture refused: ${verdict.refusal}`);
  return verdict.value;
}

/** Synthetic fixture only (LB-07): no school's scale, weight or rounding value. */
const policyDraft = {
  effective_from: '2026-09-01',
  rounding_policy: 'HALF_UP_2DP',
  required_total: '100',
  weights: [
    { component_key: 'test', weight: '30' },
    { component_key: 'exam', weight: '70' },
  ],
  status_semantics: { ABSENT: 'EXCLUDED' as const },
};

const key = {
  period_id: 'term-1',
  subject_id: 'maths',
  cohort_id: 'grade-7-a',
  component_key: 'test',
};

const definition = (
  overrides: Partial<DefinitionDraft> = {},
): DefinitionDraft => ({
  ...key,
  policy_version_id: 'pol-1',
  max_score: '20',
  unit: 'marks',
  weight: '30',
  assessment_date: '2026-10-15',
  ...overrides,
});

const live = { has_live_assignment: true, existing: [] };

describe('BPA-ACADEMIC-STRUCTURE D5', () => {
  it('BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition', () => {
    const policies = must(
      publishOrSupersedePolicy([], policyDraft, 'pol-1', null),
    );
    const policy: PolicyVersion = policies[0];
    expect(
      defineAssessment(definition({ max_score: '0' }), policy, live, 'd1'),
    ).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    const v1 = must(defineAssessment(definition(), policy, live, 'd1'));
    expect(
      defineAssessment(definition(), policy, { ...live, existing: [v1] }, 'd2'),
    ).toEqual({
      ok: false,
      refusal: 'COLLISION',
    });
    const v2 = must(
      supersedeAssessment(
        v1,
        1,
        definition({ max_score: '25' }),
        policy,
        live,
        true,
      ),
    );
    expect(v2.next.version).toBe(2);
    expect(v1.max_score).toBe('20');
  });

  it('BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states', () => {
    const policy = must(
      publishOrSupersedePolicy([], policyDraft, 'pol-1', null),
    )[0];
    const max = must(validateMaximum('20'));
    expect(
      evaluateScore(
        { status: 'ENTERED', score: '-1' },
        max,
        policy.status_semantics,
      ),
    ).toEqual({
      ok: false,
      refusal: 'SCORE_OUT_OF_RANGE',
    });
    expect(
      evaluateScore({ status: 'BLANK' }, max, policy.status_semantics),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_ENTERED' },
    });
    expect(
      evaluateScore({ status: 'EXEMPT' }, max, policy.status_semantics),
    ).toEqual({
      ok: false,
      refusal: 'STATUS_UNDEFINED',
    });
  });

  it('BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade', () => {
    const policy = must(
      publishOrSupersedePolicy([], policyDraft, 'pol-1', null),
    )[0];
    const v1 = must(defineAssessment(definition(), policy, live, 'd1'));
    expect(
      supersedeAssessment(
        v1,
        0,
        definition({ max_score: '25' }),
        policy,
        live,
        false,
      ),
    ).toEqual({
      ok: false,
      refusal: 'STALE_BASE_VERSION',
    });
    expect(
      supersedeAssessment(
        v1,
        1,
        definition({ max_score: '25' }),
        policy,
        { ...live, has_live_assignment: false },
        false,
      ),
    ).toEqual({ ok: false, refusal: 'NO_ASSIGNMENT' });
  });

  it('BP-ASSESSMENT-POLICY-AC-001: Assessment policy: invalid weights, float error, changed scale and in-use supersession keep the exact prior interpretation', () => {
    const v1 = must(publishOrSupersedePolicy([], policyDraft, 'pol-1', null));
    expect(
      publishOrSupersedePolicy(
        v1,
        {
          ...policyDraft,
          effective_from: '2027-01-15',
          weights: [{ component_key: 'test', weight: '30' }],
        },
        'pol-2',
        1,
      ),
    ).toEqual({ ok: false, refusal: 'WEIGHTS_INCOMPLETE' });
    const v2 = must(
      publishOrSupersedePolicy(
        v1,
        { ...policyDraft, effective_from: '2027-01-15' },
        'pol-2',
        1,
      ),
    );
    expect(v2[0].effective_to).toBe('2027-01-15');
    expect(v2[1].version).toBe(2);
    expect(validateWeight(0.3)).toEqual({
      ok: false,
      refusal: 'WEIGHT_INVALID',
    });
  });

  it('BP-BLUEPRINT-0174-R02-AC-001: Assessment policy: Assessment scoring distinguishes missing, absent and exempt states', () => {
    const policy = must(
      publishOrSupersedePolicy([], policyDraft, 'pol-1', null),
    )[0];
    const max = must(validateMaximum('20'));
    expect(
      evaluateScore({ status: 'ABSENT' }, max, policy.status_semantics),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_COUNTED', status: 'ABSENT' },
    });
    expect(
      evaluateScore(
        { status: 'ENTERED', score: '0' },
        max,
        policy.status_semantics,
      ).ok,
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0175-R01-AC-001: Assessment policy: Grade arithmetic retains exact source, weights and rounding', () => {
    const contribution = computeContribution(
      must(parseExactDecimal('17')),
      must(validateMaximum('20')),
      must(validateWeight('30')),
    );
    expect(contribution.toString()).toBe('25.5');
    // Float-discriminating fixture (3 of 100 at 30 is exactly 0.9).
    expect(
      computeContribution(
        must(parseExactDecimal('3')),
        must(validateMaximum('100')),
        must(validateWeight('30')),
      ).toString(),
    ).toBe('0.9');
  });

  it('BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results', () => {
    const stripped = stripClientOutputs({
      score: '17',
      maximum: '20',
      weight: '30',
      total: '1',
      letter: 'F',
    });
    const contribution = computeContribution(
      must(parseExactDecimal(stripped.score)),
      must(validateMaximum(stripped.maximum)),
      must(validateWeight(stripped.weight)),
    );
    expect(contribution.toString()).toBe('25.5');
    expect(stripped).not.toHaveProperty('total');
  });

  it('BP-BLUEPRINT-0172-AC-001: Core-school boundary: a core-school parent id cannot activate tertiary or ranking outputs', () => {
    expect(Array.from(CORE_SCHOOL_OUTCOMES).length).toBeGreaterThan(0);
    for (const outcome of CORE_SCHOOL_OUTCOMES) {
      expect(
        evaluateCoreSchoolOutcome(
          { outcome, source_kind: 'CORE_SCHOOL_PARENT' },
          new Set(['CONTRACT-GPA']),
        ),
      ).toEqual({ ok: false, refusal: 'CORE_SCHOOL_OUTCOME_NOT_ENABLED' });
    }
  });
});
