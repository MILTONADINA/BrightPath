import { defineAssessment } from './assessment-definition-binding.helper';

const policy = {
  id: 'pol',
  version: 1,
  effective_from: '2026-01-01',
  effective_to: null,
  rounding_policy: 'HALF_UP_2DP',
  required_total: '1',
  weights: [{ component_key: 'cw', weight: '1.0000' }],
  status_semantics: {},
};

const draft = {
  policy_version_id: 'pol',
  component_key: 'cw',
  max_score: '100',
  weight: '1',
  unit: '   ',
  assessment_date: '2026-02-01',
  organization_id: 'sch',
  period_id: 'per',
  subject_id: 'sub',
  cohort_id: 'coh',
};

describe('definition field validation', () => {
  it('refuses a blank unit', () => {
    const verdict = defineAssessment(
      draft as never,
      policy as never,
      { has_live_assignment: true, existing: [] } as never,
      'def-1',
    );
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.refusal).toBe('UNIT_REQUIRED');
  });

  it('refuses a weight that is not the policy weight', () => {
    const verdict = defineAssessment(
      { ...draft, unit: 'mark', weight: '0.5' } as never,
      policy as never,
      { has_live_assignment: true, existing: [] } as never,
      'def-1',
    );
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.refusal).toBe('WEIGHT_POLICY_MISMATCH');
  });
});
