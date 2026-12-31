/**
 * BPB-LMS-ASSIGNMENT-MODEL (feature 65): the exact capabilities the new assignment
 * operations require. A role label, a role rank or a teacher title grants none of them:
 * authority comes only from an explicit grant (OWNER-GRANT-001, undecided).
 *
 * Grants are DENY-BY-DEFAULT. No grant exists until the owner decides the grant model,
 * so every operation guarded by one of these capabilities refuses with
 * LMS_CAPABILITY_DENIED. The release profile (FIRST_SCHOOL_PORTAL_V1) lists none of
 * these operations either, so the contract ships dormant.
 */
export const LMS_ASSIGNMENT_MODEL_CAPABILITIES = {
  PUBLISH: 'lms.assignment.publish',
  EXTEND: 'lms.assignment.extend',
  ATTEMPT_CREATE: 'lms.assignment.attempt.create',
  ATTEMPT_WITHDRAW: 'lms.assignment.attempt.withdraw',
  ATTEMPT_AUDIT_READ: 'lms.assignment.attempt.audit.read',
  LATENESS_READ: 'lms.assignment.lateness.read',
  LATENESS_DECIDE: 'lms.assignment.lateness.decide',
} as const;

export type LmsAssignmentModelCapability =
  (typeof LMS_ASSIGNMENT_MODEL_CAPABILITIES)[keyof typeof LMS_ASSIGNMENT_MODEL_CAPABILITIES];

export interface LmsCapabilityQuery {
  tenantId: string;
  /** The school of the record being acted on (feature 65 FR-008). */
  organizationId: string;
  userId: string;
  capability: LmsAssignmentModelCapability;
}

/** Where grants come from. The only shipped implementation grants nothing. */
export interface LmsCapabilityGrantSource {
  has(query: LmsCapabilityQuery): Promise<boolean>;
}

export const LMS_CAPABILITY_GRANT_SOURCE = Symbol(
  'LMS_CAPABILITY_GRANT_SOURCE',
);

/** The deny-by-default grant source (OWNER-GRANT-001 is undecided). */
export class DenyAllLmsCapabilityGrants implements LmsCapabilityGrantSource {
  has(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
