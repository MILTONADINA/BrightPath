import { readOwnProfile, type UserDataReadOptions } from "@/lib/auth/user-data-reads";
import type { Profile } from "./auth-types";

export class ProfileIdentityMismatchError extends Error {
  constructor(requestedUserId: string, receivedUserId: string | undefined) {
    super(
      `Profile identity mismatch: requested ${requestedUserId}, received ${receivedUserId ?? "missing id"}`,
    );
    this.name = "ProfileIdentityMismatchError";
  }
}

function assertMatchingProfile(
  profile: Profile | null,
  userId: string,
): Profile | null {
  if (profile && profile.id !== userId) {
    throw new ProfileIdentityMismatchError(userId, profile.id);
  }
  return profile;
}

/**
 * Cookie-only profile read. The deprecated event-token argument is ignored.
 * Concurrent loads share one in-flight request (single-flight per epoch).
 */
export async function fetchProfileForUser(
  userId: string,
  _accessToken?: string,
  readOptions: UserDataReadOptions = {},
): Promise<Profile | null> {
  const profile = await readOwnProfile<Profile>({ ...readOptions, subject: userId });
  return withSchoolScope(assertMatchingProfile(profile, userId));
}

/**
 * INV-TENANCY-031: the profile response carries the canonical
 * `organization_id` and not the legacy `school_id`, yet many portal reads
 * (including `enabled:` gates on school-scoped queries) still use
 * `school_id`. Derive it here, once, from the canonical column. Measured on
 * local staging 2026-11-19: without this, a signed-in admin's
 * /students/roster-batch stayed on its loading skeleton because the academic
 * years query was never enabled.
 */
function withSchoolScope(profile: Profile | null): Profile | null {
  if (!profile?.organization_id) return profile;
  return { ...profile, school_id: profile.organization_id };
}
