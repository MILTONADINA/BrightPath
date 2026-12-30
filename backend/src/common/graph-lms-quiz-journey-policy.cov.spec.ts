import {
  checkAccessibility,
  checkPolicies,
  LMS_QUIZ_POLICY_KINDS,
} from './graph-lms-quiz-journey-policy-helper';

describe('LMS quiz journey policy coverage gaps', () => {
  it('reports a quiz without questions as inaccessible', () => {
    expect(checkAccessibility([])).toEqual([
      { class: 'accessibility', detail: 'NO_QUESTIONS' },
    ]);
  });

  it('reports missing and ambiguous policy bindings per kind', () => {
    const [first, second] = LMS_QUIZ_POLICY_KINDS;
    const bind = (kind: typeof first) => ({
      kind,
      policyVersionId: 'v',
      approved: true,
      current: true,
    });
    const reasons = checkPolicies([bind(first), bind(first), bind(second)]);
    expect(reasons).toContainEqual({
      class: 'policy',
      detail: 'POLICY_AMBIGUOUS',
      ref: first,
    });
    expect(reasons.filter((r) => r.detail === 'POLICY_MISSING')).toHaveLength(
      LMS_QUIZ_POLICY_KINDS.length - 2,
    );
    expect(reasons.some((r) => r.ref === second)).toBe(false);
  });
});
