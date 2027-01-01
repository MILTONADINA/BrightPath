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

/**
 * The 55 list A rows: the 46 rows of FIRST_SCHOOL_PORTAL_V1 section 3 in row
 * order, the eight rows the owner added to the operation set, then profile
 * row 55 (the enrolment batch).
 *
 * Source of the set: docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md:59
 * ("the 46 list A rows + BP-PAYMENT-REVERSAL-001 (F04) + BP-FEE-POLICY-DRAFT-001
 * and BP-FEE-POLICY-PUBLISH-001 (F06) + BP-LEARNER-ONBOARD-001 and
 * BP-LEARNER-ONBOARD-BATCH-001 (F01 Path 1) + BP-IDENTITY-MFA-001 and
 * BP-SESSION-ELEVATE-001 (F08 A) + BP-CRASH-EVENT-001 (LB-26 A) = 54 rows");
 * the same set is recorded at OWNER_DECISIONS_2026-10-07.md:171. Row 55,
 * BP-ENROLMENT-BATCH-001, comes from O-3 in
 * docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md:13 ("Split
 * into 55 rows ... plus a separate enrolment batch row"); its ID is delegated
 * decision 1 in docs/product/receipts/profile-r1/ERRATA-2026-11-25.md
 * ("Delegated decisions"), recorded as profile row 55 in
 * FIRST_SCHOOL_PORTAL_V1.md. Each appended row names its own decision below.
 */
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
  // Added to the operation set by LB-06-F04 (K14-EXTRACT.md:129, decision at
  // :135): a governed reversal of a mis-recorded or returned payment.
  'BP-PAYMENT-REVERSAL-001',
  // Added by LB-06-F06 (K14-EXTRACT.md:154, decision at :160): the fee version
  // is drafted and then separately published.
  'BP-FEE-POLICY-DRAFT-001',
  'BP-FEE-POLICY-PUBLISH-001',
  // Added by LB-06-F01 Path 1 (K14-EXTRACT.md:261, decision at :267).
  'BP-LEARNER-ONBOARD-001',
  'BP-LEARNER-ONBOARD-BATCH-001',
  // Added by LB-06-F08 Option A (K14-EXTRACT.md:247, decision at :253).
  'BP-IDENTITY-MFA-001',
  'BP-SESSION-ELEVATE-001',
  // Added by LB-26 Option A (K14-EXTRACT.md:319, decision at :325).
  'BP-CRASH-EVENT-001',
  // Profile row 55: the enrolment batch of already-onboarded learners, through
  // BP-ENROLMENT-CREATE-001 semantics (O-3; ERRATA-2026-11-25.md delegated
  // decision 1). Distinct from row 51 so it can be denied on its own.
  'BP-ENROLMENT-BATCH-001',
] as const;
export type ListAOperationId = (typeof LIST_A_OPERATION_IDS)[number];

/**
 * Operations that are NOT list A rows and are never part of the signed
 * FIRST_SCHOOL_PORTAL_V1 profile: staff assistance added by owner ruling O10
 * (2026-12-11, email off: "staff deliver reset and invitation links in-app").
 * They are disabled catalogue entries until a signed profile admits them, and
 * list A stays exactly the 55 owner-decided rows (INV-AUTHZ-154).
 */
export const STAFF_ASSIST_OPERATION_IDS = [
  'BP-IDENTITY-RECOVERY-ASSIST-001',
  'BP-INVITATION-REISSUE-001',
] as const;
export type StaffAssistOperationId =
  (typeof STAFF_ASSIST_OPERATION_IDS)[number];

/**
 * A capability is a list A operation id, or the APPROVE duty of a financial
 * transition (`<op>:APPROVE`). Preparing and approving the same financial
 * transition are separate capabilities held by different roles (LB-07).
 */
