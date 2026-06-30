// Authz helper for generate-receipt-pdf, extracted as a pure, testable function.
//
// SECURITY (dead-ui HIGH): the previous code read a NON-EXISTENT `profiles.role`
// column (PostgREST 42703), so callerRole was always null and EVERY caller —
// including admin/principal/owner/finance/bursar — was treated as
// non-privileged. Privileged finance staff then failed the ownership branch
// (they are neither the student nor a linked parent) and got a 404 for every
// receipt. The canonical role source is the user_roles table (an array of
// {role}); a caller may hold several roles. A caller is receipt-privileged if
// ANY held role passes the report-privilege gate OR is in the finance
// allowlist. Mirrors generate-pdf-report's user_roles lookup.
import { anyRolePrivileged } from "../generate-pdf-report/report-projection.ts";

// Finance/management allowlist — matches the finance controllers. Privileged
// staff may pull any tenant-scoped receipt; everyone else is restricted to
// receipts for their own / a linked child's payment via the ownership branch.
export const FINANCE_ALLOWLIST = [
  "admin",
  "school_admin",
  "principal",
  "owner",
  "finance",
  "bursar",
];

/**
 * Fail-closed receipt-privilege gate over the caller's user_roles rows. Passes
 * when ANY held role is report-privileged or in the finance allowlist; denies
 * null/empty (no recognised role in this tenant).
 */
export function isReceiptPrivileged(
  roles: ReadonlyArray<{ role: string | null | undefined }> | null | undefined,
): boolean {
  return (
    anyRolePrivileged(roles) ||
    !!roles?.some(
      (r) => typeof r.role === "string" && FINANCE_ALLOWLIST.includes(r.role),
    )
  );
}
