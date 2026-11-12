import { evaluateEngagementUse } from './lms-analytics-policy-guard.helper';
import { toReviewRequiredCueRow } from './legacy-risk-cue.helper';

/**
 * FR-006 (feature 63): low or incomplete engagement never creates an at-risk
 * state, a high-impact decision input or a notification automatically, and a
 * cue is never the sole basis of a decision.
 */
describe('FR-006 no automatic engagement decision', () => {
  it('allows an automatic SUGGESTED cue only', () => {
    expect(
      evaluateEngagementUse({
        origin: 'AUTOMATIC',
        useKind: 'CUE_SUGGEST',
        cueState: 'SUGGESTED',
        hasIndependentEvidence: false,
      }),
    ).toEqual({ allowed: true });
  });

  it.each([
    'AT_RISK_STATE',
    'SUSPENSION',
    'GRADE_CHANGE',
    'PLACEMENT',
    'REFERRAL',
    'FEE_ACTION',
    'LEARNER_NOTIFICATION',
    'GUARDIAN_NOTIFICATION',
  ] as const)('denies automatic %s', (useKind) => {
    expect(
      evaluateEngagementUse({
        origin: 'AUTOMATIC',
        useKind,
        cueState: 'CONFIRMED_BY_HUMAN',
        hasIndependentEvidence: true,
      }),
    ).toEqual({ allowed: false, code: 'ENGAGEMENT_AUTOMATIC_USE_FORBIDDEN' });
  });

  it('refuses a high-impact use until a human has confirmed the cue', () => {
    for (const cueState of [
      'SUGGESTED',
      'UNDER_REVIEW',
      'DISMISSED',
    ] as const) {
      expect(
        evaluateEngagementUse({
          origin: 'HUMAN_REVIEW',
          useKind: 'SUSPENSION',
          cueState,
          hasIndependentEvidence: true,
        }),
      ).toEqual({
        allowed: false,
        code: 'ENGAGEMENT_HUMAN_CONFIRMATION_REQUIRED',
      });
    }
  });

  it('refuses a confirmed cue that is the only basis for a decision', () => {
    expect(
      evaluateEngagementUse({
        origin: 'HUMAN_REVIEW',
        useKind: 'REFERRAL',
        cueState: 'CONFIRMED_BY_HUMAN',
        hasIndependentEvidence: false,
      }),
    ).toEqual({ allowed: false, code: 'ENGAGEMENT_CUE_SOLE_BASIS' });
  });

  it('allows a human-confirmed use with independent evidence', () => {
    expect(
      evaluateEngagementUse({
        origin: 'HUMAN_REVIEW',
        useKind: 'PLACEMENT',
        cueState: 'CONFIRMED_BY_HUMAN',
        hasIndependentEvidence: true,
      }),
    ).toEqual({ allowed: true });
  });

  it('refuses a non-SUGGESTED cue as a suggestion', () => {
    expect(
      evaluateEngagementUse({
        origin: 'AUTOMATIC',
        useKind: 'CUE_SUGGEST',
        cueState: 'CONFIRMED_BY_HUMAN',
        hasIndependentEvidence: true,
      }),
    ).toEqual({
      allowed: false,
      code: 'ENGAGEMENT_HUMAN_CONFIRMATION_REQUIRED',
    });
  });

  it('FR-006 the legacy at-risk output, now a projected cue, can only be an automatic SUGGESTED cue', () => {
    const projected = toReviewRequiredCueRow({
      id: 's1',
      name: 'Jane',
      admissionNumber: 'ADM9',
      class: 'Form 2',
      reasons: ['Poor attendance'],
    });
    expect(
      evaluateEngagementUse({
        origin: 'AUTOMATIC',
        useKind: 'CUE_SUGGEST',
        cueState: projected.cue.state,
        hasIndependentEvidence: false,
      }),
    ).toEqual({ allowed: true });
    expect(
      evaluateEngagementUse({
        origin: 'AUTOMATIC',
        useKind: 'AT_RISK_STATE',
        cueState: projected.cue.state,
        hasIndependentEvidence: true,
      }),
    ).toEqual({ allowed: false, code: 'ENGAGEMENT_AUTOMATIC_USE_FORBIDDEN' });
  });
});
