// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  defineAssessment,
  supersedeAssessment,
  type DefinitionDraft,
} from './assessment-definition-binding.helper';
import type { PolicyVersion } from './assessment-policy-versions.helper';
import {
  evaluateScore,
  validateMaximum,
  type Verdict,
} from '../common/graph-academic-structure-policy-helper';

function must<T>(verdict: Verdict<T>): T {
  if (!verdict.ok) throw new Error(`fixture refused: ${verdict.refusal}`);
  return verdict.value;
}

const policy: PolicyVersion = {
  id: 'pol-1',
  version: 1,
  effective_from: '2026-09-01',
  effective_to: null,
  rounding_policy: 'HALF_UP_2DP',
  required_total: '100',
  weights: [
    { component_key: 'test', weight: '30' },
    { component_key: 'exam', weight: '70' },
  ],
  status_semantics: { ABSENT: 'EXCLUDED' },
};

const key = {
  period_id: 'term-1',
  subject_id: 'maths',
  cohort_id: 'grade-7-a',
  component_key: 'test',
};

const draft = (overrides: Partial<DefinitionDraft> = {}): DefinitionDraft => ({
  ...key,
  policy_version_id: 'pol-1',
  max_score: '20',
  unit: 'marks',
  weight: '30',
  assessment_date: '2026-10-15',
  ...overrides,
});

const facts = { has_live_assignment: true, existing: [] };

describe('BPA-ACADEMIC-STRUCTURE D3', () => {
  it('BP-ASSESSMENT-DEFINE-AC-001: Assessment definition: invalid total, weight or date, collision, stale policy and in-use change keep one valid definition', () => {
    expect(
      defineAssessment(draft({ max_score: '0' }), policy, facts, 'def-1'),
    ).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(
      defineAssessment(draft({ weight: '120' }), policy, facts, 'def-1'),
    ).toEqual({
      ok: false,
      refusal: 'WEIGHT_INVALID',
    });
    expect(
      defineAssessment(
        draft({ assessment_date: '2026-08-31' }),
        policy,
        facts,
        'def-1',
      ),
    ).toEqual({
      ok: false,
      refusal: 'DATE_INVALID',
    });
    expect(
      defineAssessment(
        draft({ policy_version_id: 'pol-0' }),
        policy,
        facts,
        'def-1',
      ),
    ).toEqual({
      ok: false,
      refusal: 'POLICY_STALE',
    });
    expect(
      defineAssessment(draft({ max_score: 20 }), policy, facts, 'def-1'),
    ).toEqual({
      ok: false,
      refusal: 'NUMERIC_INVALID',
    });
    // Valid definition succeeds once.
    const v1 = must(defineAssessment(draft(), policy, facts, 'def-1'));
    expect(v1).toMatchObject({
      version: 1,
      supersedes_version: null,
      max_score: '20',
      weight: '30',
    });
    // Same collision key while v1 exists is refused.
    expect(
      defineAssessment(draft(), policy, { ...facts, existing: [v1] }, 'def-2'),
    ).toEqual({
      ok: false,
      refusal: 'COLLISION',
    });
    // In-use change creates version 2 and keeps version 1 interpretable.
    const outcome = must(
      supersedeAssessment(
        v1,
        1,
        draft({ max_score: '25' }),
        policy,
        facts,
        true,
      ),
    );
    expect(outcome.next).toMatchObject({
      version: 2,
      supersedes_version: 1,
      max_score: '25',
    });
    expect(outcome.in_use).toBe(true);
    expect(outcome.prior_version_retained).toBe(true);
    expect(v1.max_score).toBe('20'); // prior version unchanged
  });

  it('BP-BLUEPRINT-0174-R01-AC-001: Assessment definition: Assessment scoring distinguishes missing, absent and exempt states', () => {
    const v1 = must(
      defineAssessment(draft({ max_score: '20' }), policy, facts, 'def-1'),
    );
    const max = must(validateMaximum(v1.max_score));
    expect(
      evaluateScore(
        { status: 'ENTERED', score: '21' },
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
      evaluateScore({ status: 'ABSENT' }, max, policy.status_semantics),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_COUNTED', status: 'ABSENT' },
    });
    // Zero maximum refused at definition.
    expect(
      defineAssessment(draft({ max_score: '0' }), policy, facts, 'def-9'),
    ).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
  });

  it('BP-BLUEPRINT-0180-R02-AC-001: Assessment definition: Stale academic inputs cannot commit a grade', () => {
    const v1 = must(defineAssessment(draft(), policy, facts, 'def-1'));
    // Stale base version: CAS rejects, nothing written, the stored version is untouched.
    expect(
      supersedeAssessment(
        v1,
        0,
        draft({ max_score: '25' }),
        policy,
        facts,
        false,
      ),
    ).toEqual({ ok: false, refusal: 'STALE_BASE_VERSION' });
    // Assignment removed between draft and commit: refused before any write.
    expect(
      supersedeAssessment(
        v1,
        1,
        draft({ max_score: '25' }),
        policy,
        { ...facts, has_live_assignment: false },
        false,
      ),
    ).toEqual({ ok: false, refusal: 'NO_ASSIGNMENT' });
    // Policy changed between draft and commit: the draft names the old policy.
    const newerPolicy: PolicyVersion = { ...policy, id: 'pol-2', version: 2 };
    expect(
      supersedeAssessment(
        v1,
        1,
        draft({ max_score: '25' }),
        newerPolicy,
        facts,
        false,
      ),
    ).toEqual({ ok: false, refusal: 'POLICY_STALE' });
  });
});
