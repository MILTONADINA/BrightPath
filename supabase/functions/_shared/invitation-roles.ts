// Shared invitation RBAC helper for the *-invitation edge functions.
//
// Edge functions run on Deno and cannot import the backend NestJS package, so
// this module mirrors the canonical role hierarchy from
// backend/src/auth/app-roles.ts (ROLE_HIERARCHY). Lower number = higher
// authority. Keep these in sync — if a role is added there, add it here too.
//
// The three security rules enforced here (all fail closed):
//   1. An inviter may only grant a role with authority <= their own
//      (getRoleLevel(target) >= getRoleLevel(inviter)). This stops a teacher
//      (level 42) from minting an owner (10) or platform_admin (5) — the
//      privilege-escalation hole in R6-10.
//   2. The inviter's role must hold the account-provisioning CAPABILITY
//      (ACCOUNT_PROVISIONING_ROLES below). A hierarchy level is a ranking, not
//      a capability: `professor` sits at 35 purely because it outranks other
//      academics, and equal-level grants are allowed, so a level-only gate let
//      a professor mint an `admin` (F1134). The canonical backend gates every
//      account/role write with an EXACT normalised-role allowlist (RolesGuard
//      does no hierarchy widening): POST /users -> @Roles(ADMIN),
//      POST /user-roles -> @Roles(ADMIN, PRINCIPAL, OWNER),
//      POST /onboarding/invitations -> @Roles(OWNER, PLATFORM_ADMIN),
//      POST /students/create-with-profile -> @Roles(ADMIN, PRINCIPAL, HOD).
//      `professor` appears in ZERO controller allowlists.
//   3. Only management-tier or higher accounts may invite at all. End users
//      (parent/student) and non-academic support staff have no business
//      creating accounts, so they are denied regardless of the target role.

// Canonical hierarchy levels copied from app-roles.ts ROLE_HIERARCHY.
export const ROLE_HIERARCHY: Record<string, number> = {
  // Platform (0-9)
  vendor: 1,
  platform_admin: 5,

  // Governance (10-14)
  owner: 10,
  school_owner: 10,
  org_admin: 12,

  // University Leadership (12-20)
  vice_chancellor: 12,
  deputy_vice_chancellor: 14,
  registrar: 16,
  // NOTE: kept for structural parity with app-roles.ts ROLE_HIERARCHY, but it
  // is UNREACHABLE — `university_bursar` normalises to `bursar` (35) via
  // ROLE_ALIASES below, exactly as in the backend (normalizeRole checks
  // aliases first). Do not read authority from this entry.
  university_bursar: 16,

  // Secondary Leadership (15-25)
  principal: 15,
  deputy_principal: 18,
  deputy_academics: 18,
  director_of_studies: 20,
  senior_master: 22,

  // TVET Leadership (15-20)
  tvet_principal: 15,
  tvet_deputy: 18,
  tvet_registrar: 20,

  // Faculty/Department (20-35)
  dean: 20,
  associate_dean: 22,
  department_chair: 28,
  program_coordinator: 30,
  hod: 30,
  hod_tvet: 30,
  games_master: 32,
  discipline_master: 32,
  industrial_liaison: 33,
  attachment_coordinator: 34,

  // Administrative (35-40)
  admin: 35,
  school_admin: 35,
  bursar: 35,
  finance: 35,
  exam_officer: 35,

  // University Academic (35-48)
  professor: 35,
  associate_professor: 38,
  senior_lecturer: 40,
  lecturer: 42,
  assistant_lecturer: 44,
  tutorial_assistant: 46,
  academic_advisor: 48,
  research_assistant: 48,

  // Teaching (40-48)
  class_teacher: 40,
  teacher: 42,
  chief_instructor: 40,
  instructor: 42,
  workshop_supervisor: 44,
  technician: 46,

  // Support (50-70)
  librarian: 50,
  lab_technician: 50,
  nurse: 50,
  counselor: 50,
  matron: 52,
  patron: 52,
  warden: 52,
  store_keeper: 55,
  transport_officer: 55,
  maintenance_officer: 55,
  security: 60,
  driver: 60,
  cook: 65,
  cleaner: 70,

  // Users (80-100)
  parent: 80,
  student: 100,
};

