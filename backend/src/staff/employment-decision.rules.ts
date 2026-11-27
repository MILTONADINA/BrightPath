import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * High-impact decision kinds (feature-16 FR-006, Key Entities). The kind is chosen
 * by the human decider in the request; no code path derives it from a finding
 * outcome, complaint category, history, sentiment, cost estimate or model score.
 */
export const EMPLOYMENT_DECISION_KINDS = [
  'sanction',
  'dismissal',
  'redundancy',
] as const;
export type EmploymentDecisionKind = (typeof EMPLOYMENT_DECISION_KINDS)[number];

/** The employee's own response, or an accommodation request (FR-006, FR-011). */
export const EMPLOYMENT_RESPONSE_KINDS = [
  'response',
  'accommodation_request',
] as const;
export type EmploymentResponseKind = (typeof EMPLOYMENT_RESPONSE_KINDS)[number];

/** The policy kind that gates every decision (FR-022). */
export const DECISION_POLICY_KIND = 'employment_decision' as const;

/** Closed list of decision gates; a 422 enumerates the unmet ones. */
export const EMPLOYMENT_DECISION_GATES = [
  'decision_policy_published',
  'decider_authority_current',
  'decider_independent',
  'finding_recorded',
  'finding_upheld',
  'finding_current',
  'redundancy_proposal_recorded',
  'employee_response_or_waiver',
  'required_reviews_resolved',
  'case_investigation_opened',
] as const;
export type EmploymentDecisionGate = (typeof EMPLOYMENT_DECISION_GATES)[number];

/**
 * A committed decision has no employment, transition or payroll effect in this build
 * (FR-006, FR-007): no approved path links a decision to an effective exit yet.
 */
export const EMPLOYMENT_DECISION_EFFECT = {
  employmentEnded: false,
  transitionRecorded: false,
  payrollWrite: false,
} as const;

export interface DecisionPolicyRules {
  responseWaiverStep: boolean;
  requiredReviews: string[];
}

const REVIEW_KIND = /^[a-z][a-z0-9_]{0,39}$/;

/**
 * Reads the two decision-process keys a competent authority may publish. Any other
 * shape for these keys makes the policy unusable, which keeps decisions disabled
 * (fail closed, FR-022). The product supplies no default reviews or waiver step.
 */
export function parseDecisionPolicyRules(
  rules: Prisma.JsonValue,
): DecisionPolicyRules | null {
  if (rules === null || typeof rules !== 'object' || Array.isArray(rules)) {
    return null;
  }
  const waiver = rules.response_waiver_step;
  const reviews = rules.required_reviews;
  if (waiver !== undefined && typeof waiver !== 'boolean') return null;
  if (
    reviews !== undefined &&
    (!Array.isArray(reviews) ||
      !reviews.every((r) => typeof r === 'string' && REVIEW_KIND.test(r)))
  ) {
    return null;
  }
  return {
    responseWaiverStep: waiver === true,
    requiredReviews: (reviews as string[] | undefined) ?? [],
  };
}

/** Facts read at effect time inside the decision transaction. */
export interface DecisionGateFacts {
  kind: EmploymentDecisionKind;
  policyRules: DecisionPolicyRules | null;
  authorityCurrent: boolean;
  deciderConflicted: boolean;
  finding: { upheld: boolean; current: boolean } | null;
  proposalRecorded: boolean;
  responseOrWaiverRecorded: boolean;
  providedReviewKinds: readonly string[];
  /** null when the matter is not linked to a complaint case. */
  caseInvestigationOpened: boolean | null;
}

/** Every unmet gate, in the closed order above. Never short-circuits. */
export function missingDecisionGates(
  facts: DecisionGateFacts,
): EmploymentDecisionGate[] {
  const missing: EmploymentDecisionGate[] = [];
  if (!facts.policyRules) missing.push('decision_policy_published');
  if (!facts.authorityCurrent) missing.push('decider_authority_current');
  if (facts.deciderConflicted) missing.push('decider_independent');
  if (facts.kind === 'redundancy') {
    if (!facts.proposalRecorded) missing.push('redundancy_proposal_recorded');
  } else if (!facts.finding) {
    missing.push('finding_recorded');
  } else {
    if (!facts.finding.upheld) missing.push('finding_upheld');
    if (!facts.finding.current) missing.push('finding_current');
  }
  if (!facts.responseOrWaiverRecorded) {
    missing.push('employee_response_or_waiver');
  }
  const required = facts.policyRules?.requiredReviews ?? [];
  if (!required.every((kind) => facts.providedReviewKinds.includes(kind))) {
    missing.push('required_reviews_resolved');
  }
  if (facts.caseInvestigationOpened === false) {
    missing.push('case_investigation_opened');
  }
  return missing;
}

/** 422 with the unmet gates enumerated; case evidence is left untouched. */
export function assertDecisionGatesSatisfied(
  missing: readonly EmploymentDecisionGate[],
): void {
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_DECISION_GATES_MISSING,
      'The decision cannot be committed until every required gate is satisfied',
      { missing_gates: [...missing] },
    );
  }
}

/**
 * Effect-time conflict check (FR-020): the decider may not be the subject, the
 * complainant, the investigator, the finding officer or the redundancy proposer.
 */
export function isDeciderConflicted(input: {
  actorUserId: string;
  actorStaffId: string | null;
  subjectStaffId: string;
  complainantStaffId: string | null;
  investigatorStaffId: string | null;
  findingOfficerUserId: string | null;
  proposerUserId: string | null;
}): boolean {
  const staffConflict =
    input.actorStaffId !== null &&
    [
      input.subjectStaffId,
      input.complainantStaffId,
      input.investigatorStaffId,
    ].includes(input.actorStaffId);
  const userConflict = [
    input.findingOfficerUserId,
    input.proposerUserId,
  ].includes(input.actorUserId);
  return staffConflict || userConflict;
}

/** Exactly one matter: a finding or a redundancy proposal (400 otherwise). */
export function assertExactlyOneMatter(
  findingId: string | undefined,
  proposalId: string | undefined,
): void {
  if (Boolean(findingId) === Boolean(proposalId)) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_MATTER_INVALID,
      'Name exactly one matter: finding_id or redundancy_proposal_id',
    );
  }
}

/** A redundancy is decided on a proposal; a sanction or dismissal on a finding. */
export function assertMatterFitsKind(
  kind: EmploymentDecisionKind,
  proposalId: string | undefined,
): void {
  if ((kind === 'redundancy') !== Boolean(proposalId)) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_MATTER_INVALID,
      'A redundancy decision names a redundancy proposal; a sanction or dismissal names a finding',
    );
  }
}

/** The waiver step exists only where the bound policy version defines it. */
export function assertWaiverStepDefined(
  rules: DecisionPolicyRules | null,
): void {
  if (!rules?.responseWaiverStep) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_WAIVER_NOT_DEFINED,
      'The published decision policy defines no response waiver step; silence is never a waiver',
    );
  }
}

export function intentConflict(what: string): never {
  throw new DomainException(
    ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
    `This intent id was already used for a different ${what}`,
  );
}

export function employmentRecordNotFound(what: string): never {
  throw new DomainException(
    ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
    `${what} not found`,
  );
}
