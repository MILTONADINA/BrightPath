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

/** Fetch /users/me/profile with the auth-event token when one is available. */
export async function fetchProfileForUser(
  userId: string,
  accessToken?: string,
): Promise<Profile | null> {
  if (!accessToken) {
    const result = await backendApi.get<Profile>("/users/me/profile");
    return assertMatchingProfile(result.data, userId);
  }

  // The shared Axios interceptor intentionally resolves the current Supabase
  // token and overwrites Authorization. During an A -> B storage event that
  // token can still be A's, so use the explicit event token for this request.
  const apiBase = (backendApi.defaults.baseURL ?? "/api/v1").replace(/\/$/, "");
  const timeoutMs = Number(backendApi.defaults.timeout) || 10_000;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${apiBase}/users/me/profile`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`[Timeout] Profile query exceeded ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!response.ok) {
    const error = new Error(`/users/me/profile ${response.status}`) as Error & {
      response?: { status: number };
    };
    error.response = { status: response.status };
    throw error;
  }

  const body = (await response.json()) as
    | Profile
    | { data?: Profile | null }
    | null;
  const profile =
    body && typeof body === "object" && "data" in body
      ? body.data ?? null
      : (body as Profile | null);
  return assertMatchingProfile(profile, userId);
}