// Legacy/alternate -> canonical role names (mirrors ROLE_ALIASES in app-roles.ts).
const ROLE_ALIASES: Record<string, string> = {
  school_admin: "admin",
  school_owner: "owner",
  // Institution-specific CFO title; permissions are the canonical bursar set
  // (app-roles.ts:288 `university_bursar: APP_ROLES.BURSAR`). Without this the
  // edge read the raw ROLE_HIERARCHY entry (16) and a finance-only bursar could
  // mint dean/registrar/department_chair accounts the backend forbids (F1133).
  university_bursar: "bursar",
  finance_officer: "finance",
  accountant: "finance",
  head_of_department: "hod",
  super_admin: "platform_admin",
  headmaster: "principal",
  headmistress: "principal",
  head_teacher: "principal",
};

export const PLATFORM_ADMIN_ROLE_VALUES = [
  "platform_admin",
  "super_admin",
] as const;

/**
 * Normalize a role string to its canonical lowercase form, applying aliases.
 * Returns null for unknown/empty roles so callers can fail closed.
 */
export function normalizeRole(role: string | null | undefined): string | null {
  if (!role || typeof role !== "string") return null;
  const lower = role.toLowerCase().trim();
  if (lower in ROLE_ALIASES) return ROLE_ALIASES[lower];
  if (lower in ROLE_HIERARCHY) return lower;
  return null;
}

/**
 * Hierarchy level for a role (lower = more authority). Unknown roles return
 * Infinity (least authority) so they can neither be granted nor used to grant.
 */
export function getRoleLevel(role: string | null | undefined): number {
  const normalized = normalizeRole(role);
  if (!normalized) return Infinity;
  return ROLE_HIERARCHY[normalized] ?? Infinity;
}

// Highest level number (least authority) still permitted to send invitations.
// admin / bursar / exam_officer sit at 35. Anything strictly weaker
// (teachers at 40+, support staff, parents, students) cannot invite.
// NOTE: this ceiling is a SECOND gate, not the capability check — see
// ACCOUNT_PROVISIONING_ROLES. It is also imported by generate-pdf-report as the
// institution-report tier; do not repurpose it.
export const MAX_INVITER_LEVEL = 35;

/**
 * Roles that hold the account-provisioning CAPABILITY, i.e. may create user
 * accounts / grant roles through the bulk + invitation edge functions. Keyed on
 * CANONICAL (post-normalizeRole) names, so aliases resolve into it
 * (school_admin -> admin, school_owner -> owner, super_admin -> platform_admin,
 * university_bursar -> bursar).
 *
 * Why an explicit set instead of `getRoleLevel(role) <= MAX_INVITER_LEVEL`
 * (F1134): the hierarchy level ranks authority WITHIN a career track; it does
 * not confer a capability. The canonical backend never widens by level — every
 * account/role-writing route carries an exact @Roles() allowlist and RolesGuard
 * matches normalised roles exactly. Level-only gating handed the capability to
 * every role that happens to sit at <= 35, including:
 *   - professor (35): an individual academic that appears in ZERO controller
 *     @Roles() allowlists, yet could mint `admin` (35) because equal levels are
 *     allowed — a direct escalation to broad tenant control.
 *   - vendor (1): platform metrics only, explicitly "no school data", yet
 *     outranked everything and could mint an owner in any tenant.
 *   - the co-curricular / welfare / industry-liaison specialists
 *     (senior_master 22, games_master 32, discipline_master 32,
 *     industrial_liaison 33, attachment_coordinator 34), none of which
 *     provisions accounts anywhere in the backend.
 *
 * Included: governance, institution heads + their deputies + chief
 * administrators (the secondary / university / TVET equivalents of the
 * canonical ADMIN|PRINCIPAL|OWNER set), academic-unit heads (the backend grants
 * HOD student-with-profile creation), and the administrative office tier that
 * runs staff/student/fee-payer imports.
 */
const ACCOUNT_PROVISIONING_ROLES: ReadonlySet<string> = new Set<string>([
  // Governance
  "platform_admin",
  "owner",
  "org_admin",
  // Secondary-school leadership
  "principal",
  "deputy_principal",
  "deputy_academics",
  "director_of_studies",
  // University leadership
  "vice_chancellor",
  "deputy_vice_chancellor",
  "registrar",
  // TVET leadership
  "tvet_principal",
  "tvet_deputy",
  "tvet_registrar",
  // Academic-unit heads
  "dean",
  "associate_dean",
  "department_chair",
  "program_coordinator",
  "hod",
  "hod_tvet",
  // Administrative office
  "admin",
  "bursar",
  "finance",
  "exam_officer",
]);

