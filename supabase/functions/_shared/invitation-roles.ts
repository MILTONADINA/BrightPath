// Shared invitation RBAC helper for the *-invitation edge functions.
//
// Edge functions run on Deno and cannot import the backend NestJS package, so
// this module mirrors the canonical role hierarchy from
// backend/src/auth/app-roles.ts (ROLE_HIERARCHY). Lower number = higher
// authority. Keep these in sync — if a role is added there, add it here too.
//
// The two security rules enforced here (both fail closed):
//   1. An inviter may only grant a role with authority <= their own
//      (getRoleLevel(target) >= getRoleLevel(inviter)). This stops a teacher
//      (level 42) from minting an owner (10) or platform_admin (5) — the
//      privilege-escalation hole in R6-10.
//   2. Only management-tier or higher accounts may invite at all. End users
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
  finance_officer: "finance",
  accountant: "finance",
  head_of_department: "hod",
  super_admin: "platform_admin",
  headmaster: "principal",
  headmistress: "principal",
  head_teacher: "principal",
};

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
export const MAX_INVITER_LEVEL = 35;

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
  if (inviterLevel > MAX_INVITER_LEVEL) {
    return { ok: false, reason: "Insufficient privilege to invite users" };
  }
  if (targetLevel < inviterLevel) {
    return { ok: false, reason: "Cannot invite a role with higher authority than your own" };
  }
  return { ok: true };
}
