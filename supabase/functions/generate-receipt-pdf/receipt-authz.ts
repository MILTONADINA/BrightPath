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

// NOTE (receipt-deadcode): this module used to keep a PRIVATE alias table
//   const RECEIPT_ROLE_ALIASES = { university_bursar: "bursar" };
// consulted before the shared normalizer, justified by the claim that the edge
// copy of ROLE_ALIASES did not carry that alias. That claim was false:
// _shared/invitation-roles.ts ROLE_ALIASES contains `university_bursar:
// "bursar"` and normalizeRole checks aliases BEFORE the hierarchy, so
// normalizeRole("university_bursar") === "bursar" already (the level-16
// ROLE_HIERARCHY entry there is unreachable and documented as such). The table
// was therefore dead — and worse than dead, because a private copy that shadows
// the canonical one keeps conferring finance privilege after the canonical
// table stops conferring it, silently surviving a revocation. A second,
// divergent alias table is how this drift started; role normalisation now has
// exactly one source. receipt-authz_test.ts fails if a local alias map returns
// or if the shared table drops one of these aliases.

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
    // Shared canonicalisation only — normalizeRole already lowercases, trims,
    // resolves aliases (university_bursar/school_admin/school_owner/
    // finance_officer/accountant/headmaster/head_teacher) and returns null for
    // anything it does not recognise, so unknown roles fail closed.
    const canonical = normalizeRole(r.role);
    return canonical !== null && RECEIPT_FINANCE_ROLES.has(canonical);
  });
}

export type ReceiptRoleRow = {
  role: string | null | undefined;
  /** NULL/absent is the repository convention for a tenant-wide role. */
  organization_id?: string | null;
};

/**
 * Receipt privilege is both a capability and a school scope. The two facts
 * must come from the same user_roles row; otherwise a school-A bursar can use
 * the service-role client to read school-B payment and student PII.
 */
export function isReceiptPrivilegedForOrganization(
  roles: ReadonlyArray<ReceiptRoleRow> | null | undefined,
  organizationId: string | null | undefined,
): boolean {
  const target = typeof organizationId === "string" && organizationId.trim()
    ? organizationId.trim()
    : null;
  return !!roles?.some((row) => {
    const canonical = normalizeRole(row.role);
    if (canonical === null || !RECEIPT_FINANCE_ROLES.has(canonical)) {
      return false;
    }
    if (row.organization_id == null) return true;
    const roleOrganization = typeof row.organization_id === "string"
      ? row.organization_id.trim()
      : "";
    return target !== null && roleOrganization === target;
  });
}
