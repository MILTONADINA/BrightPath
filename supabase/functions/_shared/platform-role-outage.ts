import {
  CONNECTION_TEST_REFUSALS,
  connectionTestRefusal,
} from "./connection-test-responses.ts";
import { PlatformRoleLookupUnavailableError } from "./test-connection-auth.ts";

// INV-SEC-039: a platform-role (or tenant-role) lookup outage is a 503 in every
// connection-test handler; INV-SEC-042: the body comes from the closed table.

export const AUTHORIZATION_UNAVAILABLE_BODY = {
  error: CONNECTION_TEST_REFUSALS.authorizationUnavailable.error,
} as const;

export function authorizationUnavailableResponse(req: Request): Response {
  return connectionTestRefusal(req, "authorizationUnavailable");
}

/**
 * A platform-role lookup outage is a service failure, never a verdict: answer
 * 503 (the status verifyUser and the rate limiter use for the same outage) so
 * clients retry uniformly. Returns null for every other error so the caller's
 * own failure path still runs.
 */
export function platformRoleOutageResponse(
  error: unknown,
  req: Request,
): Response | null {
  if (!(error instanceof PlatformRoleLookupUnavailableError)) return null;
  return authorizationUnavailableResponse(req);
}
