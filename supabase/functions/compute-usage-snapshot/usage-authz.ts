// Tenant-wide billing authorization for compute-usage-snapshot.
//
// INV-TENANCY-002 — organization scope is not tenant scope.
//
// THE BUG (F1152): the gate read
//
//   .from("user_roles").select("role")            // organization_id NOT read
//     .eq("user_id", …).eq("tenant_id", tenantId)
//
// and then string-matched the role. `user_roles` rows are SCHOOL-scoped: a row
// with `organization_id = <school A>` confers its role only inside school A, and
// only `organization_id IS NULL` is a tenant-wide grant. The resource this
// function reads and writes has NO organization column at all —
// `tenant_usage_snapshots` is (tenant_id, snapshot_date, active_students,
// active_staff, …) — and the counts are `.eq("tenant_id", tenantId)` over EVERY
// school. So a principal or bursar provisioned for school A alone received the
// A+B+C totals of the whole tenant and upserted the row that drives subscription
// limits and billing for every other school.
//
// A tenant-scoped resource can only be authorized by a TENANT-WIDE role row.
// There is no "matching organization" case to fall back on, because a snapshot
// cannot be narrowed to one school.
//
// Second defect closed here: the old allowlist compared raw lowercased strings
// (`"school_admin"` was listed literally, `"school_owner"` / `"university_bursar"`
// / `"super_admin"` / `"finance_officer"` were not). Role matching goes through
// the canonical `normalizeRole` everywhere else on this surface; doing it by
// hand made the answer depend on which alias a tenant happened to store.

import { normalizeRole } from "../_shared/invitation-roles.ts";

/** A `user_roles` row for the caller inside the resolved tenant. */
export interface UsageRoleRow {
  role?: string | null;
  /** NULL/absent = explicitly tenant-wide; any value = that school ONLY. */
  organization_id?: unknown;
}

/**
 * Roles that may compute and overwrite the tenant's billing usage snapshot, by
 * CANONICAL (post-normalizeRole) name. Aliases resolve into these:
 * school_admin -> admin, school_owner -> owner, university_bursar -> bursar,
 * finance_officer / accountant -> finance, headmaster / headmistress /
 * head_teacher -> principal, super_admin -> platform_admin.
 *
 * This is a BILLING capability, not a rank: it is an explicit set precisely so a
 * future role that happens to sit at hierarchy level <= 35 does not silently
 * acquire the right to rewrite metering (INV-AUTHZ-001).
 */
export const USAGE_SNAPSHOT_BILLING_ROLES: ReadonlySet<string> = new Set([
  "owner",
  "platform_admin",
  "admin",
  "principal",
  "finance",
  "bursar",
]);

/**
 * True only when ONE role row carries BOTH the billing capability AND
 * tenant-wide authority (`organization_id IS NULL`).
 *
 * Deliberately NOT "any capability row + any tenant-wide row": a school-A bursar
 * row must not borrow tenant-wide reach from an unrelated tenant-wide teacher
 * row. Capability and scope come from the SAME row (INV-TENANCY-002).
 *
 * Fails closed on null/empty rows — which is also what a swallowed query error
 * looks like, so the caller must still check `{ error }` separately.
 */
export function hasTenantWideUsageAccess(
  roles: ReadonlyArray<UsageRoleRow> | null | undefined,
): boolean {
  return !!roles?.some((row) => {
    const normalized = normalizeRole(row?.role);
    if (!normalized || !USAGE_SNAPSHOT_BILLING_ROLES.has(normalized)) {
      return false;
    }
    return isTenantWide(row?.organization_id);
  });
}

/**
 * `organization_id` is tenant-wide ONLY when it is null/undefined. An empty or
 * whitespace string is a malformed scope, not a tenant-wide grant — treat it as
 * "not proven" and deny.
 */
function isTenantWide(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  return false;
}
