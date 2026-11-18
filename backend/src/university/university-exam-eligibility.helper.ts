/**
 * FR-014 eligibility vocabulary. A policy may only reference decision kinds from
 * this closed list. There is deliberately no numeric attendance threshold,
 * debt bar or good-standing rule: those values are not universal and are never
 * inferred here.
 */
export const ELIGIBILITY_RULE_REFS = [
  'attendance_decision',
  'prerequisite_decision',
  'attempt_decision',
  'accommodation_decision',
  'administrative_decision',
] as const;

export type EligibilityRuleRef = (typeof ELIGIBILITY_RULE_REFS)[number];

/** The only restriction scope: least-impact, limited to the exam sitting. */
export const RESTRICTION_SCOPE = 'exam_sitting_only';

/** A restriction in these states still applies to the registration. */
export const ACTIVE_RESTRICTION_STATUSES = ['in_effect', 'under_appeal'];

export interface EligibilityRestrictionRow {
  id: string;
  restriction_scope: string;
  restriction_status: string;
  notice_text: string;
}

export interface EligibilityOutcome {
  eligibility: 'eligible' | 'restricted';
  policy_version: number;
  referenced_decisions: string[];
  restrictions: EligibilityRestrictionRow[];
}

/**
 * Pure outcome: a registration is restricted only by an active, noticed
 * restriction. Policy references are reported, never evaluated into a threshold.
 */
export function evaluateEligibility(
  policy: { policy_version: number; rule_refs: string[] },
  restrictions: EligibilityRestrictionRow[],
): EligibilityOutcome {
  const active = restrictions.filter((r) =>
    ACTIVE_RESTRICTION_STATUSES.includes(r.restriction_status),
  );
  return {
    eligibility: active.length > 0 ? 'restricted' : 'eligible',
    policy_version: policy.policy_version,
    referenced_decisions: [...policy.rule_refs],
    restrictions: active.map((r) => ({
      id: r.id,
      restriction_scope: r.restriction_scope,
      restriction_status: r.restriction_status,
      notice_text: r.notice_text,
    })),
  };
}
