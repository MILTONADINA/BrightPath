// Authz helper for generate-receipt-pdf, extracted as a pure, testable function.
//
// SECURITY (dead-ui HIGH): the previous code read a NON-EXISTENT `profiles.role`
// column (PostgREST 42703), so callerRole was always null and EVERY caller —
// including admin/principal/owner/finance/bursar — was treated as
// non-privileged. Privileged finance staff then failed the ownership branch
// (they are neither the student nor a linked parent) and got a 404 for every
// receipt. The canonical role source is the user_roles table (an array of
// {role}); a caller may hold several roles.
//
// SECURITY (F1171 HIGH, report-role receipt bypass): the gate then read
// `anyRolePrivileged(roles) || FINANCE_ALLOWLIST.includes(role)`.
// `anyRolePrivileged` is the *report* gate — it admits every role at
// MAX_INVITER_LEVEL (35) or stronger, which includes hod (30), exam_officer
// (35), professor (35), dean (20), department_chair (28), games_master (32) …
// None of those are finance staff, yet a receipt exposes another family's
// student name, admission number, amount, reference, date and status. The
// canonical financial predicate is backend/src/financial/
// financial-child-scope.helper.ts FINANCIAL_STAFF_ROLES = admin, bursar,
// finance, principal, school_admin, owner — whose comment states explicitly
// that 'teacher'/'hod' are deliberately NOT financial staff. Receipt privilege
// is therefore decided by that allowlist ALONE (normalized so aliases such as
// university_bursar / finance_officer / accountant / school_owner still pass);
// every other caller falls through to the per-family ownership branch in
// index.ts.
import { normalizeRole } from "../_shared/invitation-roles.ts";

// Finance/management allowlist — mirrors the backend FINANCIAL_STAFF_ROLES set.
// Privileged staff may pull any tenant-scoped receipt; everyone else is
// restricted to receipts for their own / a linked child's payment via the
// ownership branch.
export const FINANCE_ALLOWLIST = [
  "admin",
  "school_admin",
  "principal",
  "owner",
  "finance",
  "bursar",
];

// Canonical (alias-resolved) form of the allowlist. `school_admin` normalizes to
// `admin`, `school_owner` to `owner`, `finance_officer`/`accountant` to
// `finance`, `headmaster`/`head_teacher` to `principal` — so every legitimate
// spelling of a finance role still passes while report-tier roles (hod,
// exam_officer, professor, dean …) do not.
const RECEIPT_FINANCE_ROLES: ReadonlySet<string> = new Set(
  FINANCE_ALLOWLIST
    .map((role) => normalizeRole(role))
    .filter((role): role is string => role !== null),
);

// Finance aliases the backend resolves (backend/src/auth/app-roles.ts
// ROLE_ALIASES) that the edge copy of ROLE_ALIASES in
// _shared/invitation-roles.ts does NOT carry yet: `university_bursar` is a
// distinct hierarchy entry there (level 16), so the shared normalizer returns it
// unchanged. It is a university's CFO title with the canonical bursar
// permission set — resolving it here keeps real finance staff working instead of
// silently demoting them out of receipt access when the level predicate is
// dropped.
const RECEIPT_ROLE_ALIASES: Readonly<Record<string, string>> = {
  university_bursar: "bursar",
};

function canonicalReceiptRole(role: string | null | undefined): string | null {
  if (!role || typeof role !== "string") return null;
  const lower = role.toLowerCase().trim();
  return RECEIPT_ROLE_ALIASES[lower] ?? normalizeRole(lower);
}

/**
 * Fail-closed receipt-privilege gate over the caller's user_roles rows. Passes
 * only when ANY held role normalizes into the finance allowlist; denies
 * report-tier academic/management roles, unknown roles, and null/empty (no
 * recognised role in this tenant).
 */
export function isReceiptPrivileged(
  roles: ReadonlyArray<{ role: string | null | undefined }> | null | undefined,
): boolean {
  return !!roles?.some((r) => {
    const canonical = canonicalReceiptRole(r.role);
    return canonical !== null && RECEIPT_FINANCE_ROLES.has(canonical);
  });
}