export type ApprovalCapability = `${ListAOperationId}:APPROVE`;
// FR-031.a: school-grant predicates only. Not list A, never projected as
// first-school entitlements and not a release activation.
const PURCHASING_DUTIES = new Map<string, FirstSchoolRole>([
  ['finance.purchase.prepare', 'finance_preparer'],
  ['finance.purchase.approve', 'finance_approver'],
  ['finance.supplier.prepare', 'finance_preparer'],
  ['finance.supplier.approve', 'finance_approver'],
  ['finance.purchase_currency.prepare', 'finance_preparer'],
  ['finance.purchase_currency.approve', 'finance_approver'],
]);
type PurchasingDuty =
  `finance.${'purchase' | 'supplier' | 'purchase_currency'}.${'prepare' | 'approve'}`;
export type RoleCapability =
  | ListAOperationId
  | ApprovalCapability
  | StaffAssistOperationId
  | PurchasingDuty;

/**
 * The financial transitions whose approval is a separate duty. The reversal
 * is one closed capability for the whole lifecycle (features/feature-19
 * "Capabilities": `finance.reversal.record`), so the decision route needs the
 * APPROVE duty of the same list A row: LB-06-F04 makes the approver "a finance
 * approver who is not the preparer" (OWNER_DECISIONS_2026-10-07.md:317).
 */