/**
 * Roles whose creation confers tenant-wide control. The canonical backend gates
 * these writes with an EXACT allowlist and does no hierarchy widening:
 *   POST /users      -> @Roles(ADMIN)
 *   POST /user-roles -> @Roles(ADMIN, PRINCIPAL, OWNER)
 * so anyone who can mint one of these effectively holds tenant admin.
 */
const ADMIN_TIER_TARGETS: ReadonlySet<string> = new Set<string>([
  "platform_admin",
  "owner",
  "org_admin",
  "admin",
  "school_admin",
  "principal",
  "vice_chancellor",
  "tvet_principal",
]);

/**
 * The only roles that may grant an ADMIN_TIER_TARGETS role, mirroring the
 * backend's POST /user-roles allowlist plus the governance tier above it.
 *
 * Why this exists: the level comparison below permits EQUAL levels, and finance
 * and academic-unit roles share level 35 with `admin`. So `bursar -> admin`,
 * `finance -> admin`, `exam_officer -> admin`, `hod -> admin`, `dean -> admin`,
 * `registrar -> admin` all passed, letting a finance-only account mint a
 * full-control tenant admin and escalate itself sideways. Membership in
 * ACCOUNT_PROVISIONING_ROLES is the capability to create ORDINARY accounts; it
 * is not the capability to create administrators.
 */
const MAY_GRANT_ADMIN_TIER: ReadonlySet<string> = new Set<string>([
  "platform_admin",
  "owner",
  "org_admin",
  "admin",
  "principal",
  "vice_chancellor",
  "tvet_principal",
]);

/**
 * Whether `role` (raw or aliased) holds the account-provisioning capability.
 * Fails closed for unknown/empty roles.
 */
export function canProvisionAccounts(role: string | null | undefined): boolean {
  const normalized = normalizeRole(role);
  return normalized !== null && ACCOUNT_PROVISIONING_ROLES.has(normalized);
}

export interface InviteGateResult {
  ok: boolean;
  reason?: string;
}

/**
 * Decide whether `inviterRole` is permitted to create an invitation that grants
 * `targetRole`. Fails closed on any unknown role or insufficient authority.
 *
 * Rules:
 *  - Both roles must be recognised.
 *  - The inviter's role must hold the account-provisioning capability
 *    (ACCOUNT_PROVISIONING_ROLES). Hierarchy level alone is NOT a capability.
 *  - The inviter must be at management tier or above (level <= MAX_INVITER_LEVEL).
 *  - The inviter may only grant a role whose authority is <= their own, i.e.
 *    getRoleLevel(target) >= getRoleLevel(inviter). This blocks granting
 *    owner/platform_admin/etc. above the inviter's own level.
 */
export function canInviteRole(
  inviterRole: string | null | undefined,
  targetRole: string | null | undefined,
): InviteGateResult {
  const inviterLevel = getRoleLevel(inviterRole);
  const targetLevel = getRoleLevel(targetRole);

  if (!Number.isFinite(targetLevel)) {
    return { ok: false, reason: "Invalid target role" };
  }
  if (!Number.isFinite(inviterLevel)) {
    return { ok: false, reason: "Inviter has no recognised role" };
  }
  // Capability gate BEFORE the numeric ceiling: a role that does not provision
  // accounts is denied no matter how high it ranks (F1134).
  if (!canProvisionAccounts(inviterRole)) {
    return {
      ok: false,
      reason: "Your role is not permitted to create user accounts",
    };
  }
  // Second gate (defence in depth): should a weaker role ever be added to
  // ACCOUNT_PROVISIONING_ROLES by mistake, the management-tier ceiling still
  // denies it.
  if (inviterLevel > MAX_INVITER_LEVEL) {
    return { ok: false, reason: "Insufficient privilege to invite users" };
  }
  if (targetLevel < inviterLevel) {
    return {
      ok: false,
      reason: "Cannot invite a role with higher authority than your own",
    };
  }
  // Equal levels are permitted above, and finance/academic roles share level 35
  // with `admin` — so without this an ordinary-account provisioner could mint an
  // administrator at its own level and escalate sideways.
  const normalizedTarget = normalizeRole(targetRole);
  const normalizedInviter = normalizeRole(inviterRole);
  if (
    normalizedTarget !== null &&
    ADMIN_TIER_TARGETS.has(normalizedTarget) &&
    (normalizedInviter === null || !MAY_GRANT_ADMIN_TIER.has(normalizedInviter))
  ) {
    return {
      ok: false,
      reason: "Your role is not permitted to create administrator accounts",
    };
  }
  return { ok: true };
}
