// FR-002 (BP-ASSESSMENT-DEFINE-001): a versioned assessment definition; invalid or colliding
// input retains one valid definition; a blank score is never zero or complete by implication.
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

const draft = (o: Partial<DefinitionDraft> = {}): DefinitionDraft => ({
  period_id: 'term-1',
  subject_id: 'maths',
  cohort_id: 'grade-7-a',
  component_key: 'test',
  policy_version_id: 'pol-1',
  max_score: '20',
  unit: 'marks',
  weight: '30',
  assessment_date: '2026-10-15',
  ...o,
});
const facts = { has_live_assignment: true, existing: [] };

describe('BP-ASSESSMENT-DEFINE-001 FR-002', () => {
  it('BP-ASSESSMENT-DEFINE-001 FR-002: a valid draft becomes version 1 bound to period, subject, cohort, policy, maximum, unit and weight', () => {
    const v1 = must(defineAssessment(draft(), policy, facts, 'def-1'));
    expect(v1).toMatchObject({
      version: 1,
      supersedes_version: null,
      period_id: 'term-1',
      subject_id: 'maths',
      cohort_id: 'grade-7-a',
      policy_version_id: 'pol-1',
      max_score: '20',
      unit: 'marks',
      weight: '30',
    });
  });

  it('BP-ASSESSMENT-DEFINE-001 FR-002: invalid total, weight, date and stale policy are each refused with their own reason', () => {
    const refused = (o: Partial<DefinitionDraft>) =>
      defineAssessment(draft(o), policy, facts, 'def-1');
    expect(refused({ max_score: '0' })).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(refused({ max_score: '-5' })).toEqual({
      ok: false,
      refusal: 'MAX_NOT_POSITIVE',
    });
    expect(refused({ weight: '120' })).toEqual({
      ok: false,
      refusal: 'WEIGHT_INVALID',
    });
    expect(refused({ assessment_date: '2026-08-31' })).toEqual({
      ok: false,
      refusal: 'DATE_INVALID',
    });
    expect(refused({ policy_version_id: 'pol-0' })).toEqual({
      ok: false,
      refusal: 'POLICY_STALE',
    });
    // positive control: the unmodified draft is accepted
    expect(refused({}).ok).toBe(true);
  });

  it('BP-ASSESSMENT-DEFINE-001 FR-002: a collision with an existing definition is refused and the existing one is unchanged', () => {
    const v1 = must(defineAssessment(draft(), policy, facts, 'def-1'));
    const snapshot = JSON.stringify(v1);
    expect(
      defineAssessment(draft(), policy, { ...facts, existing: [v1] }, 'def-2'),
    ).toEqual({ ok: false, refusal: 'COLLISION' });
    expect(JSON.stringify(v1)).toBe(snapshot);
  });

  it('BP-ASSESSMENT-DEFINE-001 FR-002: an in-use change supersedes with version 2 and keeps version 1 interpretable', () => {
    const v1 = must(defineAssessment(draft(), policy, facts, 'def-1'));
    const out = must(
      supersedeAssessment(
        v1,
        1,
        draft({ max_score: '25' }),
        policy,
        facts,
        true,
      ),
    );
    expect(out.next).toMatchObject({
      version: 2,
      supersedes_version: 1,
      max_score: '25',
    });
    expect(out.in_use).toBe(true);
    expect(out.prior_version_retained).toBe(true);
    expect(v1.max_score).toBe('20');
  });

  it('BP-ASSESSMENT-DEFINE-001 FR-002: a stale base, removed assignment or newer policy fails the change and writes nothing', () => {
    const v1 = must(defineAssessment(draft(), policy, facts, 'def-1'));
    const change = draft({ max_score: '25' });
    expect(supersedeAssessment(v1, 0, change, policy, facts, false)).toEqual({
      ok: false,
      refusal: 'STALE_BASE_VERSION',
    });
    expect(
      supersedeAssessment(
        v1,
        1,
        change,
        policy,
        { ...facts, has_live_assignment: false },
        false,
      ),
    ).toEqual({ ok: false, refusal: 'NO_ASSIGNMENT' });
    expect(
      supersedeAssessment(
        v1,
        1,
        change,
        { ...policy, id: 'pol-2', version: 2 },
        facts,
        false,
      ),
    ).toEqual({ ok: false, refusal: 'POLICY_STALE' });
  });

  it('BP-ASSESSMENT-DEFINE-001 FR-002: a blank score is not entered, never zero or complete; an out-of-range score is refused', () => {
    const max = must(validateMaximum('20'));
    expect(
      evaluateScore({ status: 'BLANK' }, max, policy.status_semantics),
    ).toEqual({
      ok: true,
      value: { kind: 'NOT_ENTERED' },
    });
    expect(
      evaluateScore(
        { status: 'ENTERED', score: '0' },
        max,
        policy.status_semantics,
      ),
    ).not.toEqual({
      ok: true,
      value: { kind: 'NOT_ENTERED' },
    });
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
  });
});
