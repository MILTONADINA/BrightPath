// Builds the public.profiles UPDATE payload for standalone-school onboarding.
//
// Extracted + guarded because the previous inline payload wrote columns that do
// NOT exist on public.profiles (role/first_name/last_name/is_active). The real
// schema is: id, tenant_id, full_name, email, status, onboarding_complete (+
// audit/meta cols). Writing unknown keys makes supabase-js .update() resolve
// with PostgREST error PGRST204, which truthy-checks profileError, rolls back
// the tenant, and 500s the whole onboarding flow. Role belongs in user_roles.
//
// The ALLOWED_PROFILE_COLUMNS set is the contract this helper (and its test)
// enforce: every key produced here must be a real profiles column.

export const ALLOWED_PROFILE_COLUMNS = new Set<string>([
  "tenant_id",
  "full_name",
  "email",
  "status",
  "onboarding_complete",
]);

export interface OnboardingProfileUpdate {
  tenant_id: string;
  full_name: string;
  email: string;
  status: string;
  onboarding_complete: boolean;
}

export function buildOnboardingProfileUpdate(
  tenantId: string,
  adminName: string,
  adminEmail: string,
): OnboardingProfileUpdate {
  return {
    tenant_id: tenantId,
    full_name: adminName?.trim() || adminName,
    email: adminEmail,
    status: "active",
    // Stamp the dedicated flag so the re-onboard guard is honored even if a
    // future flow clears tenant_id (mirrors onboarding-group).
    onboarding_complete: true,
  };
}
