export interface CleanupRoleRow {
  role?: unknown;
  organization_id?: unknown;
}

const CLEANUP_ADMIN_ROLES = new Set([
  "platform_admin",
  "super_admin",
  "owner",
  "school_owner",
  "org_admin",
  "admin",
  "school_admin",
]);

export function hasCleanupAdminRole(
  roles: CleanupRoleRow[] | null | undefined,
): boolean {
  return (roles ?? []).some((row) =>
    // This endpoint deletes tenant-wide subjects, and subjects have no
    // organization_id in the live schema. A school-scoped admin role therefore
    // cannot be made safe by filtering only the student delete; require the
    // qualifying capability itself to be tenant-wide.
    row.organization_id == null &&
    CLEANUP_ADMIN_ROLES.has(String(row.role ?? "").trim().toLowerCase())
  );
}