export const FINANCE_APPROVAL_CAPABILITIES = [
  'BP-FIN-CORRECTION-001:APPROVE',
  'BP-PAYMENT-REVERSAL-001:APPROVE',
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

export function isSchoolRole(value: unknown): value is SchoolRole {
  return (SCHOOL_ROLES as readonly unknown[]).includes(value);
}

/**
 * The closed mapping. Ceremonies every authenticated principal runs on their
 * own account (bind, password, recovery, session create/refresh, invitation
 * accept, MFA enrolment and step-up) are not role capabilities and appear in
 * no role; neither is a system effect (BP-AUDIT-WRITE-001, BP-CRASH-EVENT-001).
 * The unheld rows are pinned by name in
 * LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER below. Teacher capabilities are
 * school-scoped here; the assigned-cohort predicate is a resource check the
 * attendance/grade operation applies on top.
 *
 * Holders of the rows added to the operation set are exactly the ones the
 * owner decisions name:
 *  - BP-LEARNER-ONBOARD-001 / -BATCH-001: "the school administrator as the
 *    only actor" (LB-06-F01, OWNER_DECISIONS_2026-10-07.md:713).
 *  - BP-ENROLMENT-BATCH-001 (row 55): the school administrator, mirroring
 *    row 51 (BP-LEARNER-ONBOARD-BATCH-001), whose batch it splits out (O-3).
 *  - BP-FEE-POLICY-DRAFT-001: "the finance preparer drafts" and
 *    BP-FEE-POLICY-PUBLISH-001: "a different finance approver publishes"
 *    (LB-06-F06, OWNER_DECISIONS_2026-10-07.md:350).
 *  - BP-PAYMENT-REVERSAL-001: recorded by the preparer and decided under the
 *    APPROVE duty by "a finance approver who is not the preparer" (LB-06-F04,
 *    OWNER_DECISIONS_2026-10-07.md:317). Preparer and approver are refused
 *    together (ROLE_DUTY_CONFLICTS) and the decision route also requires the
 *    distinct APPROVE duty, so one principal can never both record and
 *    approve the same reversal.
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
    'BP-IDENTITY-RECOVERY-ASSIST-001',
    'BP-INVITATION-REISSUE-001',
    'BP-GRANT-ISSUE-001',
    'BP-GRANT-REVOKE-001',
    'BP-ACADEMIC-CALENDAR-001',
    'BP-ACADEMIC-LEVEL-001',
    'BP-ACADEMIC-SUBJECT-001',
    'BP-ACADEMIC-COHORT-001',
    'BP-ACADEMIC-ASSIGNMENT-001',
    'BP-ASSESSMENT-POLICY-001',
    'BP-ENROLMENT-CREATE-001',
    'BP-LEARNER-ONBOARD-001',
    'BP-LEARNER-ONBOARD-BATCH-001',
    'BP-ENROLMENT-BATCH-001',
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
    'BP-FEE-POLICY-DRAFT-001',
    'BP-INVOICE-ISSUE-001',
    'BP-FIN-MANUAL-SETTLEMENT-001',
    'BP-PAYMENT-ALLOCATE-001',
    'BP-PAYMENT-REVERSAL-001',
    'BP-FIN-CORRECTION-001',
    'BP-STATEMENT-VIEW-001',
    'BP-FIN-VIEW-001',
  ] as const),
  finance_approver: Object.freeze([
    'BP-FEE-POLICY-PUBLISH-001',
    'BP-PAYMENT-REVERSAL-001:APPROVE',
    'BP-FIN-CORRECTION-001:APPROVE',
    'BP-STATEMENT-VIEW-001',
    'BP-FIN-VIEW-001',
  ] as const),
});

/**
 * The list A rows no role holds. Every one is a ceremony a principal runs on
 * its own account or a system effect, and no owner decision names a role
 * holder for it, so it must stay unheld rather than be invented into a role.
 * The catalogue test pins this list exactly: a newly unheld row fails it.
 */
export const LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER = [
  // Pre-principal and own-account ceremonies (LB-06 J-C11, K14-EXTRACT.md:486):
  // recovery request/complete, setup, invitation preview/accept, sign-in,
  // refresh.
  'BP-PRINCIPAL-BIND-001',
  'BP-IDENTITY-PASSWORD-001',
  'BP-IDENTITY-RECOVERY-001',
  'BP-SESSION-CREATE-001',
  'BP-SESSION-REFRESH-001',
  'BP-INVITATION-ACCEPT-001',
  // Own-account MFA enrolment, challenge and step-up. LB-06-F08 names the MFA
  // population (K14-EXTRACT.md:253), never a role holder.
  'BP-IDENTITY-MFA-001',
  'BP-SESSION-ELEVATE-001',
  // System effects: the audit fact of every protected mutation, and scrubbed
  // backend error reports (LB-26 A, K14-EXTRACT.md:325).
  'BP-AUDIT-WRITE-001',
  'BP-CRASH-EVENT-001',
] as const satisfies readonly ListAOperationId[];

/** Every list A row some role may hold. */
export function heldListAOperationIds(): ListAOperationId[] {
  const held = new Set<string>();
  for (const caps of Object.values(ROLE_CAPABILITIES)) {
    for (const cap of caps) held.add(cap.replace(/:APPROVE$/, ''));
  }
  return LIST_A_OPERATION_IDS.filter((id) => held.has(id));
}

/** The list A rows no role holds, computed from the closed mapping. */
export function listAOperationsWithoutHolder(): ListAOperationId[] {
  const held = new Set<string>(heldListAOperationIds());
  return LIST_A_OPERATION_IDS.filter((id) => !held.has(id));
}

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
 * people"), which covers both a fee-policy publish (LB-06-F06: the preparer
 * drafts, a different approver publishes) and a payment reversal (LB-06-F04:
 * a finance approver who is not the preparer). The per-transition check that
 * the approver is not the preparer also runs in the effect's own service
 * (finance-corrections.service.ts FINANCE_SAME_ACTOR, ledger-reversal.service.ts
 * assertDistinctActor).
 */
export const ROLE_DUTY_CONFLICTS: ReadonlyArray<
  readonly [SchoolRole, SchoolRole]
> = Object.freeze([['finance_preparer', 'finance_approver'] as const]);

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
  const duty = PURCHASING_DUTIES.get(capability);
  if (duty) return [duty];
  return FIRST_SCHOOL_ROLES.filter((role) =>
    (ROLE_CAPABILITIES[role] as readonly string[]).includes(capability),
  );
}

/** Invitation ceiling refs name one role: `ceiling:<role>`. */
export function roleFromCeilingRef(ref: string): SchoolRole | null {
  const match = /^ceiling:([a-z_]+)$/.exec(ref);
  return match && isSchoolRole(match[1]) ? match[1] : null;
}
