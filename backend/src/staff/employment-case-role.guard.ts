import type { Tx } from './employment-appeal.helper';
import {
  type CaseRoleConflictFacts,
  type CaseRoleConflictReason,
  caseNotFound,
  caseRoleConflict,
  conflictedActor,
  type EmploymentCaseRole,
} from './employment-case-role.rules';

/** Tenant and employing school of one case; every query below predicates both. */
export interface CaseScope {
  tenantId: string;
  organizationId: string;
}

export interface CaseRoleRow {
  id: string;
  complaint_id: string;
  principal_id: string;
  role: string;
  created_at: Date;
  revoked_at: Date | null;
}

export const CASE_ROLE_SELECT = {
  id: true,
  complaint_id: true,
  principal_id: true,
  role: true,
  created_at: true,
  revoked_at: true,
} as const;

function scoped(scope: CaseScope) {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}

/**
 * Reads the conflict facts for one principal on one case by exact existence queries.
 * Soft-deleted staff rows still count: a conflict cannot be evaded by a withdrawal.
 */
export async function loadCaseConflictFacts(
  tx: Tx,
  scope: CaseScope,
  complaint: { id: string; complainant_staff_id: string },
  principalUserId: string,
): Promise<CaseRoleConflictFacts> {
  const where = scoped(scope);
  const staff = await tx.staff.findFirst({
    where: { ...where, user_id: principalUserId },
    select: { id: true },
  });
  const staffId = staff?.id ?? null;
  let isSubject = false;
  if (staffId !== null) {
    const caseWhere = {
      ...where,
      complaint_id: complaint.id,
      staff_id: staffId,
    };
    isSubject = Boolean(
      (await tx.employment_investigations.findFirst({
        where: caseWhere,
        select: { id: true },
      })) ??
      (await tx.employment_findings.findFirst({
        where: caseWhere,
        select: { id: true },
      })) ??
      (await tx.employment_decisions.findFirst({
        where: caseWhere,
        select: { id: true },
      })),
    );
  }
  const decided = await tx.employment_decisions.findFirst({
    where: {
      ...where,
      complaint_id: complaint.id,
      decided_by: principalUserId,
    },
    select: { id: true },
  });
  return {
    isSubject,
    isComplainant:
      staffId !== null && staffId === complaint.complainant_staff_id,
    isDecider: Boolean(decided),
  };
}

export type CaseRoleEvaluation =
  | { status: 'none' }
  | { status: 'conflicted'; reason: CaseRoleConflictReason }
  | {
      status: 'current';
      role: CaseRoleRow;
      complaint: { id: string; complainant_staff_id: string };
    };

/**
 * Re-reads the actor's CURRENT (unrevoked) role row for the case and re-runs the
 * conflict check, inside the caller's transaction. Never throws for absence.
 */
export async function evaluateCaseRole(
  tx: Tx,
  scope: CaseScope,
  caseId: string,
  actorId: string,
  roles: readonly EmploymentCaseRole[],
): Promise<CaseRoleEvaluation> {
  const complaint = await tx.employment_complaints.findFirst({
    where: { id: caseId, ...scoped(scope) },
    select: { id: true, complainant_staff_id: true },
  });
  if (!complaint) return { status: 'none' };
  const current = await tx.employment_case_roles.findFirst({
    where: {
      ...scoped(scope),
      complaint_id: complaint.id,
      principal_id: actorId,
      revoked_at: null,
      role: { in: [...roles] },
    },
    select: CASE_ROLE_SELECT,
  });
  if (!current) return { status: 'none' };
  const facts = await loadCaseConflictFacts(tx, scope, complaint, actorId);
  const reason = caseRoleConflict(current.role as EmploymentCaseRole, facts);
  if (reason) return { status: 'conflicted', reason };
  return { status: 'current', role: current, complaint };
}

/**
 * FR-020 effect-time authorization. Re-reads the actor's CURRENT role row for the case
 * inside the caller's transaction and re-runs the conflict check, so a revoked role or
 * a conflict that arose after assignment refuses on the very next request. A missing
 * case, a missing or revoked role, or a role outside `role` all answer the same 404;
 * a conflict answers 409 CONFLICTED_ACTOR for a mutation, or 404 for a read
 * (`onConflict: 'not_found'`), so a read never reveals why access is absent.
 */
export async function requireCurrentCaseRole(
  tx: Tx,
  scope: CaseScope,
  caseId: string,
  actorId: string,
  role: EmploymentCaseRole | readonly EmploymentCaseRole[],
  onConflict: 'conflict' | 'not_found' = 'conflict',
): Promise<{
  role: CaseRoleRow;
  complaint: { id: string; complainant_staff_id: string };
}> {
  const roles: readonly EmploymentCaseRole[] =
    typeof role === 'string' ? [role as EmploymentCaseRole] : role;
  const result = await evaluateCaseRole(tx, scope, caseId, actorId, roles);
  if (result.status === 'none') caseNotFound();
  if (result.status === 'conflicted') {
    if (onConflict === 'not_found') caseNotFound();
    conflictedActor(result.reason);
  }
  return { role: result.role, complaint: result.complaint };
}
