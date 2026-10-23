import { connectionTestJson } from "./connection-test-responses.ts";
import { PlatformRoleLookupUnavailableError } from "./test-connection-auth.ts";

/**
 * A platform-role lookup outage is a service failure, never a verdict: answer
 * 503 (the status verifyUser and the rate limiter use for the same outage) so
 * clients retry uniformly. Returns null for every other error so the caller's
 * own failure path still runs.
 */
export const AUTHORIZATION_UNAVAILABLE_BODY = {
  error: "Authorization check unavailable; please retry",
} as const;

export function authorizationUnavailableResponse(req: Request): Response {
  return connectionTestJson(req, 503, AUTHORIZATION_UNAVAILABLE_BODY);
}

export function platformRoleOutageResponse(
  error: unknown,
  req: Request,
): Response | null {
  if (!(error instanceof PlatformRoleLookupUnavailableError)) return null;
  return authorizationUnavailableResponse(req);
}
