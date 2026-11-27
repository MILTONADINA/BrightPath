import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * feature-16 FR-020: the explicit case-level relationship vocabulary. Only a current
 * row in employment_case_roles gives a principal access to a case; a role label such
 * as ADMIN, PRINCIPAL or HR never does. The complainant and the subject are derived
 * relationships (from the complaint and the investigation), not assignable roles.
 */
export const EMPLOYMENT_CASE_ROLES = [
  'investigator',
  'finding_officer',
  'decision_maker',
  'appeal_reviewer',
] as const;
export type EmploymentCaseRole = (typeof EMPLOYMENT_CASE_ROLES)[number];

/** Why an actor is conflicted for a case role. Never echoed with identifiers. */
export type CaseRoleConflictReason =
  | 'self_assignment'
  | 'subject'
  | 'complainant'
  | 'decider_as_appeal_reviewer'
  | 'holds_other_role';

/**
 * Facts the conflict check needs about one principal, all read inside the effect
 * transaction by exact existence queries (never a truncated list).
 */
export interface CaseRoleConflictFacts {
  /** The principal is the employee named by the investigation, a finding or a decision. */
  isSubject: boolean;
  /** The principal filed the complaint (a named party). */
  isComplainant: boolean;
  /** The principal decided an employment decision on this case. */
  isDecider: boolean;
}

/**
 * Effect-time conflict rule (Data Ownership "Conflict check"): the actor must not be
 * the subject, a named party (the complainant), or, for appeal review, the decider of
 * the challenged decision. The direct-line-manager rule applies only "when policy says
 * so"; no such policy value exists yet, so it is not evaluated here (open question).
 */
export function caseRoleConflict(
  role: EmploymentCaseRole,
  facts: CaseRoleConflictFacts,
): CaseRoleConflictReason | null {
  if (facts.isSubject) return 'subject';
  if (facts.isComplainant) return 'complainant';
  if (role === 'appeal_reviewer' && facts.isDecider) {
    return 'decider_as_appeal_reviewer';
  }
  return null;
}

/** 409 CONFLICTED_ACTOR; the message names no person, case or allegation. */
export function conflictedActor(reason: CaseRoleConflictReason): never {
  throw new DomainException(
    ErrorCode.EMPLOYMENT_CASE_CONFLICTED_ACTOR,
    'This person has a conflict with the case and cannot hold this case role',
    { reason },
  );
}

/** Same intent, different request: refuse instead of replaying a different effect. */
export function intentReusedWithDifferentRequest(): never {
  throw new DomainException(
    ErrorCode.EMPLOYMENT_IDEMPOTENCY_KEY_REUSED,
    'This intent id was already used for a different case role request',
    { reason: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
  );
}

/** Missing case, missing role or out of scope all answer the same 404. */
export function caseNotFound(): never {
  throw new DomainException(
    ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
    'Employment case not found',
  );
}

/** A replay matches only when every semantic field is the same. */
export function sameAssignment(
  stored: {
    complaint_id: string;
    principal_id: string;
    role: string;
    reason: string;
  },
  request: {
    complaintId: string;
    principal_id: string;
    role: string;
    reason: string;
  },
): boolean {
  return (
    stored.complaint_id === request.complaintId &&
    stored.principal_id === request.principal_id &&
    stored.role === request.role &&
    stored.reason === request.reason
  );
}

/** Public projection of a role row: never the reason text. */
export function caseRoleProjection(row: {
  id: string;
  complaint_id: string;
  principal_id: string;
  role: string;
  created_at: Date;
  revoked_at: Date | null;
}) {
  return {
    id: row.id,
    complaint_id: row.complaint_id,
    principal_id: row.principal_id,
    role: row.role as EmploymentCaseRole,
    created_at: row.created_at,
    revoked_at: row.revoked_at,
  };
}
