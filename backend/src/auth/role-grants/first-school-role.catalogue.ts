/**
 * OWNER-GRANT-001 Option A (decided 2026-11-17): the CLOSED role-to-capability
 * catalogue for the first school (release profile FIRST_SCHOOL_PORTAL_V1,
 * list A).
 *
 * This file is the only grant source for these roles. The @Roles rank map in
 * backend/src/auth/app-roles.ts is NOT consulted and never may be: a role label
 * or rank creates no authority (docs/architecture/RBAC.md, gate [37]). A role
 * grants exactly the list A operation ids written below and nothing else; an
 * id outside list A can never be added without failing the catalogue test.
 */

/** The 46 list A rows of FIRST_SCHOOL_PORTAL_V1 section 3, in row order. */
export const LIST_A_OPERATION_IDS = [
  'BP-TENANT-PROVISION-001',
  'BP-TENANT-RESTRICT-001',
  'BP-SAAS-ACTIVATE-001',
  'BP-PRINCIPAL-BIND-001',
  'BP-IDENTITY-PASSWORD-001',
  'BP-IDENTITY-RECOVERY-001',
  'BP-SESSION-CREATE-001',
  'BP-SESSION-REFRESH-001',
  'BP-SESSION-REVOKE-001',
  'BP-INVITATION-ISSUE-001',
  'BP-INVITATION-ACCEPT-001',
  'BP-INVITATION-REVOKE-001',
  'BP-GRANT-ISSUE-001',
  'BP-GRANT-REVOKE-001',
  'BP-ACADEMIC-CALENDAR-001',
  'BP-ACADEMIC-LEVEL-001',
  'BP-ACADEMIC-SUBJECT-001',
  'BP-ACADEMIC-COHORT-001',
  'BP-ACADEMIC-ASSIGNMENT-001',
  'BP-ASSESSMENT-POLICY-001',
  'BP-ENROLMENT-CREATE-001',
  'BP-PROGRESSION-WITHDRAW-001',
  'BP-ATTENDANCE-POLICY-001',
  'BP-ATTENDANCE-SESSION-001',
  'BP-ATTENDANCE-CAPTURE-001',
  'BP-ATTENDANCE-COMMIT-001',
  'BP-ATTENDANCE-CORRECT-001',
  'BP-ATTENDANCE-PROJECTION-001',
  'BP-ASSESSMENT-DEFINE-001',
  'BP-GRADE-DRAFT-001',
  'BP-GRADE-SUBMIT-001',
  'BP-GRADE-APPROVE-001',
  'BP-GRADE-PUBLISH-001',
  'BP-GRADE-CORRECT-001',
  'BP-GRADE-WITHDRAW-001',
  'BP-FEE-ITEM-001',
  'BP-INVOICE-ISSUE-001',
  'BP-FIN-MANUAL-SETTLEMENT-001',
  'BP-PAYMENT-ALLOCATE-001',
  'BP-FIN-CORRECTION-001',
  'BP-STATEMENT-VIEW-001',
  'BP-FIN-VIEW-001',
  'BP-REPORT-VIEW-001',
  'BP-AUDIT-WRITE-001',
  'BP-AUDIT-SEARCH-001',
  'BP-OPS-SIGNAL-001',
] as const;
export type ListAOperationId = (typeof LIST_A_OPERATION_IDS)[number];

/**
 * A capability is a list A operation id, or the APPROVE duty of a financial
 * transition (`<op>:APPROVE`). Preparing and approving the same financial
 * transition are separate capabilities held by different roles (LB-07).
 */
export type ApprovalCapability = `${ListAOperationId}:APPROVE`;
export type RoleCapability = ListAOperationId | ApprovalCapability;

/** The financial transitions whose approval is a separate duty. */
export const FINANCE_APPROVAL_CAPABILITIES = [
  'BP-FIN-CORRECTION-001:APPROVE',
] as const satisfies readonly ApprovalCapability[];

export const FIRST_SCHOOL_ROLES = [
  'platform_operator',
  'school_administrator',
  'teacher',
  'finance_preparer',
  'finance_approver',
] as const;
export type FirstSchoolRole = (typeof FIRST_SCHOOL_ROLES)[number];

/** Roles a school-scoped grant may carry (every role except the operator). */
export const SCHOOL_ROLES = [
  'school_administrator',
  'teacher',
  'finance_preparer',
  'finance_approver',
] as const satisfies readonly FirstSchoolRole[];
export type SchoolRole = (typeof SCHOOL_ROLES)[number];

export function isFirstSchoolRole(value: unknown): value is FirstSchoolRole {
  return (FIRST_SCHOOL_ROLES as readonly unknown[]).includes(value);
}

export function isSchoolRole(value: unknown): value is SchoolRole {
  return (SCHOOL_ROLES as readonly unknown[]).includes(value);
}

/**
 * The closed mapping. Ceremonies every authenticated principal runs on their
 * own account (bind, password, recovery, session create/refresh, invitation
 * accept) are not role capabilities and appear in no role. BP-AUDIT-WRITE-001
 * is a system effect of every protected mutation, not a callable capability.
 * Teacher capabilities are school-scoped here; the assigned-cohort predicate
 * is a resource check the attendance/grade operation applies on top.
 */
