/**
 * ADR-006 / BP-ACCOUNT-MULTITENANT-001 (feature-21 FR-015, FR-009): the
 * portal's current school.
 *
 * Invited staff are grant-only: invitation accept binds a role grant at a leaf
 * school and never writes profiles.school_id/organization_id, because one
 * principal may hold grants at several leaves. The current school is
 * therefore the profile school when there is one, else the ONE leaf school
 * the server says this principal holds a current grant at (`grant_schools`
 * from GET /auth/roles). Several grant schools answer null: the existing
 * "pick a school" behaviour stays, never a silent first-of-many choice.
 * Presentation only; the backend re-authorizes every request.
 */
import type { Profile } from "@/contexts/auth-types";

export function currentSchoolOf(
  profile: Pick<Profile, "organization_id" | "school_id"> | null,
  grantSchools: readonly string[],
): string | null {
  return (
    profile?.organization_id ??
    profile?.school_id ??
    (grantSchools.length === 1 ? grantSchools[0] : null)
  );
}

/**
 * The schools this principal is server-authorized at, as the auth context
 * knows them: the profile school (if any) plus every grant school, distinct.
 */
export function authorizedSchoolsOf(
  profile: Pick<Profile, "organization_id" | "school_id"> | null,
  grantSchools: readonly string[],
): string[] {
  const profileSchool = profile?.organization_id ?? profile?.school_id ?? null;
  return [...new Set([...(profileSchool ? [profileSchool] : []), ...grantSchools])];
}
