/**
 * BPB-RESEARCH-SUPERVISION FR-020 / FR-021 / US-77.12 - capstone rules.
 *
 * Pure verdicts. A capstone follows an independently versioned CapstoneRule with
 * NO defaults for duration or examiner requirements. Ethics, safety, privacy, IP,
 * accessibility and integrity authorities are required for the affected activity
 * whatever the level label: an "undergraduate" label is never an input to the
 * check. A capstone steps through proposal, supervisor assignment, research or
 * development, report submission and presentation in order; a missing predecessor
 * leaves the step pending. A presentation contributes to a grade or award only
 * through the exact published rule and only with an approved assessment result.
 *
 * Spec: features/feature-77-research-supervision.md FR-020, FR-021, US-77.12,
 * Edge Cases (capstone with no external examiner: allowed only if the rule says so).
 */

export const CAPSTONE_AUTHORITIES = [
  'ethics',
  'safety',
  'privacy',
  'ip',
  'accessibility',
  'integrity',
] as const;
export type CapstoneAuthority = (typeof CAPSTONE_AUTHORITIES)[number];

export const CAPSTONE_STEPS = [
  'proposal',
  'supervisor_assignment',
  'research_or_development',
  'report_submission',
  'presentation',
] as const;
export type CapstoneStep = (typeof CAPSTONE_STEPS)[number];

export interface CapstoneRule {
  readonly version: string;
  /** Null means the programme has not decided: refuse, never default. */
  readonly durationDays: number | null;
  /** Null means not decided. 'none' is an explicit rule decision that no examiner is needed. */
  readonly examinerRequirement: 'external' | 'internal' | 'none' | null;
  readonly requiredAuthorities: readonly CapstoneAuthority[];
}

export type CapstoneVerdict =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly code: 'RULE_NOT_CONFIGURED' | 'AUTHORITY_MISSING';
      readonly missing: readonly CapstoneAuthority[];
    };

/**
 * Decides an activity under the capstone rule. The label is deliberately not an
 * argument: it cannot relax a required authority.
 */
export function evaluateCapstoneActivity(
  rule: CapstoneRule | null,
  authoritiesHeld: readonly CapstoneAuthority[],
): CapstoneVerdict {
  if (
    rule === null ||
    rule.durationDays === null ||
    rule.examinerRequirement === null
  ) {
    return { allowed: false, code: 'RULE_NOT_CONFIGURED', missing: [] };
  }
  const missing = CAPSTONE_AUTHORITIES.filter(
    (authority) =>
      rule.requiredAuthorities.includes(authority) &&
      !authoritiesHeld.includes(authority),
  );
  if (missing.length > 0)
    return { allowed: false, code: 'AUTHORITY_MISSING', missing };
  return { allowed: true };
}

export type CapstoneStepState = 'done' | 'pending' | 'open';

/** Returns the state of every step; a step is open only when every predecessor is done. */
export function capstoneProgression(
  completed: readonly CapstoneStep[],
): Readonly<Record<CapstoneStep, CapstoneStepState>> {
  const state = {} as Record<CapstoneStep, CapstoneStepState>;
  let predecessorsDone = true;
  for (const step of CAPSTONE_STEPS) {
    if (completed.includes(step)) {
      state[step] = 'done';
    } else {
      state[step] = predecessorsDone ? 'open' : 'pending';
      predecessorsDone = false;
    }
  }
  return state;
}

export interface PresentationOutcome {
  readonly assessmentResultApproved: boolean;
}

/**
 * A presentation contributes to a grade or award only when the exact published rule
 * includes the assessment and an approved result exists. Otherwise the contribution
 * is zero: a presentation never grades itself.
 */
export function capstoneAwardContribution(
  outcome: PresentationOutcome | null,
  publishedRuleIncludesAssessment: boolean | null,
): { readonly contributes: boolean } {
  if (publishedRuleIncludesAssessment !== true) return { contributes: false };
  return { contributes: outcome !== null && outcome.assessmentResultApproved };
}