export const ROLE_CAPABILITIES: Readonly<
  Record<FirstSchoolRole, readonly RoleCapability[]>
> = Object.freeze({
  platform_operator: Object.freeze([
    'BP-TENANT-PROVISION-001',
    'BP-TENANT-RESTRICT-001',
    'BP-SAAS-ACTIVATE-001',
    'BP-SESSION-REVOKE-001',
    'BP-GRANT-ISSUE-001',
    'BP-GRANT-REVOKE-001',
    'BP-AUDIT-SEARCH-001',
    'BP-OPS-SIGNAL-001',
  ] as const),
  school_administrator: Object.freeze([
    'BP-SESSION-REVOKE-001',
    'BP-INVITATION-ISSUE-001',
    'BP-INVITATION-REVOKE-001',
    'BP-GRANT-ISSUE-001',
    'BP-GRANT-REVOKE-001',
    'BP-ACADEMIC-CALENDAR-001',
    'BP-ACADEMIC-LEVEL-001',
    'BP-ACADEMIC-SUBJECT-001',
    'BP-ACADEMIC-COHORT-001',
    'BP-ACADEMIC-ASSIGNMENT-001',
    'BP-ASSESSMENT-POLICY-001',
    'BP-ENROLMENT-CREATE-001',
    'BP-PROGRESSION-WITHDRAW-001',
    'BP-ATTENDANCE-POLICY-001',
    'BP-ATTENDANCE-PROJECTION-001',
    'BP-ASSESSMENT-DEFINE-001',
    'BP-GRADE-APPROVE-001',
    'BP-GRADE-PUBLISH-001',
    'BP-GRADE-CORRECT-001',
    'BP-GRADE-WITHDRAW-001',
    'BP-REPORT-VIEW-001',
    'BP-AUDIT-SEARCH-001',
  ] as const),
  teacher: Object.freeze([
    'BP-ATTENDANCE-SESSION-001',
    'BP-ATTENDANCE-CAPTURE-001',
    'BP-ATTENDANCE-COMMIT-001',
    'BP-ATTENDANCE-CORRECT-001',
    'BP-ATTENDANCE-PROJECTION-001',
    'BP-GRADE-DRAFT-001',
    'BP-GRADE-SUBMIT-001',
  ] as const),
  finance_preparer: Object.freeze([
    'BP-FEE-ITEM-001',
    'BP-INVOICE-ISSUE-001',
    'BP-FIN-MANUAL-SETTLEMENT-001',
    'BP-PAYMENT-ALLOCATE-001',
    'BP-FIN-CORRECTION-001',
    'BP-STATEMENT-VIEW-001',
    'BP-FIN-VIEW-001',
  ] as const),
  finance_approver: Object.freeze([
    'BP-FIN-CORRECTION-001:APPROVE',
    'BP-STATEMENT-VIEW-001',
    'BP-FIN-VIEW-001',
  ] as const),
});

/**
 * Who may issue or revoke a grant of each role (OWNER-GRANT-001): the platform
 * operator alone grants a school administrator (first or second); a school
 * administrator grants teacher and finance roles. The FIRST platform operator
 * is a bootstrap fact (local CLI); after that a live platform operator grants
 * platform_operator to ANOTHER existing profile through the dedicated platform
 * route only (grant-rewire review F5: AAL2, never self, audited).
 * BP-GRANT-ISSUE-001 (school grants) still refuses it.
 */
export const ROLE_GRANTORS: Readonly<
  Record<FirstSchoolRole, readonly FirstSchoolRole[]>
> = Object.freeze({
  platform_operator: Object.freeze(['platform_operator'] as const),
  school_administrator: Object.freeze(['platform_operator'] as const),
  teacher: Object.freeze(['school_administrator'] as const),
  finance_preparer: Object.freeze(['school_administrator'] as const),
  finance_approver: Object.freeze(['school_administrator'] as const),
});

/**
 * Pairs one principal may not hold at the same school. Preparer and approver
 * are refused together at grant time (the stricter reading of "different
 * people"); the per-transition check that the approver is not the preparer
 * also runs in finance-corrections.service.ts (FINANCE_SAME_ACTOR).
 */
export const ROLE_DUTY_CONFLICTS: ReadonlyArray<readonly [SchoolRole, SchoolRole]> =
  Object.freeze([['finance_preparer', 'finance_approver'] as const]);

export function conflictingRoles(role: SchoolRole): SchoolRole[] {
  const out: SchoolRole[] = [];
  for (const [a, b] of ROLE_DUTY_CONFLICTS) {
    if (a === role) out.push(b);
    if (b === role) out.push(a);
  }
  return out;
}

/** Roles whose closed capability list contains `capability`. */
export function rolesHolding(capability: string): FirstSchoolRole[] {
  return FIRST_SCHOOL_ROLES.filter((role) =>
    (ROLE_CAPABILITIES[role] as readonly string[]).includes(capability),
  );
}

/** Invitation ceiling refs name one role: `ceiling:<role>`. */
export function roleFromCeilingRef(ref: string): SchoolRole | null {
  const match = /^ceiling:([a-z_]+)$/.exec(ref);
  return match && isSchoolRole(match[1]) ? match[1] : null;
}
