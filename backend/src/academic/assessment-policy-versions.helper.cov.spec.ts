import {
  publishOrSupersedePolicy,
  validatePolicyDraft,
} from './assessment-policy-versions.helper';

const draft = {
  organization_id: 'sch',
  effective_from: '2026-01-01',
  rounding_policy: 'NOT_A_POLICY',
  weights: [{ component_key: 'cw', weight: '1' }],
  required_total: '1',
  status_semantics: {},
  descriptor_profile_key: 'k',
};

describe('policy draft validation gaps', () => {
  it('refuses an unknown rounding policy', () => {
    const verdict = validatePolicyDraft(draft as never);
    expect(verdict.ok).toBe(false);
  });

  it('refuses a supersede when no version is still open', () => {
    const valid = {
      ...draft,
      rounding_policy: 'HALF_UP_2DP',
      effective_from: '2026-03-01',
    };
    expect(validatePolicyDraft(valid as never).ok).toBe(true);
    const verdict = publishOrSupersedePolicy(
      [
        {
          ...valid,
          id: 'p',
          version: 1,
          effective_to: '2026-02-01',
          effective_from: '2026-01-01',
        },
      ] as never,
      valid as never,
      'p2',
      1,
    );
    expect(verdict.ok).toBe(false);
  });
});
