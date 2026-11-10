import { createHash } from 'node:crypto';

/**
 * Identity-opaque rights intake policy (feature-24 FR-015, US-24.3,
 * BP-RIGHTS-INTAKE-001). Pure, persistence-free decisions.
 *
 * Every intake answers the same neutral receipt whether or not the subject
 * exists, belongs to another tenant, or the requester is unverified, so the
 * response is never an existence oracle. At most one case exists per logical
 * request digest. A case opens only for a verified subject or a verified
 * authorised agent. The deadline clock starts only from a jurisdiction
 * profile (FR-010): with none, no clock origin is recorded and no number is
 * assumed. Rights operations stay disabled in FIRST_SCHOOL_PORTAL_V1
 * (LB-08-RIGHTS-MANUAL).
 */

export const RIGHTS_REQUEST_KINDS = [
  'ACCESS',
  'CORRECTION',
  'RESTRICTION',
  'ERASURE',
] as const;
export type RightsRequestKind = (typeof RIGHTS_REQUEST_KINDS)[number];

export type RequesterVerification =
  'VERIFIED_SUBJECT' | 'VERIFIED_AGENT' | 'UNVERIFIED';

/** The single neutral receipt. Identical bytes for every intake outcome. */
export const NEUTRAL_INTAKE_RECEIPT = Object.freeze({
  status: 'RECEIVED',
  message:
    'Your request has been received. The school will contact you if it needs more information.',
});
export const NEUTRAL_INTAKE_HTTP_STATUS = 202;

/**
 * The only response an intake returns to the requester. It ignores the decision
 * on purpose: every case effect (open, reconcile, none) gets the same bytes.
 */
export function neutralIntakeResponse(
  _decision: IntakeDecision,
): typeof NEUTRAL_INTAKE_RECEIPT {
  return NEUTRAL_INTAKE_RECEIPT;
}

/** Provisional planning values (feature-24 API Requirements; calibrated by LB-34). */
export const RIGHTS_INTAKE_PLANNING_LIMITS = Object.freeze({
  perPrincipalPerHour: 5,
  perProxyAddressPerHour: 20,
  perLogicalDigestPerDay: 3,
});

export interface LogicalRequestInput {
  tenantId: string;
  subjectRef: string;
  requestKind: RightsRequestKind;
}

/**
 * Digest of the logical request. Two submissions for the same subject and
 * kind in the same tenant produce the same digest, so they reconcile to one case.
 */
export function logicalRequestDigest(input: LogicalRequestInput): string {
  if (
    !(RIGHTS_REQUEST_KINDS as readonly string[]).includes(input.requestKind)
  ) {
    throw new Error('unsupported rights request kind');
  }
  const canonical = JSON.stringify([
    input.tenantId,
    input.subjectRef,
    input.requestKind,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

export type IntakeDecision =
  | { case_action: 'OPEN' }
  | { case_action: 'RECONCILE'; caseId: string }
  | { case_action: 'NONE' };

/**
 * Decides the case effect of one intake. The response to the requester is the
 * neutral receipt in every branch; this value is internal and never returned.
 */
export function decideIntake(params: {
  verification: RequesterVerification;
  existingCaseId: string | null;
}): IntakeDecision {
  if (params.verification === 'UNVERIFIED') {
    return { case_action: 'NONE' };
  }
  if (params.existingCaseId !== null) {
    return { case_action: 'RECONCILE', caseId: params.existingCaseId };
  }
  return { case_action: 'OPEN' };
}

/**
 * Deadline clock origin. A deadline exists only when the tenant's jurisdiction
 * profile is present (FR-010); the counsel matrix supplies every value.
 */
export function deadlineClockFor(
  jurisdiction: { rights_deadline_policy_ref: string } | null,
):
  | { status: 'STARTED'; policyRef: string }
  | { status: 'UNAVAILABLE_PENDING_MATRIX' } {
  if (!jurisdiction || !jurisdiction.rights_deadline_policy_ref.trim()) {
    return { status: 'UNAVAILABLE_PENDING_MATRIX' };
  }
  return {
    status: 'STARTED',
    policyRef: jurisdiction.rights_deadline_policy_ref,
  };
}
