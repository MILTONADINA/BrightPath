export interface CleanupRoleRow {
  role?: unknown;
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
    CLEANUP_ADMIN_ROLES.has(String(row.role ?? "").trim().toLowerCase())
  );
}
