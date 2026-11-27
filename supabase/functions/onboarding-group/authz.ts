export interface GroupOnboardingRoleRow {
  role: string | null;
  organization_id: string | null;
}

const GROUP_ONBOARDING_ROLES = new Set([
  "owner",
  "school_owner",
  "org_admin",
  "platform_admin",
  "super_admin",
]);

/** Service-role writes are allowed only after this durable role check. */
export function authorizeGroupOnboarding(
  rows: GroupOnboardingRoleRow[] | null | undefined,
  targetOrganizationId: string | null,
): boolean {
  return (rows ?? []).some((row) => {
    if (!GROUP_ONBOARDING_ROLES.has((row.role ?? "").trim().toLowerCase())) {
      return false;
    }

    // Creating a new group is tenant-wide and therefore requires a tenant-wide
    // role. Adding schools may also be authorized by a role scoped to that
    // exact group, but never by a role belonging to another school/group.
    return row.organization_id === null ||
      (targetOrganizationId !== null &&
        row.organization_id === targetOrganizationId);
  });
}
