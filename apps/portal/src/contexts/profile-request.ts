import { backendApi } from "@/lib/api/backendApi";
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

/** Cookie-only profile read. The deprecated event-token argument is ignored. */
export async function fetchProfileForUser(
  userId: string,
  _accessToken?: string,
): Promise<Profile | null> {
  const result = await backendApi.get<Profile>("/users/me/profile");
  return assertMatchingProfile(result.data, userId);
}
