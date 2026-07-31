export interface GroupOnboardingRoleRow {
  role: string | null;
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
): boolean {
  return (rows ?? []).some((row) =>
    GROUP_ONBOARDING_ROLES.has((row.role ?? "").trim().toLowerCase())
  );
}
